import {createElement} from "@opendaw/lib-jsx"
import {Icon} from "@/ui/icons"
import {Workspace} from "@/ui/workspace"

/**
 * Dockable panels. The preview, the timeline, the panel list and the settings can each be dragged by their tab
 * to any side of another panel, or onto it to swap places. The dividers between panels resize them.
 * The arrangement is a tree of rows and columns; it is remembered and saved with named layouts.
 * On narrow screens the fixed phone layout is used instead.
 */
export type PanelId = "stage" | "timeline" | "rail" | "inspector"
type Leaf = { panel: PanelId }
type Split = { split: "row" | "column", children: Array<Node>, sizes: Array<number> }
type Node = Leaf | Split

const PanelIds: ReadonlyArray<PanelId> = ["stage", "timeline", "rail", "inspector"]
const Names: Record<PanelId, string> = {stage: "Preview", timeline: "Timeline", rail: "Panels", inspector: "Settings"}
const StorageKey = "shotmeshDock"
const MinSize = 140

const defaultTree = (): Node => ({
    split: "row",
    children: [
        {split: "column", children: [{panel: "stage"}, {panel: "timeline"}], sizes: [0.64, 0.36]},
        {panel: "rail"},
        {panel: "inspector"}
    ],
    sizes: [0.7, 0, 0.3]
})

const isLeaf = (node: Node): node is Leaf => "panel" in node
const clone = (node: Node): Node => JSON.parse(JSON.stringify(node))

/** A tree from storage or a saved layout, or null when it is broken or does not hold each panel exactly once */
const validate = (value: unknown): Node | null => {
    const seen: Array<PanelId> = []
    const check = (node: unknown): Node | null => {
        if (typeof node !== "object" || node === null) {return null}
        const record = node as Record<string, unknown>
        if (typeof record.panel === "string") {
            if (!PanelIds.includes(record.panel as PanelId)) {return null}
            seen.push(record.panel as PanelId)
            return {panel: record.panel as PanelId}
        }
        if ((record.split !== "row" && record.split !== "column") || !Array.isArray(record.children) || record.children.length < 2) {return null}
        const children = record.children.map(check)
        if (children.some(child => child === null)) {return null}
        const sizes = Array.isArray(record.sizes) && record.sizes.length === children.length
            ? record.sizes.map(size => typeof size === "number" && Number.isFinite(size) && size >= 0 ? size : 1)
            : children.map(() => 1)
        return {split: record.split, children: children as Array<Node>, sizes}
    }
    const tree = check(value)
    if (tree === null || seen.length !== PanelIds.length || PanelIds.some(id => !seen.includes(id))) {return null}
    return tree
}

/** The tree without a panel: a split left with one child gives its place to that child */
const without = (node: Node, panel: PanelId): Node | null => {
    if (isLeaf(node)) {return node.panel === panel ? null : node}
    const children: Array<Node> = [], sizes: Array<number> = []
    node.children.forEach((child, index) => {
        const next = without(child, panel)
        if (next !== null) {
            children.push(next)
            sizes.push(node.sizes[index])
        }
    })
    if (children.length === 0) {return null}
    if (children.length === 1) {return children[0]}
    return {split: node.split, children, sizes}
}

type Zone = "left" | "right" | "top" | "bottom" | "center"

/** Puts a panel on one side of another panel, or swaps the two */
const dockAt = (tree: Node, moving: PanelId, target: PanelId, zone: Zone): Node => {
    if (moving === target) {return tree}
    if (zone === "center") {
        const swap = (node: Node): Node => isLeaf(node)
            ? {panel: node.panel === moving ? target : node.panel === target ? moving : node.panel}
            : {...node, children: node.children.map(swap)}
        return swap(tree)
    }
    const rest = without(tree, moving)
    if (rest === null) {return tree}
    const direction: "row" | "column" = zone === "left" || zone === "right" ? "row" : "column"
    const before = zone === "left" || zone === "top"
    const place = (node: Node): Node => {
        if (isLeaf(node)) {
            if (node.panel !== target) {return node}
            return {split: direction, children: before ? [{panel: moving}, node] : [node, {panel: moving}], sizes: [1, 1]}
        }
        // next to a panel in a split of the same direction: a new sibling that takes half of the target's room
        const index = node.children.findIndex(child => isLeaf(child) && child.panel === target)
        if (index >= 0 && node.split === direction) {
            const children = [...node.children], sizes = [...node.sizes]
            const half = (sizes[index] || 1) / 2
            sizes[index] = half
            children.splice(before ? index : index + 1, 0, {panel: moving})
            sizes.splice(before ? index : index + 1, 0, half)
            return {...node, children, sizes}
        }
        return {...node, children: node.children.map(place)}
    }
    return place(rest)
}

export const installDock = ({topbar, stage, timeline, rail, inspector, workspace}: {
    topbar: HTMLElement, stage: HTMLElement, timeline: HTMLElement, rail: HTMLElement, inspector: HTMLElement, workspace: HTMLElement
}): void => {
    const panels: Record<PanelId, HTMLElement> = {stage, timeline, rail, inspector}
    let tree: Node = defaultTree()
    try {tree = validate(JSON.parse(localStorage.getItem(StorageKey) ?? "null")) ?? defaultTree()} catch (_) {/* optional */}
    const root: HTMLElement = <div className="dock-root"/>
    const overlay: HTMLElement = <div className="dock-drop"/>
    overlay.hidden = true
    const wide = window.matchMedia("(min-width: 901px)")
    let mounted = false

    const store = () => {try {localStorage.setItem(StorageKey, JSON.stringify(tree))} catch (_) {/* optional */}}
    const resized = () => requestAnimationFrame(() => window.dispatchEvent(new Event("resize")))

    const build = (node: Node, parentDirection: "row" | "column" | null): HTMLElement => {
        if (isLeaf(node)) {
            const horizontal = node.panel === "rail" && parentDirection === "column"
            const tab: HTMLElement = (
                <div className="dock-tab" title={`Drag to move ${Names[node.panel]} next to another panel, or onto it to swap`}>
                    <Icon name="grip" size={14}/><span>{Names[node.panel]}</span>
                </div>
            )
            tab.addEventListener("pointerdown", event => startMove(event, (node as Leaf).panel, tab))
            return (
                <div className={`dock-leaf${horizontal ? " horizontal" : ""}`} data-panel={node.panel}>
                    {tab}
                    <div className="dock-body">{panels[node.panel]}</div>
                </div>
            )
        }
        const element: HTMLElement = <div className={`dock-split ${node.split}`}/>
        normalize(node)
        node.children.forEach((child, index) => {
            const childElement = build(child, node.split)
            const fixed = isLeaf(child) && child.panel === "rail"
            childElement.style.flex = fixed ? "none" : `${Math.max(0.01, node.sizes[index])} 1 0px`
            if (index > 0) {element.append(splitter(node, index, element))}
            element.append(childElement)
        })
        return element
    }

    /**
     * The shares of a split always add up to one across its resizable panels. Flexbox only fills a row or column
     * when the shares add up to at least one, and a panel that took the place of the panel list would inherit its zero.
     */
    const normalize = (node: Split) => {
        const flexible = node.children.map(child => !(isLeaf(child) && child.panel === "rail"))
        const positive = node.sizes.filter((size, index) => flexible[index] && size > 0.02)
        const fallback = positive.length > 0 ? positive.reduce((sum, size) => sum + size, 0) / positive.length : 1
        node.sizes = node.sizes.map((size, index) => flexible[index] ? (size > 0.02 ? size : fallback) : 0)
        const total = node.sizes.reduce((sum, size) => sum + size, 0) || 1
        node.sizes = node.sizes.map(size => size / total)
    }

    /** The divider before child "index": it trades room between the nearest resizable panels on both sides */
    const splitter = (node: Split, index: number, element: HTMLElement): HTMLElement => {
        const handle: HTMLElement = <div className={`dock-splitter ${node.split}`}/>
        const resizable = (at: number) => !(isLeaf(node.children[at]) && (node.children[at] as Leaf).panel === "rail")
        handle.addEventListener("pointerdown", event => {
            if (event.button !== 0) {return}
            let a = index - 1, b = index
            while (a >= 0 && !resizable(a)) {a--}
            while (b < node.children.length && !resizable(b)) {b++}
            if (a < 0 || b >= node.children.length) {return}
            event.preventDefault()
            handle.setPointerCapture(event.pointerId)
            const items = Array.from(element.children).filter(child => !child.classList.contains("dock-splitter")) as Array<HTMLElement>
            const horizontal = node.split === "row"
            const measure = (item: HTMLElement) => horizontal ? item.getBoundingClientRect().width : item.getBoundingClientRect().height
            const sizeA = measure(items[a]), sizeB = measure(items[b]), total = sizeA + sizeB
            const sum = node.sizes[a] + node.sizes[b] || 1
            const start = horizontal ? event.clientX : event.clientY
            document.body.classList.add(horizontal ? "resizing-x" : "resizing-y")
            const move = (moveEvent: PointerEvent) => {
                const next = Math.min(Math.max(sizeA + (horizontal ? moveEvent.clientX : moveEvent.clientY) - start, MinSize), total - MinSize)
                node.sizes[a] = sum * next / total
                node.sizes[b] = sum - node.sizes[a]
                items[a].style.flex = `${node.sizes[a]} 1 0px`
                items[b].style.flex = `${node.sizes[b]} 1 0px`
                resized()
            }
            const up = () => {
                handle.removeEventListener("pointermove", move)
                document.body.classList.remove("resizing-x", "resizing-y")
                store()
            }
            handle.addEventListener("pointermove", move)
            handle.addEventListener("pointerup", up, {once: true})
            handle.addEventListener("pointercancel", up, {once: true})
        })
        return handle
    }

    const zoneAt = (rect: DOMRect, x: number, y: number): Zone => {
        const fx = (x - rect.left) / rect.width, fy = (y - rect.top) / rect.height
        const edge = Math.min(fx, 1 - fx, fy, 1 - fy)
        if (edge > 0.25) {return "center"}
        if (edge === fx) {return "left"}
        if (edge === 1 - fx) {return "right"}
        return edge === fy ? "top" : "bottom"
    }

    const startMove = (event: PointerEvent, panel: PanelId, tab: HTMLElement) => {
        if (event.button !== 0) {return}
        event.preventDefault()
        tab.setPointerCapture(event.pointerId)
        const startX = event.clientX, startY = event.clientY
        let dragging = false
        let drop: { target: PanelId, zone: Zone } | null = null
        const move = (moveEvent: PointerEvent) => {
            if (!dragging && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) {return}
            if (!dragging) {
                dragging = true
                document.body.classList.add("dock-moving")
                root.querySelector(`.dock-leaf[data-panel="${panel}"]`)?.classList.add("dock-source")
            }
            const under = document.elementsFromPoint(moveEvent.clientX, moveEvent.clientY)
                .find(element => element instanceof HTMLElement && element.classList.contains("dock-leaf")) as HTMLElement | undefined
            const target = under?.dataset.panel as PanelId | undefined
            if (under === undefined || target === undefined || target === panel) {
                drop = null
                overlay.hidden = true
                return
            }
            const rect = under.getBoundingClientRect()
            const zone = zoneAt(rect, moveEvent.clientX, moveEvent.clientY)
            drop = {target, zone}
            const box = {left: rect.left, top: rect.top, width: rect.width, height: rect.height}
            if (zone === "left" || zone === "right") {box.width = rect.width / 2}
            if (zone === "right") {box.left = rect.left + rect.width / 2}
            if (zone === "top" || zone === "bottom") {box.height = rect.height / 2}
            if (zone === "bottom") {box.top = rect.top + rect.height / 2}
            Object.assign(overlay.style, {left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`})
            overlay.dataset.label = zone === "center" ? `Swap with ${Names[target]}` : `Dock ${zone} of ${Names[target]}`
            overlay.hidden = false
        }
        const end = () => {
            tab.removeEventListener("pointermove", move)
            document.body.classList.remove("dock-moving")
            root.querySelector(".dock-source")?.classList.remove("dock-source")
            overlay.hidden = true
            if (dragging && drop !== null) {
                tree = dockAt(tree, panel, drop.target, drop.zone)
                render()
                store()
            }
        }
        tab.addEventListener("pointermove", move)
        tab.addEventListener("pointerup", end, {once: true})
        tab.addEventListener("pointercancel", end, {once: true})
    }

    const render = () => {
        if (!mounted) {return}
        root.replaceChildren(build(tree, null))
        resized()
    }

    const mount = () => {
        if (mounted) {return}
        mounted = true
        document.body.classList.add("docked")
        // the dividers size the timeline now, it always shows in full
        Workspace.apply({timeline: {minimized: false}})
        document.body.append(root, overlay)
        render()
    }
    const unmount = () => {
        if (!mounted) {return}
        mounted = false
        document.body.classList.remove("docked")
        root.replaceChildren()
        root.remove()
        overlay.remove()
        workspace.replaceChildren(stage, timeline)
        topbar.after(rail, workspace, inspector)
        resized()
    }
    const follow = () => wide.matches ? mount() : unmount()
    wide.addEventListener("change", follow)
    follow()

    Workspace.register("dock", {
        get: () => ({tree: clone(tree)}),
        set: state => {
            tree = validate(state.tree) ?? defaultTree()
            store()
            render()
        }
    })
}
