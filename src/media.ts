import {Nullable} from "@opendaw/lib-std"

// ImageDecoder (WebCodecs) is missing in older DOM typings, these are the parts that are used
type DecodedFrame = { image: VideoFrame }
type ImageDecoderLike = {
    readonly tracks: { readonly ready: Promise<void>, readonly selectedTrack: Nullable<{ readonly frameCount: number }> }
    readonly completed: Promise<void>
    decode(options: { frameIndex: number }): Promise<DecodedFrame>
    close(): void
}
type ImageDecoderClass = {
    new(init: { data: ReadableStream<Uint8Array> | BufferSource, type: string }): ImageDecoderLike
    isTypeSupported(type: string): Promise<boolean>
}

const MaxFrames = 1200
/** Decoded frames stay in memory, about 1.5 GB of them is where browsers start to drop the page */
const FrameMemory = 1.5e9
const DecodeBatch = 24
const VideoTypes = /\.(mp4|m4v|mov|webm)$/i

type Frame = Readonly<{ bitmap: ImageBitmap, end: number }>

/** Where a moving layer sits on the timeline: shifted, sped up or slowed down, trimmed, looped or held. */
export type LayerTiming = { offset: number, speed: number, trimIn: number, trimOut: number, loop: boolean, crop: Crop }
/** The part of the picture in use, as shares of its width and height: left, top, width, height */
export type Crop = readonly [number, number, number, number]
export const FullCrop: Crop = [0, 0, 1, 1]
export const DefaultTiming: Readonly<LayerTiming> = {offset: 0, speed: 1, trimIn: 0, trimOut: 0, loop: true, crop: FullCrop}

export const sanitizeCrop = (input: unknown): Crop => {
    if (!Array.isArray(input) || input.length !== 4 || !input.every(value => typeof value === "number" && Number.isFinite(value))) {return FullCrop}
    const [x, y, w, h] = input as Array<number>
    const left = Math.min(0.98, Math.max(0, x)), top = Math.min(0.98, Math.max(0, y))
    return [left, top, Math.min(1 - left, Math.max(0.02, w)), Math.min(1 - top, Math.max(0.02, h))]
}

export const sanitizeTiming = (input: unknown): LayerTiming => {
    const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>
    const number = (value: unknown, fallback: number, min: number, max: number) =>
        typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
    return {
        offset: number(record.offset, 0, -600, 600),
        speed: number(record.speed, 1, 0.1, 8),
        trimIn: number(record.trimIn, 0, 0, 3600),
        trimOut: number(record.trimOut, 0, 0, 3600),
        loop: typeof record.loop === "boolean" ? record.loop : true,
        crop: sanitizeCrop(record.crop)
    }
}

/**
 * A picture for one layer: a still image, an animated GIF or WebP, or a video.
 * Everything that moves loops on the timeline.
 */
export class Media {
    static async fromBlob(blob: Blob, name: string): Promise<Media> {
        const type = blob.type
        if (type.startsWith("video/") || (type === "" && VideoTypes.test(name))) {return Media.#video(blob, name)}
        if (type === "image/gif" || type === "image/webp") {
            const animated = await Media.#frames(blob, name, type)
            if (animated !== null) {return animated}
        }
        return Media.#image(blob, name)
    }

    static async fromUrl(url: string, name: string): Promise<Media> {
        const response = await fetch(url)
        if (!response.ok) {throw new Error(`Could not load ${url}`)}
        return Media.fromBlob(await response.blob(), name)
    }

    static async #image(blob: Blob, name: string): Promise<Media> {
        if (blob.type === "image/svg+xml" || /\.svg$/i.test(name)) {return Media.#svg(blob, name)}
        const url = URL.createObjectURL(blob)
        try {
            const image = new Image()
            image.src = url
            await image.decode()
            return new Media(name, image.naturalWidth, image.naturalHeight, 0, {kind: "image", image})
        } finally {
            URL.revokeObjectURL(url)
        }
    }

    /**
     * An SVG is drawn into a canvas at a sharp size first: as an image it may have no size of its own,
     * and the graphics card would only get it at its small default size, or not at all.
     */
    static async #svg(blob: Blob, name: string): Promise<Media> {
        const text = await blob.text()
        const root = new DOMParser().parseFromString(text, "image/svg+xml").documentElement
        if (root.nodeName.toLowerCase() !== "svg") {throw new Error("not an SVG file")}
        const length = (value: string | null) => {
            const number = parseFloat(value ?? "")
            return value !== null && !value.trim().endsWith("%") && number > 0 ? number : 0
        }
        const box = (root.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number)
        let width = length(root.getAttribute("width")), height = length(root.getAttribute("height"))
        const boxWidth = box.length === 4 && box[2] > 0 ? box[2] : 0, boxHeight = box.length === 4 && box[3] > 0 ? box[3] : 0
        if (width === 0 && height === 0) {
            width = boxWidth || 1024
            height = boxHeight || width
        } else if (width === 0) {
            width = boxWidth && boxHeight ? height * boxWidth / boxHeight : height
        } else if (height === 0) {
            height = boxWidth && boxHeight ? width * boxHeight / boxWidth : width
        }
        // sharp on a 4K render: the long side is drawn at 4096 pixels
        const scale = 4096 / Math.max(width, height)
        const pixelWidth = Math.max(1, Math.round(width * scale)), pixelHeight = Math.max(1, Math.round(height * scale))
        root.setAttribute("width", String(pixelWidth))
        root.setAttribute("height", String(pixelHeight))
        if (!root.hasAttribute("viewBox")) {root.setAttribute("viewBox", `0 0 ${width} ${height}`)}
        if (!root.hasAttribute("xmlns")) {root.setAttribute("xmlns", "http://www.w3.org/2000/svg")}
        const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], {type: "image/svg+xml"}))
        try {
            const image = new Image()
            image.src = url
            await image.decode()
            const canvas = document.createElement("canvas")
            canvas.width = pixelWidth
            canvas.height = pixelHeight
            canvas.getContext("2d")!.drawImage(image, 0, 0, pixelWidth, pixelHeight)
            return new Media(name, pixelWidth, pixelHeight, 0, {kind: "image", image: canvas})
        } finally {
            URL.revokeObjectURL(url)
        }
    }

    static async #frames(blob: Blob, name: string, type: string): Promise<Nullable<Media>> {
        const Decoder = (globalThis as unknown as { ImageDecoder?: ImageDecoderClass }).ImageDecoder
        if (Decoder === undefined || !await Decoder.isTypeSupported(type)) {return null}
        const decoder = new Decoder({data: await blob.arrayBuffer(), type})
        const frames: Array<Frame> = []
        let shortened = false
        try {
            await decoder.tracks.ready
            await decoder.completed
            const total = Math.min(MaxFrames, decoder.tracks.selectedTrack?.frameCount ?? 0)
            if (total < 2) {return null}
            const first = await decoder.decode({frameIndex: 0})
            const bytes = Math.max(1, first.image.displayWidth * first.image.displayHeight * 4)
            first.image.close()
            // a long, large animation would fill the memory, it keeps as many frames as fit
            const count = Math.max(2, Math.min(total, Math.floor(FrameMemory / bytes)))
            shortened = count < (decoder.tracks.selectedTrack?.frameCount ?? 0)
            let end = 0
            // decoded in batches, one by one waits for each frame in turn and takes many times longer
            for (let start = 0; start < count; start += DecodeBatch) {
                const indices = Array.from({length: Math.min(DecodeBatch, count - start)}, (_, offset) => start + offset)
                const decoded = await Promise.all(indices.map(frameIndex => decoder.decode({frameIndex})))
                for (const {image} of decoded) {
                    try {
                        // browsers play frames that claim no duration at 10 fps
                        const seconds = (image.duration ?? 0) / 1e6
                        end += seconds > 0.011 ? seconds : 0.1
                        frames.push({bitmap: await createImageBitmap(image), end})
                    } finally {
                        image.close()
                    }
                }
            }
        } catch (reason) {
            frames.forEach(({bitmap}) => bitmap.close())
            throw reason
        } finally {
            decoder.close()
        }
        const {width, height} = frames[0].bitmap
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        return new Media(name, width, height, frames[frames.length - 1].end, {kind: "frames", frames, canvas}, shortened)
    }

    static async #video(blob: Blob, name: string): Promise<Media> {
        const url = URL.createObjectURL(blob)
        const video = document.createElement("video")
        video.muted = true
        video.playsInline = true
        video.preload = "auto"
        video.src = url
        try {
            await new Promise<void>((resolve, reject) => {
                video.onloadeddata = () => resolve()
                video.onerror = () => reject(new Error("This video format cannot be played in this browser"))
            })
            // recordings from the browser carry no length, seeking far ahead makes the browser find it
            if (!Number.isFinite(video.duration)) {
                await new Promise<void>(resolve => {
                    const timeout = setTimeout(resolve, 5000)
                    video.ondurationchange = () => {
                        if (Number.isFinite(video.duration)) {
                            clearTimeout(timeout)
                            resolve()
                        }
                    }
                    video.currentTime = 1e7
                })
                video.ondurationchange = null
                await new Promise<void>(resolve => {
                    video.addEventListener("seeked", () => resolve(), {once: true})
                    setTimeout(resolve, 3000)
                    video.currentTime = 0
                })
            }
        } catch (reason) {
            URL.revokeObjectURL(url)
            throw reason
        }
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1
        return new Media(name, video.videoWidth, video.videoHeight, duration, {kind: "video", video, url})
    }

    readonly #source: Source
    #timing: LayerTiming = {...DefaultTiming}

    #uploaded: boolean = false
    #frameIndex: number = -1
    #fresh: boolean = false

    readonly fullWidth: number
    readonly fullHeight: number
    #cropCanvas: Nullable<HTMLCanvasElement> = null

    private constructor(readonly name: string, width: number, height: number,
                        /** seconds, zero for a still */
                        readonly duration: number, source: Source,
                        /** true when an animation was too long to keep every frame */
                        readonly shortened: boolean = false) {
        this.fullWidth = width
        this.fullHeight = height
        this.#source = source
        if (source.kind === "video") {source.video.onseeked = () => this.#fresh = true}
    }

    get isAnimated(): boolean {return this.duration > 0}
    get timing(): Readonly<LayerTiming> {return this.#timing}
    set timing(value: Readonly<LayerTiming>) {
        this.#timing = sanitizeTiming(value)
        if (this.#source.kind === "video") {this.#source.video.playbackRate = this.#timing.speed}
        this.invalidate()
    }
    /** The size in use, after the crop */
    get width(): number {return Math.max(1, Math.round(this.fullWidth * this.#timing.crop[2]))}
    get height(): number {return Math.max(1, Math.round(this.fullHeight * this.#timing.crop[3]))}
    get isCropped(): boolean {return this.#timing.crop.some((value, index) => Math.abs(value - FullCrop[index]) > 1e-4)}
    get aspect(): number {return this.width / this.height}

    /** The source cut to the crop, or the source itself when nothing is cropped */
    #cropped(source: TexImageSource): TexImageSource {
        if (!this.isCropped) {return source}
        const [x, y, w, h] = this.#timing.crop
        if (this.#cropCanvas === null) {this.#cropCanvas = document.createElement("canvas")}
        const canvas = this.#cropCanvas
        if (canvas.width !== this.width || canvas.height !== this.height) {
            canvas.width = this.width
            canvas.height = this.height
        }
        const context = canvas.getContext("2d")!
        context.drawImage(source as CanvasImageSource, x * this.fullWidth, y * this.fullHeight, w * this.fullWidth, h * this.fullHeight,
            0, 0, canvas.width, canvas.height)
        return canvas
    }

    /** The whole uncropped picture at a time, for choosing a crop */
    async fullFrameAt(time: number): Promise<TexImageSource> {return this.#frameAtRaw(time)}
    get label(): string {
        const size = `${this.width} × ${this.height}`
        return this.isAnimated ? `${this.name} · ${size} · ${this.duration.toFixed(1)} s` : `${this.name} · ${size}`
    }

    /** The picture to upload for the live view at timeline time t, or null if the uploaded one is still right. */
    frame(time: number, playing: boolean): Nullable<TexImageSource> {
        const frame = this.#frameRaw(time, playing)
        return frame === null ? null : this.#cropped(frame)
    }

    #frameRaw(time: number, playing: boolean): Nullable<TexImageSource> {
        const source = this.#source
        switch (source.kind) {
            case "image":
                if (this.#uploaded) {return null}
                this.#uploaded = true
                return source.image
            case "frames":
                return this.#drawFrame(source, this.#local(time))
            case "video": {
                const {video} = source
                const local = this.#local(time)
                if (playing && this.#running(time)) {
                    if (video.paused) {
                        video.currentTime = local
                        video.play().catch(() => {/* autoplay may be refused, scrubbing still works */})
                    } else if (Math.abs(video.currentTime - local) > 0.25) {
                        video.currentTime = local
                    }
                } else {
                    if (!video.paused) {video.pause()}
                    if (!video.seeking && Math.abs(video.currentTime - local) > 0.004) {video.currentTime = local}
                }
                if (video.seeking || video.readyState < 2) {return null}
                // a playing video has a new frame on (almost) every display frame
                if (this.#fresh || !video.paused || !this.#uploaded) {
                    this.#fresh = false
                    this.#uploaded = true
                    return video
                }
                return null
            }
        }
    }

    /** The exact picture at timeline time t, for rendering a video frame by frame. */
    async frameAt(time: number): Promise<TexImageSource> {return this.#cropped(await this.#frameAtRaw(time))}

    async #frameAtRaw(time: number): Promise<TexImageSource> {
        const source = this.#source
        switch (source.kind) {
            case "image":
                return source.image
            case "frames":
                this.#frameIndex = -1
                return this.#drawFrame(source, this.#local(time)) ?? source.canvas
            case "video": {
                const {video} = source
                video.pause()
                // a hair past the frame start, landing exactly on the boundary may show the previous frame
                const local = Math.min(this.#local(time) + 0.0005, Math.max(0, this.duration - 0.0005))
                if (Math.abs(video.currentTime - local) > 1e-6 || video.readyState < 2) {
                    await new Promise<void>(resolve => {
                        const timeout = setTimeout(resolve, 3000)
                        video.addEventListener("seeked", () => {
                            clearTimeout(timeout)
                            resolve()
                        }, {once: true})
                        video.currentTime = local
                    })
                }
                this.#uploaded = false
                return video
            }
        }
    }

    /** Forces the next call of frame() to upload, after the texture was lost or replaced. */
    invalidate(): void {
        this.#uploaded = false
        this.#frameIndex = -1
        this.#fresh = true
    }

    dispose(): void {
        const source = this.#source
        if (source.kind === "video") {
            source.video.pause()
            source.video.removeAttribute("src")
            source.video.load()
            URL.revokeObjectURL(source.url)
        } else if (source.kind === "frames") {
            source.frames.forEach(({bitmap}) => bitmap.close())
        }
    }

    /** The time inside the media for a timeline time. */
    #local(time: number): number {
        const {duration} = this
        if (duration <= 0) {return 0}
        const {offset, speed, trimIn, trimOut, loop} = this.#timing
        const start = Math.min(trimIn, duration - 0.01)
        const end = trimOut > start ? Math.min(trimOut, duration) : duration
        const length = end - start
        const x = (time - offset) * speed
        return start + (loop ? ((x % length) + length) % length : Math.min(Math.max(0, x), length - 0.001))
    }

    /** False while a layer that does not loop holds its first or last frame. */
    #running(time: number): boolean {
        if (this.#timing.loop) {return true}
        const {offset, speed, trimIn, trimOut} = this.#timing
        const end = trimOut > trimIn ? Math.min(trimOut, this.duration) : this.duration
        const x = (time - offset) * speed
        return x >= 0 && x < end - Math.min(trimIn, this.duration)
    }

    #drawFrame({frames, canvas}: FramesSource, local: number): Nullable<HTMLCanvasElement> {
        let low = 0, high = frames.length - 1
        while (low < high) {
            const middle = (low + high) >> 1
            if (frames[middle].end <= local) {low = middle + 1} else {high = middle}
        }
        if (low === this.#frameIndex) {return null}
        this.#frameIndex = low
        // drawn into a canvas, because WebGL ignores the flip-y setting for ImageBitmaps
        const context = canvas.getContext("2d")
        if (context === null) {return null}
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(frames[low].bitmap, 0, 0)
        return canvas
    }
}

type ImageSource = { kind: "image", image: HTMLImageElement | HTMLCanvasElement }
type FramesSource = { kind: "frames", frames: ReadonlyArray<Frame>, canvas: HTMLCanvasElement }
type VideoSource = { kind: "video", video: HTMLVideoElement, url: string }
type Source = ImageSource | FramesSource | VideoSource
