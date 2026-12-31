import {Values} from "@/params"

/**
 * GUIMESH looks: camera, lens, light and grade in one click. Each was tuned on real plugin UIs
 * so it holds up on any screenshot. Applying one keeps your framing (position and focus point),
 * the background colour and "Always fill the frame".
 */
export type Look = Readonly<{ id: string, name: string, tag: string, values: Partial<Values> }>

export const Looks: ReadonlyArray<Look> = [
    {
        id: "hero", name: "Hero", tag: "Clean product shot, the safe first pick",
        values: {
            yaw: -26, pitch: -22, roll: 7, zoom: 1.6, fov: 28,
            ap: 0.1, range: 0.08, spot: 0.4, boost: 1.1, ca: 0.25,
            lx: 0.2, ly: 0.12, lsize: 0.7, lpow: 1.6, amb: 0.4, warm: 0.2, sheen: 0.1,
            expo: 1.2, bloom: 0.3, vig: 0.35, grain: 0.12,
            con: 1.08, sat: 1.05, vib: 0.1, shd: -0.05, hil: -0.1, shp: 0.2
        }
    },
    {
        id: "macro", name: "Macro knob", tag: "Extreme close-up, razor focus, creamy bokeh",
        values: {
            yaw: -38, pitch: -34, roll: 12, zoom: 4.2, fov: 18,
            ap: 0.3, range: 0.022, spot: 0.9, boost: 2.2, ca: 0.5,
            lx: 0.15, ly: 0.1, lsize: 0.45, lpow: 1.9, amb: 0.28, warm: 0.3, sheen: 0.12,
            expo: 1.25, bloom: 0.5, vig: 0.55, grain: 0.18,
            con: 1.12, sat: 1.1, vib: 0.15, hal: 0.25
        }
    },
    {
        id: "studio", name: "Studio flat", tag: "Near frontal and crisp, for feature pages",
        values: {
            yaw: -14, pitch: -10, roll: 2, zoom: 1.2, fov: 24,
            ap: 0.03, range: 0.2, spot: 0.2, boost: 0.6, ca: 0.1,
            lx: 0.35, ly: 0.05, lsize: 1.4, lpow: 1.1, amb: 0.65, warm: 0.1, sheen: 0.06,
            expo: 1.2, bloom: 0.18, vig: 0.2, grain: 0.05,
            con: 1.04, shp: 0.35
        }
    },
    {
        id: "neon", name: "Night neon", tag: "Dark room, cool air, every LED glows",
        values: {
            yaw: -30, pitch: -26, roll: 10, zoom: 2.1, fov: 30,
            ap: 0.18, range: 0.05, spot: 0.55, boost: 3.2, ca: 0.45,
            lx: 0.7, ly: 0.2, lsize: 0.65, lpow: 2.6, amb: 0.22, warm: -0.6, sheen: 0.25,
            expo: 1.4, bloom: 1, vig: 0.65, grain: 0.22,
            con: 1.2, sat: 1.3, vib: 0.25, temp: -0.35, tint: 0.08, shd: -0.2, hil: 0.15, hal: 0.5
        }
    },
    {
        id: "golden", name: "Golden hour", tag: "Low warm side light, soft and inviting",
        values: {
            yaw: -32, pitch: -20, roll: 9, zoom: 1.8, fov: 30,
            ap: 0.13, range: 0.06, spot: 0.35, boost: 1.6, ca: 0.3,
            lx: 0.02, ly: 0.12, lsize: 1.1, lpow: 1.9, amb: 0.3, warm: 0.85, sheen: 0.15,
            expo: 1.25, bloom: 0.55, vig: 0.45, grain: 0.18,
            con: 1.02, sat: 1.12, temp: 0.6, tint: 0.06, shd: 0.06, hil: -0.12, fade: 0.08, hal: 0.4
        }
    },
    {
        id: "film", name: "Analog film", tag: "Halation, lifted blacks, honest grain",
        values: {
            yaw: -24, pitch: -28, roll: 6, zoom: 1.9, fov: 34,
            ap: 0.15, range: 0.06, spot: 0.4, boost: 1.4, ca: 0.6,
            lx: 0.3, ly: 0.2, lsize: 0.7, lpow: 1.5, amb: 0.35, warm: 0.3, sheen: 0.08,
            expo: 1.2, bloom: 0.4, vig: 0.55, grain: 0.6,
            con: 1.1, sat: 0.85, temp: 0.12, tint: 0.04, fade: 0.22, hal: 0.55, dist: 0.06
        }
    },
    {
        id: "catalog", name: "Hardware catalog", tag: "High key and airy, like a product brochure",
        values: {
            yaw: -20, pitch: -24, roll: 4, zoom: 1.45, fov: 26,
            ap: 0.06, range: 0.1, spot: 0.3, boost: 0.6, ca: 0.12,
            lx: 0.4, ly: -0.05, lsize: 1.6, lpow: 1, amb: 0.95, warm: 0.05, sheen: 0.05,
            expo: 1.55, bloom: 0.15, vig: 0.1, grain: 0.04,
            con: 1.02, sat: 0.92, shd: 0.25, hil: -0.25, shp: 0.25
        }
    },
    {
        id: "low", name: "Low angle drama", tag: "Looking up at it, hard light, deep shadows",
        values: {
            yaw: 26, pitch: 30, roll: -9, zoom: 1.9, fov: 42,
            ap: 0.08, range: 0.14, spot: 0.25, boost: 2, ca: 0.4,
            lx: 0.65, ly: 0.35, lsize: 0.55, lpow: 2.6, amb: 0.24, warm: 0.15, sheen: 0.2,
            expo: 1.3, bloom: 0.45, vig: 0.7, grain: 0.2,
            con: 1.25, sat: 1.05, shd: -0.25, hil: 0.08
        }
    },
    {
        id: "overhead", name: "Overhead sweep", tag: "Steep top-down tilt, a band of focus",
        values: {
            yaw: -6, pitch: -55, roll: 3, zoom: 2.1, fov: 34,
            ap: 0.22, range: 0.05, spot: 0.1, boost: 1.6, ca: 0.35,
            lx: 0.5, ly: -0.1, lsize: 0.8, lpow: 1.7, amb: 0.3, warm: 0.2, sheen: 0.1,
            expo: 1.25, bloom: 0.4, vig: 0.5, grain: 0.15,
            con: 1.1, sat: 1.05
        }
    },
    {
        id: "pixels", name: "Pixel peeper", tag: "So close the screen's RGB grid shows",
        values: {
            yaw: -30, pitch: -28, roll: 8, zoom: 5.6, fov: 18,
            ap: 0.2, range: 0.03, spot: 0.85, boost: 2, ca: 0.4,
            lx: 0.3, ly: 0.2, lsize: 0.6, lpow: 1.4, amb: 0.4, warm: 0.1, sheen: 0.18,
            expo: 1.3, bloom: 0.55, vig: 0.5, grain: 0.12,
            con: 1.1, sat: 1.15, pix: 1, hal: 0.2, shp: 0.15
        }
    },
    {
        id: "tiltshift", name: "Tilt-shift mini", tag: "Toy-like miniature, a thin sharp band",
        values: {
            yaw: -12, pitch: -46, roll: 2, zoom: 1.6, fov: 40,
            ap: 0.45, range: 0.035, spot: 0, boost: 1.3, ca: 0.2,
            lx: 0.35, ly: 0.1, lsize: 1, lpow: 1.5, amb: 0.45, warm: 0.2, sheen: 0.06,
            expo: 1.3, bloom: 0.3, vig: 0.4, grain: 0.1,
            con: 1.15, sat: 1.35, vib: 0.2
        }
    },
    {
        id: "mono", name: "Monochrome", tag: "Black and white, contrast and grain",
        values: {
            yaw: -28, pitch: -24, roll: 9, zoom: 1.9, fov: 30,
            ap: 0.14, range: 0.06, spot: 0.4, boost: 1.4, ca: 0,
            lx: 0.2, ly: 0.15, lsize: 0.55, lpow: 1.9, amb: 0.25, warm: 0, sheen: 0.12,
            expo: 1.2, bloom: 0.25, vig: 0.6, grain: 0.45,
            con: 1.35, sat: 0, shd: -0.15, hil: 0.1
        }
    },
    {
        id: "teal", name: "Teal and orange", tag: "Blockbuster grade, warm light, cool shadows",
        values: {
            yaw: -34, pitch: -24, roll: 10, zoom: 2, fov: 30,
            ap: 0.15, range: 0.055, spot: 0.45, boost: 1.8, ca: 0.35,
            lx: 0.15, ly: 0.15, lsize: 0.7, lpow: 2.1, amb: 0.25, warm: 1, sheen: 0.12,
            expo: 1.2, bloom: 0.45, vig: 0.55, grain: 0.18,
            con: 1.2, sat: 1.3, vib: 0.2, temp: -0.45, tint: -0.1, shd: -0.12, hil: 0.1, hal: 0.25
        }
    },
    {
        id: "dream", name: "Dream bokeh", tag: "Wide open, glowing out-of-focus lights",
        values: {
            yaw: -30, pitch: -30, roll: 12, zoom: 2.4, fov: 26,
            ap: 0.5, range: 0.04, spot: 0.75, boost: 3.6, ca: 0.5,
            lx: 0.25, ly: 0.2, lsize: 0.6, lpow: 1.6, amb: 0.3, warm: 0.35, sheen: 0.15,
            expo: 1.35, bloom: 0.85, vig: 0.5, grain: 0.15,
            con: 1.05, sat: 1.1, fade: 0.08, hal: 0.3
        }
    }
]
