import {createElement} from "@opendaw/lib-jsx"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"
import {confirmAction} from "@/ui/confirm"

/**
 * The workspace layout: how tall the timeline is, how wide the settings panel is and whether the panel list is open.
 * Each part registers how to read and set its own size. The current layout is kept as it changes,
 * and people can save layouts under a name and switch back to them at any time.
 */
type PartState = Record<string, unknown>
type Part = { get: () => PartState, set: (state: PartState) => void }
type LayoutState = Record<string, PartState>
type SavedLayout = { name: string, state: LayoutState }

const parts = new Map<string, Part>()

const stage = {panel: "stage"}, timeline = {panel: "timeline"}, rail = {panel: "rail"}, inspector = {panel: "inspector"}
/** Ready-made workspaces for the most common ways of working */
const BuiltIn: ReadonlyArray<{ name: string, about: string, tree: unknown }> = [
    {name: "Standard", about: "Preview over the timeline, settings on the right",
        tree: {split: "row", children: [{split: "column", children: [stage, timeline], sizes: [0.64, 0.36]}, rail, inspector], sizes: [0.7, 0, 0.3]}},
    {name: "Animation", about: "A full-width timeline for keying",
        tree: {split: "column", children: [{split: "row", children: [stage, rail, inspector], sizes: [0.7, 0, 0.3]}, timeline], sizes: [0.5, 0.5]}},
    {name: "Preview", about: "The biggest picture, a short timeline",
        tree: {split: "row", children: [{split: "column", children: [stage, timeline], sizes: [0.8, 0.2]}, rail, inspector], sizes: [0.76, 0, 0.24]}},
    {name: "Settings on the left", about: "Mirrored: settings and panels on the left",
        tree: {split: "row", children: [inspector, rail, {split: "column", children: [stage, timeline], sizes: [0.64, 0.36]}], sizes: [0.3, 0, 0.7]}},
    {name: "Side by side", about: "Preview and timeline next to each other",
        tree: {split: "row", children: [stage, timeline, rail, inspector], sizes: [0.4, 0.34, 0, 0.26]}}
]
const SavedKey = "shotmeshLayouts"
const listeners = new Set<() => void>()

const readSaved = (): Array<SavedLayout> => {
    try {
        const parsed = JSON.parse(localStorage.getItem(SavedKey) ?? "[]")
        return Array.isArray(parsed) ? parsed.filter(entry => typeof entry?.name === "string" && typeof entry?.state === "object") : []
    } catch (_) {return []}
}
const writeSaved = (list: ReadonlyArray<SavedLayout>) => {
    try {localStorage.setItem(SavedKey, JSON.stringify(list))} catch (_) {/* optional */}
    syncActions()
    listeners.forEach(listener => listener())
}

const actionIds = new Set<string>()
const syncActions = () => {
    actionIds.forEach(id => Actions.remove(id))
    actionIds.clear()
    readSaved().forEach((layout, index) => {
        const id = `layout-saved-${index}`
        actionIds.add(id)
        Actions.add({id, label: `Layout: ${layout.name}`, group: "View", keywords: "workspace layout", run: () => Workspace.apply(layout.state)})
    })
}

export namespace Workspace {
    export const register = (name: string, part: Part): void => {parts.set(name, part)}
    export const current = (): LayoutState => Object.fromEntries(Array.from(parts, ([name, part]) => [name, part.get()]))
    export const apply = (state: LayoutState): void => {
        parts.forEach((part, name) => {if (state[name] !== undefined) {part.set(state[name])}})
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")))
    }
    export const saved = (): ReadonlyArray<SavedLayout> => readSaved()
    export const save = (name: string): void => {
        const list = readSaved().filter(layout => layout.name !== name)
        writeSaved([...list, {name, state: current()}])
    }
    export const remove = (name: string): void => writeSaved(readSaved().filter(layout => layout.name !== name))
    /** Back to the layout the app starts with */
    export const reset = (): void => apply({
        timeline: {height: 200, minimized: false},
        inspector: {width: null},
        rail: {open: false},
        dock: {tree: null}
    })
    export const subscribe = (listener: () => void): void => {listeners.add(listener)}
}

/** Asks for a layout name. Resolves null when cancelled. */
const askName = (suggestion: string): Promise<string | null> => new Promise(resolve => {
    const finish = (value: string | null) => {
        dialog.close()
        dialog.remove()
        resolve(value)
    }
    const input: HTMLInputElement = <input type="text" value={suggestion} maxLength={40} aria-label="Layout name"/>
    const submit = () => {
        const name = input.value.trim()
        if (name !== "") {finish(name)}
    }
    const dialog: HTMLDialogElement = (
        <dialog className="confirm-dialog layout-dialog" aria-labelledby="layout-title">
            <h2 id="layout-title">Save layout</h2>
            <p>Saves where each panel is and how big it is. A layout with the same name is replaced.</p>
            {input}
            <footer>
                <button onclick={() => finish(null)}>Cancel</button>
                <button className="cta" onclick={submit}>Save layout</button>
            </footer>
        </dialog>
    )
    input.addEventListener("keydown", event => {if (event.key === "Enter") {event.preventDefault(); submit()}})
    dialog.addEventListener("cancel", event => {event.preventDefault(); finish(null)})
    dialog.addEventListener("click", event => {if (event.target === dialog) {finish(null)}})
    document.body.append(dialog)
    dialog.showModal()
    input.select()
})

const saveLayout = async () => {
    const name = await askName(`Layout ${Workspace.saved().length + 1}`)
    if (name !== null) {Workspace.save(name)}
}

Actions.add(
    {id: "layout-save", label: "Save layout", group: "View", keywords: "workspace layout", run: () => void saveLayout()},
    {id: "layout-reset", label: "Reset layout", group: "View", keywords: "workspace layout default", run: () => Workspace.reset()}
)
syncActions()

/** The settings panel can be dragged wider or narrower by its left edge. Double-click the edge to reset it. */
export const installInspectorResize = (inspector: HTMLElement): void => {
    const WidthKey = "shotmeshInspectorWidth"
    const Min = 300
    const max = () => Math.max(Min, window.innerWidth - 64 - 360)
    const setWidth = (width: number | null) => {
        if (width === null) {
            document.body.style.removeProperty("--tune-inspector")
            try {localStorage.removeItem(WidthKey)} catch (_) {/* optional */}
        } else {
            const next = Math.round(Math.min(Math.max(width, Min), max()))
            document.body.style.setProperty("--tune-inspector", `${next}px`)
            try {localStorage.setItem(WidthKey, String(next))} catch (_) {/* optional */}
        }
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")))
    }
    const handle: HTMLElement = <div className="inspector-resize" title="Drag to resize the panel. Double-click to reset it."/>
    handle.addEventListener("pointerdown", event => {
        if (event.button !== 0) {return}
        event.preventDefault()
        handle.setPointerCapture(event.pointerId)
        const startX = event.clientX
        const startWidth = inspector.getBoundingClientRect().width
        document.body.classList.add("resizing-x")
        const move = (moveEvent: PointerEvent) => setWidth(startWidth - (moveEvent.clientX - startX))
        const up = () => {
            handle.removeEventListener("pointermove", move)
            document.body.classList.remove("resizing-x")
        }
        handle.addEventListener("pointermove", move)
        handle.addEventListener("pointerup", up, {once: true})
        handle.addEventListener("pointercancel", up, {once: true})
    })
    handle.addEventListener("dblclick", () => setWidth(null))
    inspector.prepend(handle)
    try {
        const stored = Number(localStorage.getItem(WidthKey))
        if (stored > 0) {setWidth(stored)}
    } catch (_) {/* optional */}
    window.addEventListener("resize", () => {
        const value = parseFloat(document.body.style.getPropertyValue("--tune-inspector"))
        if (value > max()) {document.body.style.setProperty("--tune-inspector", `${max()}px`)}
    })
    Workspace.register("inspector", {
        get: () => ({width: parseFloat(document.body.style.getPropertyValue("--tune-inspector")) || null}),
        set: state => setWidth(typeof state.width === "number" ? state.width : null)
    })
}

/** The top bar button: switch to a saved layout, save the current one, or reset */
export const LayoutMenu = (): HTMLElement => {
    const menu: HTMLElement = <div className="more-menu layout-menu" role="menu" aria-label="Layouts"/>
    menu.hidden = true
    const button: HTMLButtonElement = (
        <button className="quiet icon-only" aria-label="Layouts" aria-haspopup="menu" aria-expanded="false" title="Layouts: save and switch workspace layouts"
                onclick={() => menu.hidden ? open() : close()}><Icon name="layout" size={16}/></button>
    )
    const item = (label: string, run: () => void, className = "") => (
        <button role="menuitem" className={className} onclick={() => {close(); run()}}>{label}</button>
    ) as HTMLButtonElement
    const build = () => {
        const saved = Workspace.saved()
        const builtIn = BuiltIn.map(layout => {
            const button = item(layout.name, () => Workspace.apply({dock: {tree: layout.tree}}), "layout-name")
            button.title = layout.about
            return button
        })
        menu.replaceChildren(
            <span className="layout-caption">Workspaces</span>,
            ...builtIn,
            <span className="layout-divider"/>,
            <span className="layout-caption">Saved</span>,
            ...(saved.length === 0 ? [<span className="layout-empty">No saved layouts yet</span>] : saved.map(layout => (
                <div className="layout-row">
                    {item(layout.name, () => Workspace.apply(layout.state), "layout-name")}
                    <button className="layout-delete" aria-label={`Delete layout ${layout.name}`} title="Delete this layout"
                            onclick={async () => {
                                close()
                                if (await confirmAction({title: `Delete "${layout.name}"?`, text: "The saved layout is removed. Your current layout stays as it is.", action: "Delete layout", danger: true})) {
                                    Workspace.remove(layout.name)
                                }
                            }}><Icon name="close" size={14}/></button>
                </div>
            ))),
            <span className="layout-divider"/>,
            item("Save current layout…", () => void saveLayout()),
            item("Reset layout", () => Workspace.reset())
        )
    }
    const items = () => Array.from(menu.querySelectorAll<HTMLButtonElement>("button"))
    const open = () => {
        build()
        menu.hidden = false
        button.setAttribute("aria-expanded", "true")
        items()[0]?.focus()
    }
    const close = () => {
        if (menu.hidden) {return}
        menu.hidden = true
        button.setAttribute("aria-expanded", "false")
    }
    menu.addEventListener("keydown", event => {
        const list = items(), index = list.indexOf(document.activeElement as HTMLButtonElement)
        if (event.key === "ArrowDown") {event.preventDefault(); list[(index + 1) % list.length].focus()}
        else if (event.key === "ArrowUp") {event.preventDefault(); list[(index - 1 + list.length) % list.length].focus()}
        else if (event.key === "Escape") {event.stopPropagation(); close(); button.focus()}
    })
    document.addEventListener("pointerdown", event => {
        if (!menu.hidden && !menu.contains(event.target as Node) && !button.contains(event.target as Node)) {close()}
    })
    return <div className="layout-picker">{button}{menu}</div>
}
