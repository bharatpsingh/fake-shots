// Dark or light interface, set as data-theme on <html> and kept between visits.
// index.html applies the stored theme before the first paint; this module keeps it in step afterwards.
export type Theme = "dark" | "light"

const StorageKey = "shotmeshTheme"
/** Fired on window after the theme changes, for anything that draws with the colour tokens (the timeline canvas). */
export const ThemeChanged = "shotmeshthemechange"

const stored = (): Theme => {
    try {return localStorage.getItem(StorageKey) === "light" ? "light" : "dark"} catch {return "dark"}
}

export const currentTheme = (): Theme => document.documentElement.dataset.theme === "light" ? "light" : "dark"

export const setTheme = (theme: Theme): void => {
    document.documentElement.dataset.theme = theme
    try {localStorage.setItem(StorageKey, theme)} catch {/* private mode: the theme lasts for this visit */}
    window.dispatchEvent(new Event(ThemeChanged))
}

export const toggleTheme = (): void => setTheme(currentTheme() === "dark" ? "light" : "dark")

/** Called once at start, in case the page was opened without the inline script of index.html. */
export const initTheme = (): void => {document.documentElement.dataset.theme = stored()}
