import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"
import {confirmAction} from "@/ui/confirm"
import {LayoutMenu} from "@/ui/workspace"
import {currentTheme, setTheme, ThemeChanged, toggleTheme} from "@/theme"

/** The app bar: name, project and the command palette. Render lives on the picture. */
export const TopBar = ({lifecycle, studio, onSearch}: {
    lifecycle: Lifecycle, studio: Studio, onSearch: () => void
}) => {
    const themeButton: HTMLButtonElement = <button className="quiet icon-only theme-toggle" onclick={toggleTheme}/>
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
    const onPointerDown = (event: PointerEvent) => {
        if (!menu.hidden && !menu.contains(event.target as Node) && !more.contains(event.target as Node)) {closeMenu()}
    }
    document.addEventListener("pointerdown", onPointerDown)
    lifecycle.own({terminate: () => document.removeEventListener("pointerdown", onPointerDown)})
    const search: HTMLButtonElement = (
        <button className="search" onclick={onSearch} title="Every command, look and panel (Ctrl K)">
            <Icon name="search" size={16}/><span>Search</span><kbd>Ctrl K</kbd>
        </button>
    )
    // the interface size setting was removed: clear any size kept from before, so the page is always at 100 %
    document.documentElement.style.removeProperty("zoom")
    try {localStorage.removeItem("shotmeshUiScale")} catch (_) {/* optional */}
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
                <button className="quiet icon-only" aria-label="Undo" title="Undo (Ctrl + Z)" onclick={() => studio.undo()}><Icon name="undo" size={16}/></button>
                <button className="quiet icon-only" aria-label="Redo" title="Redo (Ctrl + Shift + Z)" onclick={() => studio.redo()}><Icon name="redo" size={16}/></button>
                <LayoutMenu/>
                <button className="quiet icon-only" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onclick={() => Actions.run("shortcuts")}><Icon name="help" size={16}/></button>
                {themeButton}
                {search}
                {more}
                {menu}
            </div>
            {projectFile}
        </header>
    )
    // shows what a click switches to: the sun in dark, the moon in light
    const updateTheme = () => {
        const next = currentTheme() === "dark" ? "Light" : "Dark"
        themeButton.setAttribute("aria-label", `Switch to ${next.toLowerCase()} theme`)
        themeButton.title = `Switch to ${next.toLowerCase()} theme`
        themeButton.replaceChildren(<Icon name={next === "Light" ? "sun" : "moon"} size={16}/>)
    }
    window.addEventListener(ThemeChanged, updateTheme)
    lifecycle.own({terminate: () => window.removeEventListener(ThemeChanged, updateTheme)})
    updateTheme()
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
        {id: "theme-dark", label: "Theme: dark", group: "View", keywords: "appearance colour color mode night", run: () => setTheme("dark")},
        {id: "theme-light", label: "Theme: light", group: "View", keywords: "appearance colour color mode day", run: () => setTheme("light")},
        {id: "rename", label: "Rename project", group: "Project", run: () => {
            name.focus()
            name.select()
        }}
    )
    return element
}
