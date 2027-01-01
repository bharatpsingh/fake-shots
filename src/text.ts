/** What a text layer says and how it looks; it is drawn to an image and then behaves like any other layer */
export type TextSpec = {
    content: string
    font: TextFont
    weight: number
    color: string
    align: "left" | "center" | "right"
    italic: boolean
    // style that keeps titles readable on a busy interface
    shadow: number
    glow: number
    outline: number
    outlineColor: string
    /** letter spacing in em: titles a little tighter, small labels spaced out */
    tracking?: number
    /** false draws only the outline, hollow letters like Figma's stroke with no fill */
    fill?: boolean
    /** a second colour: the letters run from the text colour to this one, null for one flat colour */
    gradient?: string | null
    /** the direction of the gradient in degrees, 0 left to right, 90 top to bottom */
    gradientAngle?: number
}
/** A built-in font, or the family name of one you loaded */
export type TextFont = string
export const TextFonts: ReadonlyArray<string> = ["Geist", "Geist Mono", "Serif", "System"]
export const TextWeights: ReadonlyArray<readonly [number, string]> = [[300, "Light"], [400, "Regular"], [600, "Semibold"], [800, "Bold"]]
export const DefaultText: Readonly<TextSpec> = {
    content: "Your text", font: "Geist", weight: 600, color: "#ffffff", align: "center", italic: false,
    shadow: 0, glow: 0, outline: 0, outlineColor: "#000000"
}

const BuiltIn: Record<string, string> = {
    "Geist": "Geist, sans-serif",
    "Geist Mono": "\"Geist Mono\", monospace",
    "Serif": "Georgia, \"Times New Roman\", serif",
    "System": "system-ui, sans-serif"
}
const family = (font: TextFont): string => BuiltIn[font] ?? `"${font.replace(/"/g, "")}", Geist, sans-serif`

const unit = (value: unknown): number => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0

export const sanitizeText = (input: unknown): TextSpec | null => {
    if (typeof input !== "object" || input === null) {return null}
    const record = input as Record<string, unknown>
    return {
        content: typeof record.content === "string" ? record.content.slice(0, 2000) : DefaultText.content,
        font: typeof record.font === "string" && record.font.trim() !== "" ? record.font.slice(0, 60) : DefaultText.font,
        weight: TextWeights.some(([weight]) => weight === record.weight) ? record.weight as number : DefaultText.weight,
        color: typeof record.color === "string" && /^#[0-9a-f]{6}$/i.test(record.color) ? record.color : DefaultText.color,
        align: record.align === "left" || record.align === "right" ? record.align : "center",
        italic: record.italic === true,
        shadow: unit(record.shadow),
        glow: unit(record.glow),
        outline: unit(record.outline),
        outlineColor: typeof record.outlineColor === "string" && /^#[0-9a-f]{6}$/i.test(record.outlineColor) ? record.outlineColor : "#000000",
        tracking: typeof record.tracking === "number" && Number.isFinite(record.tracking) ? Math.max(-0.1, Math.min(0.5, record.tracking)) : 0,
        fill: record.fill !== false,
        gradient: typeof record.gradient === "string" && /^#[0-9a-f]{6}$/i.test(record.gradient) ? record.gradient : null,
        gradientAngle: typeof record.gradientAngle === "number" && Number.isFinite(record.gradientAngle) ? ((record.gradientAngle % 360) + 360) % 360 : 0
    }
}

// drawn large, so the text stays sharp when the camera pushes in close
const Size = 180

/** Letter spacing on a canvas (Chrome, Edge, Safari 17+; elsewhere the text keeps its normal spacing) */
const setTracking = (context: CanvasRenderingContext2D, spec: Readonly<TextSpec>): void => {
    const canvas = context as CanvasRenderingContext2D & { letterSpacing?: string }
    if ("letterSpacing" in canvas) {canvas.letterSpacing = `${Math.round((spec.tracking ?? 0) * Size)}px`}
}

/** How the text animates in when a text layer's Reveal is set to words or letters */
export type TextUnits = "words" | "letters" | "lines" | "blur"

type Layout = Readonly<{ font: string, lines: ReadonlyArray<string>, widths: ReadonlyArray<number>, width: number, height: number, pad: number, lineHeight: number }>

const layout = (spec: Readonly<TextSpec>): Layout => {
    const font = `${spec.italic ? "italic " : ""}${spec.weight} ${Size}px ${family(spec.font)}`
    const lines = (spec.content.trim() === "" ? " " : spec.content).split("\n")
    const measure = document.createElement("canvas").getContext("2d")!
    measure.font = font
    setTracking(measure, spec)
    // letter spacing also follows the last letter: not part of the line
    const trailing = "letterSpacing" in measure ? (spec.tracking ?? 0) * Size : 0
    const widths = lines.map(line => Math.max(1, measure.measureText(line).width - trailing))
    // room for the glow, the shadow and the outline, so nothing is cut at the edges
    const pad = Size * (0.3 + spec.glow * 0.5 + spec.shadow * 0.35 + spec.outline * 0.08), lineHeight = Size * 1.18
    return {
        font, lines, widths, pad, lineHeight,
        width: Math.max(2, Math.ceil(Math.max(...widths) + pad * 2)),
        height: Math.max(2, Math.ceil(lines.length * lineHeight + pad * 2 - (lineHeight - Size)))
    }
}

/**
 * Draws the text into a canvas of the layout's size. Progress below one shows only the first words or letters,
 * each fading in, so a Reveal key from 0 to 1 types the text on.
 */
export const drawText = (canvas: HTMLCanvasElement, spec: Readonly<TextSpec>, progress: number = 1, units: TextUnits = "words"): void => {
    const box = layout(spec)
    // one line at a time, centred: Reveal steps through the lines, like preset names in a tour
    if (units === "lines") {
        const index = Math.min(box.lines.length - 1, Math.max(0, Math.floor(progress * box.lines.length - 1e-6)))
        const single = layout({...spec, content: box.lines[index]})
        const tallest = layout({...spec, content: box.lines.reduce((a, b) => a.length >= b.length ? a : b)})
        if (canvas.width !== tallest.width || canvas.height !== single.height) {
            canvas.width = tallest.width
            canvas.height = single.height
        }
        const one = canvas.getContext("2d")!
        one.clearRect(0, 0, canvas.width, canvas.height)
        const inner = document.createElement("canvas")
        drawText(inner, {...spec, content: box.lines[index]}, 1, "words")
        one.drawImage(inner, (canvas.width - inner.width) / 2, 0)
        return
    }
    if (canvas.width !== box.width || canvas.height !== box.height) {
        canvas.width = box.width
        canvas.height = box.height
    }
    const context = canvas.getContext("2d")!
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.font = box.font
    setTracking(context, spec)
    context.textBaseline = "top"
    context.textAlign = "left"
    // split every line into the pieces that appear one after another, keeping the spaces with them
    const pieces: Array<{ text: string, x: number, y: number }> = []
    box.lines.forEach((line, row) => {
        const lineWidth = box.widths[row]
        let x = spec.align === "left" ? box.pad : spec.align === "right" ? box.width - box.pad - lineWidth : (box.width - lineWidth) / 2
        const y = box.pad + row * box.lineHeight
        const parts = units === "letters" ? Array.from(line) : line.split(/(?<=\s)/)
        for (const part of parts) {
            pieces.push({text: part, x, y})
            x += context.measureText(part).width
        }
    })
    const visible = pieces.filter(({text}) => text.trim() !== "")
    const count = visible.length
    // blur in: each word comes in from a soft blur to sharp, two words overlapping at a time
    const blurIn = units === "blur"
    const spread = blurIn ? 2.2 : 1
    const paint = (pass: "glow" | "shadow" | "outline" | "fill") => {
        visible.forEach(({text, x, y}, index) => {
            const alpha = progress >= 1 ? 1 : Math.max(0, Math.min(1, (progress * (count + spread - 1) - index) / spread))
            if (alpha <= 0) {return}
            context.globalAlpha = alpha
            if (blurIn && alpha < 1) {context.filter = `blur(${((1 - alpha) * Size * 0.12).toFixed(1)}px)`}
            if (pass === "outline") {context.strokeText(text, x, y)} else {context.fillText(text, x, y)}
            if (blurIn) {context.filter = "none"}
        })
        context.globalAlpha = 1
    }
    // the fill: one colour, or a gradient across the whole text block at the chosen angle
    const ink = (): string | CanvasGradient => {
        if (typeof spec.gradient !== "string") {return spec.color}
        const angle = (spec.gradientAngle ?? 0) * Math.PI / 180
        const cx = box.width / 2, cy = box.height / 2
        const reach = (Math.abs(Math.cos(angle)) * (box.width - box.pad * 2) + Math.abs(Math.sin(angle)) * (box.height - box.pad * 2)) / 2
        const gradient = context.createLinearGradient(cx - Math.cos(angle) * reach, cy - Math.sin(angle) * reach, cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach)
        gradient.addColorStop(0, spec.color)
        gradient.addColorStop(1, spec.gradient)
        return gradient
    }
    context.lineJoin = "round"
    if (spec.glow > 0) {
        context.save()
        context.shadowColor = spec.color
        context.shadowBlur = Size * spec.glow * 0.45
        context.fillStyle = spec.color
        paint("glow")
        paint("glow")
        context.restore()
    }
    if (spec.shadow > 0) {
        context.save()
        context.shadowColor = `rgba(0, 0, 0, ${0.35 + spec.shadow * 0.5})`
        context.shadowBlur = Size * spec.shadow * 0.25
        context.shadowOffsetY = Size * spec.shadow * 0.12
        context.fillStyle = spec.color
        paint("shadow")
        context.restore()
    }
    // outline only: the stroke in the text colour, no fill, at least a visible line
    const hollow = spec.fill === false
    if (spec.outline > 0 || hollow) {
        context.strokeStyle = hollow ? ink() : spec.outlineColor
        context.lineWidth = Size * Math.max(spec.outline, hollow ? 0.18 : 0) * 0.16
        paint("outline")
    }
    if (!hollow) {
        context.fillStyle = ink()
        paint("fill")
    }
}

/** The full text as a PNG with a transparent background, the stored picture of a text layer */
export const renderText = async (spec: Readonly<TextSpec>): Promise<Blob> => {
    try {await document.fonts.load(layout(spec).font, spec.content)} catch (_) {/* falls back to another font */}
    const canvas = document.createElement("canvas")
    drawText(canvas, spec)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob === null ? reject(new Error("Text too large")) : resolve(blob), "image/png"))
}

/** The size the text is drawn at: canvas width and height in pixels, and the font size inside them */
export const textBox = (spec: Readonly<TextSpec>): { width: number, height: number, fontSize: number } => {
    const box = layout(spec)
    return {width: box.width, height: box.height, fontSize: Size}
}
