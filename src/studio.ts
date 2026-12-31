import {int, Notifier, Nullable, Observer, Subscription} from "@opendaw/lib-std"
import {Capture} from "@/capture"
import {Looks} from "@/looks"
import {Media} from "@/media"
import {Mp4Writer} from "@/mp4"
import {Params, sameValues} from "@/params"
import {Renderer, Slot} from "@/renderer"
import {Timeline} from "@/timeline"

export type VideoFormat = "mp4" | "png"

const ProjectType = "fake-shots-project"

type DirectoryPicker = (options?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>
type WritableHandle = FileSystemFileHandle & {
    createWritable(): Promise<{ write(data: Blob): Promise<void>, close(): Promise<void> }>
}

/** What the stage and the controls share: the look, the layers, the timeline and what is going on. */
export class Studio {
    readonly params = new Params()
    readonly timeline = new Timeline()
    readonly looks = new Looks()

    readonly #message = new Notifier<string>()
    readonly #busy = new Notifier<boolean>()
    readonly #layout = new Notifier<number>()
    readonly #layers = new Notifier<this>()
    readonly #media: Record<Slot, Nullable<Media>> = {plugin: null, background: null}

    #isBusy: boolean = false
    #isExporting: boolean = false
    #cancelled: boolean = false
    #ratio: number = 0
    #lastTick: number = 0

    constructor(readonly canvas: HTMLCanvasElement, readonly renderer: Nullable<Renderer>) {
        this.params.catchupAndSubscribe(() => renderer?.restart())
        // moving the playhead shows the animated look, edits in between stay until the next move
        this.timeline.subscribeTime(time => this.#applyTimeline(time))
        this.timeline.subscribeChanges(() => {
            if (!this.timeline.playing) {this.#applyTimeline(this.timeline.time)}
        })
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

    /** True if the look differs from what the keyframes say at the playhead, so "Set key" would change something. */
    get hasUnkeyedChanges(): boolean {
        const values = this.timeline.valuesAt(this.timeline.time)
        return values !== null && !sameValues(values, this.params.values)
    }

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

    togglePlay(): void {
        const {timeline} = this
        if (!timeline.playing && timeline.time >= timeline.duration - 1e-6) {timeline.time = 0}
        timeline.playing = !timeline.playing
        this.#lastTick = performance.now()
    }

    setKey(): void {
        const {timeline} = this
        timeline.setKey(timeline.time, this.params.values)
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
            this.showMessage("")
            if (slot === "background" && this.params.values.fill) {
                this.params.update({fill: false})
                this.showMessage("“Always fill the frame” is off now, so the background shows around the picture.")
            }
            if (media.isAnimated && this.timeline.keys.length === 0 && media.duration > this.timeline.duration) {
                this.timeline.duration = Math.ceil(media.duration * 10) / 10
            }
            this.#layers.notify(this)
        } catch (reason) {
            console.warn(reason)
            this.showMessage(reason instanceof Error && reason.message.includes("format")
                ? reason.message : "That file could not be loaded.")
        }
    }

    #tick(renderer: Renderer): void {
        const {timeline} = this
        const now = performance.now()
        if (timeline.playing) {
            const next = timeline.time + Math.min(0.1, (now - this.#lastTick) / 1000)
            timeline.time = next >= timeline.duration ? next % timeline.duration : next
        }
        this.#lastTick = now
        for (const slot of ["plugin", "background"] as const) {
            const media = this.#media[slot]
            if (media === null) {continue}
            const source = media.frame(timeline.time, timeline.playing)
            if (source !== null) {renderer.setSource(slot, source, media.width, media.height)}
        }
    }

    #applyTimeline(time: number): void {
        const values = this.timeline.valuesAt(time)
        if (values !== null && !sameValues(values, this.params.values)) {this.params.update(values)}
    }

    // --- looks and projects

    projectFile(): Blob {
        return new Blob([JSON.stringify({
            type: ProjectType, version: 1, values: this.params.values, timeline: this.timeline.toJSON()
        }, null, 2)], {type: "application/json"})
    }

    async openProject(file: File | undefined): Promise<void> {
        if (file === undefined || this.#isBusy) {return}
        try {
            const data = JSON.parse(await file.text())
            if (data?.type !== ProjectType) {throw new Error("not a project")}
            this.timeline.playing = false
            this.timeline.load(data.timeline)
            if (this.timeline.keys.length === 0) {this.params.update(data.values)}
            this.showMessage("Project opened. Pictures and videos are not part of it, add them again if needed.")
        } catch (reason) {
            console.warn(reason)
            this.showMessage("That is not a Fake Shots project file.")
        }
    }

    // --- output

    async savePng(longSide: int): Promise<void> {
        const renderer = this.renderer
        if (renderer === null || !renderer.hasImage || this.#isBusy) {return}
        this.timeline.playing = false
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

    /** Renders the timeline frame by frame, as an H.264 MP4 or as numbered PNG files in a folder. */
    async exportVideo(longSide: int, format: VideoFormat, passes: int): Promise<void> {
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
        const {timeline} = this
        timeline.playing = false
        const restoreTime = timeline.time
        this.#cancelled = false
        this.#isExporting = true
        this.#setBusy(true)
        const started = performance.now()
        let encoder: Nullable<VideoEncoder> = null
        try {
            const [width, height] = this.#resizeForOutput(renderer, longSide, true)
            const {fps, frameCount} = timeline
            let writer: Nullable<Mp4Writer> = null
            let failure: Nullable<Error> = null
            if (format === "mp4") {
                const config = await Studio.#encoderConfig(width, height, fps)
                if (config === null) {
                    this.showMessage("This browser cannot encode H.264 video at this size. Try Chrome or Edge, a smaller size, or a PNG sequence.")
                    return
                }
                const mp4 = writer = new Mp4Writer(width, height, fps)
                encoder = new VideoEncoder({
                    output: (chunk, metadata) => mp4.add(chunk, metadata),
                    error: error => failure = error
                })
                encoder.configure(config)
            }
            for (let index = 0; index < frameCount && !this.#cancelled; index++) {
                const time = index / fps
                const values = timeline.valuesAt(time) ?? this.params.values
                for (const slot of ["plugin", "background"] as const) {
                    const media = this.#media[slot]
                    if (media !== null) {renderer.setSource(slot, await media.frameAt(time), media.width, media.height)}
                }
                renderer.restart()
                let png: Nullable<Promise<Nullable<Blob>>> = null
                for (let pass = 1; pass <= passes; pass++) {
                    renderer.render(values, index + 1)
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
                Studio.download(writer.finish(), "fake-shot.mp4")
            }
            this.showMessage(`Exported ${frameCount} frames in ${Studio.#clock(Math.round((performance.now() - started) / 1000))}.`)
        } catch (reason) {
            console.warn(reason)
            this.showMessage(`The export failed${reason instanceof Error ? `: ${reason.message}` : "."}`)
        } finally {
            if (encoder !== null && encoder.state !== "closed") {encoder.close()}
            this.#isExporting = false
            this.#setBusy(false)
            for (const media of Object.values(this.#media)) {media?.invalidate()}
            timeline.time = restoreTime
            this.#applyTimeline(restoreTime)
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
        // High profile, from level 5.2 down, the encoder rejects levels too small for the size
        for (const codec of ["avc1.640034", "avc1.640033", "avc1.640032", "avc1.64002A", "avc1.640028", "avc1.4D0034", "avc1.42E034"]) {
            const config: VideoEncoderConfig = {
                codec, width, height, bitrate, framerate: fps, avc: {format: "avc"}, latencyMode: "quality"
            }
            try {
                const {supported} = await VideoEncoder.isConfigSupported(config)
                if (supported === true) {return config}
            } catch (_) {/* try the next one */}
        }
        return null
    }

    static #clock(seconds: number): string {
        return seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`
    }

    #setBusy(value: boolean): void {
        this.#isBusy = value
        this.#busy.notify(value)
    }
}
