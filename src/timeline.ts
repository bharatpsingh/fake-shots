import {clamp, Notifier, Nullable, Observer, Subscription} from "@opendaw/lib-std"
import {NumberKeys, sanitize, Values} from "@/params"

export type Ease = "smooth" | "linear" | "in" | "out" | "hold"
export type Keyframe = Readonly<{ time: number, values: Readonly<Values>, ease: Ease }>
export type TimelineData = Readonly<{ duration: number, fps: number, keys: ReadonlyArray<Keyframe> }>

export const Eases: ReadonlyArray<readonly [Ease, string]> =
    [["smooth", "Smooth"], ["linear", "Linear"], ["in", "Ease in"], ["out", "Ease out"], ["hold", "Hold"]]
export const FrameRates: ReadonlyArray<number> = [24, 25, 30, 50, 60]

const ease = (kind: Ease, x: number): number => {
    switch (kind) {
        case "linear":
            return x
        case "in":
            return x * x * x
        case "out":
            return 1 - (1 - x) ** 3
        case "hold":
            return 0
        case "smooth":
            return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
    }
}

const isEase = (value: unknown): value is Ease => Eases.some(([kind]) => kind === value)

const StorageKey = "fakeShotsTimeline"
const MaxDuration = 120

/**
 * Keyframes of the whole look over time. The ease of a keyframe shapes the move towards the next one.
 * Zoom travels in log space, so zooming in from 1x to 4x feels as even as zooming out.
 */
export class Timeline {
    readonly #changes = new Notifier<this>()
    readonly #times = new Notifier<number>()

    #duration: number = 6
    #fps: number = 30
    #keys: Array<Keyframe> = []
    #time: number = 0
    #playing: boolean = false
    #saveTimeout: ReturnType<typeof setTimeout> | undefined

    constructor() {this.#load(Timeline.#restore())}

    get duration(): number {return this.#duration}
    set duration(value: number) {
        if (!Number.isFinite(value)) {return}
        this.#duration = clamp(Math.round(value * 100) / 100, 0.5, MaxDuration)
        this.#keys = this.#keys.filter(key => key.time <= this.#duration + 1e-6)
        if (this.#time > this.#duration) {this.time = this.#duration}
        this.#changed()
    }
    get fps(): number {return this.#fps}
    set fps(value: number) {
        if (!FrameRates.includes(value)) {return}
        this.#fps = value
        this.#changed()
    }
    get keys(): ReadonlyArray<Keyframe> {return this.#keys}
    get frameCount(): number {return Math.max(1, Math.round(this.#duration * this.#fps))}
    get time(): number {return this.#time}
    set time(value: number) {
        const time = clamp(value, 0, this.#duration)
        if (time === this.#time) {return}
        this.#time = time
        this.#times.notify(time)
    }
    get playing(): boolean {return this.#playing}
    set playing(value: boolean) {
        if (this.#playing === value) {return}
        this.#playing = value
        this.#changes.notify(this)
    }

    subscribeChanges(observer: Observer<this>): Subscription {return this.#changes.subscribe(observer)}
    subscribeTime(observer: Observer<number>): Subscription {return this.#times.subscribe(observer)}

    snap(time: number): number {return clamp(Math.round(time * this.#fps) / this.#fps, 0, this.#duration)}

    /** The index of the keyframe at this time, or -1. */
    keyAt(time: number): number {
        const tolerance = 0.5 / this.#fps
        return this.#keys.findIndex(key => Math.abs(key.time - time) < tolerance)
    }

    /** The look at a time, or null without keyframes. */
    valuesAt(time: number): Nullable<Values> {
        const keys = this.#keys
        if (keys.length === 0) {return null}
        if (time <= keys[0].time) {return {...keys[0].values}}
        const last = keys[keys.length - 1]
        if (time >= last.time) {return {...last.values}}
        let index = 0
        while (keys[index + 1].time <= time) {index++}
        const from = keys[index], to = keys[index + 1]
        const x = ease(from.ease, (time - from.time) / (to.time - from.time))
        const values: Values = {...from.values}
        for (const key of NumberKeys) {
            const a = from.values[key], b = to.values[key]
            values[key] = key === "zoom" && a > 0 && b > 0 ? a * (b / a) ** x : a + (b - a) * x
        }
        return values
    }

    /** Stores the look at a time, a keyframe already there is replaced. Returns its index. */
    setKey(time: number, values: Readonly<Values>): number {
        const at = this.snap(time)
        const existing = this.keyAt(at)
        const ease: Ease = existing >= 0 ? this.#keys[existing].ease : "smooth"
        if (existing >= 0) {this.#keys.splice(existing, 1)}
        this.#keys.push({time: at, values: {...values}, ease})
        this.#sort()
        this.#changed()
        return this.keyAt(at)
    }

    removeKey(index: number): void {
        if (index < 0 || index >= this.#keys.length) {return}
        this.#keys.splice(index, 1)
        this.#changed()
    }

    /** Moves a keyframe, never onto another one. Returns its new index. */
    moveKey(index: number, time: number): number {
        const key = this.#keys[index]
        if (key === undefined) {return -1}
        const at = this.snap(time)
        const other = this.keyAt(at)
        if (other >= 0 && other !== index) {return index}
        this.#keys[index] = {...key, time: at}
        this.#sort()
        this.#changed()
        return this.keyAt(at)
    }

    setEase(index: number, ease: Ease): void {
        const key = this.#keys[index]
        if (key === undefined) {return}
        this.#keys[index] = {...key, ease}
        this.#changed()
    }

    clear(): void {
        this.#keys = []
        this.#changed()
    }

    toJSON(): TimelineData {return {duration: this.#duration, fps: this.#fps, keys: this.#keys}}

    /** Replaces everything with what a project file holds. */
    load(data: unknown): void {
        this.#load(data)
        this.#changed()
        this.#times.notify(this.#time)
    }

    #load(data: unknown): void {
        if (typeof data !== "object" || data === null) {return}
        const record = data as Record<string, unknown>
        if (typeof record.duration === "number" && Number.isFinite(record.duration)) {
            this.#duration = clamp(record.duration, 0.5, MaxDuration)
        }
        if (typeof record.fps === "number" && FrameRates.includes(record.fps)) {this.#fps = record.fps}
        this.#keys = Array.isArray(record.keys)
            ? record.keys.flatMap((key: unknown) => {
                if (typeof key !== "object" || key === null) {return []}
                const {time, values, ease} = key as Record<string, unknown>
                if (typeof time !== "number" || !Number.isFinite(time)) {return []}
                return [{
                    time: clamp(time, 0, this.#duration),
                    values: sanitize(values),
                    ease: isEase(ease) ? ease : "smooth"
                }]
            })
            : []
        this.#sort()
        this.#time = clamp(this.#time, 0, this.#duration)
    }

    #sort(): void {this.#keys.sort((a, b) => a.time - b.time)}

    #changed(): void {
        this.#changes.notify(this)
        clearTimeout(this.#saveTimeout)
        this.#saveTimeout = setTimeout(() => {
            try {localStorage.setItem(StorageKey, JSON.stringify(this.toJSON()))} catch (_) {/* storage is optional */}
        }, 300)
    }

    static #restore(): unknown {
        try {return JSON.parse(localStorage.getItem(StorageKey) ?? "null")} catch (_) {return null}
    }
}
