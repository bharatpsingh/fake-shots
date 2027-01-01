import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Actions} from "@/ui/actions"

const SeenStorage = "shotmeshTourSeen"

type Step = Readonly<{ target: string, title: string, text: string, fallback?: Readonly<{ target: string, title: string, text: string }> }>

/** Five stops, one for each part of the screen, in the order a shot is made */
const Steps: ReadonlyArray<Step> = [
    {target: ".stage", title: "Your picture",
        text: "Drop a screenshot or screen recording of your plugin here. Drag to move it, Shift + drag to tilt, scroll to zoom, click to set the focus."},
    {target: ".rail", title: "The panels",
        text: "Camera, Lens, Light, Color and more. The ◆ next to any setting keys it at the playhead, so it animates."},
    {target: ".viewport-bar", title: "The frame",
        text: "Pick 9:16, 1:1, 16:9 or any size, and how sharp the render is: 1× is Full HD, 2× is 4K."},
    {target: ".timeline", title: "The timeline",
        text: "Keys, your layers as clips and the music in its own lane. Moves adds a camera move in one click."},
    {target: ".output-bar:not([hidden])", title: "Render",
        text: "Export MP4, MOV, WebM, GIF or PNG frames, or all three social frames in one go. Ctrl K finds any command.",
        fallback: {target: ".topbar .search", title: "Render and every command",
            text: "Once your picture is in, a Render button appears on it. Search, or Ctrl K, finds any command, including this tour."}}
]

/**
 * A short tour for the first visit: a highlight on one part of the screen and a card that says what it is for.
 * Starts once after the welcome closes; "Show the tour" in the command palette plays it again.
 */
export const Tour = ({lifecycle}: { lifecycle: Lifecycle }) => {
    let index = 0
    const spotlight: HTMLElement = <div className="tour-spotlight"/>
    const title: HTMLElement = <h2 id="tour-title"/>
    const text: HTMLElement = <p id="tour-text"/>
    const count: HTMLElement = <span className="tour-count"/>
    const back: HTMLButtonElement = <button onclick={() => show(index - 1)}>Back</button>
    const next: HTMLButtonElement = <button className="cta" onclick={() => index === Steps.length - 1 ? close() : show(index + 1)}/>
    const card: HTMLElement = (
        <div className="tour-card" role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-text">
            {title}
            {text}
            <footer>
                {count}
                <button className="quiet" onclick={() => close()}>Skip</button>
                {back}
                {next}
            </footer>
        </div>
    )
    const element: HTMLElement = <div className="tour">{spotlight}{card}</div>
    element.hidden = true

    /** The part of the screen a step points at, and the words for it: its fallback when that part is not showing */
    const resolve = (step: Step): { target: HTMLElement | null, title: string, text: string } => {
        const found = document.querySelector<HTMLElement>(step.target)
        if ((found !== null && found.getBoundingClientRect().width > 0) || step.fallback === undefined) {
            return {target: found, title: step.title, text: step.text}
        }
        return {target: document.querySelector<HTMLElement>(step.fallback.target), title: step.fallback.title, text: step.fallback.text}
    }
    const place = () => {
        if (element.hidden) {return}
        const {target} = resolve(Steps[index])
        // the interface size (− 100% +) zooms the page: measured boxes are in screen pixels, positions are set in zoomed ones
        const zoom = Number(document.documentElement.style.getPropertyValue("zoom")) || 1
        const innerWidth = window.innerWidth / zoom, innerHeight = window.innerHeight / zoom
        const measured = target?.getBoundingClientRect()
        const rect = measured === undefined ? new DOMRect(innerWidth / 2, innerHeight / 2, 0, 0)
            : new DOMRect(measured.left / zoom, measured.top / zoom, measured.width / zoom, measured.height / zoom)
        const pad = 6
        Object.assign(spotlight.style, {
            left: `${rect.left - pad}px`, top: `${rect.top - pad}px`,
            width: `${rect.width + pad * 2}px`, height: `${rect.height + pad * 2}px`
        })
        // the card sits beside the highlight where there is room: below, above, then inside
        const measuredCard = card.getBoundingClientRect()
        const cardRect = {width: measuredCard.width / zoom, height: measuredCard.height / zoom}
        const gap = 14
        // a tall, narrow part (the rail): the card goes beside it, not over it
        if (rect.height > innerHeight * 0.5 && rect.width < innerWidth * 0.3) {
            const beside = rect.left - gap - cardRect.width >= 12 ? rect.left - gap - cardRect.width : rect.right + gap
            Object.assign(card.style, {left: `${Math.min(innerWidth - cardRect.width - 12, beside)}px`, top: `${Math.max(12, rect.top + 40)}px`})
            return
        }
        let top = rect.bottom + gap
        if (top + cardRect.height > innerHeight - 12) {top = rect.top - gap - cardRect.height}
        if (top < 12) {top = Math.max(12, rect.top + 12)}
        const left = Math.min(innerWidth - cardRect.width - 12, Math.max(12, rect.left + rect.width / 2 - cardRect.width / 2))
        Object.assign(card.style, {left: `${left}px`, top: `${Math.min(top, innerHeight - cardRect.height - 12)}px`})
    }
    const show = (step: number) => {
        index = Math.max(0, Math.min(Steps.length - 1, step))
        const {title: heading, text: body} = resolve(Steps[index])
        title.textContent = heading
        text.textContent = body
        count.textContent = `${index + 1} of ${Steps.length}`
        back.disabled = index === 0
        next.textContent = index === Steps.length - 1 ? "Done" : "Next"
        element.hidden = false
        requestAnimationFrame(() => {
            place()
            next.focus()
        })
    }
    const close = () => {
        element.hidden = true
        try {localStorage.setItem(SeenStorage, "1")} catch (_) {/* optional */}
    }
    const onKey = (event: KeyboardEvent) => {
        if (element.hidden) {return}
        if (event.key === "Escape") {event.stopPropagation(); close()}
        // the arrows step the tour, not the playhead behind it
        else if (event.key === "ArrowRight") {event.preventDefault(); event.stopPropagation(); index === Steps.length - 1 ? close() : show(index + 1)}
        else if (event.key === "ArrowLeft") {event.preventDefault(); event.stopPropagation(); show(index - 1)}
    }
    window.addEventListener("keydown", onKey, true)
    window.addEventListener("resize", place)
    lifecycle.own({
        terminate: () => {
            window.removeEventListener("keydown", onKey, true)
            window.removeEventListener("resize", place)
        }
    })
    Actions.add({id: "tour", label: "Show the tour", group: "Help", keywords: "onboarding help guide start", run: () => show(0)})
    // the welcome calls this when it closes: the first time only
    Actions.add({id: "tour-first", label: "", group: "Help", hidden: true, run: () => {
        let seen = false
        try {seen = localStorage.getItem(SeenStorage) === "1"} catch (_) {/* optional */}
        if (!seen) {setTimeout(() => show(0), 250)}
    }})
    return element
}
