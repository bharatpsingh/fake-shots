import {clamp, int, Lifecycle} from "@opendaw/lib-std"
import {Events, Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Vec2} from "@/camera"
import {clampAngle, clampZoom} from "@/params"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

type Construct = { lifecycle: Lifecycle, studio: Studio, onToggleFocus: () => void, onRender: () => void }

const ClickThreshold = 5
// space around a picture with a fixed ratio, shows where it ends
const FrameMargin = 40
const Ratios: ReadonlyArray<readonly [string, number]> = [["Fit", 0], ["16:9", 16 / 9], ["16:10", 1.6], ["4:5", 0.8], ["9:16", 9 / 16], ["1:1", 1]]
type Guides = "off" | "thirds" | "safe"
const GuideStorage = "guimeshGuides"
const RatioStorage = "guimeshRatio"
// shared with the render dialog, which reads it every time it opens
const RenderStorage = "guimeshRender"

export const Stage = ({lifecycle, studio, onToggleFocus, onRender}: Construct) => {
    const {canvas, params, renderer} = studio
    const mark: HTMLElement = <div className="mark"/>
    const message: HTMLElement = <p className="message" role="status">Loading</p>
    // guides sit exactly over the picture: thirds for composition, safe areas for social overlays
    const guides: HTMLElement = (
        <div className="guides" aria-hidden="true">
            <span className="third v1"/><span className="third v2"/><span className="third h1"/><span className="third h2"/>
            <span className="safe action"/><span className="safe title"/>
        </div>
    )
    const samples: HTMLElement = <span className="hud-samples"/>
    const sampleBar: HTMLElement = <span className="hud-bar-fill"/>
    const camera: HTMLElement = <span className="hud-camera"/>
    const hud: HTMLElement = (
        <div className="hud" aria-hidden="true">
            {camera}
            <span className="hud-render"><span className="hud-bar">{sampleBar}</span>{samples}</span>
        </div>
    )
    const ratioButtons = Ratios.map(([label, value]) => {
        const button: HTMLButtonElement = <button className="chip-button" onclick={() => {
            customMode = false
            studio.ratio = value
            try {
                // the render dialog then picks the destination that has this frame
                const saved = JSON.parse(localStorage.getItem(RenderStorage) ?? "{}")
                if (saved.target === "custom") {localStorage.setItem(RenderStorage, JSON.stringify({...saved, target: "auto"}))}
            } catch (_) {/* optional */}
            updateFrameChips()
            try {localStorage.setItem(RatioStorage, String(value))} catch (_) {/* optional */}
        }}>{label}</button>
        return {button, value}
    })
    // any width and height, right on the page: sets the frame here and the size the render dialog uses
    let custom = {width: 1920, height: 1080}
    // Custom stays chosen even when its size happens to match a chip, until a chip is clicked
    let customMode = false
    try {
        const saved = JSON.parse(localStorage.getItem(RenderStorage) ?? "{}")
        if (saved.width > 0 && saved.height > 0) {custom = {width: saved.width, height: saved.height}}
        customMode = saved.target === "custom"
    } catch (_) {/* optional */}
    const even = (value: number) => Math.max(16, Math.min(7680, Math.round(value / 2) * 2))
    const applyCustom = () => {
        customMode = true
        const ratio = custom.width / custom.height
        // saved first: updating the chips reads the size back from storage
        try {
            localStorage.setItem(RatioStorage, String(ratio))
            const saved = JSON.parse(localStorage.getItem(RenderStorage) ?? "{}")
            localStorage.setItem(RenderStorage, JSON.stringify({...saved, target: "custom", width: custom.width, height: custom.height}))
        } catch (_) {/* optional */}
        studio.ratio = ratio
        updateFrameChips()
        updateOutput()
    }
    const sizeField = (label: string, axis: "width" | "height") => {
        const field: HTMLInputElement = (
            <input type="number" className="size-field" aria-label={label} title={`${label} in pixels`}
                   min="16" max="7680" step="2"
                   onchange={() => {
                       if (!Number.isFinite(field.valueAsNumber)) {return}
                       custom[axis] = even(field.valueAsNumber)
                       field.value = String(custom[axis])
                       applyCustom()
                   }}
                   onkeydown={(event: KeyboardEvent) => {
                       event.stopPropagation()
                       if (event.key === "Enter") {field.blur()}
                   }}/>
        )
        field.value = String(custom[axis])
        return field
    }
    const widthField = sizeField("Width", "width")
    const heightField = sizeField("Height", "height")
    const customButton: HTMLButtonElement = (
        <button className="chip-button" title="Any width and height" onclick={applyCustom}>Custom</button>
    )
    const customSize: HTMLElement = (
        <div className="custom-frame">
            {widthField}<span className="times">×</span>{heightField}
            <button className="chip-button icon-chip" title="Swap width and height" onclick={() => {
                custom = {width: custom.height, height: custom.width}
                widthField.value = String(custom.width)
                heightField.value = String(custom.height)
                applyCustom()
            }}><Icon name="swap" size={16}/></button>
        </div>
    )
    let guideMode: Guides = "off"
    try {guideMode = (localStorage.getItem(GuideStorage) as Guides) ?? "off"} catch (_) {/* optional */}
    const guideButton: HTMLButtonElement = (
        <button className="chip-button icon-chip" title="Guides: thirds, then safe areas for social apps" onclick={() => {
            guideMode = guideMode === "off" ? "thirds" : guideMode === "thirds" ? "safe" : "off"
            try {localStorage.setItem(GuideStorage, guideMode)} catch (_) {/* optional */}
            updateGuides()
        }}><Icon name="guides" size={16}/><span className="guide-label"/></button>
    )
    const focusButton: HTMLButtonElement = (
        <button className="chip-button icon-chip" title="Hide the interface, only the picture (F)" onclick={onToggleFocus}>
            <Icon name="hide" size={16}/>
        </button>
    )
    const toolbar: HTMLElement = (
        <div className="viewport-bar">
            <div className="chip-group">{ratioButtons.map(({button}) => button)}{customButton}</div>
            {customSize}
            <span className="sep"/>
            {guideButton}
            {focusButton}
        </div>
    )
    // what will be rendered, and the button that renders it, sit on the picture itself
    const outputSize: HTMLElement = <span className="output-size"/>
    const outputTime: HTMLElement = <span className="output-time"/>
    const renderButton: HTMLButtonElement = (
        <button className="cta" onclick={onRender} title="Render a video or a still (Ctrl E)">
            <Icon name="render" size={14}/><span>Render</span>
        </button>
    )
    const outputBar: HTMLElement = (
        <div className="output-bar">
            <div className="output-info">{outputSize}{outputTime}</div>
            {renderButton}
        </div>
    )
    const updateOutput = () => {
        const {animation} = studio
        // the size the render makes when it is set here, else what the preview shows
        outputSize.textContent = customMode ? `${custom.width} × ${custom.height}`
            : renderer === null ? "" : `${renderer.width} × ${renderer.height}`
        const markers = studio.markers.length
        outputTime.textContent = `${animation.fps} fps · ${animation.duration.toFixed(1)} s`
            + (markers > 0 ? ` · ${markers} marker${markers === 1 ? "" : "s"}` : "")
        renderButton.disabled = studio.isBusy && !studio.isExporting
    }
    lifecycle.ownAll(
        studio.subscribeState(updateOutput),
        studio.subscribeLayout(() => setTimeout(updateOutput, 50)),
        studio.subscribeBusy(updateOutput),
        studio.animation.subscribeChanges(updateOutput)
    )
    if (renderer !== null) {
        const sizeObserver = new ResizeObserver(updateOutput)
        sizeObserver.observe(canvas)
        lifecycle.own({terminate: () => sizeObserver.disconnect()})
    }
    updateOutput()
    // before any picture: one clear next step, nothing else
    const emptyFile: HTMLInputElement = (
        <input type="file" accept="image/*,video/*,.mp4,.m4v,.mov,.webm" onchange={async () => {
            await studio.loadFile("plugin", emptyFile.files?.[0])
            emptyFile.value = ""
        }}/>
    )
    const empty: HTMLElement = (
        <div className="empty-stage">
            <p>Drop your plugin screenshot or a screen recording here</p>
            <label className="file cta">Open image or video{emptyFile}</label>
        </div>
    )
    const updateEmpty = () => {
        const none = studio.media("plugin") === null
        empty.hidden = !none
        outputBar.hidden = none
        hud.hidden = none
        if (none && message.textContent === "Loading") {message.textContent = ""}
    }
    lifecycle.own(studio.subscribeLayers(updateEmpty))
    updateEmpty()
    const element: HTMLElement = (
        <main className="stage">
            {canvas}
            {guides}
            {mark}
            {toolbar}
            {hud}
            {outputBar}
            {message}
            {empty}
            <button className="show" onclick={onToggleFocus}>Show interface</button>
        </main>
    )
    const updateGuides = () => {
        guides.className = `guides ${guideMode}`
        guideButton.classList.toggle("on", guideMode !== "off")
        guideButton.querySelector(".guide-label")!.textContent = guideMode === "off" ? "" : guideMode === "thirds" ? "Thirds" : "Safe"
    }
    const placeGuides = () => {
        guides.style.left = `${canvas.offsetLeft}px`
        guides.style.top = `${canvas.offsetTop}px`
        guides.style.width = `${canvas.offsetWidth}px`
        guides.style.height = `${canvas.offsetHeight}px`
        updateFrameChips()
    }
    function updateFrameChips() {
        // the render dialog may have picked a destination since
        try {
            const saved = JSON.parse(localStorage.getItem(RenderStorage) ?? "{}")
            customMode = saved.target === "custom"
            if (saved.width > 0 && saved.height > 0) {custom = {width: saved.width, height: saved.height}}
        } catch (_) {/* optional */}
        if (customMode) {
            widthField.value = String(custom.width)
            heightField.value = String(custom.height)
        }
        const preset = customMode ? undefined : ratioButtons.find(({value}) => Math.abs(value - studio.ratio) < 1e-6)
        ratioButtons.forEach(({button}) => button.classList.toggle("on", button === preset?.button))
        // a frame no chip has is the custom one
        const isCustom = preset === undefined
        customButton.classList.toggle("on", isCustom)
        customSize.hidden = !isCustom
    }
    updateGuides()
    try {
        const stored = Number(localStorage.getItem(RatioStorage))
        if (Number.isFinite(stored) && stored > 0) {studio.ratio = stored}
    } catch (_) {/* optional */}
    // messages fade after a few seconds, progress keeps them up while something runs
    let messageTimeout: ReturnType<typeof setTimeout> | undefined
    lifecycle.own(studio.subscribeMessage(text => {
        message.textContent = text
        message.classList.remove("faded")
        clearTimeout(messageTimeout)
        if (text !== "" && !studio.isBusy) {
            messageTimeout = setTimeout(() => message.classList.add("faded"), 4000 + text.length * 40)
        }
    }))
    lifecycle.own({terminate: () => clearTimeout(messageTimeout)})
    if (renderer === null) {
        message.textContent = "This browser does not offer the WebGL 2 features this page needs."
        return element
    }

    const layout = () => {
        if (studio.isBusy) {return}
        const {ratio} = studio
        const margin = ratio === 0 ? 0 : FrameMargin * 2
        const availableWidth = Math.max(1, element.clientWidth - margin)
        // a fixed frame sits below the viewport bar
        const availableHeight = Math.max(1, element.clientHeight - margin - (ratio === 0 ? 0 : 44))
        const width = ratio === 0 ? availableWidth : Math.min(availableWidth, availableHeight * ratio)
        const height = ratio === 0 ? availableHeight : width / ratio
        element.classList.toggle("framed", ratio !== 0)
        const density = Math.min(devicePixelRatio, 2, 2880 / Math.max(width, height))
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`
        renderer.resize(Math.max(2, Math.round(width * density)), Math.max(2, Math.round(height * density)))
        requestAnimationFrame(placeGuides)
    }

    let markTimeout: ReturnType<typeof setTimeout> | undefined
    const showMark = () => {
        const {fx, fy} = params.values
        const [x, y] = renderer.camera(params.values).uvToNdc([fx, fy])
        mark.style.left = `${canvas.offsetLeft + (x + 1) / 2 * canvas.offsetWidth}px`
        mark.style.top = `${canvas.offsetTop + (1 - y) / 2 * canvas.offsetHeight}px`
        mark.classList.add("visible")
        clearTimeout(markTimeout)
        markTimeout = setTimeout(() => mark.classList.remove("visible"), 700)
    }

    const toNdc = ({clientX, clientY}: PointerEvent): Vec2 => {
        const {left, top, width, height} = canvas.getBoundingClientRect()
        return [(clientX - left) / width * 2 - 1, 1 - (clientY - top) / height * 2]
    }

    const pointers = new Map<int, PointerEvent>()
    let moved = 0
    let pinchDistance = 0

    const zoomBy = (factor: number) => {
        const {zoom} = params.values
        const target = clampZoom(zoom * factor)
        // the camera zooms in further than asked where the image would not fill the frame, do not go below that
        const minimum = renderer.camera({...params.values, zoom: target}).zoom
        params.update({zoom: factor < 1 ? Math.min(zoom, clampZoom(minimum)) : target})
    }

    const pinch = () => {
        const [a, b] = Array.from(pointers.values())
        const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        if (pinchDistance > 0) {zoomBy(distance / pinchDistance)}
        pinchDistance = distance
    }

    const hudTimer = setInterval(() => {
        const progress = renderer.progress
        sampleBar.style.transform = `scaleX(${progress.toFixed(3)})`
        samples.textContent = progress >= 1 ? "Clean" : `Samples ${Math.round(progress * 48)}/48`
        hud.classList.toggle("done", progress >= 1)
        const {zoom, yaw, pitch, fov} = params.values
        camera.textContent = `${zoom.toFixed(2)}×  ·  ${Math.round(fov)}°  ·  ${yaw.toFixed(0)}° / ${pitch.toFixed(0)}°`
    }, 120)
    Actions.add(
        {id: "guides", label: "Cycle guides (thirds, safe areas)", group: "View", shortcut: "Shift G", run: () => guideButton.click()},
        ...Ratios.map(([label, value]) => ({
            id: `ratio-${label}`, label: `Frame ${label}`, group: "View", keywords: "aspect ratio",
            run: () => ratioButtons.find(entry => entry.value === value)?.button.click()
        }))
    )
    lifecycle.ownAll(
        {terminate: () => clearInterval(hudTimer)},
        Html.watchResize(element, layout),
        studio.subscribeLayout(layout),
        Events.subscribe(canvas, "pointerdown", event => {
            if (studio.isBusy) {return}
            canvas.setPointerCapture(event.pointerId)
            pointers.set(event.pointerId, event)
            moved = pointers.size === 1 ? 0 : Number.POSITIVE_INFINITY
            pinchDistance = 0
        }),
        Events.subscribe(canvas, "pointermove", event => {
            const last = pointers.get(event.pointerId)
            if (last === undefined || studio.isBusy) {return}
            const dx = event.clientX - last.clientX
            const dy = event.clientY - last.clientY
            moved += Math.abs(dx) + Math.abs(dy)
            if (pointers.size === 2) {
                pointers.set(event.pointerId, event)
                pinch()
                return
            }
            if (moved < ClickThreshold) {return}
            pointers.set(event.pointerId, event)
            const layer = studio.selectedOverlay
            if (event.altKey && layer >= 0) {
                // the selected layer follows the pointer, on the picture or on screen
                if (studio.overlay(layer).state.placement === "surface") {
                    const camera = renderer.camera(params.values)
                    const from = camera.ndcToUv(toNdc(last)), to = camera.ndcToUv(toNdc(event))
                    if (from !== null && to !== null) {studio.moveOverlay(layer, to[0] - from[0], to[1] - from[1])}
                } else {
                    const [x0, y0] = toNdc(last), [x1, y1] = toNdc(event)
                    studio.moveOverlay(layer, (x1 - x0) / 2, -(y1 - y0) / 2)
                }
                return
            }
            if (event.shiftKey || event.buttons === 2) {
                const {yaw, pitch} = params.values
                params.update({yaw: clampAngle(yaw - dx * 0.2), pitch: clampAngle(pitch - dy * 0.2)})
            } else {
                params.update(renderer.camera(params.values).pan(toNdc(last), toNdc(event)) ?? {})
            }
        }),
        Events.subscribe(canvas, "pointerup", event => {
            if (!pointers.delete(event.pointerId) || moved >= ClickThreshold || studio.isBusy) {return}
            const uv = renderer.camera(params.values).ndcToUv(toNdc(event))
            if (uv === null) {return}
            params.update({fx: clamp(uv[0], 0, 1), fy: clamp(uv[1], 0, 1)})
            showMark()
        }),
        Events.subscribe(canvas, "pointercancel", event => pointers.delete(event.pointerId)),
        Events.subscribe(canvas, "contextmenu", Events.PreventDefault),
        Events.subscribe(canvas, "wheel", event => {
            event.preventDefault()
            if (studio.isBusy) {return}
            if (event.altKey && studio.selectedOverlay >= 0) {
                studio.scaleOverlay(studio.selectedOverlay, Math.exp(-event.deltaY * 0.0015))
                return
            }
            zoomBy(Math.exp(-event.deltaY * 0.0015))
        }, {passive: false})
    )
    return element
}
