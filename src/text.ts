/** What a text layer says and how it looks; it is drawn to an image and then behaves like any other layer */
export type TextSpec = {
    content: string
    font: TextFont
    weight: number
    color: string
    align: "left" | "center" | "right"
    italic: boolean
}
export type TextFont = "Geist" | "Geist Mono" | "Serif" | "System"
export const TextFonts: ReadonlyArray<TextFont> = ["Geist", "Geist Mono", "Serif", "System"]
export const TextWeights: ReadonlyArray<readonly [number, string]> = [[300, "Light"], [400, "Regular"], [600, "Semibold"], [800, "Bold"]]
export const DefaultText: Readonly<TextSpec> = {content: "Your text", font: "Geist", weight: 600, color: "#ffffff", align: "center", italic: false}

const family = (font: TextFont): string => ({
    "Geist": "Geist, sans-serif",
    "Geist Mono": "\"Geist Mono\", monospace",
    "Serif": "Georgia, \"Times New Roman\", serif",
    "System": "system-ui, sans-serif"
})[font]

export const sanitizeText = (input: unknown): TextSpec | null => {
    if (typeof input !== "object" || input === null) {return null}
    const record = input as Record<string, unknown>
    return {
        content: typeof record.content === "string" ? record.content.slice(0, 2000) : DefaultText.content,
        font: TextFonts.includes(record.font as TextFont) ? record.font as TextFont : DefaultText.font,
        weight: TextWeights.some(([weight]) => weight === record.weight) ? record.weight as number : DefaultText.weight,
        color: typeof record.color === "string" && /^#[0-9a-f]{6}$/i.test(record.color) ? record.color : DefaultText.color,
        align: record.align === "left" || record.align === "right" ? record.align : "center",
        italic: record.italic === true
    }
}

// drawn large, so the text stays sharp when the camera pushes in close
const Size = 180

/** Draws the text with room around it, as a PNG with a transparent background */
export const renderText = async (spec: Readonly<TextSpec>): Promise<Blob> => {
    const font = `${spec.italic ? "italic " : ""}${spec.weight} ${Size}px ${family(spec.font)}`
    try {await document.fonts.load(font, spec.content)} catch (_) {/* falls back to another font */}
    const lines = (spec.content.trim() === "" ? " " : spec.content).split("\n")
    const measure = document.createElement("canvas").getContext("2d")!
    measure.font = font
    const widths = lines.map(line => measure.measureText(line).width)
    const pad = Size * 0.3, lineHeight = Size * 1.18
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(2, Math.ceil(Math.max(...widths) + pad * 2))
    canvas.height = Math.max(2, Math.ceil(lines.length * lineHeight + pad * 2 - (lineHeight - Size)))
    const context = canvas.getContext("2d")!
    context.font = font
    context.fillStyle = spec.color
    context.textBaseline = "top"
    context.textAlign = spec.align
    const x = spec.align === "left" ? pad : spec.align === "right" ? canvas.width - pad : canvas.width / 2
    lines.forEach((line, index) => context.fillText(line, x, pad + index * lineHeight))
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob === null ? reject(new Error("Text too large")) : resolve(blob), "image/png"))
}
