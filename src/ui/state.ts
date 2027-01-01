/** Marks a toggle or a choice in a group as on: the look (.on) and what assistive tech hears (aria-pressed) together */
export const setOn = (element: Element, on: boolean): void => {
    element.classList.toggle("on", on)
    element.setAttribute("aria-pressed", String(on))
}
