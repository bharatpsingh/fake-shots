import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Crop, FullCrop} from "@/media"

/**
 * Cuts the picture down to the part that matters: after recording the whole screen, drag a box around the plugin.
 * Opens by itself after a capture or a recording, and from "Crop picture…" at any time. Nothing is re-encoded.
 */
export const CropDialog = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const canvas: HTMLCanvasElement = <canvas className="crop-canvas"/>
    const box: HTMLElement = <div className="crop-box"/>
    const size: HTMLElement = <span className="crop-size"/>
    let crop: [number, number, number, number] = [...FullCrop]
    let fullWidth = 1, fullHeight = 1

    const place = () => {
        const [x, y, w, h] = crop
        box.style.left = `${x * 100}%`
        box.style.top = `${y * 100}%`
        box.style.width = `${w * 100}%`
        box.style.height = `${h * 100}%`
        size.textContent = `${Math.round(w * fullWidth)} × ${Math.round(h * fullHeight)}`
    }
    const frame: HTMLElement = <div className="crop-frame">{canvas}{box}</div>

    // drag on the picture draws a new box, drag inside the box moves it
    let drag: { kind: "draw" | "move", x: number, y: number, start: [number, number, number, number] } | null = null
    const point = (event: PointerEvent): [number, number] => {
        const rect = frame.getBoundingClientRect()
        return [Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)), Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))]
    }
    frame.addEventListener("pointerdown", event => {
        const [x, y] = point(event)
        const [cx, cy, cw, ch] = crop
        const inside = x > cx && x < cx + cw && y > cy && y < cy + ch && (cw < 0.999 || ch < 0.999)
        drag = {kind: inside ? "move" : "draw", x, y, start: [...crop]}
        frame.setPointerCapture(event.pointerId)
    })
    frame.addEventListener("pointermove", event => {
        if (drag === null) {return}
        const [x, y] = point(event)
        if (drag.kind === "draw") {
            crop = [Math.min(drag.x, x), Math.min(drag.y, y), Math.max(0.02, Math.abs(x - drag.x)), Math.max(0.02, Math.abs(y - drag.y))]
        } else {
            const [sx, sy, w, h] = drag.start
            crop = [Math.min(1 - w, Math.max(0, sx + x - drag.x)), Math.min(1 - h, Math.max(0, sy + y - drag.y)), w, h]
        }
        place()
    })
    frame.addEventListener("pointerup", () => drag = null)
    // an interrupted drag puts the box back where it was
    frame.addEventListener("pointercancel", () => {
        if (drag === null) {return}
        crop = drag.start
        drag = null
        place()
    })
    frame.addEventListener("lostpointercapture", () => drag = null)

    const apply: HTMLButtonElement = <button className="cta" onclick={() => {
        studio.setCrop("plugin", crop as Crop)
        dialog.close()
    }}>Use this part</button>
    const whole: HTMLButtonElement = <button onclick={() => {
        studio.setCrop("plugin", FullCrop)
        dialog.close()
    }}>Use the whole picture</button>
    const dialog: HTMLDialogElement = (
        <dialog className="crop-dialog" aria-label="Crop the picture">
            <header>
                <h2>Crop to your plugin</h2>
                <p>Drag a box around the plugin window, drag the box to move it. The recording keeps playing as it is, only this part shows.</p>
            </header>
            {frame}
            <footer>{size}{whole}{apply}</footer>
        </dialog>
    )

    const open = async () => {
        const media = studio.media("plugin")
        if (media === null) {return}
        fullWidth = media.fullWidth
        fullHeight = media.fullHeight
        crop = [...studio.crop("plugin")]
        // a still of the whole picture to draw the box on, at most 1600 px wide
        const scale = Math.min(1, 1600 / fullWidth)
        canvas.width = Math.round(fullWidth * scale)
        canvas.height = Math.round(fullHeight * scale)
        try {
            const source = await media.fullFrameAt(Math.min(0.5, media.duration * 0.5))
            canvas.getContext("2d")!.drawImage(source as CanvasImageSource, 0, 0, canvas.width, canvas.height)
        } catch (_) {/* the box still works on an empty canvas */}
        frame.style.aspectRatio = `${fullWidth} / ${fullHeight}`
        frame.style.width = `min(100%, calc(68vh * ${(fullWidth / fullHeight).toFixed(4)}))`
        place()
        if (!dialog.open) {dialog.showModal()}
    }
    lifecycle.own(studio.subscribeCropRequest(() => open()))
    Actions.add({id: "crop-picture", label: "Crop picture…", group: "Picture", keywords: "cut window region", run: () => open()})
    return {dialog, open}
}
