import {Lifecycle} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Studio} from "@/studio"
import {BrandKit} from "@/brand"
import {Fonts, FontTypes} from "@/fonts"
import {TextFonts} from "@/text"

/** Your brand, set once: every workflow uses this logo, colours, font and store link */
export const BrandSection = ({lifecycle, studio}: { lifecycle: Lifecycle, studio: Studio }) => {
    const text = (label: string, field: "company" | "website", placeholder: string) => {
        const input: HTMLInputElement = (
            <input type="text" placeholder={placeholder} maxLength={field === "website" ? 120 : 60}
                   onchange={() => BrandKit.set({[field]: input.value.trim()})}/>
        )
        return {element: <label className="field"><span>{label}</span>{input}</label> as HTMLElement, update: () => input.value = BrandKit.get()[field]}
    }
    const color = (label: string, field: "color" | "textColor") => {
        const input: HTMLInputElement = <input type="color" aria-label={label} onchange={() => BrandKit.set({[field]: input.value})}/>
        return {element: <label className="field"><span>{label}</span>{input}</label> as HTMLElement, update: () => input.value = BrandKit.get()[field]}
    }
    const company = text("Company", "company", "Your company")
    const website = text("Store link", "website", "yourcompany.com/plugin")
    const accent = color("Accent", "color")
    const ink = color("Text", "textColor")
    const fontFile: HTMLInputElement = <input type="file" accept={FontTypes} onchange={async () => {
        const file = fontFile.files?.[0]
        fontFile.value = ""
        if (file === undefined) {return}
        try {BrandKit.set({font: await Fonts.add(file)})} catch (_) {studio.showMessage("That font could not be loaded.")}
    }}/>
    const font: HTMLSelectElement = (
        <select aria-label="Font" onchange={() => {
            if (font.value === "__load") {
                font.value = BrandKit.get().font
                fontFile.click()
                return
            }
            BrandKit.set({font: font.value})
        }}/>
    )
    const fillFonts = () => {
        const own = Fonts.list()
        font.replaceChildren(
            <optgroup label="Built in">{TextFonts.map(name => <option value={name}>{name}</option>)}</optgroup>,
            ...(own.length > 0 ? [<optgroup label="Your fonts">{own.map(name => <option value={name}>{name}</option>)}</optgroup>] : []),
            <option value="__load">Load font…</option>
        )
        font.value = BrandKit.get().font
    }
    const logoFile: HTMLInputElement = <input type="file" accept="image/png,image/svg+xml,image/webp" onchange={async () => {
        const file = logoFile.files?.[0]
        logoFile.value = ""
        if (file !== undefined) {await BrandKit.setLogo(file)}
    }}/>
    fontFile.hidden = true
    logoFile.hidden = true
    const logoState: HTMLElement = <span className="brand-logo-state"/>
    const removeLogo: HTMLButtonElement = <button className="quiet" onclick={() => BrandKit.removeLogo()}>Remove</button>
    const update = () => {
        ;[company, website, accent, ink].forEach(control => control.update())
        fillFonts()
        const has = BrandKit.get().hasLogo
        logoState.textContent = has ? "Logo saved" : "No logo yet. A PNG with a transparent background works best"
        removeLogo.hidden = !has
    }
    lifecycle.ownAll(BrandKit.subscribe(update), Fonts.subscribe(fillFonts))
    update()
    return (
        <section className="brand-kit">
            <div className="brand-logo">
                <button onclick={() => logoFile.click()}>Choose logo</button>
                {removeLogo}
                {logoFile}
            </div>
            {logoState}
            {company.element}
            {website.element}
            <label className="field"><span>Font</span>{font}{fontFile}</label>
            <div className="pair">{accent.element}{ink.element}</div>
            <p className="hint">Saved in this browser. Workflows put the logo, font, colours and store link on every end card.</p>
        </section>
    )
}
