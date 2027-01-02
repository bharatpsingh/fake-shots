import {clamp, Notifier, Observer, Subscription} from "@opendaw/lib-std"

export type SliderKey =
    | "yaw" | "pitch" | "roll" | "zoom" | "fov" | "shake" | "shakeSpeed"
    | "ap" | "range" | "spot" | "boost" | "ca"
    | "lx" | "ly" | "lsize" | "lpow" | "amb" | "warm" | "sheen" | "lhue" | "lsat" | "rimx" | "rimy" | "rimpow" | "rimhue"
    | "flash" | "dip" | "tspeed"
    | "expo" | "bloom" | "vig" | "grain"
    | "bgBlur" | "bgBright" | "bgZoom" | "bgPar" | "radius" | "shadow" | "vol"
    | "con" | "sat" | "vib" | "hue" | "temp" | "tint" | "shd" | "hil" | "fade"
    | "pix" | "hal" | "dist" | "shp"
    | "lbox" | "gloss" | "glossPos" | "ana" | "blades" | "streak" | "streakHue" | "glitch"
    | "scan" | "scanSize" | "vhs" | "leak" | "leakHue" | "zblur" | "mblur" | "mangle" | "pxl" | "htone" | "htSize"
    | "dith" | "post" | "duo" | "duoHue" | "split" | "splitBal" | "edge" | "edgeHue" | "heat" | "prism" | "rays"
    | OverlayKey

/** Layers on top of the picture, each with its own animated numbers */
export const OverlayCount = 8
export type OverlayIndex = 0 | 1 | 2 | 3 | 4
export type OverlayParam = "x" | "y" | "s" | "r" | "a" | "w" | "b"
export type OverlayKey = `o${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}${OverlayParam}`
export const overlayKey = (index: number, param: OverlayParam): OverlayKey => `o${index + 1}${param}` as OverlayKey
export const isOverlayKey = (key: string): boolean => /^o[1-8][xysrawb]$/.test(key)

export type NumberKey = SliderKey | "x" | "y" | "fx" | "fy"
export type Values = Record<NumberKey, number> & { fill: boolean, bgColor: string }

export type SliderDef = Readonly<{ key: NumberKey, label: string, min: number, max: number, step: number }>
export type SliderGroup = Readonly<{ name: string, sliders: ReadonlyArray<SliderDef> }>

const def = (key: NumberKey, label: string, min: number, max: number, step: number): SliderDef =>
    ({key, label, min, max, step})

export const SliderGroups: ReadonlyArray<SliderGroup> = [
    {
        name: "Camera", sliders: [
            def("yaw", "Turn", -65, 65, 0.5),
            def("pitch", "Tilt", -65, 65, 0.5),
            def("roll", "Roll", -45, 45, 0.5),
            def("zoom", "Zoom", 0.08, 6, 0.01),
            def("fov", "Perspective", 8, 70, 1),
            def("x", "Pan left / right", -0.25, 1.25, 0.001),
            def("y", "Pan up / down", -0.25, 1.25, 0.001),
            def("shake", "Handheld shake", 0, 1, 0.01),
            def("shakeSpeed", "Shake speed", 0.1, 4, 0.01)
        ]
    },
    {
        name: "Lens", sliders: [
            def("ap", "Blur", 0, 0.6, 0.005),
            def("range", "Sharp zone", 0, 0.3, 0.002),
            def("spot", "Band to spot", 0, 1, 0.01),
            def("boost", "Bokeh glow", 0, 4, 0.05),
            def("ca", "Fringing", 0, 1, 0.01),
            def("ana", "Anamorphic bokeh", 1, 2, 0.01),
            def("blades", "Aperture blades", 0, 9, 1),
            def("fx", "Focus left / right", 0, 1, 0.001),
            def("fy", "Focus up / down", 0, 1, 0.001)
        ]
    },
    {
        name: "Light", sliders: [
            def("lx", "Left / right", -0.2, 1.2, 0.01),
            def("ly", "Up / down", -0.2, 1.2, 0.01),
            def("lsize", "Spread", 0.1, 2, 0.01),
            def("lpow", "Strength", 0, 3, 0.01),
            def("amb", "Ambient", 0, 1.5, 0.01),
            def("warm", "Cool to warm", -1, 1, 0.01),
            def("sheen", "Glass sheen", 0, 2, 0.01),
            def("lhue", "Light color", 0, 360, 1),
            def("lsat", "Color amount", 0, 1, 0.01),
            def("rimpow", "Rim light", 0, 3, 0.01),
            def("rimx", "Rim left / right", -0.2, 1.2, 0.01),
            def("rimy", "Rim up / down", -0.2, 1.2, 0.01),
            def("rimhue", "Rim color", 0, 360, 1),
            def("gloss", "Gloss sweep", 0, 2, 0.01),
            def("glossPos", "Gloss position", 0, 1, 0.001)
        ]
    },
    {
        name: "Background", sliders: [
            def("bgBlur", "Blur", 0, 0.25, 0.002),
            def("bgBright", "Brightness", 0, 2, 0.01),
            def("bgZoom", "Zoom", 1, 3, 0.01),
            def("bgPar", "Parallax", 0, 1, 0.01),
            def("radius", "Corners", 0, 0.08, 0.001),
            def("shadow", "Shadow", 0, 1, 0.01)
        ]
    },
    ...Array.from({length: OverlayCount}, (_, index) => ({
        name: `Layer ${index + 1}`, sliders: [
            def(overlayKey(index, "x"), "Left / right", -0.5, 1.5, 0.001),
            def(overlayKey(index, "y"), "Up / down", -0.5, 1.5, 0.001),
            def(overlayKey(index, "s"), "Size", 0.01, 2, 0.001),
            def(overlayKey(index, "r"), "Rotation", -180, 180, 0.5),
            def(overlayKey(index, "a"), "Opacity", 0, 1, 0.01),
            def(overlayKey(index, "w"), "Reveal", 0, 1, 0.001),
            def(overlayKey(index, "b"), "Blur", 0, 1, 0.005)
        ]
    })),
    {
        name: "Audio", sliders: [
            def("vol", "Volume", 0, 2, 0.01)
        ]
    },
    {
        name: "Color", sliders: [
            def("con", "Contrast", 0.5, 1.6, 0.01),
            def("sat", "Saturation", 0, 2, 0.01),
            def("vib", "Vibrance", -1, 1, 0.01),
            def("hue", "Hue", -180, 180, 0.5),
            def("temp", "Temperature", -1, 1, 0.01),
            def("tint", "Tint", -1, 1, 0.01),
            def("shd", "Shadows", -1, 1, 0.01),
            def("hil", "Highlights", -1, 1, 0.01),
            def("fade", "Fade", 0, 1, 0.01),
            def("split", "Split tone", 0, 1, 0.01),
            def("splitBal", "Split balance", -1, 1, 0.01),
            def("duo", "Duotone", 0, 1, 0.01),
            def("duoHue", "Duotone color", 0, 360, 1),
            def("post", "Posterize", 0, 1, 0.01)
        ]
    },
    {
        name: "Effects", sliders: [
            def("pix", "Screen pixels", 0, 1, 0.01),
            def("hal", "Halation", 0, 1, 0.01),
            def("dist", "Lens distortion", -0.5, 0.5, 0.005),
            def("shp", "Sharpen", 0, 1, 0.01),
            def("streak", "Streak flare", 0, 2, 0.01),
            def("streakHue", "Streak color", 0, 360, 1),
            def("glitch", "Glitch", 0, 1, 0.01),
            def("scan", "Scanlines", 0, 1, 0.01),
            def("scanSize", "Scanline size", 0, 1, 0.01),
            def("vhs", "VHS", 0, 1, 0.01),
            def("leak", "Light leak", 0, 1, 0.01),
            def("leakHue", "Leak color", 0, 360, 1),
            def("zblur", "Zoom blur", 0, 1, 0.01),
            def("mblur", "Motion blur", 0, 1, 0.01),
            def("mangle", "Motion blur angle", 0, 180, 1),
            def("pxl", "Pixelate", 0, 1, 0.01),
            def("htone", "Halftone", 0, 1, 0.01),
            def("htSize", "Halftone size", 0, 1, 0.01),
            def("dith", "Dither", 0, 1, 0.01),
            def("edge", "Edge glow", 0, 1, 0.01),
            def("edgeHue", "Edge color", 0, 360, 1),
            def("heat", "Heat wave", 0, 1, 0.01),
            def("prism", "Prism", 0, 1, 0.01),
            def("rays", "Light rays", 0, 1, 0.01)
        ]
    },
    {
        name: "Finish", sliders: [
            def("expo", "Exposure", 0.3, 3, 0.01),
            def("bloom", "Bloom", 0, 1.5, 0.01),
            def("vig", "Vignette", 0, 1, 0.01),
            def("grain", "Grain", 0, 1, 0.01),
            def("flash", "Flash to white", 0, 1, 0.01),
            def("dip", "Dip to black", 0, 1, 0.01),
            def("lbox", "Letterbox", 0, 0.25, 0.001)
        ]
    },
    {
        name: "Time", sliders: [
            def("tspeed", "Speed ramp", 0.1, 3, 0.01)
        ]
    }
]

/** Neutral: a straight front shot of the picture exactly as it is, nothing applied until you ask for it */
export const Defaults: Readonly<Values> = {
    yaw: 0, pitch: 0, roll: 0, zoom: 1, fov: 32, x: 0.5, y: 0.5, fx: 0.5, fy: 0.5, shake: 0, shakeSpeed: 1,
    ap: 0, range: 0.06, spot: 0.35, boost: 0, ca: 0,
    lx: 0.5, ly: 0.5, lsize: 0.55, lpow: 0, amb: 1, warm: 0, sheen: 0,
    expo: 1, bloom: 0, vig: 0, grain: 0, fill: false, flash: 0, dip: 0, tspeed: 1,
    lhue: 30, lsat: 0, rimx: 1, rimy: 0, rimpow: 0, rimhue: 200,
    bgBlur: 0, bgBright: 1, bgZoom: 1, bgPar: 0, radius: 0, shadow: 0, vol: 1, bgColor: "#16191b",
    con: 1, sat: 1, vib: 0, hue: 0, temp: 0, tint: 0, shd: 0, hil: 0, fade: 0,
    pix: 0, hal: 0, dist: 0, shp: 0,
    lbox: 0, gloss: 0, glossPos: 0.5, ana: 1, blades: 0, streak: 0, streakHue: 210, glitch: 0,
    scan: 0, scanSize: 0.5, vhs: 0, leak: 0, leakHue: 25, zblur: 0, mblur: 0, mangle: 0, pxl: 0, htone: 0, htSize: 0.3,
    dith: 0, post: 0, duo: 0, duoHue: 200, split: 0, splitBal: 0, edge: 0, edgeHue: 190, heat: 0, prism: 0, rays: 0,
    ...Object.fromEntries(Array.from({length: OverlayCount}, (_, index) => [
        [overlayKey(index, "x"), 0.5], [overlayKey(index, "y"), 0.5], [overlayKey(index, "s"), 0.3],
        [overlayKey(index, "r"), 0], [overlayKey(index, "a"), 1], [overlayKey(index, "w"), 1], [overlayKey(index, "b"), 0]
    ]).flat()) as Record<OverlayKey, number>
}

/** A look without the layers and the volume, for presets and saved looks that must not move them */
export const lookOnly = (values: Readonly<Partial<Values>>): Partial<Values> =>
    Object.fromEntries(Object.entries(values).filter(([key]) => !isOverlayKey(key) && key !== "vol")) as Partial<Values>

/** Every key that holds a number, these are the ones that animate. */
export const NumberKeys: ReadonlyArray<NumberKey> =
    (Object.keys(Defaults) as Array<keyof Values>).filter((key): key is NumberKey => typeof Defaults[key] === "number")

/**
 * Settings whose slider range is only where most values live: the camera, positions and light strengths can go
 * past the ends of their track. Every other setting, the effects above all, stays inside its range, because
 * a value past it breaks the picture (a negative halftone size, an effect at 150 %).
 */
const OpenRange: ReadonlySet<string> = new Set(["yaw", "pitch", "roll", "zoom", "x", "y", "fx", "fy", "lx", "ly", "rimx", "rimy",
    "lsize", "lpow", "amb", "sheen", "rimpow", "gloss", "boost", "bgBright", "bgZoom", "expo", "bloom", "streak"])
const Hues: ReadonlySet<string> = new Set(["lhue", "rimhue", "duoHue", "leakHue", "edgeHue", "streakHue"])
const Ranges: ReadonlyMap<string, SliderDef> = new Map(SliderGroups.flatMap(({sliders}) => sliders.map(slider => [slider.key, slider] as const)))

/** True if dragging or typing may take this setting past the ends of its slider */
export const isOpenRange = (key: string): boolean => OpenRange.has(key) || /^o[1-8][xyr]$/.test(key)

/** A value kept where it makes sense for its setting: inside its range, past it only where that is allowed */
export const limitValue = (key: string, value: number): number => {
    if (!Number.isFinite(value)) {return Defaults[key as NumberKey] ?? 0}
    if (Hues.has(key)) {return ((value % 360) + 360) % 360}
    if (/^o[1-8][aw]$/.test(key)) {return Math.min(1, Math.max(0, value))}
    if (/^o[1-8][sb]$/.test(key)) {return Math.max(0, value)}
    const range = Ranges.get(key)
    if (range === undefined) {return value}
    if (OpenRange.has(key)) {return range.min >= 0 ? Math.max(range.min, value) : value}
    return Math.min(range.max, Math.max(range.min, value))
}

/** Fills in what an older or partial set of values lacks and drops what does not belong. */
export const sanitize = (input: unknown): Values => {
    const values: Values = {...Defaults}
    if (typeof input !== "object" || input === null) {return values}
    const record = input as Record<string, unknown>
    for (const key of NumberKeys) {
        const value = record[key]
        if (typeof value === "number" && Number.isFinite(value)) {values[key] = limitValue(key, value)}
    }
    if (typeof record.fill === "boolean") {values.fill = record.fill}
    if (typeof record.bgColor === "string" && /^#[0-9a-f]{6}$/i.test(record.bgColor)) {values.bgColor = record.bgColor}
    return values
}

/** True if both looks render the same picture. */
export const sameValues = (a: Readonly<Values>, b: Readonly<Values>): boolean =>
    a.fill === b.fill && a.bgColor === b.bgColor && NumberKeys.every(key => Math.abs(a[key] - b[key]) < 1e-6)

export const Presets: ReadonlyArray<Partial<Values>> = [
    {},
    {
        yaw: 30, pitch: -34, roll: -10, zoom: 2.7, x: 0.47, y: 0.14, fx: 0.45, fy: 0.022,
        lx: 0.45, ly: 0.03, warm: -0.3
    },
    {
        yaw: -32, pitch: 32, roll: -10, zoom: 2.5, x: 0.23, y: 0.82, fx: 0.13, fy: 0.8,
        lx: 0.12, ly: 0.78, warm: 0.5
    },
    {
        yaw: 34, pitch: 28, roll: 10, zoom: 2.5, x: 0.58, y: 0.82, fx: 0.555, fy: 0.85,
        lx: 0.6, ly: 0.8, warm: -0.5
    },
    {
        yaw: -24, pitch: -26, roll: 9, zoom: 1.35, x: 0.5, y: 0.45, fx: 0.4, fy: 0.4,
        ap: 0.13, range: 0.07, spot: 0.2, lsize: 0.9
    }
]

/** The channels of the dope sheet, in the order and groups of the controls, plus position and focus. */
export const ChannelGroups: ReadonlyArray<Readonly<{ name: string, channels: ReadonlyArray<readonly [NumberKey, string]> }>> =
    SliderGroups.map(({name, sliders}) => ({
        name,
        channels: sliders.map(({key, label}) => [key, label] as const)
    }))

export const channelLabel = (key: NumberKey): string => {
    for (const {name, channels} of ChannelGroups) {
        const found = channels.find(([channel]) => channel === key)
        if (found !== undefined) {return `${name} · ${found[1]}`}
    }
    return key
}

/** Settings that live in a panel's Advanced fold: the panel opens with the few that shape a shot */
export const Advanced: ReadonlySet<NumberKey> = new Set<NumberKey>([
    "fov", "x", "y", "shake", "shakeSpeed",
    "range", "spot", "boost", "ca", "fx", "fy",
    "lsize", "amb", "sheen", "lhue", "lsat", "rimpow", "rimx", "rimy", "rimhue",
    "bgZoom", "bgPar", "radius", "shadow",
    "vib", "hue", "tint", "shd", "hil", "fade",
    "flash", "dip"
])

/** Strong looks that Randomise leaves alone, so a random Effects or Color panel stays a usable shot */
export const Stylised: ReadonlySet<NumberKey> = new Set<NumberKey>([
    "scan", "scanSize", "vhs", "leak", "leakHue", "zblur", "mblur", "mangle", "pxl", "htone", "htSize",
    "dith", "post", "duo", "duoHue", "split", "splitBal", "edge", "edgeHue", "heat", "prism", "rays"
])

/** Angles snap to these steps while Shift is held */
export const SnapSteps: Partial<Record<NumberKey, number>> = {
    yaw: 15, pitch: 15, roll: 15, hue: 15, lhue: 15, rimhue: 15, streakHue: 15, leakHue: 15, duoHue: 15, edgeHue: 15, mangle: 15,
    o1r: 15, o2r: 15, o3r: 15, o4r: 15, o5r: 15
}

/** A colour wheel position as RGB at full brightness, for light colours */
export const hueColor = (hue: number): [number, number, number] => {
    const h = ((hue % 360) + 360) % 360 / 60
    const x = 1 - Math.abs(h % 2 - 1)
    const [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x]
    return [r, g, b]
}

// smooth noise from three sines at unrelated rates, between -1 and 1, the same every time it is asked
export const wobble = (t: number, seed: number): number =>
    (Math.sin(t * 1.0 + seed) * 0.5 + Math.sin(t * 2.31 + seed * 1.7) * 0.3 + Math.sin(t * 4.77 + seed * 2.9) * 0.2)

/**
 * A handheld camera: small drifting turns, tilts and shifts on top of the keyed look.
 * It depends only on the time, so the preview, the export and motion blur all agree.
 */
export const shaken = (values: Readonly<Values>, time: number): Readonly<Values> => {
    if (values.shake <= 0) {return values}
    const t = time * values.shakeSpeed * 2.4, amount = values.shake
    return {
        ...values,
        yaw: values.yaw + wobble(t, 1.3) * amount * 2.2,
        pitch: values.pitch + wobble(t, 4.1) * amount * 1.8,
        roll: values.roll + wobble(t, 7.7) * amount * 0.9,
        x: values.x + wobble(t, 2.2) * amount * 0.006,
        y: values.y + wobble(t, 5.6) * amount * 0.006
    }
}

export const clampZoom = (value: number): number => clamp(value, 0.08, 6)
export const clampAngle = (value: number): number => clamp(value, -65, 65)

const StorageKey = "uiShot"

/** Holds the current look, notifies on every change and remembers it between visits. */
export class Params {
    readonly #notifier = new Notifier<Readonly<Values>>()
    readonly #values: Values = sanitize(Params.#restore())

    #saveTimeout: ReturnType<typeof setTimeout> | undefined

    get values(): Readonly<Values> {return this.#values}

    update(values: Partial<Values>): void {
        for (const [key, value] of Object.entries(values)) {
            (this.#values as Record<string, unknown>)[key] = typeof value === "number" ? limitValue(key, value) : value
        }
        this.#notifier.notify(this.#values)
        clearTimeout(this.#saveTimeout)
        this.#saveTimeout = setTimeout(() => this.#save(), 300)
    }

    subscribe(observer: Observer<Readonly<Values>>): Subscription {return this.#notifier.subscribe(observer)}

    catchupAndSubscribe(observer: Observer<Readonly<Values>>): Subscription {
        observer(this.#values)
        return this.#notifier.subscribe(observer)
    }

    #save(): void {
        try {localStorage.setItem(StorageKey, JSON.stringify(this.#values))} catch (_) {/* storage is optional */}
    }

    static #restore(): Partial<Values> {
        try {return JSON.parse(localStorage.getItem(StorageKey) ?? "{}")} catch (_) {return {}}
    }
}
