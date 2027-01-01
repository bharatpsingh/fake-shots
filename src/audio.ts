import {Nullable} from "@opendaw/lib-std"

/**
 * Where the music sits on the timeline. "offset" is the timeline time of the very start of the song,
 * trimIn and trimOut cut its start and end (trimOut 0 plays to the end), loop repeats the trimmed part.
 * Fades run from the start and to the end of the play range.
 */
export type AudioSettings = {
    offset: number, trimIn: number, trimOut: number, loop: boolean, fadeIn: number, fadeOut: number, muted: boolean
}
export const DefaultAudio: Readonly<AudioSettings> =
    {offset: 0, trimIn: 0, trimOut: 0, loop: false, fadeIn: 0, fadeOut: 0.5, muted: false}

export const sanitizeAudio = (input: unknown): AudioSettings => {
    const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>
    const number = (value: unknown, fallback: number, min: number, max: number) =>
        typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
    return {
        offset: number(record.offset, DefaultAudio.offset, -3600, 3600),
        trimIn: number(record.trimIn, DefaultAudio.trimIn, 0, 3600),
        trimOut: number(record.trimOut, DefaultAudio.trimOut, 0, 3600),
        loop: typeof record.loop === "boolean" ? record.loop : false,
        fadeIn: number(record.fadeIn, DefaultAudio.fadeIn, 0, 30),
        fadeOut: number(record.fadeOut, DefaultAudio.fadeOut, 0, 30),
        muted: typeof record.muted === "boolean" ? record.muted : false
    }
}

/** The tempo of a song and where its beats fall, in seconds of the song. */
export type Beats = Readonly<{ bpm: number, period: number, first: number }>

const PeaksPerSecond = 200
const OnsetRate = 100

/** A decoded music file with a waveform overview and its detected tempo. */
export class AudioTrack {
    static async fromBlob(blob: Blob, name: string, context: BaseAudioContext): Promise<AudioTrack> {
        const buffer = await context.decodeAudioData(await blob.arrayBuffer())
        return new AudioTrack(name, buffer)
    }

    /** Loudest sample of each slice, all channels together */
    readonly peaks: Float32Array
    readonly beats: Nullable<Beats>
    /** The loudest peak of the whole song, music-driven settings measure against it */
    readonly loudest: number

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
        let loudest = 0
        for (const peak of peaks) {if (peak > loudest) {loudest = peak}}
        this.loudest = loudest
        this.beats = AudioTrack.#detectBeats(buffer)
    }

    get duration(): number {return this.buffer.duration}
    get label(): string {
        const tempo = this.beats === null ? "" : ` · ≈ ${Math.round(this.beats.bpm)} BPM`
        return `${this.name} · ${this.duration.toFixed(1)} s${tempo}`
    }

    #start(settings: Readonly<AudioSettings>): number {return Math.min(settings.trimIn, Math.max(0, this.duration - 0.05))}

    /** The end of the used part of the song, in seconds of the song */
    trimEnd(settings: Readonly<AudioSettings>): number {
        const start = this.#start(settings)
        return settings.trimOut > start ? Math.min(settings.trimOut, this.duration) : this.duration
    }

    /** Where the trimmed clip starts and ends on the timeline, the end is infinite when it loops. */
    clip(settings: Readonly<AudioSettings>): [number, number] {
        const start = this.#start(settings)
        return [settings.offset + start, settings.loop ? Number.POSITIVE_INFINITY : settings.offset + this.trimEnd(settings)]
    }

    /** The time inside the song that plays at a timeline time, or null where it is silent. */
    songTime(settings: Readonly<AudioSettings>, time: number): Nullable<number> {
        const start = this.#start(settings)
        const end = this.trimEnd(settings)
        const clipStart = settings.offset + start
        if (time < clipStart) {return null}
        if (settings.loop) {return start + (time - clipStart) % (end - start)}
        const song = time - settings.offset
        return song < end ? song : null
    }

    /** The waveform height at a timeline time, from 0 to 1. */
    peakAt(settings: Readonly<AudioSettings>, time: number): number {
        const song = this.songTime(settings, time)
        if (song === null) {return 0}
        const index = Math.floor(song * PeaksPerSecond)
        return index >= 0 && index < this.peaks.length ? this.peaks[index] : 0
    }

    /** Beat times on the timeline between two times, with true for the first beat of each bar of four. */
    beatsBetween(settings: Readonly<AudioSettings>, from: number, to: number): Array<[number, boolean]> {
        const beats = this.beats
        if (beats === null) {return []}
        const start = this.#start(settings)
        const end = this.trimEnd(settings)
        const result: Array<[number, boolean]> = []
        const pass = (shift: number) => {
            const first = Math.max(0, Math.ceil((start - beats.first) / beats.period - 1e-9))
            for (let index = first; result.length < 4000; index++) {
                const song = beats.first + index * beats.period
                if (song >= end) {break}
                const time = song + shift
                if (time > to + 1e-9) {break}
                if (time >= from - 1e-9) {result.push([time, index % 4 === 0])}
            }
        }
        if (settings.loop) {
            const length = end - start
            const clipStart = settings.offset + start
            const firstLoop = Math.max(0, Math.floor((from - clipStart) / length))
            for (let loop = firstLoop; clipStart + loop * length <= to && loop < firstLoop + 400; loop++) {
                pass(clipStart + loop * length - start)
            }
        } else {
            pass(settings.offset)
        }
        return result
    }

    /**
     * Plays the music into a context, as heard from the timeline time "from" on.
     * "at" is the context time that matches "from", "level" gives the volume at a timeline time.
     */
    schedule(context: BaseAudioContext, settings: Readonly<AudioSettings>, from: number, at: number,
             range: Readonly<{ start: number, end: number }>, level: (time: number) => number,
             output: AudioNode = context.destination): Nullable<AudioBufferSourceNode> {
        const start = this.#start(settings)
        const end = this.trimEnd(settings)
        const [clipStart, clipEnd] = this.clip(settings)
        if (from >= clipEnd || from >= range.end || end - start < 0.01) {return null}
        const source = context.createBufferSource()
        source.buffer = this.buffer
        const gain = context.createGain()
        source.connect(gain).connect(output)
        // volume keys and fades, written as a gain curve in steps of a 120th of a second
        const {fadeIn, fadeOut} = settings
        const fade = (time: number) => Math.max(0, Math.min(1,
            fadeIn > 0 ? (time - range.start) / fadeIn : 1, fadeOut > 0 ? (range.end - time) / fadeOut : 1))
        const curveEnd = Math.min(range.end, clipEnd)
        const steps = Math.max(2, Math.ceil((curveEnd - from) * 120) + 1)
        const curve = new Float32Array(steps)
        for (let index = 0; index < steps; index++) {
            const time = from + (curveEnd - from) * index / (steps - 1)
            curve[index] = Math.max(0, level(time) * fade(time))
        }
        gain.gain.setValueCurveAtTime(curve, at, Math.max(1e-3, curveEnd - from))
        if (settings.loop) {
            source.loop = true
            source.loopStart = start
            source.loopEnd = end
        }
        if (from < clipStart) {
            const wait = clipStart - from
            if (settings.loop) {source.start(at + wait, start)} else {source.start(at + wait, start, end - start)}
        } else {
            const song = settings.loop ? start + (from - clipStart) % (end - start) : from - settings.offset
            if (settings.loop) {source.start(at, song)} else {source.start(at, song, end - song)}
        }
        return source
    }

    /** The music of the play range as one buffer, the way the export hears it. */
    async render(settings: Readonly<AudioSettings>, start: number, end: number, sampleRate: number,
                 level: (time: number) => number): Promise<AudioBuffer> {
        const length = Math.max(1, Math.round((end - start) * sampleRate))
        const context = new OfflineAudioContext(2, length, sampleRate)
        this.schedule(context, settings, start, 0, {start, end}, level)
        return context.startRendering()
    }

    /** A short bite of the song at a timeline time, for hearing where the playhead is while scrubbing. */
    scrub(context: AudioContext, settings: Readonly<AudioSettings>, time: number, volume: number): void {
        const song = this.songTime(settings, time)
        if (song === null || volume <= 0) {return}
        const source = context.createBufferSource()
        source.buffer = this.buffer
        const gain = context.createGain()
        const now = context.currentTime
        gain.gain.setValueAtTime(0, now)
        gain.gain.linearRampToValueAtTime(volume, now + 0.008)
        gain.gain.setValueAtTime(volume, now + 0.07)
        gain.gain.linearRampToValueAtTime(0, now + 0.09)
        source.connect(gain).connect(context.destination)
        source.start(now, song, 0.1)
    }

    /**
     * Tempo and beat positions from the rise of loudness over time:
     * the strongest repeat between 70 and 180 BPM, then the phase where the beats hit hardest.
     */
    static #detectBeats(buffer: AudioBuffer): Nullable<Beats> {
        const hop = Math.max(1, Math.round(buffer.sampleRate / OnsetRate))
        const frames = Math.floor(buffer.length / hop)
        if (frames < OnsetRate * 4) {return null}
        const energy = new Float32Array(frames)
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            const data = buffer.getChannelData(channel)
            for (let frame = 0; frame < frames; frame++) {
                let sum = 0
                for (let sample = frame * hop, end = sample + hop; sample < end; sample++) {sum += data[sample] * data[sample]}
                energy[frame] += sum
            }
        }
        const onset = new Float32Array(frames)
        for (let frame = 1; frame < frames; frame++) {
            onset[frame] = Math.max(0, Math.log1p(energy[frame] * 1000) - Math.log1p(energy[frame - 1] * 1000))
        }
        const mean = onset.reduce((sum, value) => sum + value, 0) / frames
        if (mean < 1e-6) {return null}
        const minLag = Math.round(OnsetRate * 60 / 180), maxLag = Math.round(OnsetRate * 60 / 70)
        const scores = new Float32Array(maxLag + 2)
        for (let lag = minLag; lag <= maxLag + 1; lag++) {
            let sum = 0
            for (let frame = lag; frame < frames; frame++) {sum += onset[frame] * onset[frame - lag]}
            // a gentle preference for the tempos most music has
            const bpm = OnsetRate * 60 / lag
            scores[lag] = sum / (frames - lag) * Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2)
        }
        let best = minLag
        for (let lag = minLag; lag <= maxLag; lag++) {if (scores[lag] > scores[best]) {best = lag}}
        if (scores[best] <= 0) {return null}
        // parabolic refinement between neighbouring lags
        const left = best > minLag ? scores[best - 1] : scores[best]
        const right = scores[best + 1]
        const bend = left - 2 * scores[best] + right
        const lag = best + (bend < 0 ? 0.5 * (left - right) / bend : 0)
        const period = lag / OnsetRate
        let bestPhase = 0, bestSum = -1
        for (let phase = 0; phase < Math.ceil(lag); phase++) {
            let sum = 0
            for (let beat = phase; beat < frames; beat += lag) {sum += onset[Math.round(beat)] ?? 0}
            if (sum > bestSum) {
                bestSum = sum
                bestPhase = phase
            }
        }
        return {bpm: 60 / period, period, first: bestPhase / OnsetRate}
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

/**
 * Integrated loudness in LUFS (ITU-R BS.1770: K-weighting, 400 ms blocks, absolute and relative gates).
 * The filter coefficients are the standard ones for 48 kHz, the rate Shotmesh renders music at.
 */
export const measureLoudness = (buffer: AudioBuffer): number => {
    const rate = buffer.sampleRate
    const block = Math.round(rate * 0.4), hop = Math.round(rate * 0.1)
    const channels = Array.from({length: buffer.numberOfChannels}, (_, index) => {
        const input = buffer.getChannelData(index)
        const output = new Float32Array(input.length)
        // high shelf, then the high-pass of the K curve
        const stages: ReadonlyArray<readonly [number, number, number, number, number]> = [
            [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
            [1, -2, 1, -1.99004745483398, 0.99007225036621]
        ]
        output.set(input)
        for (const [b0, b1, b2, a1, a2] of stages) {
            let x1 = 0, x2 = 0, y1 = 0, y2 = 0
            for (let i = 0; i < output.length; i++) {
                const x = output[i]
                const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
                x2 = x1; x1 = x; y2 = y1; y1 = y
                output[i] = y
            }
        }
        return output
    })
    const powers: Array<number> = []
    for (let start = 0; start + block <= buffer.length; start += hop) {
        let sum = 0
        for (const data of channels) {
            let channelSum = 0
            for (let i = start; i < start + block; i++) {channelSum += data[i] * data[i]}
            sum += channelSum / block
        }
        powers.push(sum)
    }
    const lufs = (power: number) => -0.691 + 10 * Math.log10(Math.max(power, 1e-12))
    const absolute = powers.filter(power => lufs(power) > -70)
    if (absolute.length === 0) {return -70}
    const mean = absolute.reduce((a, b) => a + b, 0) / absolute.length
    const relative = absolute.filter(power => lufs(power) > lufs(mean) - 10)
    return lufs(relative.reduce((a, b) => a + b, 0) / Math.max(1, relative.length))
}

/** Brings the music to a loudness target, never letting a sample peak above the ceiling (dBFS) */
export const normalizeLoudness = (buffer: AudioBuffer, target: number = -14, ceiling: number = -1): number => {
    const loudness = measureLoudness(buffer)
    if (loudness <= -70) {return 0}
    let gain = 10 ** ((target - loudness) / 20)
    let peak = 0
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const data = buffer.getChannelData(channel)
        for (let i = 0; i < data.length; i++) {peak = Math.max(peak, Math.abs(data[i]))}
    }
    const limit = 10 ** (ceiling / 20)
    if (peak * gain > limit) {gain = limit / peak}
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const data = buffer.getChannelData(channel)
        for (let i = 0; i < data.length; i++) {data[i] *= gain}
    }
    return 20 * Math.log10(gain)
}
