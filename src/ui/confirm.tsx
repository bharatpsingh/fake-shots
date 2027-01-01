import {createElement} from "@opendaw/lib-jsx"

/**
 * Asks before something that can't be taken back, with buttons that say what they do.
 * Resolves true when the action button is pressed; Esc, Cancel or a click outside resolve false.
 */
export const confirmAction = ({title, text, action, danger = false}: {
    title: string, text: string, action: string, danger?: boolean
}): Promise<boolean> => new Promise(resolve => {
    const finish = (result: boolean) => {
        dialog.close()
        dialog.remove()
        resolve(result)
    }
    const confirm: HTMLButtonElement = <button className={danger ? "danger" : "cta"} onclick={() => finish(true)}>{action}</button>
    const dialog: HTMLDialogElement = (
        <dialog className="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-text">
            <h2 id="confirm-title">{title}</h2>
            <p id="confirm-text">{text}</p>
            <footer>
                <button onclick={() => finish(false)}>Cancel</button>
                {confirm}
            </footer>
        </dialog>
    )
    dialog.addEventListener("cancel", event => {
        event.preventDefault()
        finish(false)
    })
    dialog.addEventListener("click", event => {if (event.target === dialog) {finish(false)}})
    document.body.append(dialog)
    dialog.showModal()
    // the safe choice has the focus, so Enter never deletes by accident
    ;(dialog.querySelector("footer button") as HTMLButtonElement).focus()
})
