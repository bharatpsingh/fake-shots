/** A simple drawn shape as a layer: a ring, an arrow, an underline, a box or a dot, to point at a part of the interface */
export type ShapeKind = "ring" | "box" | "underline" | "arrow" | "dot"
export const ShapeKinds: ReadonlyArray<readonly [ShapeKind, string]> = [
    ["ring", "Ring"], ["box", "Box"], ["underline", "Underline"], ["arrow", "Arrow"], ["dot", "Dot"]
]
export type ShapeSpec = {
    kind: ShapeKind
    color: string
    /** line thickness, 0 to 1 */
    stroke: number
    /** a filled shape instead of an outline (ring, box and dot) */
    filled: boolean
    /** width to height: 1 is a circle or a square, 3 a wide ellipse or box */
    ratio: number
}
export const DefaultShape: Readonly<ShapeSpec> = {kind: "ring", color: "#ffffff", stroke: 0.35, filled: false, ratio: 1}

const unit = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback

export const sanitizeShape = (input: unknown): ShapeSpec | null => {
    if (typeof input !== "object" || input === null) {return null}
    const record = input as Record<string, unknown>
    return {
        kind: ShapeKinds.some(([kind]) => kind === record.kind) ? record.kind as ShapeKind : DefaultShape.kind,
        color: typeof record.color === "string" && /^#[0-9a-f]{6}$/i.test(record.color) ? record.color : DefaultShape.color,
        stroke: unit(record.stroke, DefaultShape.stroke),
        filled: record.filled === true,
        ratio: typeof record.ratio === "number" && Number.isFinite(record.ratio) ? Math.max(0.25, Math.min(6, record.ratio)) : 1
    }
}

// drawn large, so the line stays sharp when the camera pushes in close
const Size = 720

const canvasSize = (spec: Readonly<ShapeSpec>): [number, number] => {
    switch (spec.kind) {
        case "underline": return [Size * 2, Math.round(Size * 0.35)]
        case "arrow": return [Size * 2, Math.round(Size * 0.8)]
        default: return spec.ratio >= 1 ? [Math.round(Size * spec.ratio), Size] : [Size, Math.round(Size / spec.ratio)]
    }
}

/**
 * Draws the shape into the canvas. Progress below one draws only the first part of the line,
 * so a Reveal key from 0 to 1 draws the shape on like a pen; filled shapes fade in instead.
 */
export const drawShape = (canvas: HTMLCanvasElement, spec: Readonly<ShapeSpec>, progress: number = 1): void => {
    const [width, height] = canvasSize(spec)
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
    }
    const context = canvas.getContext("2d")!
    context.clearRect(0, 0, width, height)
    const line = Math.max(2, Size * (0.01 + spec.stroke * 0.07))
    const pad = line / 2 + 2
    context.strokeStyle = spec.color
    context.fillStyle = spec.color
    context.lineWidth = line
    context.lineCap = "round"
    context.lineJoin = "round"
    const amount = Math.max(0, Math.min(1, progress))
    if (amount <= 0) {return}
    // a path and its length, so the dash can draw part of it
    const stroke = (path: Path2D, length: number) => {
        context.setLineDash(amount >= 1 ? [] : [length * amount, length + 1])
        context.stroke(path)
        context.setLineDash([])
    }
    const fillable = spec.filled && (spec.kind === "ring" || spec.kind === "box" || spec.kind === "dot")
    if (spec.kind === "dot" || fillable) {
        const path = new Path2D()
        if (spec.kind === "box") {
            path.roundRect(pad, pad, width - pad * 2, height - pad * 2, Math.min(width, height) * 0.12)
        } else {
            path.ellipse(width / 2, height / 2, width / 2 - pad, height / 2 - pad, 0, 0, Math.PI * 2)
        }
        context.globalAlpha = amount
        context.fill(path)
        context.globalAlpha = 1
        return
    }
    switch (spec.kind) {
        case "ring": {
            const rx = width / 2 - pad, ry = height / 2 - pad
            const path = new Path2D()
            // starts at the top left like a hand-drawn circle
            path.ellipse(width / 2, height / 2, rx, ry, 0, -Math.PI * 0.75, Math.PI * 1.25)
            const length = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)))
            stroke(path, length)
            break
        }
        case "box": {
            const w = width - pad * 2, h = height - pad * 2, r = Math.min(w, h) * 0.12
            const path = new Path2D()
            path.roundRect(pad, pad, w, h, r)
            stroke(path, 2 * (w + h) - (8 - 2 * Math.PI) * r)
            break
        }
        case "underline": {
            const path = new Path2D()
            const y = height / 2
            path.moveTo(pad, y + height * 0.08)
            path.quadraticCurveTo(width / 2, y - height * 0.16, width - pad, y)
            stroke(path, width - pad * 2)
            break
        }
        case "arrow": {
            const y = height / 2, head = height * 0.38
            const shaft = new Path2D()
            shaft.moveTo(pad, y)
            shaft.lineTo(width - pad, y)
            const shaftLength = width - pad * 2
            const total = shaftLength + head * 2.6
            // the shaft first, then the two sides of the head
            const shaftPart = Math.min(1, amount * total / shaftLength)
            context.setLineDash(shaftPart >= 1 ? [] : [shaftLength * shaftPart, shaftLength + 1])
            context.stroke(shaft)
            context.setLineDash([])
            const headPart = Math.max(0, (amount * total - shaftLength) / (head * 2.6))
            if (headPart > 0) {
                const tip = width - pad
                const headPath = new Path2D()
                const reach = head * Math.min(1, headPart)
                headPath.moveTo(tip, y)
                headPath.lineTo(tip - reach * 0.9, y - reach * 0.75)
                headPath.moveTo(tip, y)
                headPath.lineTo(tip - reach * 0.9, y + reach * 0.75)
                context.stroke(headPath)
            }
            break
        }
    }
}

/** The whole shape as a PNG with a transparent background, the stored picture of a shape layer */
export const renderShape = async (spec: Readonly<ShapeSpec>): Promise<Blob> => {
    const canvas = document.createElement("canvas")
    drawShape(canvas, spec)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob === null ? reject(new Error("Shape too large")) : resolve(blob), "image/png"))
}
