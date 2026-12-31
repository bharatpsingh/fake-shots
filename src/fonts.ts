import {Notifier, Subscription} from "@opendaw/lib-std"
import {MediaStore} from "@/storage"

const ListKey = "shotmeshFonts"
const Accept = /\.(ttf|otf|woff2?)$/i
export const FontTypes = ".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"

/**
 * Your own fonts for text layers: TTF, OTF, WOFF or WOFF2. They are kept in the browser like your pictures,
 * so they come back after a reload. Project files name the font; open it again on another computer.
 */
export namespace Fonts {
    const changes = new Notifier<ReadonlyArray<string>>()
    let names: Array<string> = []
    try {
        const stored = JSON.parse(localStorage.getItem(ListKey) ?? "[]")
        if (Array.isArray(stored)) {names = stored.filter((name): name is string => typeof name === "string").slice(0, 40)}
    } catch (_) {/* optional */}
    const loaded = new Set<string>()

    const save = () => {
        try {localStorage.setItem(ListKey, JSON.stringify(names))} catch (_) {/* optional */}
        changes.notify(names)
    }

    /** The family name from the file name: "Inter-Bold.ttf" becomes "Inter-Bold" */
    const familyOf = (fileName: string): string =>
        fileName.replace(Accept, "").replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 60) || "My font"

    const register = async (family: string, blob: Blob): Promise<void> => {
        const face = new FontFace(family, await blob.arrayBuffer())
        await face.load()
        document.fonts.add(face)
        loaded.add(family)
    }

    export const list = (): ReadonlyArray<string> => names
    export const subscribe = (observer: (names: ReadonlyArray<string>) => void): Subscription => changes.subscribe(observer)
    export const isFile = (file: File): boolean => Accept.test(file.name) || file.type.startsWith("font/")

    /** Loads a font file and returns its family name, or throws when it is not a font */
    export const add = async (file: File): Promise<string> => {
        const family = familyOf(file.name)
        await register(family, file)
        await MediaStore.save(`font:${family}`, {blob: file, name: file.name})
        if (!names.includes(family)) {names = [...names, family]}
        save()
        return family
    }

    /** The stored file of a font you loaded, for saving inside a project */
    export const file = async (family: string): Promise<{ name: string, blob: Blob } | null> => {
        if (!names.includes(family)) {return null}
        return await MediaStore.load(`font:${family}`)
    }

    /** Adds a font that came inside a project file, under its own family name */
    export const addNamed = async (family: string, blob: Blob, fileName: string): Promise<void> => {
        if (names.includes(family) && loaded.has(family)) {return}
        await register(family, blob)
        await MediaStore.save(`font:${family}`, {blob, name: fileName})
        if (!names.includes(family)) {names = [...names, family]}
        save()
    }

    export const remove = async (family: string): Promise<void> => {
        names = names.filter(name => name !== family)
        await MediaStore.remove(`font:${family}`)
        save()
    }

    /** Brings back the fonts of the last visit */
    export const restore = async (): Promise<void> => {
        for (const family of names) {
            if (loaded.has(family)) {continue}
            const stored = await MediaStore.load(`font:${family}`)
            if (stored === null) {continue}
            try {await register(family, stored.blob)} catch (reason) {console.warn(reason)}
        }
        changes.notify(names)
    }
}
