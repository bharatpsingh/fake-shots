import {Notifier, Subscription} from "@opendaw/lib-std"

const StorageKey = "shotmeshFrame"

/**
 * The output frame set on the page: a ratio chip or a custom width and height, times a scale.
 * 1× of a chip is Full HD on the short side (1080), 2× is 4K, 4× is 8K. A custom size is its own 1×.
 * The render dialog opens on exactly this.
 */
export namespace PageFrame {
    export type State = { custom: boolean, width: number, height: number, scale: number }
    export const Scales: ReadonlyArray<number> = [1, 2, 3, 4]
    const changes = new Notifier<State>()
    let state: State = {custom: false, width: 1920, height: 1080, scale: 1}
    try {
        const saved = JSON.parse(localStorage.getItem(StorageKey) ?? "{}")
        state = {
            custom: saved.custom === true,
            width: saved.width > 0 ? saved.width : 1920,
            height: saved.height > 0 ? saved.height : 1080,
            scale: Scales.includes(saved.scale) ? saved.scale : 1
        }
    } catch (_) {/* optional */}

    export const get = (): Readonly<State> => state
    export const set = (change: Partial<State>): void => {
        state = {...state, ...change}
        try {localStorage.setItem(StorageKey, JSON.stringify(state))} catch (_) {/* optional */}
        changes.notify(state)
    }
    export const subscribe = (observer: (state: Readonly<State>) => void): Subscription => changes.subscribe(observer)

    const even = (value: number) => Math.max(16, Math.round(value / 2) * 2)
    const MaxSide = 7680
    // with Fit the preview takes the picture's own shape; its pixel size only comes close, so the exact shape is kept here
    let fit = 0
    /** The picture's own aspect while the frame is Fit, zero otherwise */
    export const setFit = (aspect: number): void => {fit = aspect}

    /** The pixel size a render makes; "ratio" is the viewport frame, or the preview's shape with Fit (the picture's own) */
    export const output = (ratio: number): [number, number] => {
        if (fit > 0 && Math.abs(ratio / fit - 1) < 0.01) {ratio = fit}
        let width: number, height: number
        if (state.custom) {
            width = state.width * state.scale
            height = state.height * state.scale
        } else {
            const short = 1080 * state.scale
            width = ratio >= 1 ? short * ratio : short
            height = ratio >= 1 ? short : short / ratio
        }
        // never past what the video encoders and the graphics card take
        const shrink = Math.min(1, MaxSide / Math.max(width, height))
        return [even(width * shrink), even(height * shrink)]
    }
}
