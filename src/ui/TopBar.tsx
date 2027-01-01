import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"
import {confirmAction} from "@/ui/confirm"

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
        if (await confirmAction({title: "Start a new project?", action: "Start new project",
            text: "Keys, background and music are removed. Saved looks stay, and Ctrl + Z brings the keys back."})) {
            await studio.newProject()
            Actions.run("timeline-frame")
            // a fresh start begins where every start begins: the welcome, with its workflows
            Actions.run("start")
        }
    }
    const clearEverything = async () => {
        if (await confirmAction({title: "Clear everything?", action: "Delete everything", danger: true,
            text: "The picture, layers, music, keys and settings are deleted, with the files this browser kept for them. This can't be undone. Your brand kit, saved looks and fonts stay."})) {
            await studio.clearEverything()
            Actions.run("timeline-frame")
            Actions.run("start")
        }
    }
    const saveProject = async () => Studio.download(await studio.projectFile(), `${studio.fileStem}.json`)
    // on narrow screens the project buttons fold into one menu
    const menuItem = (label: string, run: () => void) => (
        <button role="menuitem" onclick={() => {
            closeMenu()
            run()
        }}>{label}</button>
    ) as HTMLButtonElement
    const menu: HTMLElement = (
        <div className="more-menu" role="menu" aria-label="Project">
            {menuItem("New", newProject)}
            {menuItem("Clear all", clearEverything)}
            {menuItem("Open…", () => projectFile.click())}
            {menuItem("Save", saveProject)}
            {menuItem("Undo", () => studio.undo())}
            {menuItem("Redo", () => studio.redo())}
            {menuItem("Keyboard shortcuts", () => Actions.run("shortcuts"))}
        </div>
    )
    menu.hidden = true
    const more: HTMLButtonElement = (
        <button className="quiet icon-only more" aria-label="Project menu" aria-haspopup="menu" aria-expanded="false"
                onclick={() => menu.hidden ? openMenu() : closeMenu()}><Icon name="menu" size={16}/></button>
    )
    const items = () => Array.from(menu.querySelectorAll<HTMLButtonElement>("button"))
    const openMenu = () => {
        menu.hidden = false
        more.setAttribute("aria-expanded", "true")
        items()[0]?.focus()
    }
    const closeMenu = () => {
        if (menu.hidden) {return}
        menu.hidden = true
        more.setAttribute("aria-expanded", "false")
    }
    menu.addEventListener("keydown", event => {
        const list = items(), index = list.indexOf(document.activeElement as HTMLButtonElement)
        if (event.key === "ArrowDown") {event.preventDefault(); list[(index + 1) % list.length].focus()}
        else if (event.key === "ArrowUp") {event.preventDefault(); list[(index - 1 + list.length) % list.length].focus()}
        else if (event.key === "Escape") {event.stopPropagation(); closeMenu(); more.focus()}
    })
    document.addEventListener("pointerdown", event => {
        if (!menu.hidden && !menu.contains(event.target as Node) && !more.contains(event.target as Node)) {closeMenu()}
    })
    const search: HTMLButtonElement = (
        <button className="search" onclick={onSearch} title="Every command, look and panel (Ctrl K)">
            <Icon name="search" size={16}/><span>Search</span><kbd>Ctrl K</kbd>
        </button>
    )
    // the size of the whole interface, like the browser's own zoom but kept for this app only
    const Steps = [0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6]
    let scaleIndex = 2
    try {
        const stored = Number(localStorage.getItem("shotmeshUiScale"))
        const found = Steps.findIndex(step => Math.abs(step - stored) < 1e-3)
        if (found >= 0) {scaleIndex = found}
    } catch (_) {/* optional */}
    const scaleLabel: HTMLButtonElement = (
        <button className="quiet scale-value" title="Interface size, click for 100 %" onclick={() => setScale(2)}/>
    )
    const smaller: HTMLButtonElement = <button className="quiet icon-only" aria-label="Smaller interface" title="Smaller interface (Ctrl + Alt + −)" onclick={() => setScale(scaleIndex - 1)}>−</button>
    const larger: HTMLButtonElement = <button className="quiet icon-only" aria-label="Larger interface" title="Larger interface (Ctrl + Alt + =)" onclick={() => setScale(scaleIndex + 1)}>+</button>
    const uiScale: HTMLElement = <div className="ui-scale">{smaller}{scaleLabel}{larger}</div>
    const setScale = (index: number) => {
        scaleIndex = Math.max(0, Math.min(Steps.length - 1, index))
        const scale = Steps[scaleIndex]
        document.documentElement.style.setProperty("zoom", String(scale))
        scaleLabel.textContent = `${Math.round(scale * 100)}%`
        smaller.disabled = scaleIndex === 0
        larger.disabled = scaleIndex === Steps.length - 1
        try {localStorage.setItem("shotmeshUiScale", String(scale))} catch (_) {/* optional */}
        // the picture and the timeline measure themselves again
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")))
    }
    setScale(scaleIndex)
    window.addEventListener("keydown", event => {
        if (!(event.ctrlKey || event.metaKey) || !event.altKey) {return}
        // the physical key: on a Mac, Option changes the character (Option + = types ≠)
        if (event.code === "Equal" || event.code === "NumpadAdd") {event.preventDefault(); setScale(scaleIndex + 1)}
        else if (event.code === "Minus" || event.code === "NumpadSubtract") {event.preventDefault(); setScale(scaleIndex - 1)}
        else if (event.code === "Digit0" || event.code === "Numpad0") {event.preventDefault(); setScale(2)}
    })
    const element: HTMLElement = (
        <header className="topbar">
            <div className="brand">
                <span className="wordmark">SHOTMESH</span>
                <span className="divider"/>
                {name}
            </div>
            <div className="actions">
                <button className="quiet" onclick={newProject} title="Start over">New</button>
                <button className="quiet" onclick={clearEverything} title="Clear the project and the files this browser kept for it">Clear all</button>
                <button className="quiet" onclick={() => projectFile.click()} title="Open a saved project">Open</button>
                <button className="quiet" onclick={saveProject} title="Save the project as a file (Ctrl S)">Save</button>
                <span className="divider"/>
                {uiScale}
                <span className="divider"/>
                <button className="quiet icon-only" aria-label="Undo" title="Undo (Ctrl + Z)" onclick={() => studio.undo()}><Icon name="undo" size={16}/></button>
                <button className="quiet icon-only" aria-label="Redo" title="Redo (Ctrl + Shift + Z)" onclick={() => studio.redo()}><Icon name="redo" size={16}/></button>
                <button className="quiet icon-only" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onclick={() => Actions.run("shortcuts")}><Icon name="help" size={16}/></button>
                {search}
                {more}
                {menu}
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
        {id: "clear-everything", label: "Clear everything", group: "Project", keywords: "reset wipe delete", run: clearEverything},
        {id: "open-project", label: "Open project…", group: "Project", run: () => projectFile.click()},
        {id: "save-project", label: "Save project", group: "Project", shortcut: "Ctrl S", run: saveProject},
        {id: "rename", label: "Rename project", group: "Project", run: () => {
            name.focus()
            name.select()
        }}
    )
    return element
}
