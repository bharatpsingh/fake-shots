import {Lifecycle} from "@opendaw/lib-std"
import {Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {Capture} from "@/capture"
import {Defaults, Presets, SliderGroups} from "@/params"
import {Studio, VideoFormat} from "@/studio"
import {Slider} from "@/ui/Slider"

type Construct = { lifecycle: Lifecycle, studio: Studio, onHide: () => void }

const Ratios: ReadonlyArray<readonly [string, number]> = [
    ["Fill window", 0], ["16:9", 16 / 9], ["16:10", 16 / 10], ["3:2", 3 / 2], ["4:3", 4 / 3], ["1:1", 1], ["4:5", 4 / 5], ["9:16", 9 / 16]
]
const Sizes: ReadonlyArray<number> = [1280, 1920, 2880, 3840]
const Qualities: ReadonlyArray<readonly [string, number]> = [["Draft", 8], ["Good", 24], ["Best", 48]]
const MediaTypes = "image/*,video/*,.mp4,.m4v,.mov,.webm"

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
            <option value="png">PNG sequence</option>
        </select>
    )
    const quality: HTMLSelectElement = (
        <select aria-label="Render quality" title="Lens samples per frame, more is smoother and slower">
            {Qualities.map(([label, passes]) => <option value={String(passes)}>{label}</option>)}
        </select>
    )
    quality.value = "24"
    const exportVideo: HTMLButtonElement = (
        <button className="video" onclick={() => studio.isExporting
            ? studio.cancelExport()
            : studio.exportVideo(Number(size.value), format.value as VideoFormat, Number(quality.value))}>Export video</button>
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
                    <button onclick={() => params.update(look.values)}>{look.name}</button>
                    <button className="remove" aria-label={`Delete ${look.name}`}
                            onclick={() => looks.remove(index)}>×</button>
                </span>
            ))
        }),
        studio.subscribeLayers(updateLayers),
        studio.subscribeBusy(busy => {
            [save, ratio, size, file, backgroundFile, capture, format, quality, color].forEach(control => control.disabled = busy)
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
                    <label className="file">Open image or video{file}</label>
                    {pluginInfo}
                    <p className="hint">Click the image to set focus. Drag to move, shift + drag to tilt, scroll to zoom.</p>
                </section>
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
                {SliderGroups.map(({name, sliders}) => (
                    <section>
                        <h2>{name}</h2>
                        {name === "Background" && (
                            <div className="background">
                                <div className="row">
                                    <label className="file">Open background{backgroundFile}</label>
                                    {color}
                                </div>
                                <div className="row">{backgroundInfo}{removeBackground}</div>
                            </div>
                        )}
                        {sliders.map(def => <Slider lifecycle={lifecycle} params={params} def={def}/>)}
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
                <div className="output">{save}{exportVideo}</div>
                <a href="https://github.com/andremichelle/fake-shots" target="_blank" rel="noopener">Based on Fake Shots by André Michelle</a>
            </footer>
        </aside>
    )
}
