import "./style.sass"
import {Terminator} from "@opendaw/lib-std"
import {AnimationFrame, Events} from "@opendaw/lib-dom"
import {createElement, replaceChildren} from "@opendaw/lib-jsx"
import {Renderer} from "@/renderer"
import {Studio} from "@/studio"
import {Controls} from "@/ui/Controls"
import {Stage} from "@/ui/Stage"
import {Timeline} from "@/ui/Timeline"

const lifecycle = new Terminator()
const canvas: HTMLCanvasElement = <canvas aria-label="Tilted view of the user interface"/>
const studio = new Studio(canvas, Renderer.create(canvas))
const showControls = (visible: boolean) => document.body.classList.toggle("clean", !visible)

replaceChildren(document.body,
    <div className="workspace">
        <Stage lifecycle={lifecycle} studio={studio} onShowControls={() => showControls(true)}/>
        <Timeline lifecycle={lifecycle} studio={studio}/>
    </div>,
    <Controls lifecycle={lifecycle} studio={studio} onHide={() => showControls(false)}/>
)

lifecycle.ownAll(
    Events.subscribe(window, "dragover", Events.PreventDefault),
    Events.subscribe(window, "drop", event => {
        event.preventDefault()
        // shift + drop puts a picture behind the tilted one, music and project files go where they belong
        studio.dropFile(event.dataTransfer?.files[0], event.shiftKey)
    }),
    // menus and file pickers give the keyboard back once used, so Space, J/K/L and Ctrl + Z work right away
    Events.subscribe(document, "change", event => {
        const target = event.target
        if (target instanceof HTMLSelectElement || (target instanceof HTMLInputElement && target.type === "file")) {target.blur()}
    }, {capture: true}),
    // leaving mid-export or mid-recording loses the work
    Events.subscribe(window, "beforeunload", event => {
        if (studio.isExporting || studio.isRecording) {event.preventDefault()}
    }),
    // a graphics driver reset loses every texture; the look, keys and files are kept, so a reload brings it all back
    Events.subscribeAny(canvas, "webglcontextlost", event => {
        event.preventDefault()
        studio.cancelExport()
        studio.showMessage("The graphics card reset. Restoring your project…")
    }),
    Events.subscribeAny(canvas, "webglcontextrestored", () => setTimeout(() => location.reload(), 400)),
    AnimationFrame.add(() => studio.renderFrame())
)
AnimationFrame.start(window)
studio.restoreSession()

if (import.meta.hot) {import.meta.hot.accept(() => location.reload())}
