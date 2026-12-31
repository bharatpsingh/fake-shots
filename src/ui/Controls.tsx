import {Lifecycle} from "@opendaw/lib-std"
import {Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Capture} from "@/capture"
import {Defaults, Presets, SliderGroups} from "@/params"
import {Studio, VideoFormat} from "@/studio"
import {Slot} from "@/renderer"
import {KeyRow, Slider} from "@/ui/Slider"

type Construct = { lifecycle: Lifecycle, studio: Studio, onHide: () => void }

const Ratios: ReadonlyArray<readonly [string, number]> = [
    ["Fill window", 0], ["16:9", 16 / 9], ["16:10", 16 / 10], ["3:2", 3 / 2], ["4:3", 4 / 3], ["1:1", 1], ["4:5", 4 / 5], ["9:16", 9 / 16]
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
    const [trimIn, trimInField] = field("Song start s", "trimIn", "0.05", "Where in the song the music begins, skips the intro")
    const [trimOut, trimOutField] = field("Song end s", "trimOut", "0.05", "Where in the song the music ends, 0 plays to the end")
    const [offset, offsetField] = field("Song at s", "offset", "0.05", "Timeline time of the very start of the song, drag the clip in the dope sheet to set it")
    const [fadeIn, fadeInField] = field("Fade in s", "fadeIn", "0.1", "Fades in from the start of the play range")
    const [fadeOut, fadeOutField] = field("Fade out s", "fadeOut", "0.1", "Fades out to the end of the play range")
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
            <div className="timing">
                {trimInField}{trimOutField}{offsetField}<span/>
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
        <button className="capture" onclick={() => studio.captureScreen()}>Capture app window</button>
    )
    capture.hidden = !Capture.isSupported()
    const record: HTMLButtonElement = (
        <button className="record-window" title="Record an app window while you use the plugin, it becomes the moving picture"
                onclick={() => studio.toggleRecording()}>● Record app window</button>
    )
    record.hidden = !Capture.canRecord()
    let recordTimer: ReturnType<typeof setInterval> | undefined
    const updateRecord = () => {
        const seconds = studio.recordingSeconds
        record.textContent = studio.isRecording
            ? `■ Stop recording  ${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "● Record app window"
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
                    <button onclick={() => params.update({...look.values, vol: params.values.vol})}>{look.name}</button>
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

    return (
        <aside className="controls">
            <header>
                <h1>Fake Shots</h1>
                <button className="quiet" onclick={onHide}>Hide controls</button>
            </header>
            <div className="scroll">
                <section className="source">
                    {capture}
                    {record}
                    <label className="file">Open image or video{file}</label>
                    {pluginInfo}
                    <LayerTiming lifecycle={lifecycle} studio={studio} slot="plugin"/>
                    <p className="hint">Click the image to set focus. Drag to move, shift + drag to tilt, scroll to zoom.
                        Your files stay here after a reload.</p>
                </section>
                <AudioSection lifecycle={lifecycle} studio={studio}/>
                <section>
                    <h2>Presets</h2>
                    <div className="presets">
                        {Presets.map((preset, index) => (
                            <button aria-label={`Preset ${index + 1}`}
                                    onclick={() => params.update({...Defaults, ...preset})}>{String(index + 1)}</button>
                        ))}
                    </div>
                </section>
                <section>
                    <h2>My looks</h2>
                    {lookButtons}
                    <div className="look-actions">
                        <button onclick={() => looks.add(params.values)}>Save look</button>
                        <button className="quiet" onclick={() => Studio.download(looks.toFile(), "fake-shots-looks.json")}>Export</button>
                        <label className="file quiet">Import{importLooks}</label>
                    </div>
                </section>
                {SliderGroups.filter(({name}) => name !== "Audio").map(({name, sliders}) => (
                    <section>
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
                ))}
            </div>
            <footer>
                <div className="output">{ratio}{size}</div>
                <div className="output">{format}{quality}</div>
                {shutter}
                <div className="output">{save}{exportVideo}</div>
                <a href="https://github.com/andremichelle/fake-shots" target="_blank" rel="noopener">Based on Fake Shots by André Michelle</a>
            </footer>
        </aside>
    )
}
