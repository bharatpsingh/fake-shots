import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

/** The app bar: name, project, the command palette and the one big button, Render. */
export const TopBar = ({lifecycle, studio, onSearch, onRender}: {
    lifecycle: Lifecycle, studio: Studio, onSearch: () => void, onRender: () => void
}) => {
    const name: HTMLInputElement = (
        <input className="project-name" aria-label="Project name" spellcheck={false} maxLength={80}
               onchange={() => studio.projectName = name.value}
               onkeydown={(event: KeyboardEvent) => {if (event.key === "Enter" || event.key === "Escape") {name.blur()}}}/>
    )
    const projectFile: HTMLInputElement = (
        <input type="file" accept=".json,application/json" onchange={async () => {
            await studio.openProject(projectFile.files?.[0])
            projectFile.value = ""
            Actions.run("timeline-frame")
        }}/>
    )
    projectFile.hidden = true
    const newProject = async () => {
        if (window.confirm("Start a new project? Keys, background and music are cleared. Your saved looks stay, and Ctrl + Z brings the keys back.")) {
            await studio.newProject()
            Actions.run("timeline-frame")
        }
    }
    const saveProject = () => Studio.download(studio.projectFile(), `${studio.fileStem}.json`)
    const stats: HTMLElement = <div className="stats"/>
    const search: HTMLButtonElement = (
        <button className="search" onclick={onSearch} title="Every command, look and panel (Ctrl K)">
            <Icon name="search" size={16}/><span>Search</span><kbd>Ctrl K</kbd>
        </button>
    )
    const render: HTMLButtonElement = (
        <button className="cta" onclick={onRender} title="Render a video or a still (Ctrl E)">
            <Icon name="render" size={14}/><span>Render</span>
        </button>
    )
    const element: HTMLElement = (
        <header className="topbar">
            <div className="brand">
                <span className="wordmark">FAKE SHOTS</span>
                <span className="divider"/>
                {name}
            </div>
            {stats}
            <div className="actions">
                <button className="quiet" onclick={newProject} title="Start over">New</button>
                <button className="quiet" onclick={() => projectFile.click()} title="Open a saved project">Open</button>
                <button className="quiet" onclick={saveProject} title="Save the project as a file (Ctrl S)">Save</button>
                {search}
                {render}
            </div>
            {projectFile}
        </header>
    )
    const update = () => {
        if (document.activeElement !== name) {name.value = studio.projectName}
        name.title = studio.projectName
        const {animation} = studio
        const renderer = studio.renderer
        const parts = [
            renderer === null ? "" : `${renderer.width} × ${renderer.height}`,
            `${animation.fps} fps`,
            `${animation.duration.toFixed(1)} s`,
            studio.markers.length > 0 ? `${studio.markers.length} marker${studio.markers.length === 1 ? "" : "s"}` : ""
        ].filter(part => part !== "")
        stats.replaceChildren(...parts.map(part => <span>{part}</span>))
        render.disabled = studio.isBusy && !studio.isExporting
    }
    lifecycle.ownAll(
        studio.subscribeState(update),
        studio.subscribeLayout(() => setTimeout(update, 50)),
        studio.subscribeBusy(update),
        studio.animation.subscribeChanges(update)
    )
    const observer = new ResizeObserver(() => update())
    if (studio.renderer !== null) {observer.observe(studio.canvas)}
    lifecycle.own({terminate: () => observer.disconnect()})
    update()
    Actions.add(
        {id: "new", label: "New project", group: "Project", run: newProject},
        {id: "open-project", label: "Open project…", group: "Project", run: () => projectFile.click()},
        {id: "save-project", label: "Save project", group: "Project", shortcut: "Ctrl S", run: saveProject},
        {id: "rename", label: "Rename project", group: "Project", run: () => {
            name.focus()
            name.select()
        }}
    )
    return element
}
