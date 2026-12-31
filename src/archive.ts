import {Zip, ZipPassThrough} from "fflate"

type SavePicker = (options?: { suggestedName?: string, types?: ReadonlyArray<{ description: string, accept: Record<string, string[]> }> })
    => Promise<FileSystemFileHandle & { createWritable(): Promise<FileSystemWritableFileStream> }>

/**
 * A PNG sequence as one .zip, with fflate (MIT). The PNGs are already compressed, so they are stored as they are.
 * Where the browser can, the zip streams straight to disk, so a long 4K sequence never has to fit in memory.
 */
export class FrameArchive {
    readonly #zip: Zip
    readonly #parts: Array<Uint8Array> = []
    readonly #stream: FileSystemWritableFileStream | null
    readonly #name: string
    #writes: Promise<void> = Promise.resolve()
    #failure: unknown = null
    #done: (() => void) | null = null
    readonly #ended: Promise<void>

    private constructor(name: string, stream: FileSystemWritableFileStream | null) {
        this.#name = name
        this.#stream = stream
        this.#ended = new Promise(resolve => this.#done = resolve)
        this.#zip = new Zip((error, data, final) => {
            if (error !== null) {this.#failure ??= error}
            else if (stream !== null) {
                const copy = data.slice()
                this.#writes = this.#writes.then(() => stream.write(copy)).catch(reason => {this.#failure ??= reason})
            } else {
                this.#parts.push(data)
            }
            if (final) {this.#done?.()}
        })
    }

    /** Ask for the file first, while the click still counts as a user gesture. Null means the user cancelled. */
    static async create(name: string): Promise<FrameArchive | null> {
        const picker = (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker
        if (picker === undefined) {return new FrameArchive(name, null)}
        try {
            const handle = await picker({suggestedName: name, types: [{description: "Zip archive", accept: {"application/zip": [".zip"]}}]})
            return new FrameArchive(name, await handle.createWritable())
        } catch (reason) {
            if (reason instanceof DOMException && reason.name === "AbortError") {return null}
            return new FrameArchive(name, null)
        }
    }

    /** True when the frames collect in memory, the caller warns before a very long export */
    get inMemory(): boolean {return this.#stream === null}

    async add(path: string, blob: Blob): Promise<void> {
        if (this.#failure !== null) {throw this.#failure}
        const entry = new ZipPassThrough(path)
        this.#zip.add(entry)
        entry.push(new Uint8Array(await blob.arrayBuffer()), true)
        await this.#writes
    }

    /** Finishes the zip: written to disk, or returned as one blob to download */
    async finish(): Promise<Blob | null> {
        this.#zip.end()
        await this.#ended
        await this.#writes
        if (this.#failure !== null) {throw this.#failure}
        if (this.#stream !== null) {
            await this.#stream.close()
            return null
        }
        return new Blob(this.#parts as BlobPart[], {type: "application/zip"})
    }

    async cancel(): Promise<void> {
        try {await this.#stream?.abort()} catch (_) {/* already closed */}
    }

    get name(): string {return this.#name}
}
