/**
 * Writes VP9 (or VP8) video and Opus audio chunks from WebCodecs into a WebM file.
 * Every browser built on Chromium can encode these, also where H.264 encoding is missing, like Brave.
 */
export class WebmWriter {
    readonly #video: Array<{ data: Uint8Array, time: number, key: boolean }> = []
    readonly #audio: Array<{ data: Uint8Array, time: number }> = []

    constructor(readonly width: number, readonly height: number, readonly fps: number, readonly codec: "V_VP9" | "V_VP8",
                readonly audio: Readonly<{ sampleRate: number, channels: number }> | null = null) {}

    get sampleCount(): number {return this.#video.length}

    add(chunk: EncodedVideoChunk): void {
        const data = new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        this.#video.push({data, time: chunk.timestamp / 1000, key: chunk.type === "key"})
    }

    addAudio(chunk: EncodedAudioChunk): void {
        const data = new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        this.#audio.push({data, time: chunk.timestamp / 1000})
    }

    finish(): Blob {
        if (this.#video.length === 0) {throw new Error("No video was encoded")}
        const duration = this.#video.length / this.fps * 1000
        const header = element(0x1a45dfa3,
            uint(0x4286, 1), uint(0x42f7, 1), uint(0x42f2, 4), uint(0x42f3, 8),
            string(0x4282, "webm"), uint(0x4287, 4), uint(0x4285, 2))
        const info = element(0x1549a966, uint(0x2ad7b1, 1_000_000), float(0x4489, duration),
            string(0x4d80, "Fake Shots"), string(0x5741, "Fake Shots"))
        const videoTrack = element(0xae, uint(0xd7, 1), uint(0x73c5, 1), uint(0x83, 1), string(0x86, this.codec),
            uint(0x23e383, Math.round(1e9 / this.fps)),
            element(0xe0, uint(0xb0, this.width), uint(0xba, this.height)))
        const audio = this.audio !== null && this.#audio.length > 0 ? this.audio : null
        const audioTrack = audio === null ? [] : [element(0xae, uint(0xd7, 2), uint(0x73c5, 2), uint(0x83, 2), string(0x86, "A_OPUS"),
            bytes(0x63a2, opusHead(audio.channels, audio.sampleRate)),
            uint(0x56aa, Math.round(312 / 48000 * 1e9)), uint(0x56bb, 80_000_000),
            element(0xe1, float(0xb5, audio.sampleRate), uint(0x9f, audio.channels)))]
        const tracks = element(0x1654ae6b, videoTrack, ...audioTrack)
        // blocks of both tracks in time order, a new cluster at each video keyframe or every five seconds
        const blocks = [
            ...this.#video.map(({data, time, key}) => ({track: 1, data, time, key})),
            ...(audio === null ? [] : this.#audio.map(({data, time}) => ({track: 2, data, time, key: true})))
        ].sort((a, b) => a.time - b.time || a.track - b.track)
        const clusters: Array<Uint8Array> = []
        let current: Array<Uint8Array> = []
        let clusterTime = 0
        const close = () => {
            if (current.length > 0) {clusters.push(element(0x1f43b675, uint(0xe7, clusterTime), ...current))}
            current = []
        }
        for (const block of blocks) {
            const time = Math.round(block.time)
            if (current.length === 0 || (block.track === 1 && block.key) || time - clusterTime > 5000) {
                close()
                clusterTime = time
            }
            const relative = time - clusterTime
            current.push(bytes(0xa3, concat(new Uint8Array([0x80 | block.track, relative >> 8 & 255, relative & 255, block.key ? 0x80 : 0]), block.data)))
        }
        close()
        const segment = element(0x18538067, info, tracks, ...clusters)
        return new Blob([header, segment] as Array<BlobPart>, {type: audio === null ? "video/webm" : "video/webm;codecs=vp9,opus"})
    }
}

const opusHead = (channels: number, sampleRate: number): Uint8Array => {
    const head = new Uint8Array(19)
    head.set(Array.from("OpusHead", char => char.charCodeAt(0)))
    const view = new DataView(head.buffer)
    head[8] = 1
    head[9] = channels
    view.setUint16(10, 312, true)
    view.setUint32(12, sampleRate, true)
    return head
}

const concat = (...parts: ReadonlyArray<Uint8Array>): Uint8Array => {
    const result = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0))
    let position = 0
    for (const part of parts) {
        result.set(part, position)
        position += part.byteLength
    }
    return result
}
const id = (value: number): Uint8Array => {
    const result: Array<number> = []
    for (let rest = value; rest > 0; rest = Math.floor(rest / 256)) {result.unshift(rest & 255)}
    return new Uint8Array(result)
}
/** Sizes are always written in eight bytes, simple and valid for any length */
const size = (value: number): Uint8Array => {
    const result = new Uint8Array(8)
    result[0] = 0x01
    let rest = value
    for (let index = 7; index > 0; index--) {
        result[index] = rest & 255
        rest = Math.floor(rest / 256)
    }
    return result
}
const bytes = (elementId: number, data: Uint8Array): Uint8Array => concat(id(elementId), size(data.byteLength), data)
const element = (elementId: number, ...children: ReadonlyArray<Uint8Array>): Uint8Array => bytes(elementId, concat(...children))
const uint = (elementId: number, value: number): Uint8Array => {
    const result: Array<number> = []
    let rest = Math.max(0, Math.round(value))
    do {
        result.unshift(rest & 255)
        rest = Math.floor(rest / 256)
    } while (rest > 0)
    return bytes(elementId, new Uint8Array(result))
}
const float = (elementId: number, value: number): Uint8Array => {
    const data = new Uint8Array(8)
    new DataView(data.buffer).setFloat64(0, value)
    return bytes(elementId, data)
}
const string = (elementId: number, value: string): Uint8Array => bytes(elementId, new TextEncoder().encode(value))
