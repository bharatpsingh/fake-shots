/**
 * An unbranded device around the picture: the screenshot becomes the screen of a display or a laptop.
 * Proportions follow real hardware: thin glass bezels, a metal edge, square corners for this build.
 */
export type DeviceFrame = "none" | "display" | "laptop"
export const DeviceFrames: ReadonlyArray<readonly [DeviceFrame, string]> = [["none", "No frame"], ["display", "Display"], ["laptop", "Laptop screen"]]

type Bezels = Readonly<{ side: number, top: number, bottom: number, edge: number }>
// shares of the screen width
const Sizes: Record<Exclude<DeviceFrame, "none">, Bezels> = {
    display: {side: 0.018, top: 0.018, bottom: 0.018, edge: 0.004},
    laptop: {side: 0.021, top: 0.034, bottom: 0.03, edge: 0.0045}
}

export class DeviceCanvas {
    readonly canvas = document.createElement("canvas")

    /** Draws the device with the picture as its screen and returns the framed size */
    draw(frame: Exclude<DeviceFrame, "none">, source: TexImageSource, width: number, height: number): [number, number] {
        const bezel = Sizes[frame]
        const side = Math.round(width * bezel.side), top = Math.round(width * bezel.top), bottom = Math.round(width * bezel.bottom)
        const edge = Math.max(1, Math.round(width * bezel.edge))
        const w = width + (side + edge) * 2, h = height + top + bottom + edge * 2
        if (this.canvas.width !== w || this.canvas.height !== h) {
            this.canvas.width = w
            this.canvas.height = h
        }
        const c = this.canvas.getContext("2d")!
        // metal edge, then the black glass, then the screen
        c.fillStyle = frame === "laptop" ? "#9a9ea4" : "#2c2e31"
        c.fillRect(0, 0, w, h)
        c.fillStyle = frame === "laptop" ? "#c4c7cb" : "#45484c"
        c.fillRect(0, 0, w, Math.max(1, Math.round(edge * 0.5)))
        c.fillStyle = "#08090a"
        c.fillRect(edge, edge, w - edge * 2, h - edge * 2)
        c.drawImage(source as CanvasImageSource, edge + side, edge + top, width, height)
        if (frame === "laptop") {
            // the camera above the screen
            const r = Math.max(2, top * 0.12)
            c.fillStyle = "#1b1d20"
            c.beginPath()
            c.arc(w / 2, edge + top / 2, r, 0, Math.PI * 2)
            c.fill()
            c.fillStyle = "#2b3a4a"
            c.beginPath()
            c.arc(w / 2, edge + top / 2, r * 0.45, 0, Math.PI * 2)
            c.fill()
        }
        return [w, h]
    }
}
