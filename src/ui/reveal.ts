import {Notifier, Subscription} from "@opendaw/lib-std"

/** Where a setting lives: the timeline asks, the inspector opens the panel and points at it */
export type RevealTarget =
    | { kind: "channel", channel: string }
    | { kind: "layer", index: number }
    | { kind: "panel", name: string }

export namespace Reveal {
    const requests = new Notifier<RevealTarget>()
    export const show = (target: RevealTarget): void => requests.notify(target)
    export const subscribe = (observer: (target: RevealTarget) => void): Subscription => requests.subscribe(observer)
}
