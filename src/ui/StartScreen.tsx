import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"
import {BrandKit} from "@/brand"
import {runWorkflow, Workflow, WorkflowField, WorkflowInput, Workflows} from "@/workflows"

const HideStorage = "guimeshHideStart"
const InputStorage = "shotmeshWorkflowText"

type TextField = Exclude<WorkflowField, "extras" | "music">
type Remembered = Record<TextField, string>
const Blank: Remembered = {name: "", tagline: "", features: "", presets: "", price: "", oldPrice: "", offer: "50% off", ends: "", store: ""}
const Labels: Record<TextField, readonly [string, string, boolean]> = {
    name: ["Plugin name", "Grit Factory", false],
    tagline: ["Tagline", "Analog saturation with attitude", false],
    features: ["Features, one per line", "Three saturation stages\nMid/side drive", true],
    presets: ["Preset names, one per line", "Warm Tape\nBroken Console\nAir Lift", true],
    price: ["Price", "$49", false],
    oldPrice: ["Old price", "$99", false],
    offer: ["Offer", "50% off", false],
    ends: ["Ends", "Until Sunday", false],
    store: ["Store link", "yourcompany.com/plugin", false]
}
const Formats: ReadonlyArray<readonly [string, number]> = [["9:16", 9 / 16], ["1:1", 1], ["4:5", 0.8], ["16:9", 16 / 9]]

/**
 * The welcome asks what you are making. A workflow takes a few answers and builds the whole video,
 * the studio opens with it ready to change. Opening a picture, recording and saved projects stay one click away.
 */
export const StartScreen = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    let remembered: Remembered = {...Blank}
    try {remembered = {...remembered, ...JSON.parse(localStorage.getItem(InputStorage) ?? "{}")}} catch (_) {/* optional */}
    let format = 9 / 16

    const dismiss = () => {
        element.classList.add("leaving")
        setTimeout(() => {
            element.hidden = true
            element.classList.remove("leaving")
            showChoices()
        }, 200)
    }
    const row = (icon: string, title: string, hint: string, action: () => void, className = "") => {
        const titleElement: HTMLElement = <strong>{title}</strong>
        const button: HTMLButtonElement = (
            <button className={`start-row ${className}`} onclick={action}>
                <Icon name={icon} size={18}/>
                <span className="row-text">{titleElement}<span className="row-hint">{hint}</span></span>
            </button>
        )
        return {button, titleElement}
    }
    const link = (icon: string, title: string, action: () => void) => (
        <button className="start-link" onclick={() => {
            action()
            dismiss()
        }}><Icon name={icon} size={15}/><span>{title}</span></button>
    ) as HTMLButtonElement
    const resume = row("render", "Continue", "", () => dismiss(), "resume")
    const icons: Record<string, string> = {trailer: "render", beatcut: "audio", spotlight: "lens", tour: "layers", sale: "brand", outnow: "spark"}
    // one line each: the name, and how long it runs; the description shows on hover and on the setup step
    const cards = Workflows.map(workflow => {
        const button = row(icons[workflow.id], workflow.name, workflow.length, () => showSetup(workflow), "workflow").button
        button.title = workflow.detail
        return button
    })
    const blank = row("picture", "Blank shot", "any length", () => {
        Actions.run("open")
        dismiss()
    }, "workflow").button
    blank.title = "One picture and the whole studio, no template"
    const show: HTMLInputElement = (
        <input type="checkbox" onchange={() => {
            try {localStorage.setItem(HideStorage, show.checked ? "0" : "1")} catch (_) {/* optional */}
        }}/>
    )
    const choices: HTMLElement = (
        <div className="start-actions">
            {resume.button}
            <h2 className="start-label">What are you making?</h2>
            {cards}
            {blank}
            <div className="start-more">
                {link("upload", "Open image or video", () => Actions.run("open"))}
                {link("record", "Record a window", () => Actions.run("record"))}
                {link("picture", "Open project", () => Actions.run("open-project"))}
            </div>
            <div className="start-foot">
                <label className="start-check">{show}Show at start</label>
                <button className="quiet" onclick={dismiss}>Close</button>
            </div>
        </div>
    )

    // ---------- the setup step of one workflow
    const setup: HTMLElement = <div className="start-actions start-setup"/>
    setup.hidden = true
    const showChoices = () => {
        setup.hidden = true
        choices.hidden = false
    }
    const showSetup = (workflow: Workflow) => {
        const file = (label: string, accept: string, multiple: boolean, hint: string) => {
            const input: HTMLInputElement = <input type="file" accept={accept}/>
            input.multiple = multiple
            const name: HTMLElement = <span className="file-name">{hint}</span>
            input.addEventListener("change", () => {
                const files = Array.from(input.files ?? [])
                name.textContent = files.length === 0 ? hint : files.length === 1 ? files[0].name : `${files.length} files`
                check()
            })
            const element: HTMLElement = <label className="setup-file"><span>{label}</span>{input}{name}</label>
            return {input, element}
        }
        const picture = file("Screenshot of your plugin", "image/*,video/*", false, "Required. PNG or JPG at 2× looks best")
        const extras = file("More preset screenshots", "image/*", true, "Up to 4, same size as the first")
        const music = file("Song", "audio/*", false, workflow.id === "beatcut" ? "The cuts follow its bars" : "Optional, cuts land on its bars")
        const texts = new Map<TextField, HTMLInputElement | HTMLTextAreaElement>()
        const fields = workflow.fields.filter((field): field is TextField => field !== "extras" && field !== "music").map(field => {
            const [label, placeholder, multiline] = Labels[field]
            const control = multiline
                ? <textarea rows="3" placeholder={placeholder}>{remembered[field]}</textarea> as HTMLTextAreaElement
                : <input type="text" placeholder={placeholder} value={field === "store" && remembered.store === ""
                    ? BrandKit.get().website : remembered[field]}/> as HTMLInputElement
            texts.set(field, control)
            return <label className="setup-field"><span>{label}</span>{control}</label>
        })
        const formatButtons = Formats.map(([label, value]) => {
            const button: HTMLButtonElement = <button className="chip-button" onclick={() => {
                format = value
                formatButtons.forEach(other => other.classList.toggle("on", other === button))
            }}>{label}</button>
            button.classList.toggle("on", Math.abs(value - format) < 0.01)
            return button
        })
        const build: HTMLButtonElement = (
            <button className="cta" onclick={async () => {
                const main = picture.input.files?.[0]
                if (main === undefined) {return}
                const read = (field: TextField) => texts.get(field)?.value ?? remembered[field]
                for (const field of texts.keys()) {remembered[field] = read(field)}
                try {localStorage.setItem(InputStorage, JSON.stringify(remembered))} catch (_) {/* optional */}
                const lines = (value: string) => value.split("\n").map(line => line.trim()).filter(line => line !== "")
                const input: WorkflowInput = {
                    picture: main,
                    extras: Array.from(extras.input.files ?? []),
                    music: music.input.files?.[0] ?? null,
                    name: read("name"), tagline: read("tagline"),
                    features: lines(read("features")), presets: lines(read("presets")),
                    price: read("price"), oldPrice: read("oldPrice"), offer: read("offer"), ends: read("ends"), store: read("store"),
                    ratio: format
                }
                build.disabled = true
                build.textContent = "Building…"
                try {
                    await runWorkflow(studio, workflow.id, input)
                    dismiss()
                } catch (reason) {
                    console.warn(reason)
                    studio.showMessage("The video could not be built. Check the files and try again.")
                } finally {
                    build.disabled = false
                    build.textContent = "Build video"
                }
            }}>Build video</button>
        )
        const check = () => build.disabled = (picture.input.files?.length ?? 0) === 0
        check()
        const brand = BrandKit.get()
        const brandNote = brand.hasLogo || brand.company !== ""
            ? `Uses your brand kit${brand.company !== "" ? `: ${brand.company}` : ""}${brand.hasLogo ? ", with logo" : ""}.`
            : "Add your logo, colours and font once in the Brand panel, every end card uses them."
        setup.replaceChildren(
            <button className="quiet back" onclick={showChoices}><Icon name="chevron-down" size={16}/>All workflows</button>,
            <h2 className="setup-title">{workflow.name}</h2>,
            <p className="row-hint">{workflow.detail}, {workflow.length}.</p>,
            picture.element,
            ...(workflow.fields.includes("extras") ? [extras.element] : []),
            music.element,
            ...fields,
            <div className="setup-field"><span>Frame</span><div className="chip-row">{formatButtons}</div></div>,
            <p className="row-hint">{brandNote} Every format in the render dialog makes 9:16, 1:1 and 16:9 in one go.</p>,
            <div className="start-foot">{build}</div>
        )
        choices.hidden = true
        setup.hidden = false
    }

    const element: HTMLElement = (
        <div className="start">
            <div className="start-card" role="dialog" aria-label="Welcome to Shotmesh">
                <div className="start-intro">
                    <h1>Shotmesh</h1>
                    <p className="start-lede">Tilted macro shots of your interface, with real lens blur and light,
                        animated to music and rendered to video in your browser.</p>
                    <p className="start-credit">
                        Shotmesh is made by <strong>GUIMESH</strong>: animation, text, audio, layers and video export,
                        built on the <a href="https://github.com/andremichelle/fake-shots" target="_blank" rel="noopener">Fake Shots</a> lens
                        renderer by <a href="https://github.com/andremichelle" target="_blank" rel="noopener">André Michelle</a>.
                    </p>
                    <p className="start-keys"><kbd>Ctrl</kbd> <kbd>K</kbd> finds any command, <kbd>?</kbd> lists the shortcuts</p>
                </div>
                {choices}
                {setup}
            </div>
        </div>
    )
    let hidden = false
    try {hidden = localStorage.getItem(HideStorage) === "1"} catch (_) {/* optional */}
    show.checked = !hidden
    element.hidden = hidden

    const update = () => {
        const picture = studio.media("plugin")
        const own = picture !== null || !studio.animation.isEmpty || studio.audio !== null
        resume.button.hidden = !own
        resume.titleElement.textContent = `Continue “${studio.projectName}”`
    }
    const onKey = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || element.hidden) {return}
        if (!setup.hidden) {showChoices()} else {dismiss()}
    }
    window.addEventListener("keydown", onKey)
    lifecycle.ownAll(
        studio.subscribeLayers(update),
        studio.subscribeState(update),
        {terminate: () => window.removeEventListener("keydown", onKey)}
    )
    update()
    Actions.add({id: "start", label: "Show the welcome", group: "Help", run: () => {
        update()
        showChoices()
        element.hidden = false
    }})
    Actions.add({id: "workflows", label: "New video from a workflow…", group: "File", keywords: "template trailer sale preset tour", run: () => {
        update()
        showChoices()
        element.hidden = false
    }})
    return element
}
