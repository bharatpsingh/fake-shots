import {applyPalette, GIFEncoder, quantize} from "gifenc"

/** The longest side of a GIF; larger ones get huge and many forums refuse them */
export const GifLongSide = 960

/**
 * An animated GIF with gifenc (MIT). Each frame gets its own 256-colour palette,
 * which keeps soft lens blur from banding as much as one shared palette would.
 */
export class GifWriter {
    readonly #encoder = GIFEncoder()
    readonly #scratch: CanvasRenderingContext2D
    readonly #width: number
    readonly #height: number
    readonly #fps: number
    #index = 0

    constructor(width: number, height: number, fps: number) {
        this.#width = width
        this.#height = height
        this.#fps = fps
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext("2d", {willReadFrequently: true})
        if (context === null) {throw new Error("No 2D canvas for the GIF")}
        this.#scratch = context
    }

    /** Copy the frame now, in the same task as the draw call: the WebGL buffer is not kept */
    capture(source: HTMLCanvasElement): void {
        this.#scratch.drawImage(source, 0, 0, this.#width, this.#height)
        const {data} = this.#scratch.getImageData(0, 0, this.#width, this.#height)
        const palette = quantize(data, 256)
        const index = applyPalette(data, palette)
        // GIF counts in hundredths of a second: at 30 fps the frames take 3, 4, 3 hundredths, so the clip keeps its length
        const hundredths = (frame: number) => Math.round(frame * 100 / this.#fps)
        const delay = Math.max(2, hundredths(this.#index + 1) - hundredths(this.#index)) * 10
        this.#encoder.writeFrame(index, this.#width, this.#height, {palette, delay, repeat: 0})
        this.#index++
    }

    finish(): Blob {
        this.#encoder.finish()
        return new Blob([this.#encoder.bytes() as BlobPart], {type: "image/gif"})
    }
}
