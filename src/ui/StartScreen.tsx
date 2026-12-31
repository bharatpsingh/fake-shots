import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Looks} from "@/presets"
import {Motion, Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

const Storage = "guimeshStarted"

/** Look and camera move in one click, for the first minute with the app */
const QuickStarts: ReadonlyArray<Readonly<{ name: string, detail: string, look: string, motion: Motion }>> = [
    {name: "Hero push-in", detail: "Clean product look, slow move in", look: "hero", motion: "pushIn"},
    {name: "Macro rack focus", detail: "Extreme close-up, focus travels", look: "macro", motion: "rackFocus"},
    {name: "Night neon orbit", detail: "Dark room, glowing LEDs, a slow turn", look: "neon", motion: "orbit"},
    {name: "Golden light sweep", detail: "Warm side light glides across", look: "golden", motion: "lightSweep"}
]

/** The first thing a new visitor sees: what this is, where to drop a file, and four ways to a finished shot. */
export const StartScreen = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const dismiss = () => {
        element.classList.add("leaving")
        setTimeout(() => element.remove(), 260)
        try {localStorage.setItem(Storage, "1")} catch (_) {/* optional */}
    }
    const quick = QuickStarts.map(entry => (
        <button className="quick" onclick={() => {
            const look = Looks.find(({id}) => id === entry.look)
            if (look !== undefined) {studio.applyLook(look)}
            studio.applyMotion(entry.motion)
            studio.setSpeed(1)
            dismiss()
        }}>
            <span className="quick-swatch" style={{"--swatch": `url("./looks/${entry.look}.webp") center / cover`}}/>
            <strong>{entry.name}</strong>
            <span>{entry.detail}</span>
        </button>
    ))
    const element: HTMLElement = (
        <div className="start">
            <div className="start-card">
                <p className="eyebrow">FAKE SHOTS · GUIMESH</p>
                <h1>Turn any plugin UI into a cinematic product shot.</h1>
                <p className="lede">Real lens blur, light and camera moves on your interface, animated to music and rendered to video. Everything runs in your browser.</p>
                <div className="drop">
                    <Icon name="upload" size={28}/>
                    <strong>Drop a screenshot, a recording or a video</strong>
                    <span>PNG · JPG · WebP · GIF · MP4 · WebM, music too</span>
                    <div className="drop-actions">
                        <button className="primary-white" onclick={() => {
                            Actions.run("open")
                            dismiss()
                        }}>Open a file</button>
                        <button onclick={() => {
                            Actions.run("record")
                            dismiss()
                        }}>● Record a window</button>
                        <button className="quiet" onclick={dismiss}>Explore the example</button>
                    </div>
                </div>
                <p className="eyebrow">QUICK START ON THE EXAMPLE</p>
                <div className="quick-grid">{quick}</div>
            </div>
        </div>
    )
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
        if (!element.isConnected) {document.body.append(element)}
    }})
    return element
}
