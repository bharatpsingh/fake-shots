import {Nullable} from "@opendaw/lib-std"

export type StoredSlot = "plugin" | "background" | "audio" | `overlay${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}` | `font:${string}` | "brand-logo"
export type StoredFile = Readonly<{ blob: Blob, name: string }>

const Database = "fakeShots"
const Store = "media"

let opening: Nullable<Promise<Nullable<IDBDatabase>>> = null

/** The browser's own database, where the pictures, videos and music of the last session wait for the next visit. */
const open = (): Promise<Nullable<IDBDatabase>> => opening ??= new Promise(resolve => {
    try {
        const request = indexedDB.open(Database, 1)
        request.onupgradeneeded = () => request.result.createObjectStore(Store)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve(null)
        request.onblocked = () => resolve(null)
    } catch (_) {
        resolve(null)
    }
})

const run = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<Nullable<T>> => {
    const database = await open()
    if (database === null) {return null}
    return new Promise(resolve => {
        try {
            const request = action(database.transaction(Store, mode).objectStore(Store))
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => resolve(null)
        } catch (_) {
            resolve(null)
        }
    })
}

/** Keeps the files between visits. Storage is optional: a private window or a full disk just forgets them. */
export namespace MediaStore {
    export const save = async (slot: StoredSlot, file: StoredFile): Promise<void> => {
        await run("readwrite", store => store.put({blob: file.blob, name: file.name}, slot))
    }

    export const load = async (slot: StoredSlot): Promise<Nullable<StoredFile>> => {
        const value = await run("readonly", store => store.get(slot))
        if (typeof value !== "object" || value === null) {return null}
        const {blob, name} = value as Record<string, unknown>
        return blob instanceof Blob && typeof name === "string" ? {blob, name} : null
    }

    export const remove = async (slot: StoredSlot): Promise<void> => {
        await run("readwrite", store => store.delete(slot))
    }
}
