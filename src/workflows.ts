import {Studio} from "@/studio"
import {BrandKit} from "@/brand"
import {NumberKey, overlayKey, Values} from "@/params"
import {DefaultText, TextSpec, textBox} from "@/text"

/**
 * Workflows build a whole video from a few answers: the picture, the song, the plugin's name and copy.
 * Everything they make is ordinary keys and layers, so the full studio can change any of it afterwards.
 *
 * Each workflow is a recipe of steps (a title card, close-ups on the beat, a feature list, an end card…).
 * Framing follows the real picture and the real frame: the interface and its text are laid out as one group,
 * centred, the interface never cropped, the text never on it. Close-ups go where the interface has the most detail.
 * Text goes on three lanes (big, accent, small): each lane is one layer showing one line at a time,
 * so any number of lines fit in the five layers.
 */

export type WorkflowField = "extras" | "music" | "name" | "tagline" | "features" | "presets" | "price" | "oldPrice"
    | "offer" | "ends" | "store" | "version" | "when"

export type WorkflowInput = {
    picture: File
    extras: ReadonlyArray<File>
    music: File | null
    name: string
    tagline: string
    features: ReadonlyArray<string>
    presets: ReadonlyArray<string>
    price: string
    oldPrice: string
    offer: string
    ends: string
    store: string
    version: string
    when: string
    ratio: number
}

type Length = number | "fill"
type Pace = "half" | "bar" | "slow"
type Step =
    | { kind: "title", bars: Length, big: string, accent?: string, small?: string, dark?: boolean }
    | { kind: "closeups", bars: Length, pace?: Pace }
    | { kind: "features", bars: Length }
    | { kind: "list", bars: Length, big: string }
    | { kind: "reveal", bars: Length }
    | { kind: "sweep", bars: Length }
    | { kind: "loop", bars: Length, big: string, small?: string }
    | { kind: "detailLoop", bars: Length }
    | { kind: "tour", bars: Length, slow: boolean }
    | { kind: "wipe", bars: Length }
    | { kind: "end", line: string, seconds?: number }

export type Category = "Launch" | "Features" | "Presets and sound" | "Promos" | "Social"
export const Categories: ReadonlyArray<Category> = ["Launch", "Features", "Presets and sound", "Promos", "Social"]

export type Workflow = Readonly<{
    id: string
    category: Category
    name: string
    detail: string
    length: string
    seconds: number
    steps: ReadonlyArray<Step>
    /** the strength of the flash on cuts, 0 for none */
    flash?: number
    /** a frame that suits it, picked in the setup */
    format?: number
    fields: ReadonlyArray<WorkflowField>
}>

type Recipe = Omit<Workflow, "fields">

const Recipes: ReadonlyArray<Recipe> = [
    // ---------- launch
    {id: "trailer", category: "Launch", name: "Launch trailer", length: "about 30 s", seconds: 30,
        detail: "Name and tagline, close-ups on the bars with your features between them, and an end card",
        steps: [{kind: "title", bars: 2, big: "{name}", small: "{tagline}"}, {kind: "features", bars: "fill"}, {kind: "end", line: "Out now"}]},
    {id: "beatcut", category: "Launch", name: "Beat-cut teaser", length: "15 s", seconds: 15, flash: 0.35,
        detail: "A new close-up on every bar with a soft flash on the cut, the name at the end",
        steps: [{kind: "closeups", bars: "fill"}, {kind: "title", bars: 2, big: "{name}", small: "{tagline}"}]},
    {id: "cinematic", category: "Launch", name: "Cinematic reveal", length: "20 s", seconds: 20,
        detail: "The interface rises out of the dark, slow close-ups, then the name and an end card",
        steps: [{kind: "reveal", bars: 2}, {kind: "closeups", bars: "fill", pace: "slow"},
            {kind: "title", bars: 2, big: "{name}", small: "{tagline}"}, {kind: "end", line: "Out now"}]},
    {id: "hype", category: "Launch", name: "Hype cut", length: "15 s", seconds: 15, flash: 0.55,
        detail: "Fast cuts twice a bar with bright flashes, the name hits at the end",
        steps: [{kind: "closeups", bars: "fill", pace: "half"}, {kind: "end", line: "Out now", seconds: 4}]},
    {id: "minimal", category: "Launch", name: "Minimal launch", length: "12 s", seconds: 12,
        detail: "One calm glide across the interface, no cuts, then a clean end card",
        steps: [{kind: "sweep", bars: "fill"}, {kind: "end", line: "Out now"}]},
    // ---------- features
    {id: "spotlight", category: "Features", name: "Feature spotlight", length: "8 s", seconds: 8,
        detail: "One feature: the whole interface with its line, then a slow move into the detail",
        steps: [{kind: "title", bars: "fill", big: "{tagline}", small: "{name}"}, {kind: "detailLoop", bars: "fill"}]},
    {id: "three", category: "Features", name: "Three features", length: "about 20 s", seconds: 20,
        detail: "Each feature gets a close-up and its line over the whole interface, then the name",
        steps: [{kind: "features", bars: "fill"}, {kind: "title", bars: 2, big: "{name}", small: "{tagline}"}]},
    {id: "walkthrough", category: "Features", name: "Walkthrough", length: "20 s", seconds: 20,
        detail: "The name, then a slow glide from control to control, then an end card",
        steps: [{kind: "title", bars: 2, big: "{name}", small: "{tagline}"}, {kind: "sweep", bars: "fill"}, {kind: "end", line: "Out now"}]},
    {id: "featureList", category: "Features", name: "Feature list", length: "12 s", seconds: 12, format: 1,
        detail: "The whole interface with its name while your features appear one by one under it",
        steps: [{kind: "list", bars: "fill", big: "{name}"}]},
    {id: "detailLoop", category: "Features", name: "Detail loop", length: "8 s", seconds: 8,
        detail: "A close-up that turns and comes back to where it started, loops without a seam",
        steps: [{kind: "detailLoop", bars: "fill"}]},
    // ---------- presets and sound
    {id: "tour", category: "Presets and sound", name: "Preset tour", length: "3 s per preset", seconds: 0,
        detail: "Your preset screenshots crossfade on the device with each preset's name",
        steps: [{kind: "tour", bars: "fill", slow: true}]},
    {id: "roll", category: "Presets and sound", name: "Preset roll", length: "a bar per preset", seconds: 0, flash: 0.25,
        detail: "A new preset and a new angle on every bar, names on the beat",
        steps: [{kind: "tour", bars: "fill", slow: false}, {kind: "end", line: "Out now"}]},
    {id: "presetOfWeek", category: "Presets and sound", name: "Preset of the week", length: "10 s", seconds: 10,
        detail: "One preset by name, a few close-ups, then the plugin",
        steps: [{kind: "title", bars: 2, big: "{preset}", accent: "Preset of the week"}, {kind: "closeups", bars: "fill", pace: "slow"},
            {kind: "title", bars: 2, big: "{name}", small: "{store}"}]},
    {id: "moody", category: "Presets and sound", name: "Moody showcase", length: "20 s", seconds: 20,
        detail: "Dark and slow: the interface glows up, long close-ups, the name at the end",
        steps: [{kind: "reveal", bars: 2}, {kind: "closeups", bars: "fill", pace: "slow"},
            {kind: "title", bars: 2, big: "{name}", small: "{tagline}", dark: true}]},
    {id: "beforeAfter", category: "Presets and sound", name: "Before and after", length: "8 s", seconds: 8,
        detail: "Two states of the interface, a wipe from the first to the second",
        steps: [{kind: "wipe", bars: "fill"}, {kind: "end", line: "{name}", seconds: 3}]},
    // ---------- promos
    {id: "sale", category: "Promos", name: "Sale", length: "10 s", seconds: 10, flash: 0.3,
        detail: "The offer with old and new price and when it ends, close-ups, an end card",
        steps: [{kind: "title", bars: 2, big: "{offer}", accent: "Sale", small: "{prices}   ·   {ends}"}, {kind: "closeups", bars: "fill"},
            {kind: "end", line: "{offer}"}]},
    {id: "flash", category: "Promos", name: "Flash sale", length: "8 s", seconds: 8, flash: 0.6,
        detail: "Fast and bright: the offer, quick cuts twice a bar, the price",
        steps: [{kind: "title", bars: 1, big: "{offer}", accent: "Flash sale"}, {kind: "closeups", bars: "fill", pace: "half"},
            {kind: "end", line: "{offer}", seconds: 3}]},
    {id: "intro", category: "Promos", name: "Intro price", length: "10 s", seconds: 10,
        detail: "The name with its launch price, close-ups, and until when it lasts",
        steps: [{kind: "title", bars: 2, big: "{name}", accent: "Intro price", small: "{price}   ·   {ends}"}, {kind: "closeups", bars: "fill"},
            {kind: "end", line: "Intro price"}]},
    {id: "update", category: "Promos", name: "Update out", length: "12 s", seconds: 12,
        detail: "A new version: the version number, what is new, where to get it",
        steps: [{kind: "title", bars: 2, big: "{name} {version}", accent: "Free update"}, {kind: "features", bars: "fill"},
            {kind: "end", line: "Update out now"}]},
    {id: "lastChance", category: "Promos", name: "Last chance", length: "8 s", seconds: 8, flash: 0.3,
        detail: "The sale ends soon: the offer and the deadline, close-ups, the price",
        steps: [{kind: "title", bars: 2, big: "Last chance", accent: "{offer}", small: "{ends}"}, {kind: "closeups", bars: "fill"},
            {kind: "end", line: "{offer}"}]},
    // ---------- social
    {id: "outnow", category: "Social", name: "Out now card", length: "6 s", seconds: 6,
        detail: "An end card with your logo, the name, the price and where to buy",
        steps: [{kind: "end", line: "Out now", seconds: 6}]},
    {id: "comingSoon", category: "Social", name: "Coming soon", length: "10 s", seconds: 10,
        detail: "Out of the dark, a few slow close-ups, the name and the date",
        steps: [{kind: "reveal", bars: 2}, {kind: "closeups", bars: "fill", pace: "slow"},
            {kind: "title", bars: 2, big: "{name}", accent: "Coming soon", small: "{when}", dark: true}]},
    {id: "reelsLoop", category: "Social", name: "Reels loop", length: "8 s", seconds: 8, format: 9 / 16,
        detail: "The interface and its name sway and come back, loops without a seam",
        steps: [{kind: "loop", bars: "fill", big: "{name}", small: "{tagline}"}]},
    {id: "story", category: "Social", name: "Story teaser", length: "10 s", seconds: 10, format: 9 / 16, flash: 0.3,
        detail: "Close-ups on the bars, the name, and Link in bio",
        steps: [{kind: "closeups", bars: "fill"}, {kind: "title", bars: 2, big: "{name}", accent: "Link in bio"}]},
    {id: "thanks", category: "Social", name: "Thank you", length: "10 s", seconds: 10,
        detail: "A thank-you line for your users, close-ups, the name",
        steps: [{kind: "title", bars: 2, big: "Thank you", small: "{tagline}"}, {kind: "closeups", bars: "fill", pace: "slow"},
            {kind: "title", bars: 2, big: "{name}", small: "{store}"}]}
]

/** The answers a recipe needs: the fields its text names, and screenshots or features where its steps use them */
const fieldsOf = (recipe: Recipe): ReadonlyArray<WorkflowField> => {
    const text = JSON.stringify(recipe.steps)
    const fields = new Set<WorkflowField>(["name", "music"])
    const map: Record<string, ReadonlyArray<WorkflowField>> = {
        tagline: ["tagline"], offer: ["offer"], prices: ["oldPrice", "price"], price: ["price"], ends: ["ends"],
        store: ["store"], version: ["version"], when: ["when"], preset: ["presets"]
    }
    for (const [token, needs] of Object.entries(map)) {
        if (text.includes(`{${token}}`)) {needs.forEach(field => fields.add(field))}
    }
    for (const step of recipe.steps) {
        if (step.kind === "features" || step.kind === "list") {fields.add("features")}
        if (step.kind === "tour") {["extras", "presets"].forEach(field => fields.add(field as WorkflowField))}
        if (step.kind === "wipe") {fields.add("extras")}
        if (step.kind === "end") {["price", "store"].forEach(field => fields.add(field as WorkflowField))}
    }
    const order: ReadonlyArray<WorkflowField> = ["extras", "music", "name", "tagline", "version", "features", "presets",
        "offer", "oldPrice", "price", "ends", "when", "store"]
    return order.filter(field => fields.has(field))
}

export const Workflows: ReadonlyArray<Workflow> = Recipes.map(recipe => ({...recipe, fields: fieldsOf(recipe)}))

type Point = readonly [number, number]
type Shot = Readonly<Partial<Values>>
type Lane = "big" | "accent" | "small"
const CameraKeys: ReadonlyArray<NumberKey> = ["yaw", "pitch", "roll", "zoom", "x", "y", "fx", "fy", "ap"]

/**
 * Where the interface has the most going on: the image is cut into cells, each scored by its edges and contrast
 * together with its neighbours (so a cluster of controls wins over one label), and the best cells that are not
 * next to each other come back, best first, in image coordinates (0…1).
 */
const findDetails = async (file: File, count: number): Promise<{ aspect: number, points: Array<Point> }> => {
    const fallback = {aspect: 16 / 9, points: [[0.3, 0.45], [0.7, 0.45], [0.5, 0.65], [0.3, 0.65]] as Array<Point>}
    if (!file.type.startsWith("image/")) {return fallback}
    let bitmap: ImageBitmap
    try {bitmap = await createImageBitmap(file)} catch (_) {return fallback}
    const aspect = bitmap.width / bitmap.height
    const width = 120, height = Math.max(8, Math.round(width / aspect))
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d", {willReadFrequently: true})!
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const data = context.getImageData(0, 0, width, height).data
    const luma = (x: number, y: number) => {
        const index = (y * width + x) * 4
        return data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114
    }
    const columns = Math.max(4, Math.round(6 * Math.max(1, aspect))), rows = Math.max(4, Math.round(6 * Math.max(1, 1 / aspect)))
    const raw: Array<Array<number>> = Array.from({length: rows}, () => new Array(columns).fill(0))
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const x0 = Math.floor(column * width / columns), x1 = Math.floor((column + 1) * width / columns)
            const y0 = Math.floor(row * height / rows), y1 = Math.floor((row + 1) * height / rows)
            let energy = 0, sum = 0, sumSq = 0, n = 0
            for (let y = Math.max(1, y0); y < Math.min(height - 1, y1); y++) {
                for (let x = Math.max(1, x0); x < Math.min(width - 1, x1); x++) {
                    const value = luma(x, y)
                    energy += Math.abs(luma(x + 1, y) - luma(x - 1, y)) + Math.abs(luma(x, y + 1) - luma(x, y - 1))
                    sum += value
                    sumSq += value * value
                    n++
                }
            }
            if (n === 0) {continue}
            const mean = sum / n
            raw[row][column] = energy / n + Math.sqrt(Math.max(0, sumSq / n - mean * mean)) * 0.5
        }
    }
    const scores: Array<{ score: number, column: number, row: number }> = []
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            let around = 0, count = 0
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    if ((dx !== 0 || dy !== 0) && raw[row + dy]?.[column + dx] !== undefined) {
                        around += raw[row + dy][column + dx]
                        count++
                    }
                }
            }
            // the outer ring is usually the frame, a header with the logo, or an empty margin
            const edge = column === 0 || row === 0 || column === columns - 1 || row === rows - 1 ? 0.55 : 1
            scores.push({score: (raw[row][column] + around / Math.max(1, count)) * edge, column, row})
        }
    }
    scores.sort((a, b) => b.score - a.score)
    const chosen: Array<{ column: number, row: number }> = []
    for (const cell of scores) {
        if (chosen.some(other => Math.abs(other.column - cell.column) <= 1 && Math.abs(other.row - cell.row) <= 1)) {continue}
        chosen.push(cell)
        if (chosen.length === count) {break}
    }
    const points = chosen.map(({column, row}) => [(column + 0.5) / columns, (row + 0.5) / rows] as Point)
    return {aspect, points: points.length > 0 ? points : fallback.points}
}

/** The bars of the song between two times (at least 1.5 s apart), or a 120 bpm grid without music */
const barsBetween = (studio: Studio, from: number, to: number): Array<number> => {
    const downbeats = studio.beatsBetween(from, to).filter(([, down]) => down).map(([time]) => time)
    if (downbeats.length >= 2) {
        const spaced: Array<number> = []
        for (const time of downbeats) {
            if (spaced.length === 0 || time - spaced[spaced.length - 1] >= 1.5) {spaced.push(time)}
        }
        return spaced
    }
    const bars: Array<number> = []
    for (let time = from; time < to - 0.01; time += 2) {bars.push(time)}
    return bars
}

const fitLength = (studio: Studio, wish: number): number => {
    const bars = barsBetween(studio, 0, wish + 4).filter(time => time > wish * 0.75)
    if (bars.length === 0) {return wish}
    return bars.reduce((best, time) => Math.abs(time - wish) < Math.abs(best - wish) ? time : best)
}

/** A colour part of the way towards another, for a quieter version of the brand's text colour */
const mix = (from: string, to: string, amount: number): string => {
    const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16)
    return "#" + [0, 1, 2].map(index => Math.round(channel(from, index) * (1 - amount) + channel(to, index) * amount)
        .toString(16).padStart(2, "0")).join("")
}

type LaneEntry = { text: string, start: number, end: number, y: number, size: number }

class Builder {
    readonly studio: Studio
    readonly length: number
    readonly frame: number
    readonly view: number
    readonly aspect: number
    readonly details: ReadonlyArray<Point>
    readonly flashStrength: number
    readonly lanes: Record<Lane, Array<LaneEntry>> = {big: [], accent: [], small: []}
    logoSpan: { start: number, y: number, height: number } | null = null
    closeCount = 0

    constructor(studio: Studio, length: number, view: number, aspect: number, details: ReadonlyArray<Point>, flash: number) {
        this.studio = studio
        this.length = length
        this.frame = 1 / studio.animation.fps
        this.view = view
        this.aspect = aspect
        this.details = details
        this.flashStrength = flash
    }

    get portrait(): boolean {return this.view < 0.9}
    /** Font sizes as a share of the frame height */
    get bigSize(): number {return this.portrait ? 0.05 : this.view < 1.2 ? 0.068 : 0.082}
    get accentSize(): number {return this.bigSize * 0.3}
    get smallSize(): number {return this.bigSize * 0.36}

    clampTime(time: number): number {return this.studio.animation.snap(Math.max(0, Math.min(this.length, time)))}

    key(entries: ReadonlyArray<readonly [NumberKey, number]>, time: number): void {
        this.studio.animation.setKeys(entries, this.clampTime(time))
    }

    /**
     * Lays out the interface with text rows under it as one centred group, holds the shot from start to end
     * with a slow push, and queues the rows on their lanes. Rows with no text are left out.
     */
    card(rows: ReadonlyArray<readonly [Lane, string] | readonly [Lane, string, number]>, start: number, end: number, turn: number, push = 0.04,
         logo = false): void {
        // a small spaced-out label over the title, a quieter line under it, whatever order the rows came in
        const order: ReadonlyArray<Lane> = ["accent", "big", "small"]
        const sized = rows.filter(([, text]) => text.trim() !== "")
            .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
            .map(([lane, text, scale]) => ({
                lane, text: lane === "accent" ? text.trim().toUpperCase() : text.trim(),
                size: (lane === "big" ? this.bigSize : lane === "accent" ? this.accentSize : this.smallSize) * (scale ?? 1)
            }))
        const logoHeight = logo && BrandKit.get().hasLogo ? this.bigSize * 0.85 : 0
        // space between rows: the cap heights sit on a rhythm of the title size
        const gapAfter = (lane: Lane) => lane === "accent" ? this.bigSize * 0.34 : lane === "big" ? this.bigSize * 0.3 : this.bigSize * 0.25
        const rowHeight = (size: number) => size * 0.95
        const textHeight = sized.reduce((sum, row, index) => sum + rowHeight(row.size) + (index < sized.length - 1 ? gapAfter(row.lane) : 0), 0)
            + (logoHeight > 0 ? logoHeight + this.bigSize * 0.45 : 0)
        const gap = textHeight > 0 ? this.bigSize * 0.75 : 0
        const outer = 0.08
        const ui = Math.max(0.08, Math.min(0.78, 1 - 2 * outer - gap - textHeight, 0.86 * this.view / this.aspect))
        const top = Math.max(outer * 0.5, (1 - (ui + gap + textHeight)) / 2)
        const centre = top + ui / 2
        const visible = 1 / ui
        this.shot({yaw: 7 * turn, pitch: 4, roll: 0, zoom: ui, x: 0.5, y: 0.5 + (0.5 - centre) * visible, fx: 0.5, fy: 0.5, ap: 0},
            start, end, push)
        let y = top + ui + gap
        if (logoHeight > 0) {
            this.logoSpan = {start, y: y + logoHeight / 2, height: logoHeight}
            y += logoHeight + this.bigSize * 0.45
        }
        sized.forEach((row, index) => {
            const delay = 0.18 * index
            // the layer is centred on its box, which holds the line with its ascenders and descenders
            this.lanes[row.lane].push({text: row.text, start: Math.min(end - 0.5, start + delay), end, y: y + rowHeight(row.size) * 0.55, size: row.size})
            y += rowHeight(row.size) + gapAfter(row.lane)
        })
    }

    /** A close-up on a detail: a bit under half of the interface's short side fills the frame's short side */
    close(point: Point, turn: number, start: number, end: number, push = 0.08): void {
        const detail = 0.45 * Math.min(1, this.aspect)
        const zoom = Math.min(3.5, Math.min(1, this.view) / detail)
        this.shot({yaw: 11 * turn, pitch: turn > 0 ? 6 : -5, roll: 0, zoom, x: point[0], y: point[1], fx: point[0], fy: point[1], ap: 0.04},
            start, end, push)
    }

    nextDetail(): Point {return this.details[this.closeCount++ % this.details.length]}

    shot(shot: Shot, start: number, end: number, push: number): void {
        const base = {...this.studio.params.values, ...shot}
        const into = CameraKeys.map(key => [key, base[key]] as const)
        const out = CameraKeys.map(key => {
            if (key === "zoom") {return [key, base.zoom * (1 + push)] as const}
            if (key === "yaw") {return [key, base.yaw - Math.sign(base.yaw || 1) * 2] as const}
            return [key, base[key]] as const
        })
        this.key(into, start)
        this.key(out, Math.max(start + this.frame, end - this.frame))
        const animation = this.studio.animation
        animation.applyPreset(new Set(CameraKeys.map(key => animation.keyAt(key, this.clampTime(start))?.id ?? -1)), "sine")
    }

    flash(time: number): void {
        if (time <= 0.05 || this.flashStrength <= 0) {return}
        this.key([["flash", 0]], time - this.frame)
        this.key([["flash", this.flashStrength]], time)
        this.key([["flash", 0]], time + 0.25)
    }

    exposure(start: number, end: number, from: number, to: number): void {
        this.key([["expo", from]], start)
        this.key([["expo", to]], end)
    }

    /** Builds every lane as one text layer showing one line at a time, and the logo */
    async flush(): Promise<void> {
        const brand = BrandKit.get()
        // the title tight and bold, the label small and spaced out in the accent colour, the detail line quieter
        const styles: Record<Lane, Partial<TextSpec>> = {
            big: {weight: 800, color: brand.textColor, tracking: -0.02, shadow: 0.15},
            accent: {weight: 600, color: brand.color, tracking: 0.22, shadow: 0},
            small: {weight: 400, color: mix(brand.textColor, "#16191b", 0.32), tracking: 0.01, shadow: 0}
        }
        const {animation, params} = this.studio
        for (const lane of ["big", "accent", "small"] as const) {
            const entries = this.lanes[lane].sort((a, b) => a.start - b.start)
            if (entries.length === 0) {continue}
            const lines = Array.from(new Set(entries.map(entry => entry.text)))
            const longest = lines.reduce((a, b) => a.length >= b.length ? a : b)
            const spec: TextSpec = {...DefaultText, font: brand.font, ...styles[lane], content: lines.join("\n")}
            const index = await this.studio.addText(spec)
            if (index < 0) {continue}
            this.studio.setOverlayState(index, {reveal: lines.length > 1 ? "lines" : "left"})
            const key = (param: "x" | "y" | "s" | "a" | "w") => overlayKey(index, param)
            // each line keeps its own size; only a line too wide for the frame is made smaller
            const width = (text: string, size: number) => {
                const fit = Math.min(1, 0.86 / this.textWidth({...spec, content: text}, size, false))
                return this.textWidth({...spec, content: longest}, size * fit, false)
            }
            params.update({[key("x")]: 0.5, [key("y")]: entries[0].y, [key("s")]: width(entries[0].text, entries[0].size), [key("w")]: 1, [key("a")]: 0})
            if (entries[0].start > 0) {this.key([[key("a"), 0]], 0)}
            for (const entry of entries) {
                const line = lines.indexOf(entry.text)
                const placement: Array<readonly [NumberKey, number]> = [[key("y"), entry.y], [key("s"), width(entry.text, entry.size)]]
                if (lines.length > 1) {placement.push([key("w"), (line + 0.5) / lines.length])}
                this.key(placement, entry.start)
                this.key([[key("a"), 0]], entry.start)
                this.key([[key("a"), 1]], entry.start + 0.3)
                if (entry.end < this.length - 0.01) {
                    this.key([[key("a"), 1]], entry.end - 0.3)
                    this.key([[key("a"), 0]], entry.end)
                }
            }
            for (const param of ["y", "s", "w"] as const) {
                animation.applyPreset(new Set(animation.keys(key(param)).map(k => k.id)), "constant")
            }
        }
        if (this.logoSpan !== null) {await this.logo(this.logoSpan.start + 0.2, this.logoSpan.y, this.logoSpan.height)}
    }

    /** The layer width (share of the frame width) that gives this font size, never wider than the safe area */
    textWidth(spec: Readonly<TextSpec>, size: number, cap = true): number {
        const box = textBox(spec)
        const height = size * box.height / box.fontSize
        const width = box.width / box.height * height / this.view
        return cap ? Math.min(0.86, width) : width
    }

    async logo(start: number, y: number, height: number): Promise<void> {
        const logo = await BrandKit.logo()
        if (logo === null) {return}
        let aspect = 1
        try {
            const bitmap = await createImageBitmap(logo.blob)
            aspect = bitmap.width / bitmap.height
            bitmap.close()
        } catch (_) {/* keeps a square */}
        const index = await this.studio.addOverlayBlob(logo.blob, logo.name)
        if (index < 0) {return}
        this.studio.setOverlayState(index, {placement: "screen"})
        const key = (param: "x" | "y" | "s" | "a") => overlayKey(index, param)
        this.studio.params.update({[key("x")]: 0.5, [key("y")]: y, [key("s")]: Math.min(0.5, aspect * height / this.view), [key("a")]: 0})
        this.key([[key("a"), 0]], start)
        this.key([[key("a"), 1]], start + 0.3)
    }
}

export const runWorkflow = async (studio: Studio, id: string, input: WorkflowInput): Promise<void> => {
    const workflow = Workflows.find(entry => entry.id === id)
    if (workflow === undefined) {return}
    // the whole build is one undo step
    studio.history.hold(true)
    try {
        await buildWorkflow(studio, id, workflow, input)
    } finally {
        studio.history.hold(false)
    }
}

const buildWorkflow = async (studio: Studio, id: string, workflow: Workflow, input: WorkflowInput): Promise<void> => {
    const {aspect, points} = await findDetails(input.picture, 6)
    await studio.newProject()
    studio.projectName = input.name.trim() || "Launch video"
    studio.ratio = input.ratio
    await studio.loadPicture(input.picture)
    if (input.music !== null) {await studio.loadAudio(input.music)}
    // text lanes and the logo come first in the five layers, screenshots get what is left
    const onlyTour = workflow.steps.every(step => step.kind === "tour")
    const reserve = onlyTour ? 1 : 3 + (BrandKit.get().hasLogo ? 1 : 0)
    const extras = input.extras.slice(0, Math.max(1, 5 - reserve))
    const presetCount = extras.length + 1
    const usesTour = workflow.steps.some(step => step.kind === "tour")
    const tourSlow = workflow.steps.some(step => step.kind === "tour" && step.slow)
    const wish = usesTour ? presetCount * (tourSlow ? 3 : 2) + (workflow.steps.some(step => step.kind === "end") ? 4 : 0)
        : workflow.seconds
    const length = input.music === null ? wish : fitLength(studio, wish)
    const {animation, params} = studio
    animation.duration = length
    animation.setRange(0, length)
    // a product shot: the interface floats over a dark backdrop with a soft shadow
    params.update({fill: false, shadow: 0.55, radius: 0.012, vig: 0.25})
    const build = new Builder(studio, length, input.ratio, aspect, points, workflow.flash ?? 0)
    const brand = BrandKit.get()
    const store = input.store.trim() || brand.website
    const prices = [input.oldPrice.trim() ? `was ${input.oldPrice.trim()}` : "", input.price.trim() ? `now ${input.price.trim()}` : ""]
        .filter(part => part !== "").join("   ")
    const fill = (template: string): string => template
        .replace("{name}", input.name.trim() || "Your plugin")
        .replace("{tagline}", input.tagline.trim())
        .replace("{offer}", input.offer.trim() || "Sale")
        .replace("{prices}", prices)
        .replace("{price}", input.price.trim())
        .replace("{ends}", input.ends.trim())
        .replace("{store}", store)
        .replace("{version}", input.version.trim())
        .replace("{when}", input.when.trim())
        .replace("{preset}", input.presets[0]?.trim() || "Preset one")
        .replace(/\s+/g, " ").replace(/^(\s*·\s*)+|(\s*·\s*)+$/g, "").replace(/\s*·\s*(\s*·\s*)+/g, "   ·   ").replace(/ · /g, "   ·   ").trim()

    // ---------- time: fixed steps take their bars, "fill" steps share the rest
    const bars = barsBetween(studio, 0, length)
    const grid = [...bars.filter(time => time < length - 0.5), length]
    const barLength = grid.length > 1 ? (grid[grid.length - 1] - grid[0]) / (grid.length - 1) : 2
    const sizes = workflow.steps.map(step => step.kind === "end" ? Math.max(1, Math.round((step.seconds ?? 4) / barLength))
        : step.bars === "fill" ? 0 : step.bars)
    const fixed = sizes.reduce((sum, size) => sum + size, 0)
    const fills = workflow.steps.filter((step, index) => step.kind !== "end" && sizes[index] === 0).length
    const spare = Math.max(fills, grid.length - 1 - fixed)
    const spans: Array<readonly [number, number]> = []
    let bar = 0
    workflow.steps.forEach((_, index) => {
        const count = sizes[index] === 0 ? Math.max(1, Math.floor(spare / Math.max(1, fills))) : sizes[index]
        const last = index === workflow.steps.length - 1
        const from = bar, to = last ? grid.length - 1 : Math.min(grid.length - 1, bar + count)
        spans.push([grid[Math.min(from, grid.length - 1)], grid[to]])
        bar = to
    })

    const barsIn = (start: number, end: number, pace: Pace = "bar"): Array<number> => {
        const inside = grid.filter(time => time >= start - 0.01 && time < end - 0.4)
        if (inside.length === 0 || inside[0] > start + 0.01) {inside.unshift(start)}
        if (pace === "slow") {return inside.filter((_, index) => index % 2 === 0)}
        if (pace === "half") {
            return inside.flatMap((time, index) => {
                const next = inside[index + 1] ?? end
                return next - time >= 1.6 ? [time, (time + next) / 2] : [time]
            })
        }
        return inside
    }

    for (let index = 0; index < workflow.steps.length; index++) {
        const step = workflow.steps[index]
        const [start, end] = spans[index]
        if (end - start < 0.3) {continue}
        const turn = index % 2 === 0 ? 1 : -1
        switch (step.kind) {
            case "title": {
                build.card([["big", fill(step.big)], ["accent", fill(step.accent ?? "")], ["small", fill(step.small ?? "")]], start, end, turn)
                if (step.dark) {build.exposure(start, start + 0.5, 1, 0.8)}
                if (index > 0) {build.flash(start)}
                break
            }
            case "closeups": {
                const cuts = barsIn(start, end, step.pace)
                cuts.forEach((time, cut) => {
                    build.close(build.nextDetail(), cut % 2 === 0 ? 1 : -1, time, cuts[cut + 1] ?? end)
                    if (cut > 0 || index > 0) {build.flash(time)}
                })
                break
            }
            case "features": {
                const features = input.features.map(line => line.trim()).filter(line => line !== "").slice(0, 4)
                const cuts = barsIn(start, end)
                // a close-up, then the feature over the whole interface, in turn; spare bars are close-ups
                let feature = 0
                cuts.forEach((time, cut) => {
                    const next = cuts[cut + 1] ?? end
                    if (cut % 2 === 1 && feature < features.length) {
                        build.card([["big", features[feature], 0.62]], time, next, feature % 2 === 0 ? -1 : 1)
                        feature++
                    } else {
                        build.close(build.nextDetail(), cut % 4 === 0 ? 1 : -1, time, next)
                    }
                    if (cut > 0 || index > 0) {build.flash(time)}
                })
                break
            }
            case "list": {
                const features = input.features.map(line => line.trim()).filter(line => line !== "").slice(0, 4)
                build.card([["big", fill(step.big)], ["small", features[0] ?? ""]], start, end, turn, 0.06)
                const spanLength = (end - start - 0.6) / Math.max(1, features.length)
                const line = build.lanes.small.pop()
                if (line !== undefined) {
                    features.forEach((text, feature) => build.lanes.small.push({
                        ...line, text, start: start + 0.6 + spanLength * feature, end: start + 0.6 + spanLength * (feature + 1)
                    }))
                    const lastEntry = build.lanes.small[build.lanes.small.length - 1]
                    lastEntry.end = end
                }
                break
            }
            case "reveal": {
                build.card([], start, end, turn, 0.1)
                build.exposure(start, end, 0.15, 1)
                break
            }
            case "sweep": {
                const stops = barsIn(start, end)
                const zoom = Math.min(2.6, Math.min(1, input.ratio) / (0.6 * Math.min(1, aspect)))
                stops.forEach((time, stop) => {
                    const point = build.nextDetail()
                    build.key([["zoom", zoom], ["x", point[0]], ["y", point[1]], ["fx", point[0]], ["fy", point[1]],
                        ["yaw", stop % 2 === 0 ? 9 : -9], ["pitch", 5], ["roll", 0], ["ap", 0.03]], time)
                })
                const last = build.details[(build.closeCount - 1) % build.details.length]
                build.key([["zoom", zoom * 1.06], ["x", last[0]], ["y", last[1]], ["fx", last[0]], ["fy", last[1]]], end - build.frame)
                for (const channel of ["zoom", "x", "y", "fx", "fy", "yaw"] as const) {
                    animation.applyPreset(new Set(animation.keys(channel).filter(k => k.time >= start - 0.01 && k.time < end).map(k => k.id)), "easeInOut")
                }
                break
            }
            case "loop":
            case "detailLoop": {
                // out and back to the same pose, so the last frame meets the first
                const middle = (start + end) / 2
                if (step.kind === "loop") {
                    build.card([["big", fill(step.big)], ["small", fill(step.small ?? "")]], start, end, -1, 0)
                } else {
                    build.close(build.details[0], -1, start, end, 0)
                }
                const yaw = params.values.yaw
                build.key([["yaw", -10]], start)
                build.key([["yaw", 10]], middle)
                build.key([["yaw", -10]], end)
                animation.applyPreset(new Set(animation.keys("yaw").filter(k => k.time >= start - 0.01).map(k => k.id)), "sine")
                void yaw
                break
            }
            case "tour": {
                const names = Array.from({length: presetCount}, (_, preset) => input.presets[preset]?.trim() || `Preset ${preset + 1}`)
                const segment = (end - start) / presetCount
                const cuts = step.slow ? names.map((_, preset) => start + segment * preset) : barsIn(start, end)
                for (let preset = 0; preset < extras.length; preset++) {
                    const slot = await studio.addOverlayBlob(extras[preset], extras[preset].name)
                    if (slot < 0) {break}
                    studio.setOverlayState(slot, {placement: "surface"})
                    const key = (param: "x" | "y" | "s" | "a") => overlayKey(slot, param)
                    params.update({[key("x")]: 0.5, [key("y")]: 0.5, [key("s")]: 1, [key("a")]: 0})
                    const at = start + segment * (preset + 1)
                    build.key([[key("a"), 0]], at - (step.slow ? 0.4 : build.frame))
                    build.key([[key("a"), 1]], at)
                }
                if (step.slow) {
                    build.card([["big", names[0]]], start, end, 1, 0.08)
                    const entry = build.lanes.big.pop()!
                    names.forEach((text, preset) => build.lanes.big.push({...entry, text, start: start + segment * preset,
                        end: preset === names.length - 1 ? end : start + segment * (preset + 1)}))
                } else {
                    cuts.forEach((time, cut) => {
                        const preset = Math.min(presetCount - 1, Math.floor((time - start) / segment + 1e-3))
                        build.card([["big", names[preset]]], time, cuts[cut + 1] ?? end, cut % 2 === 0 ? 1 : -1)
                        if (cut > 0) {build.flash(time)}
                    })
                }
                break
            }
            case "wipe": {
                const after = extras[0]
                build.card([["accent", "Before"]], start, end, 1, 0.05)
                // labels are upper case on the accent lane
                const entry = build.lanes.accent.pop()!
                const middle = start + (end - start) * 0.5
                build.lanes.accent.push({...entry, start, end: middle - 0.3}, {...entry, text: "AFTER", start: middle + 0.5, end})
                if (after !== undefined) {
                    const slot = await studio.addOverlayBlob(after, after.name)
                    if (slot >= 0) {
                        studio.setOverlayState(slot, {placement: "surface", reveal: "left"})
                        const key = (param: "x" | "y" | "s" | "a" | "w") => overlayKey(slot, param)
                        params.update({[key("x")]: 0.5, [key("y")]: 0.5, [key("s")]: 1, [key("a")]: 1, [key("w")]: 0})
                        build.key([[key("w"), 0]], middle - 0.4)
                        build.key([[key("w"), 1]], middle + 0.5)
                        animation.applyPreset(new Set(animation.keys(key("w")).map(k => k.id)), "easeInOut")
                    }
                }
                break
            }
            case "end": {
                const details = [input.price.trim(), store].filter(part => part !== "").join("   ·   ")
                build.card([["accent", fill(step.line)], ["big", fill("{name}")], ["small", details]], start, end, -1, 0.03, true)
                // a line that already is the name is not said twice
                if (fill(step.line).toUpperCase() === fill("{name}").toUpperCase()) {
                    const index = build.lanes.accent.findIndex(entry => entry.start >= start - 0.01)
                    if (index >= 0) {build.lanes.accent.splice(index, 1)}
                }
                if (index > 0) {build.flash(start)}
                break
            }
        }
    }
    await build.flush()
    animation.time = 0
    // another frame later (the viewport chips or "Every format") lays the same video out again, until you change it
    studio.setWorkflow(ratio => runWorkflow(studio, id, {...input, ratio}))
    studio.showMessage(`${workflow.name} built, ${length.toFixed(1)} s. Change anything, then render.`)
}
