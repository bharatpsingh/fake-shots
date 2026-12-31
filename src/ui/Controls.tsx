import {Lifecycle} from "@opendaw/lib-std"
import {Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Capture} from "@/capture"
import {Defaults, lookOnly, OverlayCount, Presets, SliderGroups} from "@/params"
import {Placement} from "@/renderer"
import {Studio, VideoFormat} from "@/studio"
import {Slot} from "@/renderer"
import {KeyRow, Slider} from "@/ui/Slider"

type Construct = { lifecycle: Lifecycle, studio: Studio, onHide: () => void }

const Ratios: ReadonlyArray<readonly [string, number]> = [
    ["Window", 0], ["16:9", 16 / 9], ["16:10", 16 / 10], ["3:2", 3 / 2], ["4:3", 4 / 3],
    ["1:1", 1], ["4:5", 4 / 5], ["9:16", 9 / 16]
]
const Sizes: ReadonlyArray<number> = [1280, 1920, 2880, 3840]
const Qualities: ReadonlyArray<readonly [string, number]> = [["Draft", 8], ["Good", 24], ["Best", 48]]
const MediaTypes = "image/*,video/*,.mp4,.m4v,.mov,.webm"
const Shutters: ReadonlyArray<readonly [string, number]> = [
    ["No motion blur", 0], ["Motion blur 90°", 90], ["Motion blur 180°", 180], ["Motion blur 270°", 270], ["Motion blur 360°", 360]
]

/** Offset, speed, trim and loop of a moving layer. Shown only for animated GIFs and videos. */
const LayerTiming = ({lifecycle, studio, slot}: { lifecycle: Lifecycle, studio: Studio, slot: Slot }) => {
    const field = (label: string, key: "offset" | "speed" | "trimIn" | "trimOut", stepValue: string, title: string) => {
        const input: HTMLInputElement = (
            <input type="number" step={stepValue} aria-label={label} title={title}
                   onchange={() => {
                       if (Number.isFinite(input.valueAsNumber)) {studio.setTiming(slot, {[key]: input.valueAsNumber})}
                   }}/>
        )
        return [input, <label className="field"><span>{label}</span>{input}</label>] as const
    }
    const [offset, offsetField] = field("Offset s", "offset", "0.1", "Starts the layer later on the timeline, negative starts earlier")
    const [speed, speedField] = field("Speed ×", "speed", "0.1", "Plays the layer faster or slower")
    const [trimIn, trimInField] = field("Trim in s", "trimIn", "0.1", "Skips the start of the layer")
    const [trimOut, trimOutField] = field("Trim out s", "trimOut", "0.1", "Ends the layer early, 0 plays to the end")
    const loop: HTMLInputElement = (
        <input type="checkbox" onchange={() => studio.setTiming(slot, {loop: loop.checked})}/>
    )
    const element: HTMLElement = (
        <div className="timing">
            {offsetField}{speedField}{trimInField}{trimOutField}
            <label className="switch">Loop{loop}</label>
        </div>
    )
    const update = () => {
        const timing = studio.timing(slot)
        element.hidden = studio.media(slot)?.isAnimated !== true
        for (const [input, value] of [[offset, timing.offset], [speed, timing.speed], [trimIn, timing.trimIn], [trimOut, timing.trimOut]] as const) {
            if (document.activeElement !== input) {input.value = String(value)}
        }
        loop.checked = timing.loop
    }
    lifecycle.own(studio.subscribeLayers(update))
    update()
    return element
}

/** Music for the clip: plays with the timeline and goes into the exported video. */
const AudioSection = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const file: HTMLInputElement = (
        <input type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac" onchange={async () => {
            await studio.loadAudio(file.files?.[0])
            file.value = ""
        }}/>
    )
    const remove: HTMLButtonElement = <button className="quiet" onclick={() => studio.removeAudio()}>Remove</button>
    const info: HTMLElement = <p className="media-info"/>
    const field = (label: string, key: "offset" | "trimIn" | "trimOut" | "fadeIn" | "fadeOut", step: string, title: string) => {
        const input: HTMLInputElement = (
            <input type="number" step={step} aria-label={label} title={title} onchange={() => {
                if (Number.isFinite(input.valueAsNumber)) {studio.setAudio({[key]: input.valueAsNumber})}
            }}/>
        )
        return [input, <label className="field"><span>{label}</span>{input}</label>] as const
    }
    const [trimIn, trimInField] = field("Start in song (s)", "trimIn", "0.05", "Where in the song the music begins, skips the intro")
    const [trimOut, trimOutField] = field("End in song (s, 0 = end)", "trimOut", "0.05", "Where in the song the music ends, 0 plays to the end")
    const [offset, offsetField] = field("Song starts at (s)", "offset", "0.05", "Timeline time of the very start of the song, drag the clip in the dope sheet to set it")
    const [fadeIn, fadeInField] = field("Fade in (s)", "fadeIn", "0.1", "Fades in from the start of the play range")
    const [fadeOut, fadeOutField] = field("Fade out (s)", "fadeOut", "0.1", "Fades out to the end of the play range")
    const loop: HTMLInputElement = <input type="checkbox" onchange={() => studio.setAudio({loop: loop.checked})}/>
    const muted: HTMLInputElement = <input type="checkbox" onchange={() => studio.setAudio({muted: muted.checked})}/>
    const volume = SliderGroups.find(({name}) => name === "Audio")!.sliders[0]
    const fit: HTMLButtonElement = (
        <button title="Sets the length and the play range to the trimmed music" onclick={() => studio.fitToMusic()}>Fit length to music</button>
    )
    const bars: HTMLButtonElement = (
        <button title="Rounds the play range to whole bars, so the clip starts and ends on the beat" onclick={() => studio.roundToBars()}>Round to bars</button>
    )
    const settings: HTMLElement = (
        <div className="audio-settings">
            <Slider lifecycle={lifecycle} studio={studio} def={volume}/>
            <div className="timing single">
                {trimInField}{trimOutField}{offsetField}
                {fadeInField}{fadeOutField}
                <label className="switch">Loop the trimmed part{loop}</label>
                <label className="switch">Mute, also in the export{muted}</label>
            </div>
            <div className="row">{fit}{bars}</div>
        </div>
    )
    const update = () => {
        const track = studio.audio
        const values = studio.audioSettings
        info.textContent = track?.label ?? "No audio. The music plays with the timeline and goes into the MP4."
        remove.hidden = track === null
        settings.hidden = track === null
        bars.disabled = track?.beats == null
        for (const [input, value] of [[trimIn, values.trimIn], [trimOut, values.trimOut], [offset, values.offset],
            [fadeIn, values.fadeIn], [fadeOut, values.fadeOut]] as const) {
            if (document.activeElement !== input) {input.value = String(Math.round(value * 1000) / 1000)}
        }
        loop.checked = values.loop
        muted.checked = values.muted
    }
    lifecycle.ownAll(
        studio.subscribeLayers(update),
        studio.subscribeState(update),
        studio.subscribeBusy(busy => [file, fit, bars].forEach(control => control.disabled = busy))
    )
    update()
    return (
        <section className="audio">
            <h2>Audio</h2>
            <div className="media-box">
                <div className="row"><label className="file">Open audio{file}</label>{remove}</div>
                {info}
                {settings}
            </div>
        </section>
    )
}

/**
 * Up to five pictures or videos on top of the main one. Each is a card: select it to edit,
 * Alt + drag on the picture moves the selected layer, Alt + scroll sizes it.
 */
const LayersSection = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const add: HTMLInputElement = (
        <input type="file" accept={MediaTypes} onchange={async () => {
            await studio.loadOverlay(add.files?.[0])
            add.value = ""
        }}/>
    )
    const addLabel: HTMLElement = <label className="file">+ Add image or video on top{add}</label>
    const cards = Array.from({length: OverlayCount}, (_, index) => {
        const name: HTMLElement = <span className="layer-name"/>
        const placement: HTMLSelectElement = (
            <select aria-label={`Placement of layer ${index + 1}`} onchange={() => studio.setOverlayState(index, {placement: placement.value as Placement})}>
                <option value="surface">On picture</option>
                <option value="screen">On screen</option>
            </select>
        )
        const visible: HTMLButtonElement = (
            <button className="quiet visibility" title="Show or hide this layer"
                    onclick={() => studio.setOverlayState(index, {visible: !studio.overlay(index).state.visible})}>Hide</button>
        )
        const remove: HTMLButtonElement = (
            <button className="quiet" title="Remove this layer" onclick={() => studio.removeOverlay(index)}>×</button>
        )
        const replace: HTMLInputElement = (
            <input type="file" accept={MediaTypes} onchange={async () => {
                await studio.loadOverlay(replace.files?.[0], index)
                replace.value = ""
            }}/>
        )
        const header: HTMLElement = (
            <div className="layer-head" onclick={(event: MouseEvent) => {
                if ((event.target as HTMLElement).closest("button, select, label") === null) {
                    studio.selectOverlay(studio.selectedOverlay === index ? -1 : index)
                }
            }}>
                <span className="layer-number">{String(index + 1)}</span>{name}{visible}{remove}
            </div>
        )
        const timingField = (label: string, key: "offset" | "speed" | "trimIn" | "trimOut", step: string) => {
            const input: HTMLInputElement = (
                <input type="number" step={step} aria-label={label} onchange={() => {
                    if (Number.isFinite(input.valueAsNumber)) {
                        studio.setOverlayState(index, {timing: {...studio.overlay(index).state.timing, [key]: input.valueAsNumber}})
                    }
                }}/>
            )
            return [input, <label className="field"><span>{label}</span>{input}</label>] as const
        }
        const fields = [timingField("Offset s", "offset", "0.1"), timingField("Speed ×", "speed", "0.1"),
            timingField("Trim in s", "trimIn", "0.1"), timingField("Trim out s", "trimOut", "0.1")] as const
        const loop: HTMLInputElement = (
            <input type="checkbox" onchange={() => studio.setOverlayState(index, {timing: {...studio.overlay(index).state.timing, loop: loop.checked}})}/>
        )
        const timing: HTMLElement = (
            <div className="timing">{fields.map(([, field]) => field)}<label className="switch">Loop{loop}</label></div>
        )
        const group = SliderGroups.find(({name: groupName}) => groupName === `Layer ${index + 1}`)!
        const body: HTMLElement = (
            <div className="layer-body">
                <div className="row">{placement}<label className="file">Replace{replace}</label></div>
                {group.sliders.map(def => <Slider lifecycle={lifecycle} studio={studio} def={def}/>)}
                {timing}
            </div>
        )
        const card: HTMLElement = <div className="layer">{header}{body}</div>
        const update = () => {
            const {media, state} = studio.overlay(index)
            card.hidden = media === null
            if (media === null) {return}
            name.textContent = media.label
            placement.value = state.placement
            visible.textContent = state.visible ? "Hide" : "Show"
            card.classList.toggle("hidden-layer", !state.visible)
            const selected = studio.selectedOverlay === index
            card.classList.toggle("selected", selected)
            body.hidden = !selected
            timing.hidden = !media.isAnimated
            const values = [state.timing.offset, state.timing.speed, state.timing.trimIn, state.timing.trimOut]
            fields.forEach(([input], position) => {
                if (document.activeElement !== input) {input.value = String(values[position])}
            })
            loop.checked = state.timing.loop
        }
        return {card, update}
    })
    const hint: HTMLElement = <p className="hint"/>
    const update = () => {
        cards.forEach(({update}) => update())
        const used = OverlayCount - Array.from({length: OverlayCount}, (_, index) => studio.overlay(index).media).filter(media => media === null).length
        addLabel.hidden = used >= OverlayCount
        hint.textContent = used === 0
            ? "Logos, badges, a second screen or a close-up, on the tilted picture or flat on screen."
            : `${used} of ${OverlayCount} layers. Click a layer to edit it. Alt + drag on the picture moves it, Alt + scroll sizes it.`
    }
    lifecycle.ownAll(
        studio.subscribeLayers(update),
        studio.subscribeBusy(busy => {add.disabled = busy})
    )
    update()
    return (
        <section className="layers">
            <h2>Layers on top</h2>
            {cards.map(({card}) => card)}
            {addLabel}
            {hint}
        </section>
    )
}

export const Controls = ({lifecycle, studio, onHide}: Construct) => {
    const {params, looks} = studio
    const fill: HTMLInputElement = (
        <input type="checkbox" onchange={() => params.update({fill: fill.checked})}/>
    )
    const ratio: HTMLSelectElement = (
        <select aria-label="Aspect ratio" onchange={() => studio.ratio = Number(ratio.value)}>
            {Ratios.map(([label, value]) => <option value={String(value)}>{label}</option>)}
        </select>
    )
    const size: HTMLSelectElement = (
        <select aria-label="Export size">
            {Sizes.map(value => <option value={String(value)}>{`${value} px`}</option>)}
        </select>
    )
    size.value = "3840"
    const save: HTMLButtonElement = (
        <button className="primary" onclick={() => studio.savePng(Number(size.value))}>Save PNG</button>
    )
    const format: HTMLSelectElement = (
        <select aria-label="Video format">
            <option value="mp4">MP4 video</option>
            <option value="webm">WebM video</option>
            <option value="png">PNG sequence</option>
        </select>
    )
    const quality: HTMLSelectElement = (
        <select aria-label="Render quality" title="Lens samples per frame, more is smoother and slower">
            {Qualities.map(([label, passes]) => <option value={String(passes)}>{label}</option>)}
        </select>
    )
    quality.value = "24"
    const shutter: HTMLSelectElement = (
        <select aria-label="Motion blur" title="Blurs what moves during a frame, like the shutter of a film camera">
            {Shutters.map(([label, angle]) => <option value={String(angle)}>{label}</option>)}
        </select>
    )
    shutter.value = "180"
    const exportVideo: HTMLButtonElement = (
        <button className="video" onclick={() => studio.isExporting
            ? studio.cancelExport()
            : studio.exportVideo(Number(size.value), format.value as VideoFormat, Number(quality.value), Number(shutter.value))}>Export video</button>
    )
    const file: HTMLInputElement = (
        <input type="file" accept={MediaTypes} onchange={async () => {
            await studio.loadFile("plugin", file.files?.[0])
            file.value = "" // allows to pick the same file again
        }}/>
    )
    const backgroundFile: HTMLInputElement = (
        <input type="file" accept={MediaTypes} onchange={async () => {
            await studio.loadFile("background", backgroundFile.files?.[0])
            backgroundFile.value = ""
        }}/>
    )
    const removeBackground: HTMLButtonElement = (
        <button className="quiet" onclick={() => studio.removeBackground()}>Remove</button>
    )
    const color: HTMLInputElement = (
        <input type="color" aria-label="Background colour" title="Colour behind the picture when there is no background"
               oninput={() => params.update({bgColor: color.value})}/>
    )
    const pluginInfo: HTMLElement = <p className="media-info"/>
    const backgroundInfo: HTMLElement = <p className="media-info"/>
    const capture: HTMLButtonElement = (
        <button className="capture" title="Take a still of any app window" onclick={() => studio.captureScreen()}>Capture</button>
    )
    capture.hidden = !Capture.isSupported()
    const record: HTMLButtonElement = (
        <button className="record-window" title="Record an app window while you use the plugin, it becomes the moving picture"
                onclick={() => studio.toggleRecording()}>● Record</button>
    )
    record.hidden = !Capture.canRecord()
    let recordTimer: ReturnType<typeof setInterval> | undefined
    const updateRecord = () => {
        const seconds = studio.recordingSeconds
        record.textContent = studio.isRecording
            ? `■ Stop  ${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "● Record"
        record.classList.toggle("on", studio.isRecording)
    }

    const lookButtons: HTMLElement = <div className="looks"/>
    const importLooks: HTMLInputElement = (
        <input type="file" accept=".json,application/json" onchange={async () => {
            const picked = importLooks.files?.[0]
            importLooks.value = ""
            if (picked === undefined) {return}
            try {
                const count = await looks.addFromFile(picked)
                studio.showMessage(`Added ${count} look${count === 1 ? "" : "s"}.`)
            } catch (_) {
                studio.showMessage("That is not a looks file.")
            }
        }}/>
    )

    const updateLayers = () => {
        pluginInfo.textContent = studio.media("plugin")?.label ?? ""
        const background = studio.media("background")
        backgroundInfo.textContent = background?.label ?? "No background, the colour shows instead."
        removeBackground.hidden = background === null
    }

    lifecycle.ownAll(
        params.catchupAndSubscribe(values => {
            fill.checked = values.fill
            color.value = values.bgColor
        }),
        looks.catchupAndSubscribe(list => {
            Html.empty(lookButtons)
            list.forEach((look, index) => lookButtons.append(
                <span className="look">
                    <button onclick={() => params.update(lookOnly(look.values))}>{look.name}</button>
                    <button className="remove" aria-label={`Delete ${look.name}`}
                            onclick={() => looks.remove(index)}>×</button>
                </span>
            ))
        }),
        studio.subscribeLayers(updateLayers),
        studio.subscribeState(() => {
            updateRecord()
            clearInterval(recordTimer)
            if (studio.isRecording) {recordTimer = setInterval(updateRecord, 250)}
        }),
        {terminate: () => clearInterval(recordTimer)},
        studio.subscribeBusy(busy => {
            [save, ratio, size, file, backgroundFile, capture, format, quality, shutter, color].forEach(control => control.disabled = busy)
            record.disabled = busy && !studio.isRecording
            exportVideo.textContent = studio.isExporting ? "Cancel export" : "Export video"
            exportVideo.classList.toggle("cancel", studio.isExporting)
            exportVideo.disabled = busy && !studio.isExporting
        })
    )
    updateLayers()

    const groupSection = (groupName: string) => {
        const {name, sliders} = SliderGroups.find(group => group.name === groupName)!
        return (
            <section data-group={name}>
                <h2>{name}</h2>
                {name === "Background" && (
                    <div className="background">
                        <div className="row">
                            <label className="file">Open background{backgroundFile}</label>
                            {color}
                        </div>
                        <div className="row">{backgroundInfo}{removeBackground}</div>
                        <LayerTiming lifecycle={lifecycle} studio={studio} slot="background"/>
                    </div>
                )}
                {sliders.map(def => <Slider lifecycle={lifecycle} studio={studio} def={def}/>)}
                {name === "Camera" && (
                    <KeyRow lifecycle={lifecycle} studio={studio} label="Position" hint="drag the picture" channels={["x", "y"]}/>
                )}
                {name === "Lens" && (
                    <KeyRow lifecycle={lifecycle} studio={studio} label="Focus point" hint="click the picture" channels={["fx", "fy"]}/>
                )}
                {name === "Camera" && <label className="switch">Always fill the frame{fill}</label>}
                {name === "Background" && (
                    <p className="hint">Shows around the picture when “Always fill the frame” is off.</p>
                )}
            </section>
        )
    }

    const aside: HTMLElement = (
        <aside className="controls">
            <header>
                <h1><span className="logo" aria-hidden="true"/>Fake Shots</h1>
                <button className="quiet" onclick={onHide}>Hide controls</button>
            </header>
            <div className="scroll">
                <section className="source" data-group="Picture">
                    <h2>Picture</h2>
                    <label className="file open">Open image or video{file}</label>
                    <div className="pair">{capture}{record}</div>
                    {pluginInfo}
                    <LayerTiming lifecycle={lifecycle} studio={studio} slot="plugin"/>
                    <p className="hint">Click the image to set focus. Drag to move, shift + drag to tilt, scroll to zoom.
                        Your files stay here after a reload.</p>
                </section>
                <section data-group="Presets & looks">
                    <h2>Presets & looks</h2>
                    <div className="presets">
                        {Presets.map((preset, index) => (
                            <button aria-label={`Preset ${index + 1}`}
                                    onclick={() => params.update(lookOnly({...Defaults, ...preset}))}>{String(index + 1)}</button>
                        ))}
                    </div>
                    {lookButtons}
                    <div className="look-actions">
                        <button onclick={() => looks.add(params.values)}>Save look</button>
                        <button className="quiet" onclick={() => Studio.download(looks.toFile(), "fake-shots-looks.json")}>Export</button>
                        <label className="file quiet">Import{importLooks}</label>
                    </div>
                </section>
                <LayersSection lifecycle={lifecycle} studio={studio}/>
                {["Background", "Camera", "Lens", "Light", "Color", "Effects", "Finish"].map(groupSection)}
                <AudioSection lifecycle={lifecycle} studio={studio}/>
            </div>
            <footer>
                <div className="captions"><span>Frame</span><span>Long side</span></div>
                <div className="output">{ratio}{size}</div>
                <div className="captions"><span>Video</span><span>Quality</span></div>
                <div className="output">{format}{quality}</div>
                {shutter}
                <div className="output">{save}{exportVideo}</div>
                <a href="https://github.com/andremichelle/fake-shots" target="_blank" rel="noopener">Based on Fake Shots by André Michelle</a>
            </footer>
        </aside>
    )
    makeCollapsible(lifecycle, studio, aside)
    return aside
}

const SectionStorage = "fakeShotsSections"
const OpenByDefault = new Set(["Picture", "Layers on top", "Camera"])

/**
 * Every section of the panel folds away by its heading, which remembers its state and shows
 * how many of its numbers are animated, so a long panel stays easy to find your way in.
 */
const makeCollapsible = (lifecycle: Lifecycle, studio: Studio, aside: HTMLElement) => {
    let stored: Record<string, boolean> = {}
    try {stored = JSON.parse(localStorage.getItem(SectionStorage) ?? "{}")} catch (_) {/* optional */}
    const badges: Array<() => void> = []
    aside.querySelectorAll<HTMLElement>(".scroll > section").forEach(section => {
        const heading = section.querySelector<HTMLElement>(":scope > h2")
        if (heading === null) {return}
        const name = heading.textContent ?? ""
        const badge: HTMLElement = <span className="badge"/>
        heading.textContent = ""
        const toggle: HTMLButtonElement = (
            <button className="section-toggle" aria-expanded="true">
                <span className="chevron"/>{name}{badge}
            </button>
        )
        heading.append(toggle)
        const apply = (open: boolean) => {
            section.classList.toggle("collapsed", !open)
            toggle.setAttribute("aria-expanded", String(open))
        }
        apply(stored[name] ?? OpenByDefault.has(name))
        toggle.onclick = () => {
            const open = section.classList.contains("collapsed")
            apply(open)
            stored[name] = open
            try {localStorage.setItem(SectionStorage, JSON.stringify(stored))} catch (_) {/* optional */}
        }
        const channels = name === "Layers on top"
            ? SliderGroups.filter(group => group.name.startsWith("Layer ")).flatMap(group => group.sliders.map(({key}) => key))
            : [...(SliderGroups.find(group => group.name === name)?.sliders.map(({key}) => key) ?? []),
                ...(name === "Camera" ? ["x", "y"] as const : name === "Lens" ? ["fx", "fy"] as const : [])]
        badges.push(() => {
            const count = channels.filter(channel => studio.animation.isAnimated(channel)).length
            badge.textContent = count > 0 ? `${count} animated` : ""
        })
    })
    const update = () => badges.forEach(update => update())
    lifecycle.own(studio.animation.subscribeChanges(update))
    update()
}
