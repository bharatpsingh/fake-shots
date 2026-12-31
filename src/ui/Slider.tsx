import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Defaults, NumberKey, SliderDef} from "@/params"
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
        const keyed = animated && channels.every(channel => animation.keyAt(channel, animation.time) !== null)
        const changed = channels.some(channel => studio.isChanged(channel))
        const host = button.parentElement
        for (const target of host === null ? [button] : [button, host]) {
            target.classList.toggle("animated", animated)
            target.classList.toggle("keyed", keyed)
            target.classList.toggle("changed", changed)
        }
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
    const output: HTMLOutputElement = <output/>
    const input: HTMLInputElement = (
        <input type="range" min={String(min)} max={String(max)} step={String(step)}
               oninput={() => params.update({[key]: input.valueAsNumber})}
               ondblclick={() => params.update({[key]: Defaults[key]})}
               onkeydown={(event: KeyboardEvent) => {
                   // arrows step 1 % of the range, Shift 10 %, Alt 0.1 % for the last detail
                   const sign = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key]
                   if (sign === undefined) {return}
                   event.preventDefault()
                   event.stopPropagation()
                   const share = event.shiftKey ? 0.1 : event.altKey ? 0.001 : 0.01
                   const value = params.values[key] + sign * (max - min) * share
                   params.update({[key]: Math.min(max, Math.max(min, Math.round(value / step) * step))})
               }}/>
    )
    // click the number to type an exact value, Enter sets it, Esc cancels
    output.tabIndex = 0
    output.title = "Click to type a value"
    const edit = () => {
        const field: HTMLInputElement = <input type="number" className="exact" step="any" value={String(params.values[key])}/>
        const finish = (commit: boolean) => {
            if (commit && Number.isFinite(field.valueAsNumber)) {params.update({[key]: field.valueAsNumber})}
            field.replaceWith(output)
        }
        field.onkeydown = event => {
            if (event.key === "Enter") {finish(true)} else if (event.key === "Escape") {finish(false)}
            event.stopPropagation()
        }
        field.onblur = () => {if (field.isConnected) {finish(true)}}
        output.replaceWith(field)
        field.focus()
        field.select()
    }
    output.onclick = edit
    output.onkeydown = event => {if (event.key === "Enter") {edit()}}
    lifecycle.own(params.catchupAndSubscribe(values => {
        input.valueAsNumber = values[key]
        input.style.setProperty("--fill", `${(values[key] - min) / (max - min) * 100}%`)
        output.textContent = values[key].toFixed(digits(step))
    }))
    return (
        <div className="slider">
            <KeyButton lifecycle={lifecycle} studio={studio} channels={[key]} label={label}/>
            <label><span>{label}</span>{input}</label>
            {output}
        </div>
    )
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
