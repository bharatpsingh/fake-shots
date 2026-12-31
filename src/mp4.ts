export type AudioCodec = "aac" | "opus"
export type AudioTrackConfig = Readonly<{ codec: AudioCodec, sampleRate: number, channels: number, bitrate: number }>

const copyDescription = (description: AllowSharedBufferSource): Uint8Array =>
    ArrayBuffer.isView(description)
        ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength).slice()
        : new Uint8Array(description).slice()

/**
 * Writes H.264 chunks from a WebCodecs VideoEncoder, and optionally AAC or Opus chunks from an AudioEncoder,
 * into an MP4 file. Each track's samples sit in one chunk after the index ("fast start").
 */
export class Mp4Writer {
    static readonly Timescale = 90000

    readonly #samples: Array<{ data: Uint8Array, pts: number, key: boolean }> = []
    readonly #audioSamples: Array<{ data: Uint8Array, frames: number }> = []
    #description: Uint8Array | null = null
    #audioDescription: Uint8Array | null = null
    #colorSpace: VideoColorSpaceInit | null = null

    constructor(readonly width: number, readonly height: number, readonly fps: number,
                readonly audio: AudioTrackConfig | null = null) {}

    addAudio(chunk: EncodedAudioChunk, metadata?: EncodedAudioChunkMetadata): void {
        const description = metadata?.decoderConfig?.description
        if (description !== undefined && this.#audioDescription === null) {this.#audioDescription = copyDescription(description)}
        const data = new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        const sampleRate = this.audio?.sampleRate ?? 48000
        const fallback = this.audio?.codec === "opus" ? 960 : 1024
        const frames = chunk.duration !== null && chunk.duration > 0 ? Math.round(chunk.duration * sampleRate / 1e6) : fallback
        this.#audioSamples.push({data, frames})
    }

    get sampleCount(): number {return this.#samples.length}

    add(chunk: EncodedVideoChunk, metadata?: EncodedVideoChunkMetadata): void {
        const description = metadata?.decoderConfig?.description
        if (description !== undefined && this.#description === null) {this.#description = copyDescription(description)}
        const colorSpace = metadata?.decoderConfig?.colorSpace
        if (colorSpace !== undefined && this.#colorSpace === null) {this.#colorSpace = colorSpace}
        const data = new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        this.#samples.push({data, pts: chunk.timestamp, key: chunk.type === "key"})
    }

    finish(): Blob {
        const samples = this.#samples
        if (samples.length === 0 || this.#description === null) {throw new Error("No video was encoded")}
        const frameTicks = Math.round(Mp4Writer.Timescale / this.fps)
        const mediaDuration = frameTicks * samples.length
        const movieDuration = Math.round(samples.length / this.fps * 1000)
        const videoSize = samples.reduce((sum, {data}) => sum + data.byteLength, 0)
        const audioSamples = this.audio === null ? [] : this.#audioSamples
        const dataSize = videoSize + audioSamples.reduce((sum, {data}) => sum + data.byteLength, 0)
        const large = dataSize + 16 > 0xffffffff
        // composition offsets are only needed if the encoder reordered frames
        const ticks = samples.map(({pts}) => Math.round(pts * Mp4Writer.Timescale / 1e6))
        const reordered = ticks.some((tick, index) => tick !== index * frameTicks)
        const moovFor = (offset: number) => this.#moov(mediaDuration, movieDuration, frameTicks, ticks, reordered, offset, large)
        const ftyp = box("ftyp", ascii("isom"), u32(512), ascii("isom"), ascii("iso2"), ascii("avc1"), ascii("mp41"))
        const headerSize = large ? 16 : 8
        const offset = ftyp.byteLength + moovFor(0).byteLength + headerSize
        const mdatHeader = large
            ? concat(u32(1), ascii("mdat"), u64(dataSize + 16))
            : concat(u32(dataSize + 8), ascii("mdat"))
        return new Blob([ftyp, moovFor(offset), mdatHeader,
            ...samples.map(({data}) => data), ...audioSamples.map(({data}) => data)] as Array<BlobPart>, {type: "video/mp4"})
    }

    /** The colour description of the stream, the same as the encoder wrote into it. */
    #colr(): Array<Uint8Array> {
        const space = this.#colorSpace
        if (space === null) {return []}
        const primaries = Primaries[space.primaries ?? ""]
        const transfer = Transfers[space.transfer ?? ""]
        const matrix = Matrices[space.matrix ?? ""]
        if (primaries === undefined || transfer === undefined || matrix === undefined) {return []}
        return [box("colr", ascii("nclx"), u16(primaries), u16(transfer), u16(matrix),
            new Uint8Array([space.fullRange === true ? 0x80 : 0]))]
    }

    #moov(mediaDuration: number, movieDuration: number, frameTicks: number,
          ticks: ReadonlyArray<number>, reordered: boolean, offset: number, large: boolean): Uint8Array {
        const {width, height} = this
        const samples = this.#samples
        const matrix = concat(u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000))
        const audioTrak = this.#audioTrak(matrix, offset + samples.reduce((sum, {data}) => sum + data.byteLength, 0), large)
        const mvhd = fullBox("mvhd", 0, 0, u32(0), u32(0), u32(1000), u32(movieDuration),
            u32(0x10000), u16(0x100), zeros(10), matrix, zeros(24), u32(audioTrak.length > 0 ? 3 : 2))
        const tkhd = fullBox("tkhd", 0, 3, u32(0), u32(0), u32(1), u32(0), u32(movieDuration),
            zeros(8), u16(0), u16(0), u16(0), u16(0), matrix, u32(width * 0x10000), u32(height * 0x10000))
        const mdhd = fullBox("mdhd", 0, 0, u32(0), u32(0), u32(Mp4Writer.Timescale), u32(mediaDuration), u16(0x55c4), u16(0))
        const hdlr = fullBox("hdlr", 0, 0, u32(0), ascii("vide"), zeros(12), ascii("VideoHandler\0"))
        const vmhd = fullBox("vmhd", 0, 1, zeros(8))
        const dinf = box("dinf", fullBox("dref", 0, 0, u32(1), fullBox("url ", 0, 1)))
        const avc1 = box("avc1", zeros(6), u16(1), zeros(16), u16(width), u16(height),
            u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(0x18), u16(0xffff),
            box("avcC", this.#description!),
            ...this.#colr(),
            box("pasp", u32(1), u32(1)))
        const stsd = fullBox("stsd", 0, 0, u32(1), avc1)
        const stts = fullBox("stts", 0, 0, u32(1), u32(samples.length), u32(frameTicks))
        const keys = samples.flatMap(({key}, index) => key ? [index + 1] : [])
        const stss = fullBox("stss", 0, 0, u32(keys.length), ...keys.map(u32))
        const ctts = reordered
            ? [fullBox("ctts", 1, 0, u32(samples.length), ...ticks.flatMap((tick, index) => [u32(1), i32(tick - index * frameTicks)]))]
            : []
        const stsc = fullBox("stsc", 0, 0, u32(1), u32(1), u32(samples.length), u32(1))
        const stsz = fullBox("stsz", 0, 0, u32(0), u32(samples.length), ...samples.map(({data}) => u32(data.byteLength)))
        const stco = large ? fullBox("co64", 0, 0, u32(1), u64(offset)) : fullBox("stco", 0, 0, u32(1), u32(offset))
        const stbl = box("stbl", stsd, stts, stss, ...ctts, stsc, stsz, stco)
        const minf = box("minf", vmhd, dinf, stbl)
        return box("moov", mvhd, box("trak", tkhd, box("mdia", mdhd, hdlr, minf)), ...audioTrak)
    }

    /** The sound track, AAC with its decoder config in an esds box, or Opus with a dOps box. */
    #audioTrak(matrix: Uint8Array, offset: number, large: boolean): Array<Uint8Array> {
        const config = this.audio
        const samples = this.#audioSamples
        if (config === null || samples.length === 0) {return []}
        const {sampleRate, channels, bitrate, codec} = config
        const duration = samples.reduce((sum, {frames}) => sum + frames, 0)
        const movieDuration = Math.round(duration / sampleRate * 1000)
        const tkhd = fullBox("tkhd", 0, 3, u32(0), u32(0), u32(2), u32(0), u32(movieDuration),
            zeros(8), u16(0), u16(1), u16(0x100), u16(0), matrix, u32(0), u32(0))
        const mdhd = fullBox("mdhd", 0, 0, u32(0), u32(0), u32(sampleRate), u32(duration), u16(0x55c4), u16(0))
        const hdlr = fullBox("hdlr", 0, 0, u32(0), ascii("soun"), zeros(12), ascii("SoundHandler\0"))
        const smhd = fullBox("smhd", 0, 0, u16(0), u16(0))
        const dinf = box("dinf", fullBox("dref", 0, 0, u32(1), fullBox("url ", 0, 1)))
        const entry = (type: string, ...content: ReadonlyArray<Uint8Array>) => box(type, zeros(6), u16(1), zeros(8),
            u16(channels), u16(16), u16(0), u16(0), u32(sampleRate * 0x10000), ...content)
        const description = this.#audioDescription
        const sampleEntry = codec === "aac"
            ? entry("mp4a", esds(description ?? audioSpecificConfig(sampleRate, channels), bitrate))
            : entry("Opus", box("dOps", new Uint8Array([0, channels]), u16(opusPreSkip(description)),
                u32(sampleRate), u16(0), new Uint8Array([0])))
        const stsd = fullBox("stsd", 0, 0, u32(1), sampleEntry)
        // runs of samples with the same length
        const runs: Array<[number, number]> = []
        for (const {frames} of samples) {
            const last = runs[runs.length - 1]
            if (last !== undefined && last[1] === frames) {last[0]++} else {runs.push([1, frames])}
        }
        const stts = fullBox("stts", 0, 0, u32(runs.length), ...runs.flatMap(([count, frames]) => [u32(count), u32(frames)]))
        const stsc = fullBox("stsc", 0, 0, u32(1), u32(1), u32(samples.length), u32(1))
        const stsz = fullBox("stsz", 0, 0, u32(0), u32(samples.length), ...samples.map(({data}) => u32(data.byteLength)))
        const stco = large ? fullBox("co64", 0, 0, u32(1), u64(offset)) : fullBox("stco", 0, 0, u32(1), u32(offset))
        const minf = box("minf", smhd, dinf, box("stbl", stsd, stts, stsc, stsz, stco))
        return [box("trak", tkhd, box("mdia", mdhd, hdlr, minf))]
    }
}

// ISO/IEC 23091-2 code points for what the encoder reports, anything unknown is left to the stream itself
const Primaries: Record<string, number> = {bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12}
const Transfers: Record<string, number> = {bt709: 1, smpte170m: 6, linear: 8, "iec61966-2-1": 13, pq: 16, hlg: 18}
const Matrices: Record<string, number> = {rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, "bt2020-ncl": 9}

/** MPEG-4 descriptor with a four byte length, as most muxers write it */
const descriptor = (tag: number, ...content: ReadonlyArray<Uint8Array>): Uint8Array => {
    const body = concat(...content)
    const length = body.byteLength
    return concat(new Uint8Array([tag, 0x80 | (length >> 21 & 0x7f), 0x80 | (length >> 14 & 0x7f), 0x80 | (length >> 7 & 0x7f), length & 0x7f]), body)
}

/** The AAC decoder config in an elementary stream descriptor. */
const esds = (config: Uint8Array, bitrate: number): Uint8Array => fullBox("esds", 0, 0,
    descriptor(0x03, u16(2), new Uint8Array([0]),
        descriptor(0x04, new Uint8Array([0x40, 0x15, 0, 0, 0]), u32(bitrate), u32(bitrate), descriptor(0x05, config)),
        descriptor(0x06, new Uint8Array([0x02]))))

/** AAC-LC AudioSpecificConfig, for encoders that do not hand one out */
const audioSpecificConfig = (sampleRate: number, channels: number): Uint8Array => {
    const rates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350]
    const index = Math.max(0, rates.indexOf(sampleRate))
    return new Uint8Array([(2 << 3) | (index >> 1), ((index & 1) << 7) | (channels << 3)])
}

/** The pre-skip from an OpusHead, or the usual encoder delay */
const opusPreSkip = (head: Uint8Array | null): number =>
    head !== null && head.byteLength >= 12 && String.fromCharCode(...head.slice(0, 8)) === "OpusHead"
        ? head[10] | head[11] << 8 : 312

const concat = (...parts: ReadonlyArray<Uint8Array>): Uint8Array => {
    const result = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0))
    let position = 0
    for (const part of parts) {
        result.set(part, position)
        position += part.byteLength
    }
    return result
}
const u16 = (value: number): Uint8Array => new Uint8Array([value >> 8 & 255, value & 255])
const u32 = (value: number): Uint8Array => {
    const bytes = new Uint8Array(4)
    new DataView(bytes.buffer).setUint32(0, value >>> 0)
    return bytes
}
const i32 = (value: number): Uint8Array => {
    const bytes = new Uint8Array(4)
    new DataView(bytes.buffer).setInt32(0, value)
    return bytes
}
const u64 = (value: number): Uint8Array => {
    const bytes = new Uint8Array(8)
    new DataView(bytes.buffer).setBigUint64(0, BigInt(value))
    return bytes
}
const zeros = (count: number): Uint8Array => new Uint8Array(count)
const ascii = (text: string): Uint8Array => new Uint8Array(Array.from(text, char => char.charCodeAt(0)))
const box = (type: string, ...content: ReadonlyArray<Uint8Array>): Uint8Array => {
    const body = concat(...content)
    return concat(u32(body.byteLength + 8), ascii(type), body)
}
const fullBox = (type: string, version: number, flags: number, ...content: ReadonlyArray<Uint8Array>): Uint8Array =>
    box(type, new Uint8Array([version, flags >> 16 & 255, flags >> 8 & 255, flags & 255]), ...content)
