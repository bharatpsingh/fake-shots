import {createElement} from "@opendaw/lib-jsx"

type Link = readonly [name: string, url: string, note: string]

/** Where to find music, sounds, fonts, pictures and icons that are free to use, grouped by what you need while editing */
const Groups: ReadonlyArray<readonly [string, ReadonlyArray<Link>]> = [
    ["Music", [
        ["Pixabay Music", "https://pixabay.com/music/", "No credit needed"],
        ["YouTube Audio Library", "https://www.youtube.com/audiolibrary", "Some tracks ask for credit"],
        ["Free Music Archive", "https://freemusicarchive.org/", "Check each track's licence"],
        ["Mixkit Music", "https://mixkit.co/free-stock-music/", "No credit needed"],
        ["Uppbeat", "https://uppbeat.io/", "Free plan asks for credit"]
    ]],
    ["Sound effects", [
        ["Freesound", "https://freesound.org/", "Check each sound's licence"],
        ["Pixabay Sound Effects", "https://pixabay.com/sound-effects/", "No credit needed"],
        ["Mixkit Sound Effects", "https://mixkit.co/free-sound-effects/", "No credit needed"],
        ["Sonniss GDC bundles", "https://sonniss.com/gameaudiogdc", "Royalty-free packs"]
    ]],
    ["Fonts", [
        ["Google Fonts", "https://fonts.google.com/", "Open licences"],
        ["Fontshare", "https://www.fontshare.com/", "Free for commercial use"],
        ["Velvetyne", "https://velvetyne.fr/", "Open-source display fonts"],
        ["The League of Moveable Type", "https://www.theleagueofmoveabletype.com/", "Open-source fonts"]
    ]],
    ["Backgrounds and textures", [
        ["Unsplash", "https://unsplash.com/", "Photos, no credit needed"],
        ["Pexels", "https://www.pexels.com/", "Photos and videos"],
        ["Poly Haven", "https://polyhaven.com/", "Textures and HDRIs, CC0"],
        ["ambientCG", "https://ambientcg.com/", "Textures, CC0"]
    ]],
    ["Video and overlays", [
        ["Pexels Videos", "https://www.pexels.com/videos/", "Stock footage"],
        ["Mixkit Video", "https://mixkit.co/free-stock-video/", "Stock footage"],
        ["Coverr", "https://coverr.co/", "Stock footage"]
    ]],
    ["Icons", [
        ["Lucide", "https://lucide.dev/", "ISC licence"],
        ["Phosphor", "https://phosphoricons.com/", "MIT licence"],
        ["Tabler Icons", "https://tabler.io/icons", "MIT licence"]
    ]]
]

export const ResourcesSection = () => (
    <section className="resources">
        <p className="hint">Free to use, but every site has its own licence. Check it before a commercial release; some ask you to credit the author.</p>
        {Groups.map(([title, links]) => (
            <div className="resource-group">
                <h3 className="sub">{title}</h3>
                {links.map(([name, url, note]) => (
                    <a className="resource-link" href={url} target="_blank" rel="noopener noreferrer">
                        <strong>{name}</strong><span>{note}</span>
                    </a>
                ))}
            </div>
        ))}
    </section>
) as HTMLElement
