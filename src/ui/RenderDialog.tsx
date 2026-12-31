import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio, VideoFormat} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"

/** Where the clip is going, with the frame and size that place wants. */
type Target = Readonly<{ id: string, name: string, detail: string, ratio: number, longSide: number }>

export const Targets: ReadonlyArray<Target> = [
    {id: "reels", name: "Reels · TikTok · Shorts", detail: "9:16 · 1080 × 1920", ratio: 9 / 16, longSide: 1920},
    {id: "feed", name: "Instagram feed", detail: "4:5 · 1080 × 1350", ratio: 4 / 5, longSide: 1350},
    {id: "square", name: "Square post", detail: "1:1 · 2160 × 2160", ratio: 1, longSide: 2160},
    {id: "youtube", name: "YouTube 4K", detail: "16:9 · 3840 × 2160", ratio: 16 / 9, longSide: 3840},
    {id: "hd", name: "Full HD", detail: "16:9 · 1920 × 1080", ratio: 16 / 9, longSide: 1920},
    {id: "product", name: "Product page", detail: "16:10 · 2880 × 1800", ratio: 16 / 10, longSide: 2880},
    {id: "banner", name: "Banner", detail: "21:9 · 2560 × 1097", ratio: 21 / 9, longSide: 2560},
    {id: "window", name: "As the viewport", detail: "Free frame · 3840 long side", ratio: 0, longSide: 3840}
]
const Qualities: ReadonlyArray<readonly [string, number, string]> = [
    ["Draft", 8, "Fast preview"], ["Good", 24, "Clean for social"], ["Best", 48, "Final delivery"]
]
const Shutters: ReadonlyArray<readonly [string, number]> = [["Off", 0], ["90°", 90], ["180°", 180], ["270°", 270], ["360°", 360]]
const Storage = "guimeshRender"

/** The render dialog: pick where the clip goes, the format and quality, then render with a live progress bar. */
export const RenderDialog = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    let settings = {target: "youtube", format: "mp4" as VideoFormat, passes: 24, shutter: 180}
    try {settings = {...settings, ...JSON.parse(localStorage.getItem(Storage) ?? "{}")}} catch (_) {/* optional */}
    const save = () => {
        try {localStorage.setItem(Storage, JSON.stringify(settings))} catch (_) {/* optional */}
        update()
    }
    const target = () => Targets.find(entry => entry.id === settings.target) ?? Targets[3]

    const targetCards = Targets.map(entry => {
        const shape: HTMLElement = <span className="target-shape"/>
        const width = entry.ratio === 0 ? 30 : entry.ratio >= 1 ? 30 : Math.round(30 * entry.ratio)
        const height = entry.ratio === 0 ? 20 : entry.ratio >= 1 ? Math.round(30 / entry.ratio) : 30
        shape.style.width = `${width}px`
        shape.style.height = `${height}px`
        if (entry.ratio === 0) {shape.classList.add("free")}
        const card: HTMLButtonElement = (
            <button className="target" onclick={() => {
                settings.target = entry.id
                studio.ratio = entry.ratio
                save()
            }}>
                <span className="target-frame">{shape}</span>
                <span className="target-text"><strong>{entry.name}</strong><span>{entry.detail}</span></span>
            </button>
        )
        return {entry, card}
    })
    const segmented = <T extends string | number>(values: ReadonlyArray<readonly [string, T, string?]>, get: () => T, set: (value: T) => void) => {
        const buttons = values.map(([label, value, hint]) => {
            const button: HTMLButtonElement = <button className="segment" title={hint ?? label} onclick={() => {
                set(value)
                save()
            }}>{label}</button>
            return {button, value}
        })
        return {
            element: <div className="segmented wide">{buttons.map(({button}) => button)}</div> as HTMLElement,
            update: () => buttons.forEach(({button, value}) => button.classList.toggle("on", value === get()))
        }
    }
    const format = segmented<VideoFormat>([["MP4", "mp4", "H.264 with AAC, opens everywhere"], ["WebM", "webm", "VP9 with Opus"],
        ["PNG sequence", "png", "Numbered frames in a folder, for editors"]], () => settings.format, value => settings.format = value)
    const quality = segmented<number>(Qualities, () => settings.passes, value => settings.passes = value)
    const shutter = segmented<number>(Shutters, () => settings.shutter, value => settings.shutter = value)

    const summary: HTMLElement = <p className="render-summary"/>
    const bar: HTMLElement = <span className="progress-fill"/>
    const progress: HTMLElement = <div className="progress">{bar}</div>
    progress.hidden = true
    const status: HTMLElement = <p className="render-status"/>
    // the frame of the chosen destination always wins, whatever the viewport was set to since
    const applyFrame = () => {
        const entry = target()
        if (entry.ratio !== 0 && Math.abs(studio.ratio - entry.ratio) > 1e-6) {studio.ratio = entry.ratio}
    }
    const still: HTMLButtonElement = (
        <button onclick={() => {
            applyFrame()
            studio.savePng(target().longSide)
        }}>Save still PNG</button>
    )
    const render: HTMLButtonElement = (
        <button className="cta" onclick={() => {
            if (studio.isExporting) {return studio.cancelExport()}
            applyFrame()
            studio.exportVideo(target().longSide, settings.format, settings.passes, settings.shutter)
        }}>
            <Icon name="render" size={16}/><span>Render video</span>
        </button>
    )
    const close: HTMLButtonElement = (
        <button className="quiet icon-only" aria-label="Close" onclick={() => dialog.close()}><Icon name="close" size={18}/></button>
    )
    const dialog: HTMLDialogElement = (
        <dialog className="render-dialog" aria-label="Render">
            <header>
                <div>
                    <h2>Render</h2>
                    <p>Pick where the clip goes. The viewport switches to that frame, so what you see is what you get.</p>
                </div>
                {close}
            </header>
            <div className="target-grid">{targetCards.map(({card}) => card)}</div>
            <div className="render-options">
                <label><span>Format</span>{format.element}</label>
                <label><span>Quality</span>{quality.element}</label>
                <label><span>Motion blur</span>{shutter.element}</label>
            </div>
            {summary}
            {progress}
            {status}
            <footer>{still}{render}</footer>
        </dialog>
    )
    dialog.addEventListener("click", event => {
        if (event.target === dialog && !studio.isExporting) {dialog.close()}
    })
    dialog.addEventListener("cancel", event => {
        if (studio.isExporting) {event.preventDefault()}
    })

    const update = () => {
        const entry = target()
        targetCards.forEach(({entry: card, card: element}) => element.classList.toggle("on", card.id === entry.id))
        format.update()
        quality.update()
        shutter.update()
        const {animation} = studio
        const ratio = entry.ratio === 0 ? (studio.renderer?.width ?? 16) / (studio.renderer?.height ?? 9) : entry.ratio
        const even = (value: number) => Math.max(2, Math.round(value / 2) * 2)
        const width = ratio >= 1 ? entry.longSide : even(entry.longSide * ratio)
        const height = ratio >= 1 ? even(entry.longSide / ratio) : entry.longSide
        const frames = animation.frameCount
        const seconds = frames / animation.fps
        const audio = studio.audio !== null && !studio.audioSettings.muted
        summary.innerHTML = ""
        summary.append(
            ...[`${width} × ${height}`, `${frames} frames`, `${seconds.toFixed(2)} s @ ${animation.fps} fps`,
                settings.format === "png" ? "PNG + WAV" : settings.format === "mp4" ? `H.264${audio ? " + AAC" : ""}` : `VP9${audio ? " + Opus" : ""}`,
                settings.shutter > 0 ? `${settings.shutter}° shutter` : "No motion blur"]
                .map(text => <span>{text}</span>))
        render.querySelector("span")!.textContent = studio.isExporting ? "Cancel render" : settings.format === "png" ? "Render frames" : "Render video"
        render.classList.toggle("cancel", studio.isExporting)
        still.disabled = studio.isBusy
        close.disabled = studio.isExporting
        targetCards.forEach(({card}) => card.disabled = studio.isBusy)
    }
    lifecycle.ownAll(
        studio.subscribeBusy(() => update()),
        studio.subscribeState(() => update()),
        studio.animation.subscribeChanges(() => update()),
        studio.subscribeProgress(value => {
            progress.hidden = value <= 0
            bar.style.transform = `scaleX(${value.toFixed(4)})`
        }),
        studio.subscribeMessage(text => {if (dialog.open) {status.textContent = text}})
    )
    update()

    const open = () => {
        if (dialog.open) {return}
        // follow the frame chosen in the viewport: keep the destination if it matches, else pick the one that does
        if (Math.abs(target().ratio - studio.ratio) > 1e-6) {
            const match = Targets.find(entry => Math.abs(entry.ratio - studio.ratio) < 1e-6)
            if (match !== undefined) {
                settings.target = match.id
                save()
            }
        }
        status.textContent = ""
        update()
        dialog.showModal()
        render.focus()
    }
    Actions.add(
        {id: "render", label: "Render video…", group: "Export", shortcut: "Ctrl E", run: open},
        {id: "still", label: "Save still PNG", group: "Export", keywords: "image screenshot", run: () => studio.savePng(target().longSide)},
        ...Targets.map(entry => ({
            id: `target-${entry.id}`, label: `Frame for ${entry.name}`, group: "Export", keywords: entry.detail.toLowerCase(),
            run: () => {
                settings.target = entry.id
                studio.ratio = entry.ratio
                save()
            }
        }))
    )
    return {dialog, open}
}
