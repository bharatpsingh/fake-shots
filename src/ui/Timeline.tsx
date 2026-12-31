import {clamp, Lifecycle} from "@opendaw/lib-std"
import {Events, Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Ease, Eases, FrameRates} from "@/timeline"

type Construct = { lifecycle: Lifecycle, studio: Studio }

const clock = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60)
    return `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, "0")}`
}

/**
 * Playhead, keyframes and playback. Space plays, arrows step one frame, K sets a keyframe,
 * Delete removes the selected one. Keyframes can be dragged along the track.
 */
export const Timeline = ({lifecycle, studio}: Construct) => {
    const {timeline} = studio
    let selected = -1

    const play: HTMLButtonElement = (
        <button className="play" aria-label="Play" onclick={() => studio.togglePlay()}/>
    )
    const time: HTMLOutputElement = <output className="time"/>
    const duration: HTMLInputElement = (
        <input type="number" min="0.5" max="120" step="0.5" aria-label="Length in seconds"
               onchange={() => timeline.duration = duration.valueAsNumber}/>
    )
    const fps: HTMLSelectElement = (
        <select aria-label="Frames per second" onchange={() => timeline.fps = Number(fps.value)}>
            {FrameRates.map(rate => <option value={String(rate)}>{`${rate} fps`}</option>)}
        </select>
    )
    const setKey: HTMLButtonElement = (
        <button className="key" title="Store the current look at the playhead (K)"
                onclick={() => {
                    studio.setKey()
                    selected = timeline.keyAt(timeline.time)
                    update()
                }}>Set key</button>
    )
    const ease: HTMLSelectElement = (
        <select aria-label="Ease towards the next keyframe" title="How the move towards the next keyframe runs"
                onchange={() => timeline.setEase(selected, ease.value as Ease)}>
            {Eases.map(([kind, label]) => <option value={kind}>{label}</option>)}
        </select>
    )
    const remove: HTMLButtonElement = (
        <button className="quiet" title="Delete the selected keyframe (Delete)"
                onclick={() => removeSelected()}>Delete key</button>
    )
    const project: HTMLInputElement = (
        <input type="file" accept=".json,application/json" onchange={async () => {
            await studio.openProject(project.files?.[0])
            project.value = ""
        }}/>
    )
    const keys: HTMLElement = <div className="keys"/>
    const ruler: HTMLElement = <div className="ruler"/>
    const head: HTMLElement = <div className="head"/>
    // inset from the track edges, so keyframes at the very start and end stay whole
    const lane: HTMLElement = <div className="lane">{ruler}{keys}{head}</div>
    const track: HTMLElement = (
        <div className="track" tabindex="0" aria-label="Timeline">{lane}</div>
    )
    const hint: HTMLElement = (
        <p className="hint">Set keys at different times to animate. Space plays, arrows step, K sets a key.</p>
    )

    const removeSelected = () => {
        if (selected < 0) {return}
        timeline.removeKey(selected)
        selected = -1
        update()
    }

    const position = (seconds: number) => `${seconds / timeline.duration * 100}%`
    const timeFromEvent = ({clientX}: PointerEvent): number => {
        const {left, width} = lane.getBoundingClientRect()
        return clamp((clientX - left) / width, 0, 1) * timeline.duration
    }

    const renderRuler = () => {
        Html.empty(ruler)
        const total = timeline.duration
        const step = total <= 10 ? 1 : total <= 30 ? 5 : total <= 60 ? 10 : 20
        for (let second = 0; second <= total + 1e-6; second += step) {
            ruler.append(<span style={{left: position(second)}}>{`${second}s`}</span>)
        }
    }

    // diamonds are reused, replacing one while it is dragged would end the drag
    const diamonds: Array<HTMLButtonElement> = []
    const createDiamond = (): HTMLButtonElement => {
        const diamond: HTMLButtonElement = <button className="diamond"/>
        diamond.addEventListener("pointerdown", event => {
            event.stopPropagation()
            const index = diamonds.indexOf(diamond)
            const key = timeline.keys[index]
            if (studio.isBusy || key === undefined) {return}
            selected = index
            timeline.playing = false
            timeline.time = key.time
            diamond.setPointerCapture(event.pointerId)
            const move = (moveEvent: PointerEvent) => {
                const next = timeline.moveKey(selected, timeFromEvent(moveEvent))
                if (next >= 0) {
                    selected = next
                    timeline.time = timeline.keys[next].time
                    update()
                }
            }
            diamond.addEventListener("pointermove", move)
            diamond.addEventListener("pointerup", () => diamond.removeEventListener("pointermove", move), {once: true})
            update()
        })
        return diamond
    }
    const renderKeys = () => {
        while (diamonds.length < timeline.keys.length) {keys.append(diamonds[diamonds.push(createDiamond()) - 1])}
        while (diamonds.length > timeline.keys.length) {diamonds.pop()?.remove()}
        timeline.keys.forEach((key, index) => {
            const diamond = diamonds[index]
            diamond.style.left = position(key.time)
            diamond.classList.toggle("selected", index === selected)
            diamond.setAttribute("aria-label", `Keyframe at ${clock(key.time)}`)
        })
    }

    const updateTime = () => {
        time.textContent = `${clock(timeline.time)} / ${clock(timeline.duration)}`
        head.style.left = position(timeline.time)
        setKey.classList.toggle("dirty", studio.hasUnkeyedChanges)
    }

    const update = () => {
        if (selected >= timeline.keys.length) {selected = -1}
        play.classList.toggle("playing", timeline.playing)
        play.setAttribute("aria-label", timeline.playing ? "Pause" : "Play")
        if (document.activeElement !== duration) {duration.value = String(timeline.duration)}
        fps.value = String(timeline.fps)
        const key = timeline.keys[selected]
        ease.disabled = key === undefined || selected === timeline.keys.length - 1 || studio.isBusy
        remove.disabled = key === undefined || studio.isBusy
        if (key !== undefined) {ease.value = key.ease}
        // keeps its space, a jumping layout would resize the picture
        hint.style.visibility = timeline.keys.length > 1 ? "hidden" : "visible"
        renderRuler()
        renderKeys()
        updateTime()
    }

    const step = (frames: number) => {
        timeline.playing = false
        timeline.time = timeline.snap(timeline.time + frames / timeline.fps)
    }

    lifecycle.ownAll(
        timeline.subscribeChanges(update),
        timeline.subscribeTime(updateTime),
        studio.params.catchupAndSubscribe(() => setKey.classList.toggle("dirty", studio.hasUnkeyedChanges)),
        studio.subscribeBusy(busy => {
            [play, duration, fps, setKey, project].forEach(control => control.disabled = busy)
            update()
        }),
        Events.subscribe(track, "pointerdown", event => {
            if (studio.isBusy) {return}
            track.setPointerCapture(event.pointerId)
            timeline.playing = false
            selected = -1
            timeline.time = timeFromEvent(event)
            update()
        }),
        Events.subscribe(track, "pointermove", event => {
            if (track.hasPointerCapture(event.pointerId)) {timeline.time = timeFromEvent(event)}
        }),
        Events.subscribe(window, "keydown", event => {
            const target = event.target
            if (studio.isBusy || event.metaKey || event.ctrlKey || event.altKey) {return}
            if (target instanceof HTMLInputElement && target.type !== "range" && target.type !== "checkbox") {return}
            if (target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {return}
            if (event.code === "Space") {
                event.preventDefault()
                studio.togglePlay()
            } else if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
                if (target instanceof HTMLInputElement) {return}
                event.preventDefault()
                step((event.code === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? timeline.fps : 1))
            } else if (event.code === "KeyK") {
                setKey.click()
            } else if ((event.code === "Delete" || event.code === "Backspace") && target === track) {
                removeSelected()
            }
        })
    )
    update()

    return (
        <section className="timeline">
            <div className="bar">
                {play}
                {time}
                <label className="length">Length{duration}s</label>
                {fps}
                <span className="gap"/>
                {setKey}
                {ease}
                {remove}
                <span className="gap"/>
                <button className="quiet" title="Save keyframes and look as a file"
                        onclick={() => Studio.download(studio.projectFile(), "fake-shots-project.json")}>Save project</button>
                <label className="file quiet" title="Open a saved project file">Open project{project}</label>
            </div>
            {track}
            {hint}
        </section>
    )
}
