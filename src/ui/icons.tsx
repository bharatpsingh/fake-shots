import {createElement} from "@opendaw/lib-jsx"

/** Line icons drawn for this app, 20 px on a 24 grid, stroke in the current text colour. */
const paths: Record<string, string> = {
    picture: "M4 5h16v14H4z M4 15l4.5-4.5 4 4 2.5-2.5L20 17 M15.5 9.5h.01",
    looks: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1-2.1-.9 2.1-.9z",
    layers: "M12 3l9 5-9 5-9-5z M3 13l9 5 9-5",
    background: "M3 5h18v14H3z M7 15l3-3 3 3 2-2 2 2 M8 8.5h.01",
    camera: "M3 8h4l2-3h6l2 3h4v11H3z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    lens: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 3l3 8 M21 12l-8 3 M12 21l-3-8 M3 12l8-3",
    light: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4",
    color: "M12 3c3.5 4 6 7.2 6 10.2A6 6 0 0 1 6 13.2C6 10.2 8.5 7 12 3z",
    effects: "M4 20L14 10 M15 4v3 M13.5 5.5h3 M19 9v2 M18 10h2 M18 3v1.5 M17.25 3.75h1.5",
    finish: "M4 4h16v16H4z M4 9h16 M4 15h16 M9 4v16 M15 4v16",
    audio: "M3 12h2 M7 8v8 M11 4v16 M15 7v10 M19 10v4 M21 12h0",
    search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3",
    render: "M5 4l14 8-14 8z",
    help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7 M12 17h.01",
    guides: "M4 4h16v16H4z M9.33 4v16 M14.67 4v16 M4 9.33h16 M4 14.67h16",
    hide: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 3l18 18",
    menu: "M4 7h16 M4 12h16 M4 17h16",
    close: "M6 6l12 12 M18 6L6 18",
    upload: "M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4",
    record: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
    "to-start": "M6 5v14 M18 6l-9 6 9 6z",
    "to-end": "M18 5v14 M6 6l9 6-9 6z",
    rewind: "M11 6l-8 6 8 6z M21 6l-8 6 8 6z",
    forward: "M3 6l8 6-8 6z M13 6l8 6-8 6z",
    undo: "M9 14L4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-3",
    redo: "M15 14l5-5-5-5 M20 9H9a5 5 0 0 0 0 10h3",
    note: "M9 18V6l10-2v12 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
    key: "M12 3l9 9-9 9-9-9z",
    trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13",
    sidebar: "M4 4h16v16H4z M9 4v16",
    spark: "M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l2.5 2.5 M16.5 16.5L19 19 M5 19l2.5-2.5 M16.5 7.5L19 5"
}

export const Icon = ({name, size = 20}: { name: keyof typeof paths | string, size?: number }) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 24 24")
    svg.setAttribute("width", String(size))
    svg.setAttribute("height", String(size))
    svg.setAttribute("fill", "none")
    svg.setAttribute("stroke", "currentColor")
    svg.setAttribute("stroke-width", "1.75")
    svg.setAttribute("stroke-linecap", "round")
    svg.setAttribute("stroke-linejoin", "round")
    svg.setAttribute("aria-hidden", "true")
    svg.classList.add("icon-svg")
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", paths[name] ?? "")
    svg.append(path)
    return svg as unknown as HTMLElement
}

/** The GUIMESH mark: a 3 × 3 mesh of nodes, the centre one lit. Swap public/guimesh.svg for the real logo. */
export const Mark = ({size = 26}: { size?: number }) => {
    const element: HTMLElement = <span className="mark-logo" style={{width: `${size}px`, height: `${size}px`}} aria-hidden="true"/>
    return element
}
