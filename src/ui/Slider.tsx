import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Defaults, NumberKey, SliderDef, SliderGroups, SnapSteps} from "@/params"
import {Locks} from "@/locks"
import {Icon} from "@/ui/icons"

// Shift held: angles snap to whole steps while dragging
let shiftHeld = false
window.addEventListener("keydown", event => {if (event.key === "Shift") {shiftHeld = true}})
window.addEventListener("keyup", event => {if (event.key === "Shift") {shiftHeld = false}})
window.addEventListener("blur", () => shiftHeld = false)
import {Studio} from "@/studio"

type Construct = { lifecycle: Lifecycle, studio: Studio, def: SliderDef }

const digits = (step: number): number => step >= 1 ? 0 : step >= 0.5 ? 1 : step < 0.005 ? 3 : 2

/**
 * The keyframe diamond next to a number, coloured like Blender's fields:
 * animated, keyed on this frame, or changed but not keyed yet.
 */
const KeyButton = ({lifecycle, studio, channels, label}: {
    lifecycle: Lifecycle, studio: Studio, channels: ReadonlyArray<NumberKey>, label: string
}) => {
    const {animation} = studio
    const button: HTMLButtonElement = (
        <button className="kf" aria-label={`Key ${label}`}
                title="Key at the playhead, or remove the key there"
                onclick={(event: MouseEvent) => {
                    event.preventDefault()
                    studio.toggleKeys(channels)
                }}/>
    )
    const update = () => {
        const animated = channels.some(channel => animation.isAnimated(channel))
        const keyed = animated && channels.every(channel => animation.keyAt(channel, studio.keyTime(channel)) !== null)
        const changed = channels.some(channel => studio.isChanged(channel))
        const host = button.parentElement
        for (const target of host === null ? [button] : [button, host]) {
            target.classList.toggle("animated", animated)
            target.classList.toggle("keyed", keyed)
            target.classList.toggle("changed", changed)
        }
        // the state in words as well as in colour
        const state = `${keyed ? ", keyed here" : animated ? ", animated" : ""}${changed ? ", changed, not keyed" : ""}`
        button.setAttribute("aria-label", `Key ${label}${state}`)
    }
    lifecycle.ownAll(
        animation.subscribeChanges(update),
        animation.subscribeTime(update),
        studio.params.subscribe(update)
    )
    requestAnimationFrame(update)
    return button
}

/** Double-click resets to the default. */
export const Slider = ({lifecycle, studio, def: {key, label, min, max, step}}: Construct) => {
    const {params} = studio
    // the slider's range is where most values live, not a limit: pushing the thumb against an end grows the range
    // by half its width, so a drag can keep going, and a typed value beyond it widens the range to show it.
    // Opacity, reveal, volume and screen pixels keep their limits, a value past them means nothing
    const fixed = /^o\d[aw]$/.test(key) || key === "vol" || key === "pix"
    const span = max - min
    let low = min, high = max
    const setRange = (from: number, to: number) => {
        low = from
        high = to
        input.min = String(low)
        input.max = String(high)
    }
    const fit = (value: number) => {
        if (fixed) {return}
        const nextHigh = Math.max(max, value > high ? value + span * 0.25 : high)
        const nextLow = Math.min(min, value < low ? value - span * 0.25 : low)
        if (nextHigh !== high || nextLow !== low) {setRange(nextLow, nextHigh)}
    }
    const output: HTMLOutputElement = <output/>
    const input: HTMLInputElement = (
        <input type="range" min={String(min)} max={String(max)} step={String(step)}
               oninput={() => {
                   const snap = SnapSteps[key]
                   const value = shiftHeld && snap !== undefined ? Math.round(input.valueAsNumber / snap) * snap : input.valueAsNumber
                   params.update({[key]: value})
               }}
               onpointerdown={(event: PointerEvent) => startPush(event)}
               onchange={() => shrink()}
               ondblclick={() => {
                   params.update({[key]: Defaults[key]})
                   shrink()
               }}
               onkeydown={(event: KeyboardEvent) => {
                   // arrows step 1 % of the range, Shift 10 %, Alt 0.1 % for the last detail
                   const sign = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key]
                   if (sign === undefined) {return}
                   event.preventDefault()
                   event.stopPropagation()
                   const share = event.shiftKey ? 0.1 : event.altKey ? 0.001 : 0.01
                   const value = params.values[key] + sign * span * share
                   const limited = fixed ? Math.min(max, Math.max(min, value)) : min >= 0 ? Math.max(min, value) : value
                   params.update({[key]: Math.round(limited / step) * step})
               }}/>
    )
    // click the number to type an exact value, Enter sets it, Esc cancels
    output.tabIndex = 0
    output.title = "Click to type a value"
    // a button to type the value, not a live region: the slider itself already says its value
    output.setAttribute("role", "button")
    output.setAttribute("aria-live", "off")
    output.setAttribute("aria-label", `Type a value for ${label}`)
    const edit = () => {
        const field: HTMLInputElement = <input type="number" className="exact" step="any" value={String(params.values[key])}/>
        // removing the field fires its blur: finish only once
        let done = false
        const finish = (commit: boolean) => {
            if (done) {return}
            done = true
            if (commit && Number.isFinite(field.valueAsNumber)) {params.update({[key]: field.valueAsNumber})}
            field.replaceWith(output)
        }
        field.onkeydown = event => {
            if (event.key === "Enter" || event.key === "Escape") {
                finish(event.key === "Enter")
                // the keyboard stays on the number
                output.focus()
            }
            event.stopPropagation()
        }
        field.onblur = () => {if (field.isConnected) {finish(true)}}
        output.replaceWith(field)
        field.focus()
        field.select()
    }
    output.onclick = edit
    output.onkeydown = event => {if (event.key === "Enter") {edit()}}
    /**
     * Dragged past an end of the track, the value keeps going: every fifth of a second the range grows by
     * a quarter of its width and the value follows, like a list that scrolls while you hold at its edge
     */
    const startPush = (event: PointerEvent) => {
        if (fixed || event.button !== 0) {return}
        let x = event.clientX
        const move = (moveEvent: PointerEvent) => {x = moveEvent.clientX}
        const timer = setInterval(() => {
            const box = input.getBoundingClientRect()
            const value = params.values[key]
            if (x > box.right + 4 && value >= high - step / 2) {
                setRange(low, high + span / 4)
                params.update({[key]: Math.round(high / step) * step})
            } else if (x < box.left - 4 && value <= low + step / 2 && (min < 0 || low < min)) {
                setRange(min < 0 ? low - span / 4 : Math.max(min, low - span / 4), high)
                params.update({[key]: Math.round(low / step) * step})
            }
        }, 200)
        const stop = () => {
            clearInterval(timer)
            window.removeEventListener("pointermove", move)
            window.removeEventListener("pointerup", stop)
            window.removeEventListener("pointercancel", stop)
            shrink()
        }
        window.addEventListener("pointermove", move)
        window.addEventListener("pointerup", stop)
        window.addEventListener("pointercancel", stop)
    }
    /** After a drag the range goes back to its own size, or as far as needed to show the value */
    const shrink = () => {
        if (fixed) {return}
        setRange(min, max)
        fit(params.values[key])
        input.valueAsNumber = params.values[key]
        input.style.setProperty("--fill", `${(params.values[key] - low) / (high - low) * 100}%`)
    }
    lifecycle.own(params.catchupAndSubscribe(values => {
        fit(values[key])
        input.valueAsNumber = values[key]
        input.style.setProperty("--fill", `${(values[key] - low) / (high - low) * 100}%`)
        output.textContent = values[key].toFixed(digits(step))
    }))
    const lock: HTMLButtonElement = (
        <button className="lock" aria-label={`Lock ${label}`} title="Lock: Reset and Randomise leave this setting alone"
                onclick={(event: MouseEvent) => {
                    event.preventDefault()
                    Locks.toggle(key)
                }}><Icon name="lock" size={12}/></button>
    )
    const row: HTMLElement = (
        <div className="slider" data-key={key}>
            <span className="tools"><KeyButton lifecycle={lifecycle} studio={studio} channels={[key]} label={label}/>{lock}</span>
            <label><span>{label}</span>{input}</label>
            {output}
        </div>
    )
    const updateLock = () => row.classList.toggle("locked", Locks.has(key))
    lifecycle.own(Locks.subscribe(updateLock))
    updateLock()
    return row
}

/** A key diamond for numbers without a slider, like the position or the focus point. */
export const KeyRow = ({lifecycle, studio, label, hint, channels}: {
    lifecycle: Lifecycle, studio: Studio, label: string, hint: string, channels: ReadonlyArray<NumberKey>
}) => (
    <div className="slider key-row">
        <KeyButton lifecycle={lifecycle} studio={studio} channels={channels} label={label}/>
        <span className="label">{label}</span>
        <span className="hint">{hint}</span>
    </div>
)

/**
 * Two settings on one square: drag the dot to move both, like a position or a focus point.
 * Keyed together from its diamond, each still animates as its own channel.
 */
export const Pad = ({lifecycle, studio, label, xKey, yKey}: {
    lifecycle: Lifecycle, studio: Studio, label: string, xKey: NumberKey, yKey: NumberKey
}) => {
    const {params} = studio
    const range = (key: NumberKey): [number, number] => {
        for (const {sliders} of SliderGroups) {
            const found = sliders.find(def => def.key === key)
            if (found !== undefined) {return [found.min, found.max]}
        }
        return [0, 1]
    }
    const [x0, x1] = range(xKey), [y0, y1] = range(yKey)
    const dot: HTMLElement = <span className="pad-dot"/>
    const readout: HTMLElement = <span className="pad-readout"/>
    const area: HTMLElement = <div className="pad-area" tabIndex={0} role="slider" aria-label={label} aria-roledescription="2D pad">{dot}</div>
    const setFrom = (event: PointerEvent) => {
        const box = area.getBoundingClientRect()
        let u = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
        let v = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height))
        // Shift locks the axis that moved most since the drag started
        if (event.shiftKey && start !== null) {
            if (Math.abs(u - start[0]) > Math.abs(v - start[1])) {v = start[1]} else {u = start[0]}
        }
        params.update({[xKey]: x0 + u * (x1 - x0), [yKey]: y0 + v * (y1 - y0)})
    }
    let start: [number, number] | null = null
    area.onpointerdown = event => {
        area.setPointerCapture(event.pointerId)
        const box = area.getBoundingClientRect()
        start = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height]
        setFrom(event)
    }
    area.onpointermove = event => {if (area.hasPointerCapture(event.pointerId)) {setFrom(event)}}
    area.onpointerup = event => {area.releasePointerCapture(event.pointerId); start = null}
    area.ondblclick = () => params.update({[xKey]: Defaults[xKey], [yKey]: Defaults[yKey]})
    area.onkeydown = event => {
        const step = event.shiftKey ? 0.1 : 0.01
        const moves: Record<string, [number, number]> = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}
        const move = moves[event.key]
        if (move === undefined) {return}
        event.preventDefault()
        event.stopPropagation()
        const values = params.values
        params.update({
            [xKey]: Math.max(x0, Math.min(x1, values[xKey] + move[0] * step * (x1 - x0))),
            [yKey]: Math.max(y0, Math.min(y1, values[yKey] + move[1] * step * (y1 - y0)))
        })
    }
    lifecycle.own(params.catchupAndSubscribe(values => {
        const u = (values[xKey] - x0) / (x1 - x0), v = (values[yKey] - y0) / (y1 - y0)
        dot.style.left = `${Math.max(0, Math.min(1, u)) * 100}%`
        dot.style.top = `${Math.max(0, Math.min(1, v)) * 100}%`
        readout.textContent = `${values[xKey].toFixed(2)}, ${values[yKey].toFixed(2)}`
        area.setAttribute("aria-valuetext", readout.textContent)
    }))
    return (
        <div className="pad" data-key={xKey} data-key2={yKey}>
            <div className="pad-head">
                <span className="pad-label">{label}</span>
                <KeyButton lifecycle={lifecycle} studio={studio} channels={[xKey, yKey]} label={label}/>
                {readout}
            </div>
            {area}
        </div>
    )
}
