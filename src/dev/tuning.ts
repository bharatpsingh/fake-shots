import {createDialKit, createDialRoot} from "dialkit/vanilla"
import "dialkit/vanilla/styles.css"

/**
 * Live layout controls for development only (DialKit, MIT, github.com/joshpuckett/dialkit).
 * main.tsx loads this file behind import.meta.env.DEV, so production builds never include it.
 * The defaults are the values in style.sass; Save in the panel writes changes back here.
 */
export const startTuning = (): void => {
    createDialRoot({position: "bottom-left"})
    const dial = createDialKit("Inspector", {
        inspectorWidth: [484, 280, 560, 4],
        sliderGap: [7, 0, 16, 1],
        nameRow: [32, 16, 32, 1],
        trackRow: [18, 12, 28, 1],
        renderBarBottom: [24, 0, 64, 1],
        timecodeSize: [13.5, 11, 22, 0.5]
    }, {id: "guimesh-inspector", persist: true})
    const style = document.documentElement.style
    dial.subscribe(values => {
        style.setProperty("--tune-inspector", `${values.inspectorWidth}px`)
        style.setProperty("--tune-slider-gap", `${values.sliderGap}px`)
        style.setProperty("--tune-name-row", `${values.nameRow}px`)
        style.setProperty("--tune-track-row", `${values.trackRow}px`)
        style.setProperty("--tune-output-bottom", `${values.renderBarBottom}px`)
        style.setProperty("--tune-timecode", `${values.timecodeSize}px`)
    })
}
