# Design System

## Single Source of Truth

`design/tokens.json` defines the 16-color palette, display font (`Silkscreen` / `Pixelify Sans`), body font (`VT323`), and grid spacing. Running `npm run build` inside `design/` invokes Style Dictionary to generate:

- `design/generated/tokens.css` (consumed by `web/`)
- `design/generated/Color.kt` (consumed by `android/`)

## 16-Color Palette

| Token | Hex | Role |
| --- | --- | --- |
| `sand` | `#F2D7A0` | Primary desert backdrop |
| `sand-dark` | `#D9B675` | Dune shadow |
| `sand-light` | `#FAF0D4` | Highlighted panels |
| `terracotta` | `#C8603A` | Pot body and warnings |
| `terracotta-dark` | `#994224` | Pot shadow |
| `cactus-green` | `#3E8E41` | Primary cactus fill |
| `cactus-light` | `#6BC25F` | Cactus rib highlight |
| `dark-green` | `#1F4D2B` | Deep rib shading |
| `dusk` | `#2B2D5E` | Evening sky and secondary controls |
| `dusk-deep` | `#181A3B` | Night sky |
| `phone-glow` | `#6EE7F9` | Screen glare and sweat drops |
| `warning-pink` | `#FF4F8B` | Critical aura damage |
| `ink` | `#161616` | 2px borders and sprite outlines |
| `cream` | `#FFF8E7` | Receipt paper and card fill |
| `stone` | `#8C7A6B` | Secondary labels |
| `gold` | `#F4C430` | Achievement badges and sun |

## Sprite Pipeline

`design/generate-sprites.mjs` draws pixel grids using `pngjs` and exports PNG sprite sheets with JSON frame maps to `design/sheets/`:

- `cactus.png` (`128x128`): 4 moods (`locked_in`, `mid`, `cooked`, `terminally_online`) across 4 animation frames (`32x32` each).
- `accessories.png` (`128x32`): unlockable overlays (`cowboy_hat`, `earbuds`, `flower_crown`, `tumbler_pot`).
- `owl.png` (`64x16`): 4-frame `16x16` nocturnal owl active between `02:00` and `05:00`.
- `backgrounds.png` (`160x384`): Bayer 4x4 ordered-dithered `morning`, `day`, `dusk`, and `night` desert scenes.

Web renders all sheets with `image-rendering: pixelated` at integer scales. Android renders them on Compose `Canvas` with `FilterQuality.None`.
