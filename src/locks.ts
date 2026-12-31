import {Notifier, Subscription} from "@opendaw/lib-std"
import {NumberKey} from "@/params"

const StorageKey = "shotmeshLocks"

/** Locked settings: Reset and Randomise leave them alone. Kept in the browser. */
export namespace Locks {
    const changes = new Notifier<ReadonlySet<NumberKey>>()
    let locked = new Set<NumberKey>()
    try {
        const stored = JSON.parse(localStorage.getItem(StorageKey) ?? "[]")
        if (Array.isArray(stored)) {locked = new Set(stored.filter((key): key is NumberKey => typeof key === "string"))}
    } catch (_) {/* optional */}

    export const has = (key: NumberKey): boolean => locked.has(key)
    export const toggle = (key: NumberKey): void => {
        if (locked.has(key)) {locked.delete(key)} else {locked.add(key)}
        try {localStorage.setItem(StorageKey, JSON.stringify([...locked]))} catch (_) {/* optional */}
        changes.notify(locked)
    }
    export const subscribe = (observer: (keys: ReadonlySet<NumberKey>) => void): Subscription => changes.subscribe(observer)
}
