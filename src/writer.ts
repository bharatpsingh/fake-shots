import {
    BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedVideoPacketSource,
    MovOutputFormat, Mp4OutputFormat, Output, WebMOutputFormat
} from "mediabunny"

export type Container = "mp4" | "mov" | "webm"
export type AudioCodecName = "aac" | "opus"
export type AudioTrackConfig = { codec: AudioCodecName, sampleRate: number, channels: number, bitrate: number }

const Mime: Record<Container, string> = {mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm"}

/**
 * Packs the chunks our own WebCodecs encoders make into a file, with Mediabunny (MPL-2.0, mediabunny.dev).
 * We keep the encoders, so the frame capture stays exactly as it is; Mediabunny only writes the container.
 */
export class MediaWriter {
    readonly #output: Output
    readonly #video: EncodedVideoPacketSource
    readonly #audio: EncodedAudioPacketSource | null
    readonly #container: Container
    #queue: Promise<void> = Promise.resolve()
    #failure: unknown = null

    private constructor(container: Container, output: Output, video: EncodedVideoPacketSource, audio: EncodedAudioPacketSource | null) {
        this.#container = container
        this.#output = output
        this.#video = video
        this.#audio = audio
    }

    static async create(container: Container, videoCodec: string, fps: number, audio: AudioTrackConfig | null): Promise<MediaWriter> {
        const format = container === "webm" ? new WebMOutputFormat()
            : container === "mov" ? new MovOutputFormat({fastStart: "in-memory"})
                : new Mp4OutputFormat({fastStart: "in-memory"})
        const output = new Output({format, target: new BufferTarget()})
        const codec = videoCodec.startsWith("avc") ? "avc" : videoCodec.startsWith("vp8") ? "vp8" : "vp9"
        const video = new EncodedVideoPacketSource(codec)
        output.addVideoTrack(video, {frameRate: fps})
        const audioSource = audio === null ? null : new EncodedAudioPacketSource(audio.codec)
        if (audioSource !== null) {output.addAudioTrack(audioSource)}
        await output.start()
        return new MediaWriter(container, output, video, audioSource)
    }

    get failure(): unknown {return this.#failure}

    /** Called from the encoder's output callback: the bytes are copied now, written in order */
    add(chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata): void {
        const packet = EncodedPacket.fromEncodedChunk(chunk)
        this.#queue = this.#queue.then(() => this.#video.add(packet, meta)).catch(reason => {this.#failure ??= reason})
    }

    addAudio(chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata): void {
        const source = this.#audio
        if (source === null) {return}
        const packet = EncodedPacket.fromEncodedChunk(chunk)
        this.#queue = this.#queue.then(() => source.add(packet, meta)).catch(reason => {this.#failure ??= reason})
    }

    async finish(): Promise<Blob> {
        await this.#queue
        if (this.#failure !== null) {throw this.#failure}
        await this.#output.finalize()
        const buffer = (this.#output.target as BufferTarget).buffer
        if (buffer === null) {throw new Error("The video file is empty")}
        return new Blob([buffer], {type: Mime[this.#container]})
    }

    async cancel(): Promise<void> {
        try {await this.#output.cancel()} catch (_) {/* already done */}
    }
}
