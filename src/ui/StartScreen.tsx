import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

const HideStorage = "guimeshHideStart"

/**
 * The welcome at every start: carry on with the last shot or begin a new one, and who made what.
 * Unticking "Show at start" keeps it away; the command palette brings it back.
 */
export const StartScreen = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const dismiss = () => {
        element.classList.add("leaving")
        setTimeout(() => {
            element.hidden = true
            element.classList.remove("leaving")
        }, 200)
    }
    const row = (icon: string, title: string, hint: string, action: () => void, className = "") => {
        const hintElement: HTMLElement = <span className="row-hint">{hint}</span>
        const titleElement: HTMLElement = <strong>{title}</strong>
        const button: HTMLButtonElement = (
            <button className={`start-row ${className}`} onclick={() => {
                action()
                dismiss()
            }}>
                <Icon name={icon} size={18}/>
                <span className="row-text">{titleElement}{hintElement}</span>
            </button>
        )
        return {button, titleElement, hintElement}
    }
    const resume = row("render", "Continue", "", () => {/* the last shot is already loaded */}, "resume")
    const open = row("upload", "New shot from an image or video", "PNG, JPG, WebP, GIF, MP4 or WebM. Dropping a file anywhere works too",
        () => Actions.run("open"))
    const record = row("record", "Record a window", "Use your plugin while it records, the take becomes the picture", () => Actions.run("record"))
    const project = row("picture", "Open a saved project", "A .json file saved from Shotmesh or Fake Shots", () => Actions.run("open-project"))
    const show: HTMLInputElement = (
        <input type="checkbox" onchange={() => {
            try {localStorage.setItem(HideStorage, show.checked ? "0" : "1")} catch (_) {/* optional */}
        }}/>
    )
    const element: HTMLElement = (
        <div className="start">
            <div className="start-card" role="dialog" aria-label="Welcome to Shotmesh">
                <img className="start-hero" src="./welcome.jpg" alt="Shotmesh's own sliders and keyframes, shot through its lens"/>
                <div className="start-intro">
                    <h1>Shotmesh</h1>
                    <p className="start-lede">Tilted macro shots of your interface, with real lens blur and light,
                        animated to music and rendered to video in your browser.</p>
                    <p className="start-credit">
                        Shotmesh is made by <strong>GUIMESH</strong>: animation, text, audio, layers and video export,
                        built on the <a href="https://github.com/andremichelle/fake-shots" target="_blank" rel="noopener">Fake Shots</a> lens
                        renderer by <a href="https://github.com/andremichelle" target="_blank" rel="noopener">André Michelle</a>.
                    </p>
                    <p className="start-keys"><kbd>Ctrl</kbd> <kbd>K</kbd> finds any command, <kbd>?</kbd> lists the shortcuts</p>
                </div>
                <div className="start-actions">
                    {resume.button}
                    {open.button}
                    {record.button}
                    {project.button}
                    <div className="start-foot">
                        <label className="start-check">{show}Show at start</label>
                        <button className="quiet" onclick={dismiss}>Close</button>
                    </div>
                </div>
            </div>
        </div>
    )
    let hidden = false
    try {hidden = localStorage.getItem(HideStorage) === "1"} catch (_) {/* optional */}
    show.checked = !hidden
    element.hidden = hidden

    // "Continue" names the shot that is waiting, once the last session has been restored
    const update = () => {
        const picture = studio.media("plugin")
        const own = picture !== null || !studio.animation.isEmpty || studio.audio !== null
        resume.button.hidden = !own
        resume.titleElement.textContent = `Continue “${studio.projectName}”`
        resume.hintElement.textContent = [picture?.name ?? "", `${studio.animation.duration.toFixed(1)} s`,
            studio.animation.isEmpty ? "" : "animated"].filter(part => part !== "").join(", ")
    }
    const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape" && !element.hidden) {dismiss()}
    }
    window.addEventListener("keydown", onKey)
    lifecycle.ownAll(
        studio.subscribeLayers(update),
        studio.subscribeState(update),
        {terminate: () => window.removeEventListener("keydown", onKey)}
    )
    update()
    Actions.add({id: "start", label: "Show the welcome", group: "Help", run: () => {
        update()
        element.hidden = false
    }})
    return element
}
