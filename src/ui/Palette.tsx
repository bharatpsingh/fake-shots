import {Lifecycle} from "@opendaw/lib-std"
import {Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Action, Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

/** Ctrl/⌘ + K: type a few letters of anything the app can do and press Enter. */
export const Palette = ({lifecycle}: { lifecycle: Lifecycle }) => {
    let results: ReadonlyArray<Action> = []
    let active = 0
    const input: HTMLInputElement = (
        <input type="text" placeholder="Search commands, looks, panels…" aria-label="Search commands" spellcheck={false}
               autocomplete="off"/>
    )
    const list: HTMLElement = <ul className="palette-list" role="listbox"/>
    const dialog: HTMLDialogElement = (
        <dialog className="palette" aria-label="Command palette">
            <div className="palette-input"><Icon name="search" size={18}/>{input}<kbd>Esc</kbd></div>
            {list}
            <div className="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> run</span></div>
        </dialog>
    )
    const render = () => {
        results = Actions.search(input.value).slice(0, 60)
        active = Math.min(active, Math.max(0, results.length - 1))
        Html.empty(list)
        if (results.length === 0) {
            list.append(<li className="empty">Nothing matches “{input.value}”</li>)
            return
        }
        let group = ""
        results.forEach((action, index) => {
            if (action.group !== group && input.value.trim() === "") {
                group = action.group
                list.append(<li className="group" role="presentation">{group}</li>)
            }
            const item: HTMLElement = (
                <li role="option" className={index === active ? "item on" : "item"} aria-selected={String(index === active)}
                    onpointermove={() => {
                        // only the highlight moves: rebuilding the list under the pointer loses clicks and scrolls it
                        if (active !== index) {
                            active = index
                            list.querySelectorAll("[role=option]").forEach((option, position) => {
                                option.classList.toggle("on", position === index)
                                option.setAttribute("aria-selected", String(position === index))
                            })
                        }
                    }}
                    onclick={() => run(action)}>
                    <span className="label">{action.label}</span>
                    {input.value.trim() !== "" && <span className="where">{action.group}</span>}
                    {action.shortcut !== undefined && <kbd>{action.shortcut}</kbd>}
                </li>
            )
            list.append(item)
        })
        list.querySelector(".on")?.scrollIntoView({block: "nearest"})
    }
    const run = (action: Action) => {
        dialog.close()
        // after the dialog has closed, so file pickers and other dialogs can open
        setTimeout(() => action.run(), 0)
    }
    input.addEventListener("input", () => {
        active = 0
        render()
    })
    input.addEventListener("keydown", event => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            if (results.length > 0) {active = (active + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length}
            render()
        } else if (event.key === "Enter") {
            event.preventDefault()
            const action = results[active]
            if (action !== undefined) {run(action)}
        }
    })
    dialog.addEventListener("click", event => {if (event.target === dialog) {dialog.close()}})
    const open = () => {
        if (dialog.open) {return}
        input.value = ""
        active = 0
        render()
        dialog.showModal()
        input.focus()
    }
    lifecycle.own({terminate: () => dialog.close()})
    return {dialog, open}
}
