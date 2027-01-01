import {Notifier, Subscription} from "@opendaw/lib-std"
import {MediaStore} from "@/storage"

const StorageKey = "shotmeshBrand"

/** Your brand, saved once in this browser and used by every workflow: logo, colours, font and where to buy */
export type Brand = {
    company: string
    website: string
    color: string
    textColor: string
    font: string
    hasLogo: boolean
}
const Empty: Brand = {company: "", website: "", color: "#ececec", textColor: "#ffffff", font: "Geist", hasLogo: false}

export namespace BrandKit {
    const changes = new Notifier<Readonly<Brand>>()
    let brand: Brand = {...Empty}
    try {
        const saved = JSON.parse(localStorage.getItem(StorageKey) ?? "{}")
        const text = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : ""
        const color = (value: unknown, fallback: string) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback
        brand = {
            company: text(saved.company, 60), website: text(saved.website, 120),
            color: color(saved.color, Empty.color), textColor: color(saved.textColor, Empty.textColor),
            font: text(saved.font, 60) || Empty.font, hasLogo: saved.hasLogo === true
        }
    } catch (_) {/* optional */}

    const save = () => {
        try {localStorage.setItem(StorageKey, JSON.stringify(brand))} catch (_) {/* optional */}
        changes.notify(brand)
    }

    export const get = (): Readonly<Brand> => brand
    export const set = (change: Partial<Brand>): void => {
        brand = {...brand, ...change}
        save()
    }
    export const subscribe = (observer: (brand: Readonly<Brand>) => void): Subscription => changes.subscribe(observer)

    export const setLogo = async (file: File): Promise<void> => {
        await MediaStore.save("brand-logo", {blob: file, name: file.name})
        set({hasLogo: true})
    }
    export const removeLogo = async (): Promise<void> => {
        await MediaStore.remove("brand-logo")
        set({hasLogo: false})
    }
    export const logo = async (): Promise<{ blob: Blob, name: string } | null> =>
        brand.hasLogo ? await MediaStore.load("brand-logo") : null
}
