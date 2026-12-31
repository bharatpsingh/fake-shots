import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

/** The app bar: name, project and the command palette. Render lives on the picture. */
export const TopBar = ({lifecycle, studio, onSearch}: {
    lifecycle: Lifecycle, studio: Studio, onSearch: () => void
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
    const search: HTMLButtonElement = (
        <button className="search" onclick={onSearch} title="Every command, look and panel (Ctrl K)">
            <Icon name="search" size={16}/><span>Search</span><kbd>Ctrl K</kbd>
        </button>
    )
    const element: HTMLElement = (
        <header className="topbar">
            <div className="brand">
                <span className="wordmark">FAKE SHOTS</span>
                <span className="divider"/>
                {name}
            </div>
            <div className="actions">
                <button className="quiet" onclick={newProject} title="Start over">New</button>
                <button className="quiet" onclick={() => projectFile.click()} title="Open a saved project">Open</button>
                <button className="quiet" onclick={saveProject} title="Save the project as a file (Ctrl S)">Save</button>
                <span className="divider"/>
                <button className="quiet icon-only" aria-label="Undo" title="Undo (Ctrl + Z)" onclick={() => studio.undo()}><Icon name="undo" size={16}/></button>
                <button className="quiet icon-only" aria-label="Redo" title="Redo (Ctrl + Shift + Z)" onclick={() => studio.redo()}><Icon name="redo" size={16}/></button>
                <button className="quiet icon-only" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onclick={() => Actions.run("shortcuts")}><Icon name="help" size={16}/></button>
                {search}
            </div>
            {projectFile}
        </header>
    )
    const update = () => {
        if (document.activeElement !== name) {name.value = studio.projectName}
        name.title = studio.projectName
    }
    lifecycle.own(studio.subscribeState(update))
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
