import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

const Storage = "guimeshStarted"

/** The first thing a new visitor sees: where the picture comes from. Escape or the close button dismisses it. */
export const StartScreen = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const dismiss = () => {
        element.classList.add("leaving")
        setTimeout(() => element.remove(), 260)
        try {localStorage.setItem(Storage, "1")} catch (_) {/* optional */}
    }
    const option = (icon: string, title: string, hint: string, action: () => void) => (
        <button className="start-option" onclick={() => {
            action()
            dismiss()
        }}>
            <Icon name={icon} size={18}/>
            <span><strong>{title}</strong><span>{hint}</span></span>
        </button>
    )
    const element: HTMLElement = (
        <div className="start">
            <div className="start-card" role="dialog" aria-label="Start a shot">
                <header>
                    <h2>Start a shot</h2>
                    <button className="quiet icon-only" aria-label="Close" onclick={dismiss}><Icon name="close" size={16}/></button>
                </header>
                <div className="start-options">
                    {option("upload", "Open a screenshot or video", "Or drop it anywhere, music and saved projects too", () => Actions.run("open"))}
                    {option("record", "Record a window", "Use your plugin while it records, the take becomes the picture", () => Actions.run("record"))}
                    {option("picture", "Explore the example", "A DAW timeline to try the camera moves on", () => {/* the example is already loaded */})}
                </div>
            </div>
        </div>
    )
    const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape" && element.isConnected && !element.hidden) {dismiss()}
    }
    window.addEventListener("keydown", onKey)
    lifecycle.own({terminate: () => window.removeEventListener("keydown", onKey)})
    let started = false
    try {started = localStorage.getItem(Storage) !== null} catch (_) {/* optional */}
    if (started) {element.hidden = true}
    // any picture the visitor brings in counts as started
    lifecycle.own(studio.subscribeLayers(() => {
        const name = studio.media("plugin")?.name
        if (!element.hidden && element.isConnected && name !== undefined && name !== "Example") {dismiss()}
    }))
    Actions.add({id: "start", label: "Show the start screen", group: "Help", run: () => {
        element.hidden = false
        element.classList.remove("leaving")
        if (!element.isConnected) {document.querySelector(".stage")?.append(element)}
    }})
    return element
}
