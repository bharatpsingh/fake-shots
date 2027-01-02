import {int, isDefined, Nullable, panic} from "@opendaw/lib-std"
import {Camera} from "@/camera"
import {hueColor, OverlayCount, overlayKey, Values} from "@/params"

export type Slot = "plugin" | "background"
/** "surface" sits on the tilted picture with its blur and light, "screen" stays flat and sharp on top */
export type Placement = "surface" | "screen"

type Overlay = { texture: WebGLTexture, aspect: number, placement: Placement, visible: boolean, loaded: boolean, reveal: RevealDirection, blend: BlendMode }
export type RevealDirection = "left" | "right" | "top" | "bottom" | "words" | "letters" | "lines" | "blur" | "draw"
export const RevealDirections: ReadonlyArray<RevealDirection> = ["left", "right", "top", "bottom", "words", "letters", "lines", "blur", "draw"]
/** Reveals drawn into the layer's own picture frame by frame, instead of the wipe in the shader */
export const isDrawnReveal = (reveal: RevealDirection): boolean =>
    reveal === "words" || reveal === "letters" || reveal === "lines" || reveal === "blur" || reveal === "draw"
/** How a layer mixes with what is under it */
export type BlendMode = "normal" | "screen" | "add" | "multiply" | "overlay"
export const BlendModes: ReadonlyArray<readonly [BlendMode, string]> = [
    ["normal", "Normal"], ["screen", "Screen"], ["add", "Add (glow)"], ["multiply", "Multiply"], ["overlay", "Overlay"]
]
import fullscreenSource from "@/shaders/fullscreen.vert?raw"
import sceneSource from "@/shaders/scene.frag?raw"
import brightSource from "@/shaders/bright.frag?raw"
import outputSource from "@/shaders/output.frag?raw"

type Program = Readonly<{ program: WebGLProgram, uniforms: Record<string, WebGLUniformLocation | null> }>

/**
 * Accumulates noisy lens samples over several passes until the picture is clean:
 * scene (blur and light) > bright (bloom source) > output (tone mapping and finish).
 */
export class Renderer {
    static readonly Passes: int = 48
    static readonly SamplesPerPass: int = 24

    static create(canvas: HTMLCanvasElement): Nullable<Renderer> {
        const gl = canvas.getContext("webgl2", {antialias: false, alpha: false})
        if (gl === null) {return null}
        const supportsFloat = isDefined(gl.getExtension("EXT_color_buffer_float"))
            || isDefined(gl.getExtension("EXT_color_buffer_half_float"))
        return supportsFloat ? new Renderer(canvas, gl) : null
    }

    readonly #canvas: HTMLCanvasElement
    readonly #gl: WebGL2RenderingContext
    readonly #framebuffer: WebGLFramebuffer
    readonly #scene: Program
    readonly #bright: Program
    readonly #output: Program

    #image: Nullable<WebGLTexture> = null
    #imageAspect: number = 1.6
    #imageSize: readonly [int, int] = [1, 1]
    readonly #background: WebGLTexture
    #backgroundAspect: number = 1
    #backgroundSize: readonly [int, int] = [1, 1]
    #backgroundColor: Nullable<string> = null
    #hasBackground: boolean = false
    readonly #overlays: Array<Overlay>
    #accumulated: Nullable<WebGLTexture> = null
    #next: Nullable<WebGLTexture> = null
    #bloom: Nullable<WebGLTexture> = null
    #pass: int = 0
    // asked once, a query per uploaded video frame stalls the graphics pipeline
    #maxTextureSize: int = 4096
    #anisotropic: Nullable<EXT_texture_filter_anisotropic> = null

    private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
        this.#canvas = canvas
        this.#gl = gl
        this.#maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE)
        this.#anisotropic = gl.getExtension("EXT_texture_filter_anisotropic")
        gl.bindVertexArray(gl.createVertexArray())
        this.#framebuffer = gl.createFramebuffer()
        this.#scene = this.#createProgram(sceneSource)
        this.#bright = this.#createProgram(brightSource)
        this.#output = this.#createProgram(outputSource)
        this.#background = gl.createTexture()
        this.#overlays = Array.from({length: OverlayCount}, () => ({
            texture: gl.createTexture(), aspect: 1, placement: "surface" as Placement, visible: true, loaded: false, reveal: "left" as RevealDirection, blend: "normal" as BlendMode
        }))
        // empty layers still need a texture bound
        this.#overlays.forEach(({texture}) => {
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        })
    }

    /** Uploads the picture of a layer on top. */
    setOverlay(index: int, source: TexImageSource, width: int, height: int): void {
        const overlay = this.#overlays[index]
        const scale = Math.min(1, this.#maxTextureSize / Math.max(width, height))
        this.#upload(overlay.texture, scale < 1 ? Renderer.#downscale(source, width * scale, height * scale) : source)
        overlay.aspect = width / height
        overlay.loaded = true
        this.restart()
    }

    clearOverlay(index: int): void {
        this.#overlays[index].loaded = false
        this.restart()
    }

    /** Where a layer sits and whether it shows. */
    setOverlayState(index: int, placement: Placement, visible: boolean, reveal: RevealDirection = "left", blend: BlendMode = "normal"): void {
        const overlay = this.#overlays[index]
        if (overlay.placement === placement && overlay.visible === visible && overlay.reveal === reveal && overlay.blend === blend) {return}
        overlay.placement = placement
        overlay.visible = visible
        overlay.reveal = reveal
        overlay.blend = blend
        this.restart()
    }

    get width(): int {return this.#canvas.width}
    get height(): int {return this.#canvas.height}
    get hasImage(): boolean {return this.#image !== null}
    get hasBackground(): boolean {return this.#hasBackground}
    get isComplete(): boolean {return this.#pass >= Renderer.Passes}
    /** Lens samples gathered for the current picture, 0 to 1 */
    get progress(): number {return Math.min(1, this.#pass / Renderer.Passes)}

    restart(): void {this.#pass = 0}

    camera(values: Readonly<Values>): Camera {
        return Camera.solve(values, this.#imageAspect, this.width / this.height)
    }

    resize(width: int, height: int): void {
        if (this.#accumulated !== null && width === this.width && height === this.height) {return}
        const gl = this.#gl
        this.#canvas.width = width
        this.#canvas.height = height
        gl.deleteTexture(this.#accumulated)
        gl.deleteTexture(this.#next)
        gl.deleteTexture(this.#bloom)
        this.#accumulated = this.#createTarget(width, height, false)
        this.#next = this.#createTarget(width, height, false)
        this.#bloom = this.#createTarget(Math.max(1, width >> 1), Math.max(1, height >> 1), true)
        this.restart()
    }

    /** No picture at all: the canvas goes blank until one is opened */
    clearImage(): void {
        const gl = this.#gl
        if (this.#image !== null) {gl.deleteTexture(this.#image)}
        this.#image = null
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
    }

    /** Uploads a picture for the tilted plugin surface or the flat background behind it. */
    setSource(slot: Slot, source: TexImageSource, width: int, height: int): void {
        const gl = this.#gl
        const scale = Math.min(1, this.#maxTextureSize / Math.max(width, height))
        if (slot === "plugin") {
            if (this.#image === null) {this.#image = gl.createTexture()}
            this.#upload(this.#image, scale < 1 ? Renderer.#downscale(source, width * scale, height * scale) : source)
            this.#imageAspect = width / height
            this.#imageSize = [width, height]
        } else {
            this.#upload(this.#background, scale < 1 ? Renderer.#downscale(source, width * scale, height * scale) : source)
            this.#backgroundAspect = width / height
            this.#backgroundSize = [Math.round(width * scale), Math.round(height * scale)]
            this.#hasBackground = true
            this.#backgroundColor = null
        }
        this.restart()
    }

    /** Goes back to a plain colour behind the plugin. */
    clearBackground(): void {
        this.#hasBackground = false
        this.#backgroundColor = null
        this.restart()
    }

    #upload(texture: WebGLTexture, source: TexImageSource): void {
        const gl = this.#gl
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        const anisotropic = this.#anisotropic
        if (isDefined(anisotropic)) {
            gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 8)
        }
    }

    #ensureBackgroundColor(color: string): void {
        if (this.#hasBackground || this.#backgroundColor === color) {return}
        const gl = this.#gl
        const value = parseInt(color.slice(1), 16)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, this.#background)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array([value >> 16 & 255, value >> 8 & 255, value & 255, 255]))
        gl.generateMipmap(gl.TEXTURE_2D)
        this.#backgroundAspect = 1
        this.#backgroundSize = [1, 1]
        this.#backgroundColor = color
    }

    /** One more pass of lens samples. The seed changes the film grain, a video gets a new one per frame. */
    /** The timeline time of the frame, for effects that change on their own over time, like glitch */
    time: number = 0

    render(values: Readonly<Values>, seed: number = 0): void {
        this.#renderScene(values)
        this.#renderBright()
        this.#renderOutput(values, seed)
    }

    #renderScene(values: Readonly<Values>): void {
        const gl = this.#gl
        const {program, uniforms} = this.#scene
        const camera = this.camera(values)
        const {warm} = values
        this.#ensureBackgroundColor(values.bgColor)
        gl.useProgram(program)
        this.#bindTexture(0, this.#image, uniforms.T)
        this.#bindTexture(1, this.#accumulated, uniforms.Prev)
        this.#bindTexture(2, this.#background, uniforms.BG)
        this.#bindOverlays(uniforms, values, "surface")
        this.#bindTarget(this.#next, this.width, this.height)
        gl.uniform2f(uniforms.R, this.width, this.height)
        gl.uniform3fv(uniforms.C, camera.position)
        gl.uniform3fv(uniforms.X, camera.right)
        gl.uniform3fv(uniforms.Y, camera.up)
        gl.uniform3fv(uniforms.F, camera.forward)
        gl.uniform1f(uniforms.tanV, camera.tan)
        gl.uniform1f(uniforms.asp, this.#imageAspect)
        gl.uniform1f(uniforms.focus, camera.depth([values.fx, values.fy]))
        gl.uniform1f(uniforms.ap, values.ap * values.zoom * 0.6)
        gl.uniform1f(uniforms.frame, this.#pass)
        gl.uniform1i(uniforms.N, Renderer.SamplesPerPass)
        gl.uniform2fv(uniforms.foc, camera.uvToPlane([values.fx, values.fy]))
        gl.uniform2fv(uniforms.light, camera.uvToPlane([values.lx, values.ly]))
        const warmTint = [warm > 0 ? 1 : 1 + warm * 0.55, 1 - Math.abs(warm) * 0.22, warm > 0 ? 1 - warm * 0.6 : 1]
        const lightHue = hueColor(values.lhue)
        gl.uniform3fv(uniforms.tint, warmTint.map((channel, index) => channel + (lightHue[index] - channel) * values.lsat))
        gl.uniform2fv(uniforms.rim, camera.uvToPlane([values.rimx, values.rimy]))
        gl.uniform3fv(uniforms.rimc, hueColor(values.rimhue).map(channel => 0.35 + channel * 0.65))
        gl.uniform1f(uniforms.rimpow, values.rimpow)
        gl.uniform2f(uniforms.tsz, this.#imageSize[0], this.#imageSize[1])
        for (const key of ["range", "spot", "boost", "lsize", "lpow", "amb", "sheen", "bgBlur", "bgBright", "shadow", "pix", "gloss", "glossPos", "ana", "blades"] as const) {
            gl.uniform1f(uniforms[key], values[key])
        }
        // the background covers the frame like CSS "cover", zoom and parallax shift it
        const ratio = this.width / this.height / this.#backgroundAspect
        const scaleX = (ratio > 1 ? 1 : ratio) / values.bgZoom
        const scaleY = (ratio > 1 ? 1 / ratio : 1) / values.bgZoom
        const parallax = values.bgPar
        gl.uniform2f(uniforms.bgScale, scaleX, scaleY)
        // panning slides the far background less than the picture, orbiting slides it along with the camera
        gl.uniform2f(uniforms.bgOff,
            parallax * ((camera.x - 0.5) * 0.12 + camera.forward[0] * 0.18),
            parallax * ((0.5 - camera.y) * 0.12 + camera.forward[1] * 0.18))
        const [backgroundWidth, backgroundHeight] = this.#backgroundSize
        gl.uniform1f(uniforms.bgLod, Math.max(0, Math.log2(Math.max(
            scaleX * backgroundWidth / this.width, scaleY * backgroundHeight / this.height))))
        gl.uniform1f(uniforms.radius, Math.min(values.radius, 0.5, this.#imageAspect * 0.5))
        // the shadow falls away from the light
        const [lightX, lightY] = camera.uvToPlane([values.lx, values.ly])
        const lightDistance = Math.max(1e-3, Math.hypot(lightX, lightY))
        gl.uniform2f(uniforms.shOff, -lightX / lightDistance * 0.035, -lightY / lightDistance * 0.035 - 0.015)
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        [this.#accumulated, this.#next] = [this.#next, this.#accumulated]
        this.#pass++
    }

    #renderBright(): void {
        const gl = this.#gl
        const {program, uniforms} = this.#bright
        const width = Math.max(1, this.width >> 1)
        const height = Math.max(1, this.height >> 1)
        gl.useProgram(program)
        // the bloom texture is still bound from the last output pass and must not be read while written
        this.#bindTexture(1, null, null)
        this.#bindTexture(0, this.#accumulated, uniforms.A)
        this.#bindTarget(this.#bloom, width, height)
        gl.uniform2f(uniforms.R, width, height)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    #renderOutput(values: Readonly<Values>, seed: number): void {
        const gl = this.#gl
        const {program, uniforms} = this.#output
        gl.useProgram(program)
        this.#bindTarget(null, this.width, this.height)
        this.#bindTexture(0, this.#accumulated, uniforms.A)
        this.#bindTexture(1, this.#bloom, uniforms.B)
        gl.generateMipmap(gl.TEXTURE_2D)
        this.#bindOverlays(uniforms, values, "screen")
        gl.uniform2f(uniforms.R, this.width, this.height)
        for (const key of ["bloom", "expo", "vig", "ca", "grain", "con", "sat", "vib", "hue", "temp", "tint", "shd", "hil", "fade", "hal", "dist", "shp", "flash", "dip", "lbox", "streak", "glitch",
            "scan", "scanSize", "vhs", "leak", "zblur", "mblur", "pxl", "htone", "htSize", "dith", "post", "duo", "split", "splitBal",
            "edge", "heat", "prism", "rays"] as const) {
            gl.uniform1f(uniforms[key], values[key])
        }
        gl.uniform1f(uniforms.seed, seed % 1024)
        gl.uniform1f(uniforms.time, this.time)
        gl.uniform3fv(uniforms.streakc, hueColor(values.streakHue).map(channel => 0.3 + channel * 0.7))
        gl.uniform3fv(uniforms.leakc, hueColor(values.leakHue))
        gl.uniform3fv(uniforms.duoc, hueColor(values.duoHue))
        gl.uniform3fv(uniforms.edgec, hueColor(values.edgeHue).map(channel => 0.15 + channel * 0.85))
        const angle = values.mangle * Math.PI / 180
        gl.uniform2f(uniforms.mdir, Math.cos(angle), Math.sin(angle))
        // zoom blur pushes out of the focus point, light rays stream from the light, both where they land on screen
        if (values.zblur > 0 || values.rays > 0) {
            const camera = this.camera(values)
            const toScreen = ([x, y]: readonly [number, number]): [number, number] => {
                const [nx, ny] = camera.uvToNdc([x, y])
                return Number.isFinite(nx) && Number.isFinite(ny) ? [nx * 0.5 + 0.5, ny * 0.5 + 0.5] : [0.5, 0.5]
            }
            gl.uniform2fv(uniforms.zc, toScreen([values.fx, values.fy]))
            gl.uniform2fv(uniforms.lp, toScreen([values.lx, values.ly]))
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    /** Binds the layers of one placement to units 3 to 7, with their transform and opacity. */
    #bindOverlays(uniforms: Record<string, WebGLUniformLocation | null>, values: Readonly<Values>, placement: Placement): void {
        const gl = this.#gl
        const transforms = new Float32Array(OverlayCount * 4)
        const modes = new Float32Array(OverlayCount * 4)
        this.#overlays.forEach((overlay, index) => {
            this.#bindTexture(3 + index, overlay.texture, uniforms[`O${index}`])
            const active = overlay.loaded && overlay.visible && overlay.placement === placement
            transforms.set([values[overlayKey(index, "x")], values[overlayKey(index, "y")],
                Math.max(1e-3, values[overlayKey(index, "s")]), values[overlayKey(index, "r")] * Math.PI / 180], index * 4)
            modes.set([overlay.aspect, active ? Math.max(0, Math.min(1, values[overlayKey(index, "a")])) : 0,
                // words and letters are drawn into the text itself, the wipe stays open
                isDrawnReveal(overlay.reveal) ? 1 : Math.max(0, Math.min(1, values[overlayKey(index, "w")])),
                RevealDirections.indexOf(overlay.reveal)], index * 4)
        })
        gl.uniform4fv(uniforms["oXf[0]"] ?? uniforms.oXf, transforms)
        gl.uniform4fv(uniforms["oM[0]"] ?? uniforms.oM, modes)
        const blurs = new Float32Array(OverlayCount)
        this.#overlays.forEach((_, index) => blurs[index] = Math.max(0, Math.min(1, values[overlayKey(index, "b")])))
        gl.uniform1fv(uniforms["oB[0]"] ?? uniforms.oB, blurs)
        const blends = new Float32Array(OverlayCount)
        this.#overlays.forEach((overlay, index) => blends[index] = BlendModes.findIndex(([mode]) => mode === overlay.blend))
        gl.uniform1fv(uniforms["oL[0]"] ?? uniforms.oL, blends)
    }

    #bindTexture(unit: int, texture: Nullable<WebGLTexture>, location: Nullable<WebGLUniformLocation>): void {
        const gl = this.#gl
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(location, unit)
    }

    #bindTarget(texture: Nullable<WebGLTexture>, width: int, height: int): void {
        const gl = this.#gl
        gl.bindFramebuffer(gl.FRAMEBUFFER, texture === null ? null : this.#framebuffer)
        if (texture !== null) {
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        }
        gl.viewport(0, 0, width, height)
    }

    #createTarget(width: int, height: int, mipmaps: boolean): WebGLTexture {
        const gl = this.#gl
        const texture = gl.createTexture()
        const levels = mipmaps ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, width, height)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        return texture
    }

    #createProgram(fragmentSource: string): Program {
        const gl = this.#gl
        const program = gl.createProgram()
        const attach = (type: GLenum, source: string): void => {
            const shader = gl.createShader(type) ?? panic("Could not create shader")
            gl.shaderSource(shader, source)
            gl.compileShader(shader)
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                return panic(gl.getShaderInfoLog(shader) ?? "Shader did not compile")
            }
            gl.attachShader(program, shader)
        }
        attach(gl.VERTEX_SHADER, fullscreenSource)
        attach(gl.FRAGMENT_SHADER, fragmentSource)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            return panic(gl.getProgramInfoLog(program) ?? "Program did not link")
        }
        const uniforms: Record<string, WebGLUniformLocation | null> = {}
        for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
            const info = gl.getActiveUniform(program, i)
            if (info !== null) {uniforms[info.name] = gl.getUniformLocation(program, info.name)}
        }
        return {program, uniforms}
    }

    static #downscale(image: TexImageSource, width: number, height: number): HTMLCanvasElement {
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        canvas.getContext("2d")?.drawImage(image as CanvasImageSource, 0, 0, canvas.width, canvas.height)
        return canvas
    }
}
