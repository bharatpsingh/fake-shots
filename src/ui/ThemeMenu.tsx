import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Icon} from "@/ui/icons"
import {currentTheme, setTheme, ThemeChanged, Themes} from "@/theme"

/** The top bar button: pick the interface theme from a short list, each with a strip of its colours */
export const ThemeMenu = ({lifecycle}: { lifecycle: Lifecycle }): HTMLElement => {
    const menu: HTMLElement = <div className="more-menu layout-menu theme-menu" role="menu" aria-label="Theme"/>
    menu.hidden = true
    const button: HTMLButtonElement = (
        <button className="quiet icon-only" aria-haspopup="menu" aria-expanded="false"
                onclick={() => menu.hidden ? open() : close()}><Icon name="palette" size={16}/></button>
    )
    const build = () => {
        const current = currentTheme()
        menu.replaceChildren(...Themes.map(theme => (
            <button role="menuitemradio" aria-checked={String(theme.id === current)} className="theme-item"
                    onclick={() => {close(); setTheme(theme.id); button.focus()}}>
                <span className="theme-swatch" aria-hidden="true">
                    {theme.swatch.map(colour => <span style={{background: colour}}/>)}
                </span>
                <span className="theme-name">{theme.name}</span>
                <span className="theme-check">{theme.id === current ? <Icon name="check" size={14}/> : null}</span>
            </button>
        )))
    }
    const items = () => Array.from(menu.querySelectorAll<HTMLButtonElement>("button"))
    const open = () => {
        build()
        menu.hidden = false
        button.setAttribute("aria-expanded", "true")
        const list = items()
        ;(list.find(item => item.getAttribute("aria-checked") === "true") ?? list[0])?.focus()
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
        else if (event.key === "Home") {event.preventDefault(); list[0].focus()}
        else if (event.key === "End") {event.preventDefault(); list[list.length - 1].focus()}
        else if (event.key === "Escape") {event.stopPropagation(); close(); button.focus()}
        else if (event.key === "Tab") {close()}
    })
    const outside = (event: PointerEvent) => {
        if (!menu.hidden && !menu.contains(event.target as Node) && !button.contains(event.target as Node)) {close()}
    }
    document.addEventListener("pointerdown", outside)
    // the button names the theme in use, for screen readers and the tooltip
    const update = () => {
        const name = Themes.find(theme => theme.id === currentTheme())?.name ?? "Dark"
        button.setAttribute("aria-label", `Theme: ${name}`)
        button.title = `Theme: ${name}`
        if (!menu.hidden) {build()}
    }
    window.addEventListener(ThemeChanged, update)
    lifecycle.own({terminate: () => {
        window.removeEventListener(ThemeChanged, update)
        document.removeEventListener("pointerdown", outside)
    }})
    update()
    return <div className="layout-picker theme-picker">{button}{menu}</div>
}
