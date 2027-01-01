import {Nullable, panic} from "@opendaw/lib-std"

/** A running screen recording. */
export type Recording = Readonly<{
    started: number
    /** Ends the recording, resolves with the video or null if nothing was recorded */
    stop: () => Promise<Nullable<Blob>>
    /** Resolves when the recording ends, also when the browser's own "Stop sharing" ends it */
    stopped: Promise<Nullable<Blob>>
    /** True when the picked source shares its sound too (a whole screen or a tab, with "Share audio" ticked) */
    hasAudio: boolean
}>

/** Lets the user pick an app window, a screen or a tab and takes a still of it, or records it. */
export namespace Capture {
    // the first frame can arrive before the picked window has its final size
    const SettleMillis = 400

    export const isSupported = (): boolean => typeof navigator.mediaDevices?.getDisplayMedia === "function"

    /** Resolves with null if the user closes the picker. Must be called from a user gesture. */
    export const still = async (): Promise<Nullable<Blob>> => {
        const stream = await request(false)
        if (stream === null) {return null}
        const video = document.createElement("video")
        try {
            video.muted = true
            video.srcObject = stream
            await video.play()
            await new Promise(resolve => setTimeout(resolve, SettleMillis))
            const canvas = document.createElement("canvas")
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
            const context = canvas.getContext("2d") ?? panic("Could not create 2d context")
            context.drawImage(video, 0, 0)
            const blob = await new Promise<Nullable<Blob>>(resolve => canvas.toBlob(resolve, "image/png"))
            return blob ?? panic("Could not encode the capture")
        } finally {
            stream.getTracks().forEach(track => track.stop())
            video.srcObject = null
        }
    }

    export const canRecord = (): boolean => isSupported() && typeof MediaRecorder !== "undefined"

    /** Records the picked window as a video, until stop() or until the sharing ends. Must be called from a user gesture. */
    export const record = async (): Promise<Nullable<Recording>> => {
        const stream = await request(true)
        if (stream === null) {return null}
        const hasAudio = stream.getAudioTracks().length > 0
        const mimeType = (hasAudio
            ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
            : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"])
            .find(type => MediaRecorder.isTypeSupported(type))
        const recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 40_000_000})
        const parts: Array<Blob> = []
        recorder.ondataavailable = event => {
            if (event.data.size > 0) {parts.push(event.data)}
        }
        const stopped = new Promise<Nullable<Blob>>(resolve => {
            recorder.onstop = () => {
                stream.getTracks().forEach(track => track.stop())
                resolve(parts.length > 0 ? new Blob(parts, {type: recorder.mimeType || "video/webm"}) : null)
            }
        })
        const stop = () => {
            if (recorder.state !== "inactive") {recorder.stop()}
            return stopped
        }
        stream.getVideoTracks()[0]?.addEventListener("ended", () => stop())
        await new Promise(resolve => setTimeout(resolve, SettleMillis))
        recorder.start(250)
        return {started: performance.now(), stop, stopped, hasAudio}
    }

    /**
     * A DAW opens plugins in windows of their own, and Windows shares no sound from a single window,
     * so recording starts on the whole screen with its sound: crop to the plugin afterwards.
     */
    const request = async (audio: boolean): Promise<Nullable<MediaStream>> => {
        // Chromium options that are missing in the DOM types
        const options: DisplayMediaStreamOptions & Record<string, unknown> = {
            video: {displaySurface: audio ? "monitor" : "window"},
            audio,
            systemAudio: audio ? "include" : "exclude",
            selfBrowserSurface: "exclude",
            surfaceSwitching: "exclude"
        }
        try {
            return await navigator.mediaDevices.getDisplayMedia(options)
        } catch (reason) {
            // the same error is used when the system blocks screen recording
            if (reason instanceof DOMException && reason.name === "NotAllowedError"
                && !reason.message.includes("system")) {return null}
            throw reason
        }
    }
}
