/**
 * Undo and redo by snapshots. A snapshot is taken once things have been quiet for a moment,
 * so a slider drag or a key drag becomes one step.
 */
export class History {
    static readonly Limit = 120
    static readonly Quiet = 350

    readonly #steps: Array<string> = []
    #index: number = -1
    #timeout: ReturnType<typeof setTimeout> | undefined
    #restoring: boolean = false
    #held: boolean = false

    /** pushed: told each time a step is added, with every step undo and redo can still reach */
    constructor(readonly capture: () => string, readonly restore: (snapshot: string) => void,
                readonly pushed: (steps: ReadonlyArray<string>) => void = () => {}) {
        this.#push(capture())
    }

    get canUndo(): boolean {return this.#index > 0}
    get canRedo(): boolean {return this.#index < this.#steps.length - 1}

    /** Something changed, take a snapshot once it settles. */
    touch(): void {
        if (this.#restoring) {return}
        clearTimeout(this.#timeout)
        if (this.#held) {return}
        this.#timeout = setTimeout(() => this.commit(), History.Quiet)
    }

    /** While held (a drag or a workflow in progress), nothing takes a snapshot; letting go takes one. */
    hold(held: boolean): void {
        if (this.#held === held) {return}
        this.#held = false
        this.commit()
        this.#held = held
    }

    /** Takes the snapshot now, if anything changed. */
    commit(): void {
        if (this.#held) {return}
        clearTimeout(this.#timeout)
        this.#timeout = undefined
        const snapshot = this.capture()
        if (snapshot !== this.#steps[this.#index]) {this.#push(snapshot)}
    }

    undo(): boolean {
        this.commit()
        if (!this.canUndo) {return false}
        this.#apply(this.#steps[--this.#index])
        return true
    }

    redo(): boolean {
        this.commit()
        if (!this.canRedo) {return false}
        this.#apply(this.#steps[++this.#index])
        return true
    }

    /** The current step becomes what a capture gives now, for a change that is no step of its own */
    rebase(): void {
        clearTimeout(this.#timeout)
        this.#steps[this.#index] = this.capture()
    }

    #push(snapshot: string): void {
        this.#steps.splice(this.#index + 1)
        this.#steps.push(snapshot)
        if (this.#steps.length > History.Limit) {this.#steps.shift()}
        this.#index = this.#steps.length - 1
        this.pushed(this.#steps)
    }

    #apply(snapshot: string): void {
        this.#restoring = true
        try {
            this.restore(snapshot)
        } finally {
            this.#restoring = false
            clearTimeout(this.#timeout)
            // restoring renumbers keys, the step must match what a capture gives now, or redo would be lost
            this.#steps[this.#index] = this.capture()
        }
    }
}
