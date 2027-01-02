import {clamp, Notifier, Nullable, Observer, Subscription} from "@opendaw/lib-std"
import {NumberKey, NumberKeys, sanitize, Values} from "@/params"

/** How a key moves to the next one. Bezier follows the handles, elastic and bounce settle into the next key. */
export type Interp = "bezier" | "linear" | "constant" | "elastic" | "bounce" | "spring" | "softSpring"
/** auto: shaped from the neighbours (Blender's auto clamped), aligned: both sides stay in line, free: independent */
export type HandleMode = "auto" | "aligned" | "free"
/** Offset of a handle from its key, in seconds and in the unit of the value */
export type Handle = Readonly<{ dt: number, dv: number }>
export type Key = Readonly<{
    id: number, time: number, value: number, interp: Interp, mode: HandleMode, left: Handle, right: Handle
}>
export type KeyRef = Readonly<{ channel: NumberKey, key: Key }>
export type AnimationData = Readonly<{
    duration: number, fps: number, start: number, end: number,
    channels: Partial<Record<NumberKey, ReadonlyArray<Key>>>
}>

export type Preset =
    "auto" | "linear" | "constant" | "easeInOut" | "easeIn" | "easeOut" | "sine" | "cubic" | "expo" | "back" | "elastic" | "bounce" | "spring" | "softSpring"

export const Presets: ReadonlyArray<readonly [Preset, string]> = [
    ["auto", "Auto (smooth)"], ["linear", "Linear"], ["constant", "Constant"],
    ["easeInOut", "Ease in & out"], ["easeIn", "Ease in"], ["easeOut", "Ease out"],
    ["sine", "Sine"], ["cubic", "Cubic"], ["expo", "Expo"], ["back", "Back (overshoot)"],
    ["elastic", "Elastic"], ["bounce", "Bounce"], ["spring", "Spring"], ["softSpring", "Soft spring"]
]

// CSS-style cubic-bezier control points of each ease, over the segment from 0 to 1
const Beziers: Partial<Record<Preset, readonly [number, number, number, number]>> = {
    easeInOut: [0.42, 0, 0.58, 1], easeIn: [0.42, 0, 1, 1], easeOut: [0, 0, 0.58, 1],
    sine: [0.37, 0, 0.63, 1], cubic: [0.65, 0, 0.35, 1], expo: [0.87, 0, 0.13, 1], back: [0.68, -0.55, 0.32, 1.55]
}

export const FrameRates: ReadonlyArray<number> = [24, 25, 30, 50, 60]

const elastic = (x: number): number =>
    x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1
const bounce = (x: number): number => {
    const n = 7.5625, d = 2.75
    if (x < 1 / d) {return n * x * x}
    if (x < 2 / d) {return n * (x -= 1.5 / d) * x + 0.75}
    if (x < 2.5 / d) {return n * (x -= 2.25 / d) * x + 0.9375}
    return n * (x -= 2.625 / d) * x + 0.984375
}

/**
 * A damped spring: overshoots and settles like something with weight, the motion of modern app promos.
 * Shifted a hair so it lands exactly on the next key.
 */
const springCurve = (damping: number, wobbles: number) => {
    const raw = (x: number) => 1 - Math.exp(-damping * x) * Math.cos(wobbles * Math.PI * x)
    const end = raw(1)
    return (x: number): number => x <= 0 ? 0 : x >= 1 ? 1 : raw(x) + (1 - end) * x
}
const spring = springCurve(6, 3)
const softSpring = springCurve(5, 1.6)

const cubic = (a: number, b: number, c: number, d: number, u: number): number => {
    const v = 1 - u
    return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d
}

/** The value between two keys at a time inside their segment. */
const segmentValue = (k0: Key, k1: Key, time: number): number => {
    const span = k1.time - k0.time
    if (span <= 0) {return k1.value}
    const x = (time - k0.time) / span
    switch (k0.interp) {
        case "constant":
            return k0.value
        case "linear":
            return k0.value + (k1.value - k0.value) * x
        case "elastic":
            return k0.value + (k1.value - k0.value) * elastic(x)
        case "bounce":
            return k0.value + (k1.value - k0.value) * bounce(x)
        case "spring":
            return k0.value + (k1.value - k0.value) * spring(x)
        case "softSpring":
            return k0.value + (k1.value - k0.value) * softSpring(x)
        case "bezier": {
            // handles longer than the segment are shortened, which keeps time running forward
            const out = Math.min(1, span / Math.max(1e-9, k0.right.dt))
            const into = Math.min(1, span / Math.max(1e-9, -k1.left.dt))
            const t1 = k0.time + k0.right.dt * out, v1 = k0.value + k0.right.dv * out
            const t2 = k1.time + k1.left.dt * into, v2 = k1.value + k1.left.dv * into
            let low = 0, high = 1, u = x
            for (let step = 0; step < 32; step++) {
                const at = cubic(k0.time, t1, t2, k1.time, u)
                if (Math.abs(at - time) < 1e-7) {break}
                if (at < time) {low = u} else {high = u}
                u = (low + high) / 2
            }
            return cubic(k0.value, v1, v2, k1.value, u)
        }
    }
}

const StorageKey = "fakeShotsAnimation"
const LegacyStorageKey = "fakeShotsTimeline"
const MaxDuration = 120

let nextId = 1

/**
 * Every number of the look can be its own animation channel with its own keys,
 * like the channels of Blender's dope sheet and graph editor.
 */
export class Animation {
    readonly #changes = new Notifier<this>()
    readonly #times = new Notifier<number>()

    #duration: number = 6
    #fps: number = 30
    #start: number = 0
    #end: number = 6
    #channels: Map<NumberKey, Array<Key>> = new Map()
    #time: number = 0
    #saveTimeout: ReturnType<typeof setTimeout> | undefined

    constructor() {this.#load(Animation.#restore())}

    // --- scene

    get duration(): number {return this.#duration}
    set duration(value: number) {
        if (!Number.isFinite(value)) {return}
        const wasFull = this.#end >= this.#duration - 1e-6
        this.#duration = clamp(Math.round(value * 100) / 100, 0.5, MaxDuration)
        this.#start = Math.min(this.#start, this.#duration - 1 / this.#fps)
        this.#end = wasFull ? this.#duration : Math.min(this.#end, this.#duration)
        if (this.#time > this.#duration) {this.time = this.#duration}
        this.#changed()
    }
    get fps(): number {return this.#fps}
    set fps(value: number) {
        if (!FrameRates.includes(value)) {return}
        this.#fps = value
        this.#changed()
    }
    /** The play range, playback loops inside it and the export renders it. */
    get start(): number {return this.#start}
    get end(): number {return this.#end}
    setRange(start: number, end: number): void {
        const frame = 1 / this.#fps
        this.#start = clamp(this.snap(start), 0, this.#duration - frame)
        this.#end = clamp(this.snap(end), this.#start + frame, this.#duration)
        this.#changed()
    }
    get frameCount(): number {return Math.max(1, Math.round((this.#end - this.#start) * this.#fps))}
    get time(): number {return this.#time}
    set time(value: number) {
        const time = clamp(value, 0, this.#duration)
        if (time === this.#time) {return}
        this.#time = time
        this.#times.notify(time)
    }

    subscribeChanges(observer: Observer<this>): Subscription {return this.#changes.subscribe(observer)}
    subscribeTime(observer: Observer<number>): Subscription {return this.#times.subscribe(observer)}

    snap(time: number): number {return Math.round(time * this.#fps) / this.#fps}
    frameOf(time: number): number {return Math.round(time * this.#fps)}

    // --- reading

    get isEmpty(): boolean {return this.#channels.size === 0}
    get animatedKeys(): ReadonlyArray<NumberKey> {return NumberKeys.filter(key => this.#channels.has(key))}
    keys(channel: NumberKey): ReadonlyArray<Key> {return this.#channels.get(channel) ?? []}
    isAnimated(channel: NumberKey): boolean {return this.#channels.has(channel)}

    /** All keys, with their channel. */
    allKeys(): Array<KeyRef> {
        return Array.from(this.#channels, ([channel, keys]) => keys.map(key => ({channel, key}))).flat()
    }

    keyAt(channel: NumberKey, time: number): Nullable<Key> {
        // the same frame setKeys writes to, a time halfway between frames must find the key it made
        const at = this.snap(clamp(time, 0, this.#duration)), tolerance = 0.5 / this.#fps
        return this.keys(channel).find(key => Math.abs(key.time - at) < tolerance) ?? null
    }

    valueAt(channel: NumberKey, time: number): Nullable<number> {
        const keys = this.#channels.get(channel)
        if (keys === undefined || keys.length === 0) {return null}
        if (!(time > keys[0].time)) {return keys[0].value}
        const last = keys[keys.length - 1]
        if (time >= last.time) {return last.value}
        let index = 0
        while (keys[index + 1].time <= time) {index++}
        return segmentValue(keys[index], keys[index + 1], time)
    }

    /** The look at a time: animated channels from their keys, everything else from the base. */
    valuesAt(base: Readonly<Values>, time: number): Values {
        const values: Values = {...base}
        for (const [channel] of this.#channels) {
            const value = this.valueAt(channel, time)
            if (value !== null) {values[channel] = value}
        }
        return values
    }

    /** The times of all keys, sorted and without doubles. */
    keyTimes(): Array<number> {
        const frames = new Set(this.allKeys().map(({key}) => this.frameOf(key.time)))
        return Array.from(frames).sort((a, b) => a - b).map(frame => frame / this.#fps)
    }

    // --- writing

    /** Sets keys at a time, a key already there keeps its interpolation and handles. */
    setKeys(entries: ReadonlyArray<readonly [NumberKey, number]>, time: number): void {
        const at = this.snap(clamp(time, 0, this.#duration))
        for (const [channel, value] of entries) {
            const keys = this.#channels.get(channel) ?? []
            const index = keys.findIndex(key => Math.abs(key.time - at) < 0.5 / this.#fps)
            if (index >= 0) {
                keys[index] = {...keys[index], value}
            } else {
                keys.push({id: nextId++, time: at, value, interp: "bezier", mode: "auto", left: {dt: 0, dv: 0}, right: {dt: 0, dv: 0}})
            }
            this.#channels.set(channel, keys)
        }
        this.#changed()
    }

    removeKeys(ids: ReadonlySet<number>): void {
        for (const [channel, keys] of this.#channels) {
            const rest = keys.filter(key => !ids.has(key.id))
            if (rest.length === 0) {this.#channels.delete(channel)} else {this.#channels.set(channel, rest)}
        }
        this.#changed()
    }

    /** Trades the keys of two channels, used when two layers change places */
    swapChannels(pairs: ReadonlyArray<readonly [NumberKey, NumberKey]>): void {
        for (const [a, b] of pairs) {
            const keysA = this.#channels.get(a), keysB = this.#channels.get(b)
            this.#channels.delete(a)
            this.#channels.delete(b)
            if (keysB !== undefined) {this.#channels.set(a, keysB)}
            if (keysA !== undefined) {this.#channels.set(b, keysA)}
        }
        this.#changed()
    }

    removeChannel(channel: NumberKey): void {
        this.#channels.delete(channel)
        this.#changed()
    }

    /** Moves keys to new times and values, used while dragging. Call settle() when the drag ends. */
    transform(changes: ReadonlyMap<number, { time?: number, value?: number }>): void {
        for (const [channel, keys] of this.#channels) {
            this.#channels.set(channel, keys.map(key => {
                const change = changes.get(key.id)
                if (change === undefined) {return key}
                return {
                    ...key,
                    time: change.time === undefined ? key.time : clamp(change.time, 0, this.#duration),
                    value: change.value ?? key.value
                }
            }))
        }
        this.#changed()
    }

    /** Ends a drag: snaps to frames, and moved keys replace keys they landed on. */
    settle(moved: ReadonlySet<number>): void {
        for (const [channel, keys] of this.#channels) {
            const byFrame = new Map<number, Key>()
            for (const key of keys) {
                const snapped = {...key, time: this.snap(key.time)}
                const frame = this.frameOf(snapped.time)
                const existing = byFrame.get(frame)
                if (existing === undefined || moved.has(key.id) || !moved.has(existing.id)) {byFrame.set(frame, snapped)}
            }
            this.#channels.set(channel, Array.from(byFrame.values()))
        }
        this.#changed()
    }

    /** Moves a handle, the key's interpolation becomes bezier. Aligned keeps the other handle in line. */
    setHandle(id: number, side: "left" | "right", handle: Handle, aligned: boolean): void {
        for (const [channel, keys] of this.#channels) {
            const index = keys.findIndex(key => key.id === id)
            if (index < 0) {continue}
            const key = keys[index]
            const dt = side === "left" ? Math.min(-1e-4, handle.dt) : Math.max(1e-4, handle.dt)
            const next: { -readonly [K in keyof Key]: Key[K] } = {...key, mode: aligned ? "aligned" : "free", [side]: {dt, dv: handle.dv}}
            if (aligned) {
                const other = side === "left" ? key.right : key.left
                const length = Math.hypot(other.dt, other.dv) || Math.abs(dt)
                const slope = handle.dv / dt
                const otherDt = (side === "left" ? 1 : -1) * length / Math.hypot(1, slope)
                next[side === "left" ? "right" : "left"] = {dt: otherDt, dv: otherDt * slope}
            }
            if (side === "right") {next.interp = "bezier"}
            keys[index] = next
            if (side === "left" && index > 0) {keys[index - 1] = {...keys[index - 1], interp: "bezier"}}
            this.#channels.set(channel, keys)
            this.#changed()
            return
        }
    }

    /** Shapes the moves that start at these keys, like Blender's interpolation and easing menu. */
    applyPreset(ids: ReadonlySet<number>, preset: Preset): void {
        for (const keys of this.#channels.values()) {
            keys.forEach((key, index) => {
                if (ids.has(key.id)) {Animation.#shape(keys, index, preset)}
            })
        }
        this.#changed()
    }

    static #shape(keys: Array<Key>, index: number, preset: Preset): void {
        const key = keys[index]
        const next = keys[index + 1]
        if (preset === "linear" || preset === "constant" || preset === "elastic" || preset === "bounce" || preset === "spring" || preset === "softSpring") {
            keys[index] = {...key, interp: preset}
            return
        }
        const points = Beziers[preset]
        if (preset === "auto" || points === undefined || next === undefined) {
            keys[index] = {...key, interp: "bezier", mode: preset === "auto" ? "auto" : key.mode}
            return
        }
        const [x1, y1, x2, y2] = points
        const span = next.time - key.time
        const change = next.value - key.value
        keys[index] = {...key, interp: "bezier", mode: "free", right: {dt: x1 * span, dv: y1 * change}}
        keys[index + 1] = {...next, mode: "free", left: {dt: (x2 - 1) * span, dv: (y2 - 1) * change}}
    }

    /** Keys as a clipboard, times relative to the earliest. */
    copy(ids: ReadonlySet<number>): Array<{ channel: NumberKey, key: Key }> {
        const picked = this.allKeys().filter(({key}) => ids.has(key.id))
        const first = Math.min(...picked.map(({key}) => key.time))
        return picked.map(({channel, key}) => ({channel, key: {...key, time: key.time - first}}))
    }

    /** Pastes a clipboard at a time, returns the ids of the new keys. */
    paste(clipboard: ReadonlyArray<{ channel: NumberKey, key: Key }>, time: number): Set<number> {
        const ids = new Set<number>()
        for (const {channel, key} of clipboard) {
            const at = this.snap(clamp(time + key.time, 0, this.#duration))
            const keys = (this.#channels.get(channel) ?? []).filter(other => this.frameOf(other.time) !== this.frameOf(at))
            const id = nextId++
            keys.push({...key, id, time: at})
            ids.add(id)
            this.#channels.set(channel, keys)
        }
        this.#changed()
        return ids
    }

    clear(): void {
        this.#channels.clear()
        this.#changed()
    }

    // --- files

    toJSON(): AnimationData {
        return {
            duration: this.#duration, fps: this.#fps, start: this.#start, end: this.#end,
            channels: Object.fromEntries(this.#channels)
        }
    }

    /** Replaces everything with what a project file or the undo history holds. */
    load(data: unknown): void {
        // a file without keys starts with none, it does not keep the keys of the last project
        this.#load(typeof data === "object" && data !== null ? data : {})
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
        // at least a frame long, a range of zero length would make the looping playhead NaN
        const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)
        this.#start = finite(record.start) ? clamp(record.start, 0, this.#duration - 1 / this.#fps) : 0
        this.#end = finite(record.end) ? clamp(record.end, this.#start, this.#duration) : this.#duration
        if (this.#end <= this.#start) {this.#end = this.#duration}
        this.#channels = new Map()
        if (typeof record.channels === "object" && record.channels !== null) {
            for (const channel of NumberKeys) {
                const keys = (record.channels as Record<string, unknown>)[channel]
                if (!Array.isArray(keys)) {continue}
                const parsed = keys.flatMap((key: unknown) => Animation.#parseKey(key, this.#duration))
                if (parsed.length > 0) {this.#channels.set(channel, parsed)}
            }
        } else if (Array.isArray(record.keys)) {
            this.#migrate(record.keys)
        }
        this.#time = clamp(this.#time, 0, this.#duration)
        this.#refresh()
    }

    /** Older projects stored the whole look per key, every number that changes becomes a channel. */
    #migrate(snapshots: ReadonlyArray<unknown>): void {
        const keys = snapshots.flatMap((item: unknown) => {
            if (typeof item !== "object" || item === null) {return []}
            const {time, values, ease} = item as Record<string, unknown>
            return typeof time === "number" ? [{time, values: sanitize(values), ease}] : []
        }).sort((a, b) => a.time - b.time)
        const presetOf = (ease: unknown): Preset =>
            ease === "linear" ? "linear" : ease === "hold" ? "constant" : ease === "in" ? "easeIn" : ease === "out" ? "easeOut" : "easeInOut"
        for (const channel of NumberKeys) {
            if (keys.every(({values}) => Math.abs(values[channel] - keys[0].values[channel]) < 1e-9)) {continue}
            this.#channels.set(channel, keys.map(({time, values}) => ({
                id: nextId++, time: clamp(time, 0, this.#duration), value: values[channel],
                interp: "bezier" as Interp, mode: "auto" as HandleMode, left: {dt: 0, dv: 0}, right: {dt: 0, dv: 0}
            })))
        }
        // auto handles first, an ease then fixes the handles on both sides of its move
        this.#refresh()
        for (const channelKeys of this.#channels.values()) {
            for (let index = 0; index < channelKeys.length; index++) {
                Animation.#shape(channelKeys, index, presetOf(keys[index]?.ease))
            }
        }
    }

    static #parseKey(input: unknown, duration: number): Array<Key> {
        if (typeof input !== "object" || input === null) {return []}
        const record = input as Record<string, unknown>
        const number = (value: unknown, fallback: number) => typeof value === "number" && Number.isFinite(value) ? value : fallback
        const handle = (value: unknown, side: number): Handle => {
            const h = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>
            return {dt: side * Math.abs(number(h.dt, 0)), dv: number(h.dv, 0)}
        }
        if (!Number.isFinite(record.time) || !Number.isFinite(record.value)) {return []}
        const interps: ReadonlyArray<Interp> = ["bezier", "linear", "constant", "elastic", "bounce", "spring", "softSpring"]
        const modes: ReadonlyArray<HandleMode> = ["auto", "aligned", "free"]
        return [{
            id: nextId++,
            time: clamp(record.time as number, 0, duration),
            value: record.value as number,
            interp: interps.includes(record.interp as Interp) ? record.interp as Interp : "bezier",
            mode: modes.includes(record.mode as HandleMode) ? record.mode as HandleMode : "auto",
            left: handle(record.left, -1),
            right: handle(record.right, 1)
        }]
    }

    /** Sorts every channel and shapes the handles of auto keys from their neighbours. */
    #refresh(): void {
        for (const [channel, keys] of this.#channels) {
            keys.sort((a, b) => a.time - b.time)
            keys.forEach((key, index) => {
                if (key.mode !== "auto") {return}
                const previous = keys[index - 1], next = keys[index + 1]
                const leftSpan = previous === undefined ? 0 : key.time - previous.time
                const rightSpan = next === undefined ? 0 : next.time - key.time
                let slope = 0
                if (previous !== undefined && next !== undefined) {
                    const extreme = (key.value - previous.value) * (next.value - key.value) <= 0
                    if (!extreme) {
                        slope = (next.value - previous.value) / (next.time - previous.time)
                        // clamped, so the curve never overshoots a neighbour
                        const limit = Math.min(
                            Math.abs(next.value - key.value) / Math.max(1e-9, rightSpan / 3),
                            Math.abs(key.value - previous.value) / Math.max(1e-9, leftSpan / 3))
                        slope = clamp(slope, -limit, limit)
                    }
                }
                keys[index] = {
                    ...key,
                    left: {dt: -leftSpan / 3 || -1 / (3 * this.#fps), dv: -slope * leftSpan / 3},
                    right: {dt: rightSpan / 3 || 1 / (3 * this.#fps), dv: slope * rightSpan / 3}
                }
            })
            this.#channels.set(channel, keys)
        }
    }

    #changed = (): void => {
        this.#refresh()
        this.#changes.notify(this)
        clearTimeout(this.#saveTimeout)
        this.#saveTimeout = setTimeout(() => {
            try {localStorage.setItem(StorageKey, JSON.stringify(this.toJSON()))} catch (_) {/* storage is optional */}
        }, 300)
    }

    static #restore(): unknown {
        try {
            return JSON.parse(localStorage.getItem(StorageKey) ?? localStorage.getItem(LegacyStorageKey) ?? "null")
        } catch (_) {
            return null
        }
    }
}
