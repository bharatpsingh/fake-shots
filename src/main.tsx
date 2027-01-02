import "./style.sass"
import {Terminator} from "@opendaw/lib-std"
import {AnimationFrame, Events} from "@opendaw/lib-dom"
import {createElement, replaceChildren} from "@opendaw/lib-jsx"
import {Renderer} from "@/renderer"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {buildControls} from "@/ui/Controls"
import {Palette} from "@/ui/Palette"
import {RenderDialog} from "@/ui/RenderDialog"
import {CropDialog} from "@/ui/CropDialog"
import {Tour} from "@/ui/Tour"
import {Stage} from "@/ui/Stage"
import {StartScreen} from "@/ui/StartScreen"
import {Timeline} from "@/ui/Timeline"
import {TopBar} from "@/ui/TopBar"
import {installInspectorResize} from "@/ui/workspace"
import {installDock} from "@/ui/dock"
import {initTheme} from "@/theme"

initTheme()
const lifecycle = new Terminator()
const canvas: HTMLCanvasElement = <canvas aria-label="Tilted view of the user interface"/>
const studio = new Studio(canvas, Renderer.create(canvas))
const toggleFocus = () => document.body.classList.toggle("clean")

const palette = Palette({lifecycle})
const render = RenderDialog({lifecycle, studio})
const cropper = CropDialog({lifecycle, studio})
const controls = buildControls({lifecycle, studio})
installInspectorResize(controls.inspector)
const stage = <Stage lifecycle={lifecycle} studio={studio} onToggleFocus={toggleFocus} onRender={render.open}/>
stage.append(<StartScreen lifecycle={lifecycle} studio={studio}/>)

// development only: live layout controls, dropped from the production build
if (import.meta.env.DEV) {void import("@/dev/tuning").then(module => module.startTuning())}

const topbar: HTMLElement = <TopBar lifecycle={lifecycle} studio={studio} onSearch={palette.open}/>
const timeline: HTMLElement = <Timeline lifecycle={lifecycle} studio={studio}/>
const workspace: HTMLElement = <div className="workspace">{stage}{timeline}</div>
replaceChildren(document.body,
    topbar,
    controls.rail,
    workspace,
    controls.inspector,
    render.dialog,
    cropper.dialog,
    <Tour lifecycle={lifecycle}/>,
    palette.dialog
)
installDock({topbar, stage, timeline, rail: controls.rail, inspector: controls.inspector, workspace})

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement && !["range", "checkbox", "color", "file", "button"].includes(target.type))

Actions.add({id: "focus", label: "Hide the interface", group: "View", shortcut: "F", run: toggleFocus})

lifecycle.ownAll(
    Events.subscribe(window, "dragover", Events.PreventDefault),
    Events.subscribe(window, "drop", event => {
        event.preventDefault()
        // shift + drop puts a picture behind the tilted one, music and project files go where they belong
        studio.dropFile(event.dataTransfer?.files[0], event.shiftKey)
    }),
    // app-wide shortcuts; the timeline handles the editing keys itself
    Events.subscribe(window, "keydown", event => {
        const command = event.ctrlKey || event.metaKey
        if (command && !event.shiftKey && !event.altKey) {
            const id = {KeyK: "palette", KeyE: "render", KeyS: "save-project", KeyO: "open"}[event.code]
            if (id !== undefined) {
                event.preventDefault()
                // a name being typed counts: commit the field before saving
                if (document.activeElement instanceof HTMLInputElement && document.activeElement.type === "text") {
                    document.activeElement.dispatchEvent(new Event("change"))
                }
                if (id === "palette") {palette.open()} else if (!studio.isBusy || id === "render") {Actions.run(id)}
                return
            }
        }
        if (isTyping(event.target) || studio.isBusy || command || document.querySelector("dialog[open]") !== null) {return}
        if (event.altKey && /^Digit[1-9]$/.test(event.code)) {
            event.preventDefault()
            const name = controls.panels[Number(event.code.slice(5)) - 1]
            if (name !== undefined) {Actions.run(`panel-${name}`)}
        } else if (event.code === "KeyF" && !event.altKey && !event.shiftKey) {
            toggleFocus()
        } else if (event.code === "KeyG" && event.shiftKey && document.activeElement?.tagName !== "CANVAS") {
            Actions.run("guides")
        }
    }, {capture: true}),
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
