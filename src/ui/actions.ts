/**
 * Every command of the app in one list: the command palette searches it, menus and shortcuts run it.
 * Panels register what they own, so the palette always knows the whole app.
 */
export type Action = Readonly<{
    id: string
    label: string
    group: string
    shortcut?: string
    keywords?: string
    /** runs by id only, never listed in the palette */
    hidden?: boolean
    run: () => void
}>

const registry = new Map<string, Action>()

export namespace Actions {
    export const add = (...actions: ReadonlyArray<Action>): void => actions.forEach(action => registry.set(action.id, action))
    export const remove = (id: string): void => {registry.delete(id)}
    export const run = (id: string): void => registry.get(id)?.run()
    export const all = (): ReadonlyArray<Action> => Array.from(registry.values()).filter(action => action.hidden !== true)

    /** Actions whose words all appear in the label, group or keywords, best matches first */
    export const search = (query: string): ReadonlyArray<Action> => {
        const words = query.toLowerCase().split(/\s+/).filter(word => word !== "")
        if (words.length === 0) {return all()}
        return all()
            .map(action => {
                const label = action.label.toLowerCase()
                const text = `${label} ${action.group.toLowerCase()} ${action.keywords ?? ""}`
                if (!words.every(word => text.includes(word))) {return null}
                const score = (label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2)
                return {action, score}
            })
            .filter((entry): entry is { action: Action, score: number } => entry !== null)
            .sort((a, b) => a.score - b.score)
            .map(({action}) => action)
    }
}
