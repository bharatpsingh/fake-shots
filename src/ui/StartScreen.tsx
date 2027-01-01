import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {Actions} from "@/ui/actions"
import {Icon} from "@/ui/icons"
import {BrandKit} from "@/brand"
import {Categories, Category, runWorkflow, Workflow, WorkflowField, WorkflowInput, Workflows} from "@/workflows"
import {setOn} from "@/ui/state"

const HideStorage = "guimeshHideStart"
const InputStorage = "shotmeshWorkflowText"

type TextField = Exclude<WorkflowField, "extras" | "music">
type Remembered = Record<TextField, string>
const Blank: Remembered = {name: "", tagline: "", features: "", presets: "", price: "", oldPrice: "", offer: "50% off", ends: "", store: "",
    version: "", when: ""}
const HiddenStorage = "shotmeshHiddenWorkflows"
const OpenStorage = "shotmeshOpenCategory"
const Labels: Record<TextField, readonly [string, string, boolean]> = {
    name: ["Plugin name", "Grit Factory", false],
    tagline: ["Tagline", "Analog saturation with attitude", false],
    features: ["Features, one per line", "Three saturation stages\nMid/side drive", true],
    presets: ["Preset names, one per line", "Warm Tape\nBroken Console\nAir Lift", true],
    price: ["Price", "$49", false],
    oldPrice: ["Old price", "$99", false],
    offer: ["Offer", "50% off", false],
    ends: ["Ends", "Until Sunday", false],
    store: ["Store link", "yourcompany.com/plugin", false],
    version: ["Version", "v2.0", false],
    when: ["Date", "March 12", false]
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

    // the fade out can be interrupted: opening the welcome again while it fades keeps it open
    let leaving = 0
    const dismiss = () => {
        if (leaving !== 0 || element.hidden) {return}
        element.classList.add("leaving")
        leaving = window.setTimeout(() => {
            leaving = 0
            element.hidden = true
            element.classList.remove("leaving")
            showChoices()
            // the first time the studio shows, a short tour of it
            Actions.run("tour-first")
        }, 150)
    }
    const reveal = () => {
        clearTimeout(leaving)
        leaving = 0
        element.classList.remove("leaving")
        element.hidden = false
        focusFirst()
    }
    // the keyboard starts in the welcome, on its first choice
    const focusFirst = () => requestAnimationFrame(() => {
        if (!element.hidden) {(element.querySelector(".start-actions:not([hidden]) button:not([hidden])") as HTMLElement | null)?.focus()}
    })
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
    const icons: Record<string, string> = {
        trailer: "render", beatcut: "audio", cinematic: "light", hype: "spark", minimal: "lens",
        spotlight: "lens", three: "layers", walkthrough: "camera", featureList: "menu", detailLoop: "loop",
        tour: "layers", roll: "shuffle", presetOfWeek: "note", moody: "light", beforeAfter: "swap",
        sale: "brand", flash: "spark", intro: "brand", update: "redo", lastChance: "record",
        outnow: "render", comingSoon: "hide", reelsLoop: "loop", story: "picture", thanks: "note"
    }
    // ---------- workflows in categories, one category open at a time; any workflow can be hidden from here
    let hiddenIds = new Set<string>()
    try {hiddenIds = new Set(JSON.parse(localStorage.getItem(HiddenStorage) ?? "[]"))} catch (_) {/* optional */}
    let openCategory: Category | "" = "Launch"
    try {
        const stored = localStorage.getItem(OpenStorage)
        if (stored !== null) {openCategory = stored as Category | ""}
    } catch (_) {/* optional */}
    const saveHidden = () => {
        try {localStorage.setItem(HiddenStorage, JSON.stringify([...hiddenIds]))} catch (_) {/* optional */}
        renderCategories()
    }
    const categoryList: HTMLElement = <div className="workflow-categories"/>
    const restore: HTMLButtonElement = <button className="start-link restore" onclick={() => {
        hiddenIds.clear()
        saveHidden()
    }}/>
    const renderCategories = () => {
        categoryList.replaceChildren(...Categories.map(category => {
            const entries = Workflows.filter(workflow => workflow.category === category && !hiddenIds.has(workflow.id))
            const open = openCategory === category
            const header: HTMLButtonElement = (
                <button className={`category-head${open ? " open" : ""}`} aria-expanded={String(open)} data-category={category} onclick={() => {
                    openCategory = open ? "" : category
                    try {localStorage.setItem(OpenStorage, openCategory)} catch (_) {/* optional */}
                    renderCategories()
                    // the list is drawn again: the keyboard stays on the same heading
                    categoryList.querySelector<HTMLButtonElement>(`[data-category="${category}"]`)?.focus()
                }}>
                    <span>{category}</span>
                    <em>{String(entries.length)}</em>
                    <Icon name="chevron-down" size={15}/>
                </button>
            )
            const rows = open ? entries.map(workflow => {
                const item = row(icons[workflow.id] ?? "spark", workflow.name, workflow.length, () => showSetup(workflow), "workflow").button
                item.querySelector(".row-text")?.append(<span className="row-detail">{workflow.detail}</span>)
                const hide: HTMLButtonElement = (
                    <button className="workflow-hide" aria-label={`Hide ${workflow.name}`} title="Hide from the welcome" onclick={() => {
                        hiddenIds.add(workflow.id)
                        saveHidden()
                    }}><Icon name="close" size={13}/></button>
                )
                return <div className="workflow-item">{item}{hide}</div>
            }) : []
            return <div className="workflow-category">{header}{rows}</div>
        }))
        restore.textContent = `Show ${hiddenIds.size} hidden`
        restore.hidden = hiddenIds.size === 0
    }
    // straight to the studio: the empty stage has its own "Open image or video"
    const blank = row("picture", "Blank shot", "", () => dismiss(), "workflow").button
    blank.querySelector(".row-text")?.append(<span className="row-detail">Empty studio, no template</span>)
    const show: HTMLInputElement = (
        <input type="checkbox" onchange={() => {
            try {localStorage.setItem(HideStorage, show.checked ? "0" : "1")} catch (_) {/* optional */}
        }}/>
    )
    const choices: HTMLElement = (
        <div className="start-actions">
            {resume.button}
            <h2 className="start-label">What are you making?</h2>
            {categoryList}
            {blank}
            <div className="start-more">
                {link("upload", "Open image or video", () => Actions.run("open"))}
                {link("record", "Record a window", () => Actions.run("record"))}
                {link("picture", "Open project", () => Actions.run("open-project"))}
            </div>
            <div className="start-foot">
                {restore}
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
        // the frame on the page now, unless the workflow is made for one; the nearest of the offered frames
        const wanted = workflow.format ?? (studio.ratio > 0 ? studio.ratio : 16 / 9)
        format = Formats.reduce((best, [, value]) => Math.abs(Math.log(value / wanted)) < Math.abs(Math.log(best / wanted)) ? value : best, Formats[0][1])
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
        const wipe = workflow.steps.some(step => step.kind === "wipe")
        const extras = wipe ? file("The after screenshot", "image/*", false, "Same size as the first")
            : file("More preset screenshots", "image/*", true, "Up to 4, same size as the first")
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
                formatButtons.forEach(other => setOn(other, other === button))
            }}>{label}</button>
            setOn(button, Math.abs(value - format) < 0.01)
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
                    version: read("version"), when: read("when"),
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
            : "Add your logo, colors and font once in the Brand panel. Every end card uses them."
        setup.replaceChildren(
            <button className="quiet back" onclick={showChoices}><Icon name="chevron-down" size={16}/>All workflows</button>,
            <h2 className="setup-title">{workflow.name}</h2>,
            <p className="row-hint">{workflow.detail}, {workflow.length}.</p>,
            picture.element,
            ...(workflow.fields.includes("extras") ? [extras.element] : []),
            music.element,
            ...fields,
            <div className="setup-field"><span>Frame</span><div className="chip-row">{formatButtons}</div></div>,
            <p className="row-hint">{brandNote} Tick “All three frames” in the render dialog to get 9:16, 1:1 and 16:9 from one render.</p>,
            <div className="start-foot">{build}</div>
        )
        choices.hidden = true
        setup.hidden = false
    }

    const element: HTMLElement = (
        <div className="start">
            <section className="start-card" aria-labelledby="start-title">
                <div className="start-intro">
                    <h1 id="start-title">Shotmesh</h1>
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
            </section>
        </div>
    )
    renderCategories()
    let hidden = false
    setTimeout(focusFirst, 400)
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
        reveal()
    }})
    Actions.add({id: "workflows", label: "New video from a workflow…", group: "File", keywords: "template trailer sale preset tour", run: () => {
        update()
        showChoices()
        reveal()
    }})
    return element
}
