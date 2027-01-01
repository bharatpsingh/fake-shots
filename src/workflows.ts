import {Studio} from "@/studio"
import {BrandKit} from "@/brand"
import {NumberKey, overlayKey, Values} from "@/params"
import {DefaultText, TextSpec} from "@/text"

/**
 * Workflows build a whole launch video from a few answers: the picture, the song, the plugin's name and copy.
 * Everything they make is ordinary keys and layers, so the full studio can change any of it afterwards.
 */
export type WorkflowId = "trailer" | "beatcut" | "spotlight" | "tour" | "sale" | "outnow"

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
    ratio: number
}

export type WorkflowField = "extras" | "music" | "name" | "tagline" | "features" | "presets" | "price" | "oldPrice" | "offer" | "ends" | "store"

export type Workflow = Readonly<{
    id: WorkflowId
    name: string
    detail: string
    length: string
    fields: ReadonlyArray<WorkflowField>
    needsMusic?: boolean
}>

export const Workflows: ReadonlyArray<Workflow> = [
    {id: "trailer", name: "Launch trailer", detail: "Cuts on the bars of your song, name, tagline, features and an end card",
        length: "about 30 s", fields: ["music", "name", "tagline", "features", "price", "store"]},
    {id: "beatcut", name: "Beat-cut teaser", detail: "A 15 s edit: a new camera angle every bar, a flash on each downbeat",
        length: "15 s", fields: ["music", "name"]},
    {id: "spotlight", name: "Feature spotlight", detail: "One feature, a slow move into the part of the interface that does it",
        length: "8 s", fields: ["music", "name", "tagline"]},
    {id: "tour", name: "Preset tour", detail: "Screenshots of your presets crossfade on the device, with each preset's name",
        length: "3 s per preset", fields: ["extras", "presets", "music", "name"]},
    {id: "sale", name: "Sale", detail: "The offer, old and new price and when it ends",
        length: "10 s", fields: ["music", "name", "offer", "oldPrice", "price", "ends", "store"]},
    {id: "outnow", name: "Out now", detail: "An end card with your logo, the price and where to buy",
        length: "6 s", fields: ["music", "name", "price", "store"]}
]

const CameraKeys: ReadonlyArray<NumberKey> = ["yaw", "pitch", "roll", "zoom", "x", "y", "fx", "fy"]
type Setup = Readonly<Partial<Values>>

/** Camera angles that work on any interface: close on a corner, a wide tilt, close on the middle */
const Setups: ReadonlyArray<Setup> = [
    {yaw: -14, pitch: 16, roll: 0, zoom: 1.08, x: 0.5, y: 0.5, fx: 0.5, fy: 0.5},
    {yaw: 30, pitch: -30, roll: -8, zoom: 2.4, x: 0.42, y: 0.22, fx: 0.4, fy: 0.2},
    {yaw: -30, pitch: 28, roll: -8, zoom: 2.3, x: 0.25, y: 0.78, fx: 0.22, fy: 0.78},
    {yaw: 32, pitch: 26, roll: 9, zoom: 2.3, x: 0.62, y: 0.78, fx: 0.62, fy: 0.8},
    {yaw: -22, pitch: -20, roll: 6, zoom: 1.6, x: 0.5, y: 0.42, fx: 0.5, fy: 0.42},
    {yaw: 18, pitch: 8, roll: -4, zoom: 1.9, x: 0.72, y: 0.4, fx: 0.72, fy: 0.4}
]

/** The bars of the song between two times, or a 120 bpm grid (a bar every 2 s) without music */
const barsBetween = (studio: Studio, from: number, to: number): Array<number> => {
    const downbeats = studio.beatsBetween(from, to).filter(([, down]) => down).map(([time]) => time)
    if (downbeats.length >= 2) {return downbeats}
    const bars: Array<number> = []
    for (let time = from; time < to - 0.01; time += 2) {bars.push(time)}
    return bars
}

/** The length of the video: the wish, rounded to end on a bar of the song */
const fitLength = (studio: Studio, wish: number): number => {
    const bars = barsBetween(studio, 0, wish + 4).filter(time => time > wish * 0.75)
    if (bars.length === 0) {return wish}
    return bars.reduce((best, time) => Math.abs(time - wish) < Math.abs(best - wish) ? time : best)
}

class Builder {
    readonly studio: Studio
    readonly length: number
    readonly frame: number

    constructor(studio: Studio, length: number) {
        this.studio = studio
        this.length = length
        this.frame = 1 / studio.animation.fps
    }

    clampTime(time: number): number {return this.studio.animation.snap(Math.max(0, Math.min(this.length, time)))}

    key(entries: ReadonlyArray<readonly [NumberKey, number]>, time: number): void {
        this.studio.animation.setKeys(entries, this.clampTime(time))
    }

    /** One camera setup from start to end, drifting slowly so it never sits still, cut hard into the next */
    shot(setup: Setup, start: number, end: number, drift: number = 1): void {
        const base = {...this.studio.params.values, ...setup}
        const into = CameraKeys.map(key => [key, base[key]] as const)
        const out = CameraKeys.map(key => {
            const value = base[key]
            if (key === "zoom") {return [key, value * (1 + 0.12 * drift)] as const}
            if (key === "yaw") {return [key, Math.max(-65, Math.min(65, value + 5 * drift))] as const}
            return [key, value] as const
        })
        this.key(into, start)
        this.key(out, Math.max(start + this.frame, end - this.frame))
        const animation = this.studio.animation
        const ids = new Set(CameraKeys.map(key => animation.keyAt(key, this.clampTime(start))?.id ?? -1))
        animation.applyPreset(ids, "easeOut")
    }

    flash(time: number, strength: number = 0.8): void {
        if (time <= 0.05) {return}
        this.key([["flash", 0]], time - 0.04)
        this.key([["flash", strength]], time)
        this.key([["flash", 0]], time + 0.3)
    }

    /** A text layer that fades and types on at start and fades out at end */
    async text(spec: Partial<TextSpec>, start: number, end: number,
               place: Readonly<{ x?: number, y?: number, s?: number }> = {}, typeOn: boolean = false): Promise<number> {
        const brand = BrandKit.get()
        const index = await this.studio.addText({...DefaultText, font: brand.font, color: brand.textColor, shadow: 0.35, ...spec})
        if (index < 0) {return -1}
        const key = (param: "x" | "y" | "s" | "a" | "w") => overlayKey(index, param)
        this.studio.params.update({[key("x")]: place.x ?? 0.5, [key("y")]: place.y ?? 0.5, [key("s")]: place.s ?? 0.5, [key("a")]: 1, [key("w")]: 1})
        if (typeOn) {this.studio.setOverlayState(index, {reveal: "words"})}
        const fade = 0.25
        if (start > 0) {this.key([[key("a"), 0]], start - this.frame)}
        this.key([[key("a"), 0]], start)
        this.key([[key("a"), 1]], start + fade)
        if (typeOn) {
            this.key([[key("w"), 0]], start)
            this.key([[key("w"), 1]], start + Math.min(0.9, (end - start) * 0.5))
        }
        if (end < this.length - 0.01) {
            this.key([[key("a"), 1]], end - fade)
            this.key([[key("a"), 0]], end)
        }
        return index
    }

    /** Brings a text layer back later in another place: the place cuts with Constant keys, the layer fades in */
    reuse(index: number, start: number, end: number, place: Readonly<{ x?: number, y?: number, s?: number }>): void {
        if (index < 0) {return}
        const {animation, params} = this.studio
        const values = params.values
        const params3 = (["x", "y", "s"] as const).map(param => [overlayKey(index, param), place[param] ?? values[overlayKey(index, param)]] as const)
        this.key(params3.map(([key]) => [key, values[key]] as const), 0)
        this.key(params3, start)
        animation.applyPreset(new Set(params3.map(([key]) => animation.keyAt(key, 0)?.id ?? -1)), "constant")
        const alpha = overlayKey(index, "a")
        this.key([[alpha, 0]], start)
        this.key([[alpha, 1]], start + 0.25)
        if (end < this.length - 0.01) {
            this.key([[alpha, 1]], end - 0.25)
            this.key([[alpha, 0]], end)
        }
    }

    /** One text layer that shows its lines one after another, each in its own span, dipping between them */
    async sequence(lines: ReadonlyArray<string>, spans: ReadonlyArray<readonly [number, number]>, spec: Partial<TextSpec>,
                   place: Readonly<{ x?: number, y?: number, s?: number }>): Promise<number> {
        if (lines.length === 0) {return -1}
        const first = spans[0][0], last = spans[spans.length - 1][1]
        const index = await this.text({...spec, content: lines.join("\n")}, first, last, place)
        if (index < 0) {return -1}
        this.studio.setOverlayState(index, {reveal: "lines"})
        const {animation} = this.studio
        const reveal = overlayKey(index, "w"), alpha = overlayKey(index, "a")
        spans.forEach(([start], line) => {
            this.key([[reveal, (line + 0.5) / lines.length]], start)
            if (line > 0) {
                this.key([[alpha, 1]], start - 0.2)
                this.key([[alpha, 0]], start)
                this.key([[alpha, 1]], start + 0.25)
            }
        })
        animation.applyPreset(new Set(animation.keys(reveal).map(key => key.id)), "constant")
        return index
    }

    /** The brand logo as a flat layer, shown from start to the end */
    async logo(start: number, place: Readonly<{ x: number, y: number, s: number }>): Promise<number> {
        const logo = await BrandKit.logo()
        if (logo === null) {return -1}
        const index = await this.studio.addOverlayBlob(logo.blob, logo.name)
        if (index < 0) {return -1}
        this.studio.setOverlayState(index, {placement: "screen"})
        const key = (param: "x" | "y" | "s" | "a") => overlayKey(index, param)
        this.studio.params.update({[key("x")]: place.x, [key("y")]: place.y, [key("s")]: place.s, [key("a")]: 1})
        if (start > 0) {
            this.key([[key("a"), 0]], start)
            this.key([[key("a"), 1]], start + 0.3)
        }
        return index
    }

    /** Darkens the picture under an end card so the text reads (exposure, so the text layers stay bright) */
    dim(start: number, amount: number = 0.4): void {
        const exposure = this.studio.params.values.expo
        this.key([["expo", exposure]], start)
        this.key([["expo", Math.max(0.3, exposure * amount)]], start + 0.5)
    }

    /** A camera cut on every bar from start to end, with a flash on each downbeat */
    beatCut(start: number, end: number, flashes: boolean = true, offset: number = 0): void {
        const bars = barsBetween(this.studio, start, end).filter(time => time >= start - 0.01 && time < end - 0.2)
        if (bars.length === 0 || bars[0] > start + 0.01) {bars.unshift(start)}
        bars.forEach((time, index) => {
            const next = bars[index + 1] ?? end
            this.shot(Setups[(index + offset) % Setups.length], time, next, index % 2 === 0 ? 1 : -1)
            if (flashes && index > 0) {this.flash(time)}
        })
    }
}

const isPortrait = (ratio: number) => ratio > 0 && ratio < 0.9

export const runWorkflow = async (studio: Studio, id: WorkflowId, input: WorkflowInput): Promise<void> => {
    await studio.newProject()
    studio.projectName = input.name.trim() || "Launch video"
    studio.ratio = input.ratio
    await studio.loadPicture(input.picture)
    if (input.music !== null) {await studio.loadAudio(input.music)}
    const wish = id === "trailer" ? 30 : id === "beatcut" ? 15 : id === "spotlight" ? 8 : id === "sale" ? 10 : id === "outnow" ? 6
        : Math.max(1, Math.min(4, input.extras.length) + 1) * 3
    const length = input.music === null ? wish : fitLength(studio, wish)
    const {animation} = studio
    animation.duration = length
    animation.setRange(0, length)
    const build = new Builder(studio, length)
    const brand = BrandKit.get()
    const portrait = isPortrait(input.ratio)
    const title = (size: number) => portrait ? Math.min(0.86, size * 1.5) : size
    const name = input.name.trim() || "Your plugin"
    const store = input.store.trim() || brand.website
    /** The closing card: a line such as "Out now", the name, price and store, and the logo. Layers passed in move here */
    const endCard = async (start: number, line: string, reuse: Readonly<{ line?: number, name?: number }> = {}) => {
        build.dim(start)
        const hasLogo = brand.hasLogo
        await build.logo(start, {x: 0.5, y: portrait ? 0.3 : 0.24, s: portrait ? 0.3 : 0.14})
        const top = hasLogo ? (portrait ? 0.44 : 0.42) : 0.36
        const linePlace = {y: top, s: title(0.22)}, namePlace = {y: top + (portrait ? 0.09 : 0.13), s: title(0.5)}
        if (reuse.line !== undefined && reuse.line >= 0) {build.reuse(reuse.line, start, length, linePlace)}
        else {await build.text({content: line, weight: 400, color: brand.color}, start, length, linePlace)}
        if (reuse.name !== undefined && reuse.name >= 0) {build.reuse(reuse.name, start + 0.15, length, namePlace)}
        else {await build.text({content: name, weight: 800}, start + 0.15, length, namePlace)}
        const details = [input.price.trim(), store].filter(part => part !== "").join("\n")
        if (details !== "") {
            await build.text({content: details, weight: 400}, start + 0.35, length, {y: top + (portrait ? 0.2 : 0.3), s: title(0.3)})
        }
    }
    switch (id) {
        case "beatcut": {
            build.beatCut(0, length)
            await build.text({content: name, weight: 800}, Math.max(0, length - 3), length, {y: 0.5, s: title(0.55)})
            break
        }
        case "trailer": {
            build.beatCut(0, length)
            const bars = barsBetween(studio, 0, length)
            const at = (index: number) => bars[Math.min(bars.length - 1, index)] ?? index * 2
            const opening = await build.text({content: name, weight: 800}, 0, at(2), {y: 0.5, s: title(0.6)})
            // tagline and features share one layer, a line at a time
            const copy = [input.tagline.trim(), ...input.features.map(line => line.trim())].filter(line => line !== "").slice(0, 4)
            const endStart = Math.max(at(3), length - 5)
            const span = (endStart - at(2)) / Math.max(1, copy.length)
            await build.sequence(copy, copy.map((_, index) => [at(2) + span * index, at(2) + span * (index + 1)] as const),
                {weight: 600}, {y: portrait ? 0.78 : 0.82, s: title(0.5)})
            await endCard(endStart, "Out now", {name: opening})
            break
        }
        case "spotlight": {
            build.shot({yaw: -26, pitch: 22, roll: -5, zoom: 1.5, x: 0.45, y: 0.45, fx: 0.45, fy: 0.45}, 0, length * 0.55, 1.2)
            build.shot({yaw: 20, pitch: -14, roll: 4, zoom: 2.6, x: 0.55, y: 0.5, fx: 0.55, fy: 0.5}, length * 0.55, length, 1)
            build.flash(length * 0.55, 0.6)
            await build.text({content: input.tagline.trim() || name, weight: 600}, 0.3, length * 0.55, {y: portrait ? 0.78 : 0.82, s: title(0.5)}, true)
            await build.text({content: name, weight: 800}, length * 0.6, length, {y: portrait ? 0.78 : 0.82, s: title(0.45)})
            break
        }
        case "tour": {
            const extras = input.extras.slice(0, 4)
            const count = extras.length + 1
            const segment = length / count
            // one slow turn across the whole tour, the screenshots swap on the device
            build.shot({yaw: -24, pitch: 18, roll: -4, zoom: 1.35, x: 0.5, y: 0.5, fx: 0.5, fy: 0.5}, 0, length, 1.4)
            for (let index = 0; index < extras.length; index++) {
                const slot = await studio.addOverlayBlob(extras[index], extras[index].name)
                if (slot < 0) {break}
                studio.setOverlayState(slot, {placement: "surface"})
                const key = (param: "x" | "y" | "s" | "a") => overlayKey(slot, param)
                studio.params.update({[key("x")]: 0.5, [key("y")]: 0.5, [key("s")]: 1, [key("a")]: 0})
                const start = segment * (index + 1)
                build.key([[key("a"), 0]], start - 0.35)
                build.key([[key("a"), 1]], start)
            }
            const names = Array.from({length: count}, (_, index) => input.presets[index]?.trim() || `Preset ${index + 1}`)
            await build.sequence(names, names.map((_, index) => [segment * index, segment * (index + 1)] as const),
                {weight: 600}, {y: portrait ? 0.82 : 0.85, s: title(0.4)})
            break
        }
        case "sale": {
            const cut = length * 0.6
            build.beatCut(0, cut, true)
            build.shot(Setups[0], cut, length, 0.6)
            const offer = await build.text({content: input.offer.trim() || "Sale", weight: 800, color: brand.color}, 0.2, cut, {y: 0.42, s: title(0.6)})
            const prices = [input.oldPrice.trim() ? `was ${input.oldPrice.trim()}` : "", input.price.trim() ? `now ${input.price.trim()}` : ""]
                .filter(part => part !== "").join("   ")
            const facts = [prices, input.ends.trim()].filter(part => part !== "").join("\n")
            if (facts !== "") {await build.text({content: facts, weight: 600}, 1.2, cut, {y: portrait ? 0.62 : 0.66, s: title(0.42)})}
            await endCard(cut, input.offer.trim() || "Sale", {line: offer})
            break
        }
        case "outnow": {
            build.shot(Setups[4], 0, length, 0.8)
            await endCard(0.4, "Out now")
            break
        }
    }
    animation.time = 0
    studio.history.touch()
    studio.showMessage(`${Workflows.find(entry => entry.id === id)?.name} built, ${length.toFixed(1)} s. Change anything, then render.`)
}
