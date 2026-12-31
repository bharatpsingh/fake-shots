import {clamp, int, Notifier, Nullable, Observer, Subscription} from "@opendaw/lib-std"
import {Animation, Preset} from "@/animation"
import {AudioSettings, AudioTrack, DefaultAudio, sanitizeAudio, toWav} from "@/audio"
import {Capture} from "@/capture"
import {History} from "@/history"
import {Looks} from "@/looks"
import {DefaultTiming, LayerTiming, Media, sanitizeTiming} from "@/media"
import {AudioTrackConfig, Mp4Writer} from "@/mp4"
import {WebmWriter} from "@/webm"
import {NumberKey, NumberKeys, Params, Values} from "@/params"
import {Renderer, Slot} from "@/renderer"

export type VideoFormat = "mp4" | "webm" | "png"

/** One-click camera moves, written as keys from the playhead to the end of the play range. */
export type Motion = "pushIn" | "pullOut" | "orbit" | "rackFocus" | "parallax" | "lightSweep" | "tiltReveal"
export const Motions: ReadonlyArray<readonly [Motion, string]> = [
    ["pushIn", "Push in"], ["pullOut", "Pull out"], ["orbit", "Orbit"], ["rackFocus", "Rack focus"],
    ["parallax", "Parallax slide"], ["lightSweep", "Light sweep"], ["tiltReveal", "Tilt reveal"]
]

const ProjectType = "fake-shots-project"

type DirectoryPicker = (options?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>
type WritableHandle = FileSystemFileHandle & {
    createWritable(): Promise<{ write(data: Blob): Promise<void>, close(): Promise<void> }>
}

/** What the stage and the controls share: the look, the layers, the timeline and what is going on. */
export class Studio {
    readonly params = new Params()
    readonly animation = new Animation()
    readonly looks = new Looks()
    readonly history: History

    readonly #message = new Notifier<string>()
    readonly #busy = new Notifier<boolean>()
    readonly #layout = new Notifier<number>()
    readonly #layers = new Notifier<this>()
    readonly #media: Record<Slot, Nullable<Media>> = {plugin: null, background: null}
    readonly #timing: Record<Slot, LayerTiming> = {plugin: {...DefaultTiming}, background: {...DefaultTiming}}
    readonly #state = new Notifier<this>()
    #audio: Nullable<AudioTrack> = null
    #audioSettings: AudioSettings = {...DefaultAudio}
    #audioContext: Nullable<AudioContext> = null
    #audioSource: Nullable<AudioBufferSourceNode> = null

    #isBusy: boolean = false
    #isExporting: boolean = false
    #cancelled: boolean = false
    #ratio: number = 0
    #lastTick: number = 0
    #speed: number = 0
    #loop: boolean = true
    #autoKey: boolean = false
    #applying: boolean = false
    #previous: Values

    constructor(readonly canvas: HTMLCanvasElement, readonly renderer: Nullable<Renderer>) {
        this.#previous = {...this.params.values}
        this.history = new History(
            () => JSON.stringify({
                values: this.params.values, animation: this.animation.toJSON(), timing: this.#timing, audio: this.#audioSettings
            }),
            snapshot => this.#restore(JSON.parse(snapshot)))
        this.params.catchupAndSubscribe(() => renderer?.restart())
        this.params.subscribe(values => this.#onParams(values))
        // moving the playhead shows the animated look, edits in between stay until the next move
        this.animation.subscribeTime(time => this.#apply(time))
        this.animation.subscribeChanges(() => {
            if (!this.playing) {this.#apply(this.animation.time)}
            this.history.touch()
            this.#state.notify(this)
        })
    }

    // --- playback

    get playing(): boolean {return this.#speed !== 0}
    /** Playback speed, negative plays backwards, zero is stopped. */
    get speed(): number {return this.#speed}
    get loop(): boolean {return this.#loop}
    set loop(value: boolean) {
        this.#loop = value
        this.#state.notify(this)
    }
    get autoKey(): boolean {return this.#autoKey}
    set autoKey(value: boolean) {
        this.#autoKey = value
        this.#state.notify(this)
    }

    subscribeState(observer: Observer<this>): Subscription {return this.#state.subscribe(observer)}

    setSpeed(speed: number): void {
        const {animation} = this
        if (speed > 0 && animation.time >= animation.end - 1e-6) {animation.time = animation.start}
        if (speed < 0 && animation.time <= animation.start + 1e-6) {animation.time = animation.end}
        this.#speed = speed
        this.#lastTick = performance.now()
        if (speed === 0) {this.#apply(animation.time)}
        // the music plays along at normal speed only, shuttling is silent
        if (speed === 1) {this.#startAudio()} else {this.#stopAudio()}
        this.#state.notify(this)
    }

    togglePlay(): void {this.setSpeed(this.playing ? 0 : 1)}

    /** J/K/L: each press of J or L doubles the speed in its direction, K stops. */
    shuttle(direction: -1 | 0 | 1): void {
        if (direction === 0) {return this.setSpeed(0)}
        const speed = this.#speed
        this.setSpeed(Math.sign(speed) === direction ? clamp(speed * 2, -8, 8) : direction)
    }

    // --- keys

    /** Keys every number of the look at the playhead. */
    keyAll(): void {
        const values = this.params.values
        this.animation.setKeys(NumberKeys.map(key => [key, values[key]] as const), this.animation.time)
    }

    /** Keys the given numbers, or removes their keys if they all have one at the playhead. */
    toggleKeys(channels: ReadonlyArray<NumberKey>): void {
        const {animation, params} = this
        const time = animation.time
        const existing = channels.map(channel => animation.keyAt(channel, time))
        if (existing.every(key => key !== null)) {
            animation.removeKeys(new Set(existing.map(key => key!.id)))
        } else {
            animation.setKeys(channels.map(channel => [channel, params.values[channel]] as const), time)
        }
    }

    /** True if a number differs from what its keys say at the playhead, so keying it would change something. */
    isChanged(channel: NumberKey): boolean {
        const value = this.animation.valueAt(channel, this.animation.time)
        return value !== null && Math.abs(value - this.params.values[channel]) > 1e-6
    }

    get hasUnkeyedChanges(): boolean {return this.animation.animatedKeys.some(channel => this.isChanged(channel))}

    applyMotion(motion: Motion): void {
        const {animation, params} = this
        const values = params.values
        let from = animation.snap(animation.time)
        const to = animation.end
        if (to - from < 0.5) {from = animation.start}
        const moves: Array<readonly [NumberKey, number, number]> = []
        const angle = (value: number) => clamp(value, -65, 65)
        switch (motion) {
            case "pushIn":
                moves.push(["zoom", values.zoom, clamp(values.zoom * 1.5, 0.8, 6)])
                break
            case "pullOut":
                moves.push(["zoom", clamp(values.zoom * 1.5, 0.8, 6), values.zoom])
                break
            case "orbit":
                moves.push(["yaw", angle(values.yaw - 18), angle(values.yaw + 18)])
                break
            case "rackFocus": {
                const target = values.fx < 0.5 ? values.fx + 0.4 : values.fx - 0.4
                moves.push(["fx", values.fx, target], ["fy", values.fy, values.fy])
                break
            }
            case "parallax":
                moves.push(["x", values.x - 0.08, values.x + 0.08], ["yaw", angle(values.yaw - 6), angle(values.yaw + 6)])
                if (values.bgPar < 0.6) {params.update({bgPar: 0.6})}
                break
            case "lightSweep":
                moves.push(["lx", -0.1, 1.1])
                break
            case "tiltReveal":
                moves.push(["pitch", angle(values.pitch - 18), values.pitch], ["zoom", values.zoom * 0.85, values.zoom])
                break
        }
        animation.setKeys(moves.map(([channel, start]) => [channel, start] as const), from)
        animation.setKeys(moves.map(([channel, , end]) => [channel, end] as const), to)
        const preset: Preset = motion === "rackFocus" ? "cubic" : motion === "lightSweep" || motion === "orbit" ? "sine" : "easeInOut"
        const ids = new Set(moves.map(([channel]) => animation.keyAt(channel, from)?.id ?? -1))
        animation.applyPreset(ids, preset)
        animation.time = from
        this.showMessage(`${Motions.find(([kind]) => kind === motion)?.[1]} keyed from ${from.toFixed(2)} s to ${to.toFixed(2)} s.`)
    }

    undo(): void {
        if (!this.history.undo()) {this.showMessage("Nothing to undo.")}
    }

    redo(): void {
        if (!this.history.redo()) {this.showMessage("Nothing to redo.")}
    }

    // --- audio

    get audio(): Nullable<AudioTrack> {return this.#audio}
    get audioSettings(): Readonly<AudioSettings> {return this.#audioSettings}

    async loadAudio(file: File | undefined): Promise<void> {
        if (file === undefined || this.#isBusy) {return}
        try {
            this.showMessage("Loading audio")
            this.#audio = await AudioTrack.fromFile(file, this.#context())
            this.showMessage("")
            this.#layers.notify(this)
            this.#state.notify(this)
            if (this.playing) {this.#startAudio()}
        } catch (reason) {
            console.warn(reason)
            this.showMessage("That audio file could not be loaded. Try MP3, WAV, M4A or OGG.")
        }
    }

    removeAudio(): void {
        this.#stopAudio()
        this.#audio = null
        this.#layers.notify(this)
        this.#state.notify(this)
    }

    setAudio(settings: Partial<AudioSettings>): void {
        this.#audioSettings = sanitizeAudio({...this.#audioSettings, ...settings})
        if (this.playing) {this.#startAudio()}
        this.history.touch()
        this.#layers.notify(this)
        this.#state.notify(this)
    }

    #context(): AudioContext {
        if (this.#audioContext === null) {this.#audioContext = new AudioContext()}
        return this.#audioContext
    }

    #startAudio(): void {
        this.#stopAudio()
        const track = this.#audio
        if (track === null || this.#audioSettings.muted || this.#speed !== 1) {return}
        const context = this.#context()
        context.resume().catch(() => {/* resumes on the next click */})
        const {animation} = this
        this.#audioSource = track.schedule(context, this.#audioSettings, animation.time, context.currentTime + 0.02,
            {start: animation.start, end: animation.end})
    }

    #stopAudio(): void {
        try {this.#audioSource?.stop()} catch (_) {/* not started yet */}
        this.#audioSource?.disconnect()
        this.#audioSource = null
    }

    // --- layer timing

    timing(slot: Slot): Readonly<LayerTiming> {return this.#timing[slot]}

    setTiming(slot: Slot, timing: Partial<LayerTiming>): void {
        this.#timing[slot] = sanitizeTiming({...this.#timing[slot], ...timing})
        const media = this.#media[slot]
        if (media !== null) {media.timing = this.#timing[slot]}
        this.renderer?.restart()
        this.history.touch()
        this.#layers.notify(this)
    }

    get isBusy(): boolean {return this.#isBusy}
    get isExporting(): boolean {return this.#isExporting}
    /** Aspect ratio of the picture, zero fills the window */
    get ratio(): number {return this.#ratio}
    set ratio(value: number) {
        this.#ratio = value
        this.#layout.notify(value)
    }

    media(slot: Slot): Nullable<Media> {return this.#media[slot]}

    subscribeMessage(observer: Observer<string>): Subscription {return this.#message.subscribe(observer)}
    subscribeBusy(observer: Observer<boolean>): Subscription {return this.#busy.subscribe(observer)}
    subscribeLayout(observer: Observer<number>): Subscription {return this.#layout.subscribe(observer)}
    subscribeLayers(observer: Observer<this>): Subscription {return this.#layers.subscribe(observer)}

    showMessage(message: string): void {this.#message.notify(message)}

    renderFrame(): void {
        const renderer = this.renderer
        if (renderer === null || this.#isBusy) {return}
        this.#tick(renderer)
        if (!renderer.hasImage || renderer.isComplete) {return}
        renderer.render(this.params.values)
    }

    // --- layers

    async loadUrl(slot: Slot, url: string, name: string): Promise<void> {
        await this.#load(slot, () => Media.fromUrl(url, name))
    }

    async loadFile(slot: Slot, file: File | undefined): Promise<void> {
        if (file === undefined || this.#isBusy) {return}
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/") && !/\.(mp4|m4v|mov|webm)$/i.test(file.name)) {
            this.showMessage("Use an image (PNG, JPG, WebP, GIF) or a video (MP4, WebM).")
            return
        }
        await this.#load(slot, () => Media.fromBlob(file, file.name))
    }

    removeBackground(): void {
        this.#media.background?.dispose()
        this.#media.background = null
        this.renderer?.clearBackground()
        this.#layers.notify(this)
    }

    async captureScreen(): Promise<void> {
        if (this.renderer === null || this.#isBusy) {return}
        this.#setBusy(true)
        this.showMessage("Choose a window to capture")
        let blob: Nullable<Blob> = null
        try {
            blob = await Capture.still()
            this.showMessage("")
        } catch (reason) {
            console.warn(reason)
            this.showMessage("The capture failed. Check that your browser may record the screen in the system settings.")
        } finally {
            this.#setBusy(false)
            this.#layout.notify(this.#ratio)
        }
        const captured = blob
        if (captured !== null) {await this.#load("plugin", () => Media.fromBlob(captured, "Capture"))}
    }

    async #load(slot: Slot, create: () => Promise<Media>): Promise<void> {
        if (this.renderer === null) {return}
        try {
            this.showMessage("Loading")
            const media = await create()
            this.#media[slot]?.dispose()
            this.#media[slot] = media
            media.timing = this.#timing[slot]
            this.showMessage("")
            if (slot === "background" && this.params.values.fill) {
                this.params.update({fill: false})
                this.showMessage("“Always fill the frame” is off now, so the background shows around the picture.")
            }
            if (media.isAnimated && this.animation.isEmpty && media.duration > this.animation.duration) {
                this.animation.duration = Math.ceil(media.duration * 10) / 10
            }
            this.#layers.notify(this)
        } catch (reason) {
            console.warn(reason)
            this.showMessage(reason instanceof Error && reason.message.includes("format")
                ? reason.message : "That file could not be loaded.")
        }
    }

    #tick(renderer: Renderer): void {
        const {animation} = this
        const now = performance.now()
        if (this.playing) {
            const {start, end} = animation
            let next = animation.time + Math.min(0.1, (now - this.#lastTick) / 1000) * this.#speed
            if (next > end || next < start) {
                if (this.#loop) {
                    const length = end - start
                    next = start + ((next - start) % length + length) % length
                    animation.time = next
                    this.#startAudio()
                } else {
                    next = clamp(next, start, end)
                    this.setSpeed(0)
                }
            }
            animation.time = next
        }
        this.#lastTick = now
        for (const slot of ["plugin", "background"] as const) {
            const media = this.#media[slot]
            if (media === null) {continue}
            const source = media.frame(animation.time, this.#speed === 1)
            if (source !== null) {renderer.setSource(slot, source, media.width, media.height)}
        }
    }

    /** Shows the animated numbers at a time. */
    #apply(time: number): void {
        const {animation, params} = this
        if (animation.isEmpty) {return}
        const update: Partial<Values> = {}
        let changed = false
        for (const channel of animation.animatedKeys) {
            const value = animation.valueAt(channel, time)
            if (value !== null && Math.abs(value - params.values[channel]) > 1e-9) {
                update[channel] = value
                changed = true
            }
        }
        if (!changed) {return}
        this.#applying = true
        try {
            params.update(update)
        } finally {
            this.#applying = false
        }
    }

    /** Changes made by hand: auto-key writes them as keys, and they become a step for undo. */
    #onParams(values: Readonly<Values>): void {
        const previous = this.#previous
        this.#previous = {...values}
        if (this.#applying) {return}
        const changed = NumberKeys.filter(key => Math.abs(values[key] - previous[key]) > 1e-9)
        if (this.#autoKey && changed.length > 0) {
            this.animation.setKeys(changed.map(key => [key, values[key]] as const), this.animation.time)
        }
        this.history.touch()
        this.#state.notify(this)
    }

    #restore(snapshot: { values: unknown, animation: unknown, timing?: unknown, audio?: unknown }): void {
        this.#applying = true
        try {
            const timing = (snapshot.timing ?? {}) as Record<string, unknown>
            for (const slot of ["plugin", "background"] as const) {
                this.#timing[slot] = sanitizeTiming(timing[slot])
                const media = this.#media[slot]
                if (media !== null) {media.timing = this.#timing[slot]}
            }
            this.#audioSettings = sanitizeAudio(snapshot.audio)
            this.params.update(snapshot.values as Partial<Values>)
            this.animation.load(snapshot.animation)
        } finally {
            this.#applying = false
        }
        this.#apply(this.animation.time)
        this.#layers.notify(this)
    }

    // --- looks and projects

    projectFile(): Blob {
        return new Blob([JSON.stringify({
            type: ProjectType, version: 2, values: this.params.values, animation: this.animation.toJSON(),
            timing: this.#timing, audio: this.#audioSettings
        }, null, 2)], {type: "application/json"})
    }

    async openProject(file: File | undefined): Promise<void> {
        if (file === undefined || this.#isBusy) {return}
        try {
            const data = JSON.parse(await file.text())
            if (data?.type !== ProjectType) {throw new Error("not a project")}
            this.setSpeed(0)
            this.#restore({values: data.values, animation: data.animation ?? data.timeline, timing: data.timing, audio: data.audio})
            this.history.commit()
            this.showMessage("Project opened. Pictures, videos and audio are not part of it, add them again if needed.")
        } catch (reason) {
            console.warn(reason)
            this.showMessage("That is not a Fake Shots project file.")
        }
    }

    // --- output

    async savePng(longSide: int): Promise<void> {
        const renderer = this.renderer
        if (renderer === null || !renderer.hasImage || this.#isBusy) {return}
        this.setSpeed(0)
        this.#setBusy(true)
        try {
            this.#resizeForOutput(renderer, longSide, false)
            renderer.restart()
            let blob: Nullable<Blob> = null
            for (let pass = 1; pass <= Renderer.Passes; pass++) {
                renderer.render(this.params.values)
                if (pass === Renderer.Passes) {
                    // must be requested in the same task as the draw call, the drawing buffer is not preserved
                    blob = await new Promise<Nullable<Blob>>(resolve => this.canvas.toBlob(resolve, "image/png"))
                } else if (pass % 4 === 0) {
                    this.showMessage(`Rendering ${Math.round(pass / Renderer.Passes * 100)}%`)
                    await new Promise(resolve => setTimeout(resolve))
                }
            }
            if (blob === null) {throw new Error("The canvas is too large")}
            Studio.download(blob, "fake-shot.png")
            this.showMessage("")
        } catch (reason) {
            console.warn(reason)
            this.showMessage("The PNG was not saved.")
        } finally {
            this.#setBusy(false)
            this.#layout.notify(this.#ratio)
        }
    }

    cancelExport(): void {this.#cancelled = true}

    /**
     * Renders the play range frame by frame, as an H.264 MP4 or as numbered PNG files in a folder.
     * The lens passes of a frame spread over the shutter time, which blurs what moves, like a film camera.
     */
    async exportVideo(longSide: int, format: VideoFormat, passes: int, shutter: number = 0): Promise<void> {
        const renderer = this.renderer
        if (renderer === null || !renderer.hasImage || this.#isBusy) {return}
        let folder: Nullable<FileSystemDirectoryHandle> = null
        if (format === "png") {
            // the folder must be asked for first, while the click still counts as a user gesture
            const picker = (window as unknown as { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker
            if (picker === undefined) {
                this.showMessage("Saving a PNG sequence needs Chrome or Edge on a desktop.")
                return
            }
            try {
                folder = await picker({mode: "readwrite"})
            } catch (_) {
                return
            }
        }
        const {animation} = this
        this.setSpeed(0)
        const restoreTime = animation.time
        this.#cancelled = false
        this.#isExporting = true
        this.#setBusy(true)
        const started = performance.now()
        let encoder: Nullable<VideoEncoder> = null
        try {
            const [width, height] = this.#resizeForOutput(renderer, longSide, true)
            const {fps, frameCount, start} = animation
            let writer: Nullable<Mp4Writer | WebmWriter> = null
            let failure: Nullable<Error> = null
            // the music of exactly the rendered frames
            const track = this.#audioSettings.muted ? null : this.#audio
            const sound = track === null ? null : await track.render(this.#audioSettings, start, start + frameCount / fps, 48000)
            if (sound !== null && folder !== null) {
                const handle = await folder.getFileHandle("fake-shot-audio.wav", {create: true}) as WritableHandle
                const writable = await handle.createWritable()
                await writable.write(toWav(sound))
                await writable.close()
            }
            let extension = "mp4"
            let note = ""
            if (format !== "png") {
                // H.264 in MP4 opens everywhere, WebM with VP9 is the fallback that every Chromium browser can encode
                let config = format === "mp4" ? await Studio.#encoderConfig(width, height, fps) : null
                let container: "mp4" | "webm" = "mp4"
                if (config === null) {
                    config = await Studio.#webmConfig(width, height, fps)
                    container = "webm"
                    if (format === "mp4" && config !== null) {
                        note = " This browser cannot encode H.264, so it is a WebM video (VP9). For Premiere or Final Cut use Chrome or Edge, or a PNG sequence."
                    }
                }
                if (config === null) {
                    this.showMessage("This browser cannot encode video at this size. Try a smaller size, Chrome or Edge, or a PNG sequence.")
                    return
                }
                const audioConfig: Nullable<AudioTrackConfig> = sound === null ? null
                    : container === "mp4" ? await Studio.#audioConfig() : await Studio.#opusConfig()
                if (sound !== null && audioConfig === null) {
                    Studio.download(toWav(sound), "fake-shot-audio.wav")
                    note += " This browser cannot encode audio, the music is saved as a separate WAV file."
                }
                const target = writer = container === "mp4"
                    ? new Mp4Writer(width, height, fps, audioConfig)
                    : new WebmWriter(width, height, fps, config.codec.startsWith("vp8") ? "V_VP8" : "V_VP9",
                        audioConfig === null ? null : {sampleRate: audioConfig.sampleRate, channels: audioConfig.channels})
                extension = container
                if (sound !== null && audioConfig !== null) {
                    this.showMessage("Encoding the audio")
                    await Studio.#encodeAudio(sound, target, audioConfig)
                }
                encoder = new VideoEncoder({
                    output: (chunk, metadata) => target.add(chunk, metadata),
                    error: error => failure = error
                })
                encoder.configure(config)
            }
            for (let index = 0; index < frameCount && !this.#cancelled; index++) {
                const time = start + index / fps
                const base = this.params.values
                for (const slot of ["plugin", "background"] as const) {
                    const media = this.#media[slot]
                    if (media !== null) {renderer.setSource(slot, await media.frameAt(time), media.width, media.height)}
                }
                renderer.restart()
                let png: Nullable<Promise<Nullable<Blob>>> = null
                for (let pass = 1; pass <= passes; pass++) {
                    // centred on the frame, half of a 180° shutter before and after it
                    const offset = ((pass - 0.5) / passes - 0.5) * shutter / 360 / fps
                    renderer.render(animation.valuesAt(base, time + offset), index + 1)
                    if (pass === passes) {
                        // captured in the same task as the draw call, the drawing buffer is not preserved
                        if (encoder !== null) {
                            const frame = new VideoFrame(this.canvas, {
                                timestamp: Math.round(index * 1e6 / fps), duration: Math.round(1e6 / fps)
                            })
                            encoder.encode(frame, {keyFrame: index % (fps * 2) === 0})
                            frame.close()
                        } else {
                            png = new Promise<Nullable<Blob>>(resolve => this.canvas.toBlob(resolve, "image/png"))
                        }
                    } else if (pass % 6 === 0) {
                        await new Promise(resolve => setTimeout(resolve))
                    }
                }
                if (png !== null && folder !== null) {
                    const blob = await png
                    if (blob === null) {throw new Error("The canvas is too large")}
                    const handle = await folder.getFileHandle(
                        `fake-shot-${String(index).padStart(5, "0")}.png`, {create: true}) as WritableHandle
                    const writable = await handle.createWritable()
                    await writable.write(blob)
                    await writable.close()
                }
                while (encoder !== null && encoder.encodeQueueSize > 2) {
                    await new Promise(resolve => setTimeout(resolve, 5))
                }
                if (failure !== null) {throw failure}
                const elapsed = (performance.now() - started) / 1000
                const left = Math.round(elapsed / (index + 1) * (frameCount - index - 1))
                this.showMessage(`Exporting frame ${index + 1} of ${frameCount} · about ${Studio.#clock(left)} left`)
            }
            if (this.#cancelled) {
                this.showMessage("Export cancelled.")
                return
            }
            if (encoder !== null && writer !== null) {
                this.showMessage("Finishing the video")
                await encoder.flush()
                if (failure !== null) {throw failure}
                Studio.download(writer.finish(), `fake-shot.${extension}`)
            }
            this.showMessage(`Exported ${frameCount} frames in ${Studio.#clock(Math.round((performance.now() - started) / 1000))}.${note}`)
        } catch (reason) {
            console.warn(reason)
            this.showMessage(`The export failed${reason instanceof Error ? `: ${reason.message}` : "."}`)
        } finally {
            if (encoder !== null && encoder.state !== "closed") {encoder.close()}
            this.#isExporting = false
            this.#setBusy(false)
            for (const media of Object.values(this.#media)) {media?.invalidate()}
            animation.time = restoreTime
            this.#apply(restoreTime)
            this.#layout.notify(this.#ratio)
        }
    }

    static download(blob: Blob, name: string): void {
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement("a")
        anchor.href = url
        anchor.download = name
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
    }

    /** Sizes the canvas for output with the current picture ratio, H.264 needs even sides. */
    #resizeForOutput(renderer: Renderer, longSide: int, even: boolean): [int, int] {
        const ratio = renderer.width / renderer.height
        const round = (value: number) => even ? Math.max(2, Math.round(value / 2) * 2) : Math.round(value)
        const width = ratio >= 1 ? longSide : round(longSide * ratio)
        const height = ratio >= 1 ? round(longSide / ratio) : longSide
        renderer.resize(width, height)
        return [width, height]
    }

    static async #encoderConfig(width: int, height: int, fps: int): Promise<Nullable<VideoEncoderConfig>> {
        if (typeof VideoEncoder === "undefined") {return null}
        // about 0.15 bits per pixel, generous for grain and soft gradients
        const bitrate = Math.round(Math.min(80e6, Math.max(8e6, width * height * fps * 0.15)))
        // High, Main and Baseline profile, from level 5.2 down, on the graphics card first and then in software
        const codecs = ["avc1.640034", "avc1.640033", "avc1.640032", "avc1.64002A", "avc1.640028",
            "avc1.4D0034", "avc1.4D0033", "avc1.4D002A", "avc1.42E034", "avc1.42E033", "avc1.42E02A", "avc1.42001F"]
        for (const hardwareAcceleration of ["no-preference", "prefer-hardware", "prefer-software"] as const) {
            for (const codec of codecs) {
                const config: VideoEncoderConfig = {
                    codec, width, height, bitrate, framerate: fps, avc: {format: "avc"}, latencyMode: "quality", hardwareAcceleration
                }
                try {
                    const {supported} = await VideoEncoder.isConfigSupported(config)
                    if (supported === true) {return config}
                } catch (_) {/* try the next one */}
            }
        }
        return null
    }

    static async #webmConfig(width: int, height: int, fps: int): Promise<Nullable<VideoEncoderConfig>> {
        if (typeof VideoEncoder === "undefined") {return null}
        const bitrate = Math.round(Math.min(80e6, Math.max(8e6, width * height * fps * 0.12)))
        for (const codec of ["vp09.00.51.08", "vp09.00.41.08", "vp09.00.31.08", "vp8"]) {
            const config: VideoEncoderConfig = {codec, width, height, bitrate, framerate: fps, latencyMode: "quality"}
            try {
                const {supported} = await VideoEncoder.isConfigSupported(config)
                if (supported === true) {return config}
            } catch (_) {/* try the next one */}
        }
        return null
    }

    static async #opusConfig(): Promise<Nullable<AudioTrackConfig>> {
        if (typeof AudioEncoder === "undefined") {return null}
        try {
            const {supported} = await AudioEncoder.isConfigSupported({codec: "opus", sampleRate: 48000, numberOfChannels: 2, bitrate: 160000})
            return supported === true ? {codec: "opus", sampleRate: 48000, channels: 2, bitrate: 160000} : null
        } catch (_) {
            return null
        }
    }

    /** AAC where the browser can, which every editor and player reads, else Opus. */
    static async #audioConfig(): Promise<Nullable<AudioTrackConfig>> {
        if (typeof AudioEncoder === "undefined") {return null}
        for (const [codec, name, bitrate] of [["aac", "mp4a.40.2", 192000], ["opus", "opus", 160000]] as const) {
            try {
                const {supported} = await AudioEncoder.isConfigSupported({codec: name, sampleRate: 48000, numberOfChannels: 2, bitrate})
                if (supported === true) {return {codec, sampleRate: 48000, channels: 2, bitrate}}
            } catch (_) {/* try the next one */}
        }
        return null
    }

    static async #encodeAudio(sound: AudioBuffer, writer: Mp4Writer | WebmWriter, config: AudioTrackConfig): Promise<void> {
        let failure: Nullable<Error> = null
        const encoder = new AudioEncoder({output: (chunk, metadata) => writer.addAudio(chunk, metadata), error: error => failure = error})
        encoder.configure({
            codec: config.codec === "aac" ? "mp4a.40.2" : "opus",
            sampleRate: config.sampleRate, numberOfChannels: config.channels, bitrate: config.bitrate,
            ...(config.codec === "aac" ? {aac: {format: "aac"}} : {})
        } as AudioEncoderConfig)
        const channels = Array.from({length: config.channels}, (_, channel) =>
            sound.getChannelData(Math.min(channel, sound.numberOfChannels - 1)))
        const block = 4800
        for (let position = 0; position < sound.length; position += block) {
            const frames = Math.min(block, sound.length - position)
            const data = new Float32Array(frames * config.channels)
            channels.forEach((samples, channel) => data.set(samples.subarray(position, position + frames), channel * frames))
            const audioData = new AudioData({
                format: "f32-planar", sampleRate: config.sampleRate, numberOfFrames: frames,
                numberOfChannels: config.channels, timestamp: Math.round(position * 1e6 / config.sampleRate), data
            })
            encoder.encode(audioData)
            audioData.close()
        }
        await encoder.flush()
        encoder.close()
        if (failure !== null) {throw failure}
    }

    static #clock(seconds: number): string {
        return seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`
    }

    #setBusy(value: boolean): void {
        this.#isBusy = value
        this.#busy.notify(value)
    }
}
