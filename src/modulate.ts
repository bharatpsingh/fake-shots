import {NumberKey, SliderGroups, Values, wobble} from "@/params"

/**
 * A setting that moves by itself on top of its keys: a wiggle (smooth random motion)
 * or the music (pulses with the loudness, so it hits on the kick).
 */
export type Modulator = { target: NumberKey | "", kind: "wiggle" | "audio", amount: number, speed: number }
export const ModulatorCount = 4
export const DefaultModulator: Readonly<Modulator> = {target: "", kind: "wiggle", amount: 0.2, speed: 1}

const ranges = new Map(SliderGroups.flatMap(({sliders}) => sliders.map(({key, min, max}) => [key, [min, max] as const])))
// what can move by itself: every slider except the volume and the speed ramp
export const ModulatorTargets = SliderGroups.flatMap(({name, sliders}) => sliders
    .filter(({key}) => key !== "vol" && key !== "tspeed")
    .map(({key, label}) => [key, `${name.startsWith("Layer") ? name : name} · ${label}`] as const))

export const sanitizeModulators = (input: unknown): Array<Modulator> => {
    const list = Array.isArray(input) ? input : []
    return Array.from({length: ModulatorCount}, (_, index) => {
        const record = (typeof list[index] === "object" && list[index] !== null ? list[index] : {}) as Record<string, unknown>
        const target = typeof record.target === "string" && ranges.has(record.target as NumberKey) ? record.target as NumberKey : ""
        const number = (value: unknown, fallback: number, min: number, max: number) =>
            typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
        return {
            target, kind: record.kind === "audio" ? "audio" : "wiggle",
            amount: number(record.amount, DefaultModulator.amount, 0, 1),
            speed: number(record.speed, DefaultModulator.speed, 0.05, 12)
        }
    })
}

/** Adds the modulators to the look at a time; "level" is the music's loudness there, from 0 to 1 */
export const modulate = (values: Readonly<Values>, modulators: ReadonlyArray<Modulator>, time: number,
                         level: (time: number) => number): Readonly<Values> => {
    let result: Values | null = null
    modulators.forEach((modulator, index) => {
        if (modulator.target === "" || modulator.amount <= 0) {return}
        const range = ranges.get(modulator.target)
        if (range === undefined) {return}
        const [min, max] = range
        const span = (max - min) * modulator.amount
        const move = modulator.kind === "wiggle"
            ? wobble(time * modulator.speed * Math.PI * 2, 3.1 + index * 5.3) * span * 0.5
            : level(time) * span
        result ??= {...values}
        result[modulator.target] = Math.max(min, Math.min(max, result[modulator.target] + move))
    })
    return result ?? values
}
