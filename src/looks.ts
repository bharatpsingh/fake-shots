import {Notifier, Observer, Subscription} from "@opendaw/lib-std"
import {sanitize, Values} from "@/params"

export type Look = Readonly<{ name: string, values: Readonly<Values>, thumb?: string }>

const StorageKey = "fakeShotsLooks"
const FileType = "fake-shots-looks"

/** Looks of your own, kept in the browser and shared as a file. */
export class Looks {
    readonly #notifier = new Notifier<ReadonlyArray<Look>>()
    #list: Array<Look> = Looks.#parse(Looks.#restore())

    get list(): ReadonlyArray<Look> {return this.#list}

    catchupAndSubscribe(observer: Observer<ReadonlyArray<Look>>): Subscription {
        observer(this.#list)
        return this.#notifier.subscribe(observer)
    }

    /** Saves a look, with a small picture of it when one is given */
    add(values: Readonly<Values>, thumb: string | null = null): void {
        let number = this.#list.length + 1
        while (this.#list.some(look => look.name === `Look ${number}`)) {number++}
        this.#list.push({name: `Look ${number}`, values: {...values}, ...(thumb === null ? {} : {thumb})})
        this.#changed()
    }

    rename(index: number, name: string): void {
        const look = this.#list[index]
        const clean = name.trim().slice(0, 40)
        if (look === undefined || clean === "") {return}
        this.#list[index] = {...look, name: clean}
        this.#changed()
    }

    remove(index: number): void {
        this.#list.splice(index, 1)
        this.#changed()
    }

    toFile(): Blob {
        return new Blob([JSON.stringify({type: FileType, version: 1, looks: this.#list}, null, 2)],
            {type: "application/json"})
    }

    /** Adds the looks of a file, returns how many were added. */
    async addFromFile(file: File): Promise<number> {
        const data = JSON.parse(await file.text())
        if (data?.type !== FileType) {throw new Error("This is not a looks file")}
        const looks = Looks.#parse(data.looks)
        this.#list.push(...looks)
        this.#changed()
        return looks.length
    }

    #changed(): void {
        this.#notifier.notify(this.#list)
        try {localStorage.setItem(StorageKey, JSON.stringify(this.#list))} catch (_) {/* storage is optional */}
    }

    static #parse(data: unknown): Array<Look> {
        if (!Array.isArray(data)) {return []}
        return data.flatMap((item: unknown) => {
            if (typeof item !== "object" || item === null) {return []}
            const {name, values, thumb} = item as Record<string, unknown>
            const picture = typeof thumb === "string" && thumb.startsWith("data:image/") && thumb.length < 60000 ? {thumb} : {}
            return [{name: typeof name === "string" ? name.slice(0, 40) : "Look", values: sanitize(values), ...picture}]
        })
    }

    static #restore(): unknown {
        try {return JSON.parse(localStorage.getItem(StorageKey) ?? "[]")} catch (_) {return []}
    }
}
