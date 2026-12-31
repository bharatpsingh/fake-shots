import {clamp, int, Lifecycle} from "@opendaw/lib-std"
import {Events, Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Vec2} from "@/camera"
import {clampAngle, clampZoom} from "@/params"
import {Studio} from "@/studio"

type Construct = { lifecycle: Lifecycle, studio: Studio, onShowControls: () => void }

const ClickThreshold = 5
// space around a picture with a fixed ratio, shows where it ends
const FrameMargin = 32

export const Stage = ({lifecycle, studio, onShowControls}: Construct) => {
    const {canvas, params, renderer} = studio
    const mark: HTMLElement = <div className="mark"/>
    const message: HTMLElement = <p className="message" role="status">Loading</p>
    const element: HTMLElement = (
        <main className="stage">
            {canvas}
            {mark}
            {message}
            <button className="show" onclick={onShowControls}>Controls</button>
        </main>
    )
    lifecycle.own(studio.subscribeMessage(text => message.textContent = text))
    if (renderer === null) {
        message.textContent = "This browser does not offer the WebGL 2 features this page needs."
        return element
    }

    const layout = () => {
        if (studio.isBusy) {return}
        const {ratio} = studio
        const margin = ratio === 0 ? 0 : FrameMargin * 2
        const availableWidth = Math.max(1, element.clientWidth - margin)
        const availableHeight = Math.max(1, element.clientHeight - margin)
        const width = ratio === 0 ? availableWidth : Math.min(availableWidth, availableHeight * ratio)
        const height = ratio === 0 ? availableHeight : width / ratio
        element.classList.toggle("framed", ratio !== 0)
        const density = Math.min(devicePixelRatio, 2, 2880 / Math.max(width, height))
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`
        renderer.resize(Math.max(2, Math.round(width * density)), Math.max(2, Math.round(height * density)))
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

    lifecycle.ownAll(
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
