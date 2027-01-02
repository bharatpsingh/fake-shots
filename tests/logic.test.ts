import {test} from "node:test"
import assert from "node:assert/strict"
import {Animation} from "@/animation"
import {Defaults, hueColor, isOverlayKey, sanitize, shaken, SliderGroups} from "@/params"
import {modulate, sanitizeModulators} from "@/modulate"
import {DefaultText, sanitizeText} from "@/text"
import {measureLoudness, normalizeLoudness} from "@/audio"
import {History} from "@/history"

const near = (actual: number, expected: number, tolerance = 1e-6) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`)

test("keys interpolate between their values and hold outside", () => {
    const animation = new Animation()
    animation.load({duration: 4, fps: 30, start: 0, end: 4, channels: {}})
    animation.setKeys([["zoom", 1]], 0)
    animation.setKeys([["zoom", 3]], 2)
    near(animation.valueAt("zoom", 0)!, 1)
    near(animation.valueAt("zoom", 2)!, 3)
    near(animation.valueAt("zoom", 3.5)!, 3)
    const middle = animation.valueAt("zoom", 1)!
    assert.ok(middle > 1 && middle < 3)
})

for (const preset of ["spring", "softSpring", "elastic", "bounce", "easeInOut", "back"] as const) {
    test(`${preset} starts on the first key and lands on the next`, () => {
        const animation = new Animation()
        animation.load({duration: 4, fps: 30, start: 0, end: 4, channels: {}})
        animation.setKeys([["yaw", 0]], 0)
        animation.setKeys([["yaw", 10]], 1)
        animation.applyPreset(new Set([animation.keyAt("yaw", 0)!.id]), preset)
        near(animation.valueAt("yaw", 0)!, 0)
        near(animation.valueAt("yaw", 1)!, 10)
    })
}

test("spring overshoots, soft spring overshoots less", () => {
    const peak = (preset: "spring" | "softSpring") => {
        const animation = new Animation()
        animation.load({duration: 4, fps: 30, start: 0, end: 4, channels: {}})
        animation.setKeys([["yaw", 0]], 0)
        animation.setKeys([["yaw", 10]], 1)
        animation.applyPreset(new Set([animation.keyAt("yaw", 0)!.id]), preset)
        let max = 0
        for (let t = 0; t <= 1; t += 0.005) {max = Math.max(max, animation.valueAt("yaw", t)!)}
        return max
    }
    assert.ok(peak("spring") > 10.5)
    assert.ok(peak("softSpring") > 10 && peak("softSpring") < peak("spring"))
})

test("a wiggle stays inside the setting's range", () => {
    const [modulator] = sanitizeModulators([{target: "bloom", kind: "wiggle", amount: 1, speed: 3}])
    const bloom = SliderGroups.flatMap(({sliders}) => sliders).find(({key}) => key === "bloom")!
    for (let t = 0; t < 10; t += 0.13) {
        const value = modulate(Defaults, [modulator], t, () => 0).bloom
        assert.ok(value >= bloom.min && value <= bloom.max)
    }
})

test("music adds its loudness times the amount", () => {
    const [modulator] = sanitizeModulators([{target: "expo", kind: "audio", amount: 0.5}])
    const expo = SliderGroups.flatMap(({sliders}) => sliders).find(({key}) => key === "expo")!
    const quiet = modulate(Defaults, [modulator], 1, () => 0).expo
    const loud = modulate(Defaults, [modulator], 1, () => 1).expo
    near(quiet, Defaults.expo)
    near(loud, Math.min(expo.max, Defaults.expo + (expo.max - expo.min) * 0.5))
})

test("modulators with no setting change nothing", () => {
    assert.equal(modulate(Defaults, sanitizeModulators(null), 2, () => 1), Defaults)
})

test("broken modulators are cleaned up", () => {
    const [modulator] = sanitizeModulators([{target: "nope", kind: "x", amount: 9, speed: -1}])
    assert.equal(modulator.target, "")
    assert.equal(modulator.kind, "wiggle")
    assert.equal(modulator.amount, 1)
    assert.ok(modulator.speed > 0)
})

test("no shake leaves the camera alone, shake moves it a little", () => {
    assert.equal(shaken(Defaults, 1.3), Defaults)
    const moved = shaken({...Defaults, shake: 1}, 1.3)
    assert.ok(Math.abs(moved.yaw) > 0 && Math.abs(moved.yaw) < 5)
})

test("project values fill in what is missing and drop what is wrong", () => {
    const values = sanitize({zoom: 2, yaw: "fast", bgColor: "red", made: 1})
    assert.equal(values.zoom, 2)
    assert.equal(values.yaw, Defaults.yaw)
    assert.equal(values.bgColor, Defaults.bgColor)
    assert.equal(values.o1w, 1)
    assert.equal(values.o1b, 0)
})

test("layer settings include reveal and blur", () => {
    assert.ok(isOverlayKey("o3w") && isOverlayKey("o5b") && !isOverlayKey("o6w"))
})

test("text from a file is checked", () => {
    assert.equal(sanitizeText(null), null)
    const text = sanitizeText({content: "Hi", font: "My Brand", weight: 999, color: "blue", glow: 4})!
    assert.equal(text.content, "Hi")
    assert.equal(text.font, "My Brand")
    assert.equal(text.weight, DefaultText.weight)
    assert.equal(text.color, DefaultText.color)
    assert.equal(text.glow, 1)
})

test("light colours come from the colour wheel", () => {
    assert.deepEqual(hueColor(0), [1, 0, 0])
    assert.deepEqual(hueColor(120), [0, 1, 0])
    assert.deepEqual(hueColor(240), [0, 0, 1])
})

/** A mono buffer that looks enough like an AudioBuffer for the loudness maths */
const sineBuffer = (amplitude: number, seconds: number, rate = 48000) => {
    const data = new Float32Array(Math.round(seconds * rate))
    for (let i = 0; i < data.length; i++) {data[i] = amplitude * Math.sin(2 * Math.PI * 1000 * i / rate)}
    return {sampleRate: rate, numberOfChannels: 1, length: data.length, getChannelData: () => data} as unknown as AudioBuffer
}

test("a 1 kHz tone at -20 dBFS measures -23 LUFS", () => {
    near(measureLoudness(sineBuffer(0.1, 3)), -23, 0.3)
})

test("normalising lands on -14 LUFS and keeps peaks under the ceiling", () => {
    const buffer = sineBuffer(0.1, 3)
    normalizeLoudness(buffer, -14, -1)
    near(measureLoudness(buffer), -14, 0.3)
    const loud = sineBuffer(0.95, 3)
    normalizeLoudness(loud, -6, -1)
    const peak = loud.getChannelData(0).reduce((max, value) => Math.max(max, Math.abs(value)), 0)
    assert.ok(peak <= 10 ** (-1 / 20) + 1e-6, `peak ${peak}`)
})

test("a key set halfway between frames is found again at that time", () => {
    const animation = new Animation()
    animation.load({duration: 4, fps: 30, start: 0, end: 4, channels: {}})
    const time = 30.5 / 30
    animation.setKeys([["zoom", 2]], time)
    assert.notEqual(animation.keyAt("zoom", time), null)
})

test("a NaN time reads the first key, not NaN", () => {
    const animation = new Animation()
    animation.load({duration: 4, fps: 30, start: 0, end: 4, channels: {}})
    animation.setKeys([["zoom", 1]], 0)
    animation.setKeys([["zoom", 3]], 2)
    near(animation.valueAt("zoom", Number.NaN)!, 1)
})

test("loading a file without keys clears the old keys, and the range is never empty", () => {
    const animation = new Animation()
    animation.load({duration: 4, fps: 30, start: 0, end: 4, channels: {}})
    animation.setKeys([["zoom", 1]], 0)
    animation.load(undefined)
    assert.ok(animation.isEmpty)
    animation.load({duration: 4, fps: 30, start: 4, end: 4, channels: {zoom: [{time: 1, value: 1e999}]}})
    assert.ok(animation.end - animation.start > 0)
    assert.ok(animation.isEmpty)
})

test("a held history makes one undo step, however many commits happen inside", () => {
    let state = "a"
    const history = new History(() => state, snapshot => state = snapshot)
    history.hold(true)
    state = "b"
    history.commit()
    state = "c"
    history.commit()
    history.hold(false)
    assert.ok(history.undo())
    assert.equal(state, "a")
    assert.ok(!history.canUndo)
    assert.ok(history.redo())
    assert.equal(state, "c")
})

test("history tells which steps it can still reach, and rebase is no step of its own", () => {
    let state = "a"
    let reachable: ReadonlyArray<string> = []
    const history = new History(() => state, snapshot => state = snapshot, steps => reachable = [...steps])
    state = "b"
    history.rebase()
    assert.ok(!history.canUndo)
    state = "c"
    history.commit()
    assert.deepEqual(reachable, ["b", "c"])
    history.undo()
    state = "d"
    history.commit()
    assert.deepEqual(reachable, ["b", "d"])
    for (let index = 0; index < History.Limit + 5; index++) {
        state = `s${index}`
        history.commit()
    }
    assert.equal(reachable.length, History.Limit)
    assert.ok(!reachable.includes("b"))
})
