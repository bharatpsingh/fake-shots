import {Nullable} from "@opendaw/lib-std"

/** Where the music sits on the timeline. Fades run from the start and to the end of the play range. */
export type AudioSettings = { offset: number, volume: number, fadeIn: number, fadeOut: number, muted: boolean }
export const DefaultAudio: Readonly<AudioSettings> = {offset: 0, volume: 1, fadeIn: 0, fadeOut: 0.5, muted: false}

export const sanitizeAudio = (input: unknown): AudioSettings => {
    const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>
    const number = (value: unknown, fallback: number, min: number, max: number) =>
        typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
    return {
        offset: number(record.offset, DefaultAudio.offset, -3600, 3600),
        volume: number(record.volume, DefaultAudio.volume, 0, 2),
        fadeIn: number(record.fadeIn, DefaultAudio.fadeIn, 0, 30),
        fadeOut: number(record.fadeOut, DefaultAudio.fadeOut, 0, 30),
        muted: typeof record.muted === "boolean" ? record.muted : false
    }
}

const PeaksPerSecond = 200

/** A decoded music file with a waveform overview for the timeline. */
export class AudioTrack {
    static async fromFile(file: File, context: BaseAudioContext): Promise<AudioTrack> {
        const buffer = await context.decodeAudioData(await file.arrayBuffer())
        return new AudioTrack(file.name, buffer)
    }

    /** Loudest sample of each slice, all channels together */
    readonly peaks: Float32Array

    private constructor(readonly name: string, readonly buffer: AudioBuffer) {
        const step = Math.max(1, Math.floor(buffer.sampleRate / PeaksPerSecond))
        const count = Math.ceil(buffer.length / step)
        const peaks = new Float32Array(count)
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            const data = buffer.getChannelData(channel)
            for (let index = 0; index < count; index++) {
                let peak = peaks[index]
                const end = Math.min(data.length, (index + 1) * step)
                for (let sample = index * step; sample < end; sample++) {
                    const value = Math.abs(data[sample])
                    if (value > peak) {peak = value}
                }
                peaks[index] = peak
            }
        }
        this.peaks = peaks
    }

    get duration(): number {return this.buffer.duration}
    get label(): string {return `${this.name} · ${this.duration.toFixed(1)} s`}

    /** The waveform height at a time on the timeline, from 0 to 1. */
    peakAt(time: number, offset: number): number {
        const index = Math.floor((time - offset) * PeaksPerSecond)
        return index >= 0 && index < this.peaks.length ? this.peaks[index] : 0
    }

    /**
     * Plays the music into a context, as heard from the timeline time "from" on.
     * "at" is the context time that matches "from". Returns the source to stop it.
     */
    schedule(context: BaseAudioContext, settings: Readonly<AudioSettings>, from: number, at: number,
             range: Readonly<{ start: number, end: number }>): Nullable<AudioBufferSourceNode> {
        const intoBuffer = from - settings.offset
        if (intoBuffer >= this.duration) {return null}
        const source = context.createBufferSource()
        source.buffer = this.buffer
        const gain = context.createGain()
        source.connect(gain).connect(context.destination)
        // the fades, written as a gain curve over the play range, in context time
        const contextTime = (time: number) => at + (time - from)
        const {volume, fadeIn, fadeOut} = settings
        const level = (time: number) => {
            const inside = Math.min(1, fadeIn > 0 ? (time - range.start) / fadeIn : 1, fadeOut > 0 ? (range.end - time) / fadeOut : 1)
            return volume * Math.max(0, inside)
        }
        gain.gain.setValueAtTime(level(from), at)
        const points = [range.start + fadeIn, range.end - fadeOut, range.end]
        for (const point of points.filter(point => point > from).sort((a, b) => a - b)) {
            gain.gain.linearRampToValueAtTime(level(point), contextTime(point))
        }
        if (intoBuffer >= 0) {
            source.start(at, intoBuffer)
        } else {
            source.start(at - intoBuffer, 0)
        }
        return source
    }

    /** The music of the play range as one buffer, the way the export hears it. */
    async render(settings: Readonly<AudioSettings>, start: number, end: number, sampleRate: number): Promise<AudioBuffer> {
        const length = Math.max(1, Math.round((end - start) * sampleRate))
        const context = new OfflineAudioContext(2, length, sampleRate)
        this.schedule(context, settings, start, 0, {start, end})
        return context.startRendering()
    }
}

/** A 16 bit stereo WAV file of a buffer, for PNG sequences. */
export const toWav = (buffer: AudioBuffer): Blob => {
    const channels = Math.min(2, buffer.numberOfChannels)
    const frames = buffer.length
    const bytes = new DataView(new ArrayBuffer(44 + frames * channels * 2))
    const text = (offset: number, value: string) =>
        Array.from(value).forEach((char, index) => bytes.setUint8(offset + index, char.charCodeAt(0)))
    text(0, "RIFF")
    bytes.setUint32(4, 36 + frames * channels * 2, true)
    text(8, "WAVE")
    text(12, "fmt ")
    bytes.setUint32(16, 16, true)
    bytes.setUint16(20, 1, true)
    bytes.setUint16(22, channels, true)
    bytes.setUint32(24, buffer.sampleRate, true)
    bytes.setUint32(28, buffer.sampleRate * channels * 2, true)
    bytes.setUint16(32, channels * 2, true)
    bytes.setUint16(34, 16, true)
    text(36, "data")
    bytes.setUint32(40, frames * channels * 2, true)
    const data = Array.from({length: channels}, (_, channel) => buffer.getChannelData(channel))
    let position = 44
    for (let frame = 0; frame < frames; frame++) {
        for (let channel = 0; channel < channels; channel++) {
            const sample = Math.max(-1, Math.min(1, data[channel][frame]))
            bytes.setInt16(position, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
            position += 2
        }
    }
    return new Blob([bytes.buffer], {type: "audio/wav"})
}
