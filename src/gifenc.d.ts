// gifenc (MIT, github.com/mattdesl/gifenc) is published without its type file: the parts we use
declare module "gifenc" {
    type WriteFrameOptions = { palette?: number[][], delay?: number, repeat?: number, transparent?: boolean, dispose?: number }
    type Encoder = {
        writeFrame(index: Uint8Array, width: number, height: number, options?: WriteFrameOptions): void
        finish(): void
        bytes(): Uint8Array
    }
    export function GIFEncoder(options?: { auto?: boolean, initialCapacity?: number }): Encoder
    export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number, options?: object): number[][]
    export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: number[][], format?: "rgb565" | "rgb444" | "rgba4444"): Uint8Array
}
