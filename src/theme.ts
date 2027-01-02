// The interface theme, set as data-theme on <html> and kept between visits.
// index.html applies the stored theme before the first paint; this module keeps it in step afterwards.
// The colours live in style.sass, one block per theme; swatch lists the colours the theme menu shows for each.
export type Theme = "dark" | "light" | "graphite" | "midnight" | "studio" | "nord" | "contrast" | "paper"

export type ThemeInfo = { id: Theme, name: string, swatch: ReadonlyArray<string> }

/** Every theme in menu order, each with its background, panel, text and accent colours */
export const Themes: ReadonlyArray<ThemeInfo> = [
    {id: "dark", name: "Dark", swatch: ["#121212", "#222222", "#ececec", "#4da3ff"]},
    {id: "light", name: "Light", swatch: ["#eceef1", "#ffffff", "#16181d", "#1f6fd1"]},
    {id: "graphite", name: "Graphite", swatch: ["#232323", "#393939", "#e4e4e4", "#8cb0e6"]},
    {id: "midnight", name: "Midnight", swatch: ["#0b0f17", "#1d2839", "#e3e9f2", "#5ea3ff"]},
    {id: "studio", name: "Studio", swatch: ["#171513", "#2e2b27", "#ece7e0", "#e9a23b"]},
    {id: "nord", name: "Nord", swatch: ["#2e3440", "#3b4252", "#eceff4", "#88c0d0"]},
    {id: "contrast", name: "High contrast", swatch: ["#000000", "#ffffff", "#ffd400", "#6dffa8"]},
    {id: "paper", name: "Paper", swatch: ["#ebeae7", "#fcfcfb", "#1e1d1b", "#2e5a85"]}
]

const StorageKey = "shotmeshTheme"
/** Fired on window after the theme changes, for anything that draws with the colour tokens (the timeline canvas). */
export const ThemeChanged = "shotmeshthemechange"

const valid = (value: string | null | undefined): Theme =>
    Themes.find(theme => theme.id === value)?.id ?? "dark"

const stored = (): Theme => {
    try {return valid(localStorage.getItem(StorageKey))} catch {return "dark"}
}

export const currentTheme = (): Theme => valid(document.documentElement.dataset.theme)

export const setTheme = (theme: Theme): void => {
    document.documentElement.dataset.theme = theme
    try {localStorage.setItem(StorageKey, theme)} catch {/* private mode: the theme lasts for this visit */}
    window.dispatchEvent(new Event(ThemeChanged))
}

/** Called once at start, in case the page was opened without the inline script of index.html. */
export const initTheme = (): void => {document.documentElement.dataset.theme = stored()}
