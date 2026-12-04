<div align="center">

# Chromatify

**Discover your musical aura.**

Chromatify reads your Spotify top tracks, pulls the colors out of their album art, and blends them into a single *aura*: a named color, a three-swatch palette, and a story-sized image you can share.

[![CI](https://github.com/arpatell/Chromatify/actions/workflows/ci.yml/badge.svg)](https://github.com/arpatell/Chromatify/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/website?url=https%3A%2F%2Fchromatify.vercel.app&label=live&up_message=online)](https://chromatify.vercel.app)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)
[![License: PolyForm Strict 1.0.0](https://img.shields.io/badge/license-PolyForm%20Strict%201.0.0-8a4429)](LICENSE)

**Try it at: [chromatify.vercel.app](https://chromatify.vercel.app)**

<a href="https://chromatify.vercel.app"><img src="docs/preview.jpg" alt="Chromatify's connect page: 'Discover your musical aura.' in lime beside an example aura card named Chroma Refrain, with its three colors listed below" width="900" /></a>

</div>

## Features

- **One aura per listening window.** Generate for the last month, the last six months, or all time.
- **Named colors.** Each aura gets a stable two-word title (for example, *Velvet Echo*). Every swatch is named by [Color.pizza](https://color.pizza), with an offline catalog as a fallback.
- **Share anywhere.** Export a 1080 × 1920 PNG for stories, use the native share sheet, or copy a link. Anyone can open the link without a Spotify account.
- **Shared links keep the creator.** Re-shared links still carry the original owner's display name and creation date, and track artwork loads from Spotify's public oEmbed endpoint.
- **Built for phones.** Works by touch and keyboard, and honours reduced-motion: the animated color fields hold still, and slow down on low-power devices.
- **Private by design.** Uses PKCE OAuth with no client secret and requests only the `user-top-read` scope. Analytics never see query strings, and Color.pizza only ever receives hex values.

## How it works

```mermaid
flowchart LR
  A[Spotify top 12 tracks] --> B[Album art]
  B -->|ColorThief palette| C[Most vibrant color per track]
  C -->|weight by rank or plays| D[Color pool]
  D -->|circular hue mean,<br/>saturation & lightness clamps| E[Aura color]
  C -->|top 3 distinct| F[Palette]
  E & F --> G[Deterministic name]
  F -->|Color.pizza or local catalog| H[Swatch names]
  E & F & G & H --> I[Aura card · PNG · share link]
```

1. **Extract.** For each top track, [`colorService.extractColor`](src/services/colorService.ts) samples a 10-color palette from the cover art. It drops washed-out, near-black and near-white candidates and keeps the most vibrant color left.
2. **Weight.** [`auraService`](src/services/auraService.ts) repeats each color in proportion to the song's chart rank, or to its play count when listening history is available. Songs you return to pull the blend harder.
3. **Blend.** [`calculateAuraColor`](src/services/colorService.ts) averages hue on the color wheel (as vectors, so red and magenta don't average to green). It then clamps saturation to 58–95% and lightness to 42–69%, so the result is never muddy.
4. **Name.** [`getAuraName`](src/services/auraNaming.ts) hashes the colors and track IDs with FNV-1a to choose a title. It picks from a vocabulary matched to the hue family. The same mix always gets the same name.
5. **Share.** [`utils/sharing`](src/utils/sharing.ts) encodes the aura into a URL and validates it again on the way back in, so untrusted links can never become CSS or arbitrary image URLs.

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 18, MUI 7 (dialogs, snackbar, theme), hand-written CSS with custom properties, a WebGL shader for the animated color fields |
| Language | TypeScript (strict) |
| Data | Spotify Web API (PKCE), Spotify oEmbed, Color.pizza |
| Imaging | ColorThief for extraction, html2canvas for PNG export |
| Build | Create React App 5; a prebuild step generates crawlable SEO pages, `robots.txt` and the sitemap |
| Quality | Jest + Testing Library, ESLint, `tsc`, GitHub Actions |
| Hosting | Vercel, with Vercel Analytics (URLs sanitized) |

## Project structure

```text
src/
├── App.tsx                 # Shell: auth/shared-link routing, header, backdrop, support and privacy dialogs
├── components/             # Login, Dashboard, AuraSleeve (card, palette, export card), SharePanel…
├── services/
│   ├── spotifyService.ts   # Top tracks, recently-played paging, per-track colors
│   ├── colorService.ts     # Vibrancy scoring, aura blending, hex helpers
│   ├── auraService.ts      # Orchestrates the pipeline into an AuraResult
│   ├── auraNaming.ts       # Deterministic aura titles
│   ├── thermal.ts          # WebGL thermal color fields, contrast helpers
│   ├── colorNamesService.ts# Color.pizza lookup + CIELAB nearest-name fallback
│   ├── profileService.ts   # Public display name only
│   └── sharedTrackService.ts # Artwork for shared links via oEmbed
├── hooks/                  # useSpotifyAuth (PKCE exchange)
├── config/                 # Spotify client + redirect, site origin, support links
├── utils/                  # Share-link encode/decode, analytics sanitizer
├── types/                  # Shared domain types (RGB, Track, AuraResult…)
└── data/                   # Vetted abstract color-name catalog (MIT, see COLOR_NAMES.md)
scripts/
├── generate-seo-assets.js  # Prebuild: index/about HTML, metadata, sitemap, robots
└── seo/                    # Templates and metadata, with node:test coverage
```

Design and product decisions are documented in [`DESIGN.md`](DESIGN.md), [`PRODUCT.md`](PRODUCT.md) and [`docs/seo-notes.md`](docs/seo-notes.md).

## Running locally

**Requirements:** Node 24 (see [`.nvmrc`](.nvmrc)) and npm.

```bash
npm ci
npm start
```

Then open **http://127.0.0.1:3000**, not `localhost`. Spotify no longer accepts `localhost` redirect URIs, so the app sends loopback visitors to `http://127.0.0.1:<port>/callback`.

To sign in locally, the Spotify app whose client ID is in [`src/config/spotify.ts`](src/config/spotify.ts) needs two things:

- `http://127.0.0.1:3000/callback` registered as a redirect URI.
- Your Spotify account allowlisted, if the app is in development mode.

Shared aura links (`/?aura=…`) work without signing in.

### Environment variables

All are optional.

| Variable | Used for | Default |
| --- | --- | --- |
| `REACT_APP_SITE_URL` | Canonical origin for metadata and the export card footer | `https://chromatify.vercel.app` |
| `REACT_APP_SPOTIFY_REDIRECT_URI` | Override the OAuth redirect | Loopback in dev, production URL otherwise |
| `GOOGLE_SITE_VERIFICATION` | Search Console meta tag | none |

### Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server with hot reload |
| `npm test` | Jest in watch mode |
| `npm run check` | Everything CI runs: typecheck, lint, tests with coverage, SEO tests |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run build` | Generate SEO assets, then a production build in `build/` |

## Testing

The suite has 82 Jest tests plus 4 `node:test` tests. They run on every push and pull request. Coverage includes:

- **Auth:** the PKCE challenge matches the verifier, only the approved scope is requested, the token exchange never sends a client secret, and expired tokens are discarded.
- **Spotify paging:** listen counts stay inside the time range, the cursor advances, paging stops at the range boundary, and a 401 signs you out.
- **Color pipeline:** vibrant output for mixed and neutral-heavy palettes, rank and play-count weighting, deterministic names, and Color.pizza batching, caching and offline fallback.
- **Sharing:** links round-trip, invalid colors are rejected, older link formats still load, and account identifiers never leak.
- **UI:** login, shared, signed-in and expired-token routing, the privacy dialog, readable text contrast on every sleeve, and reduced-motion handling.

## Privacy

Chromatify runs entirely in the browser and has no backend. The Spotify access token stays in `localStorage` on your device. A share link contains only the aura colors, names, up to five track titles and artists with their public Spotify IDs, and (if you have one) your public display name. Analytics events have their query strings and fragments removed before they are sent.

## License

Source-available under the [PolyForm Strict License 1.0.0](LICENSE). You may use it for noncommercial purposes; distribution and derivative works are not permitted. Bundled fonts (SIL OFL 1.1) and the color-name catalog (MIT) keep their own licenses, as noted in [`LICENSE`](LICENSE).

Chromatify is not affiliated with or endorsed by Spotify. Spotify and the Spotify logo are trademarks of Spotify AB.

<div align="center">
<sub>Enjoying it? <a href="https://ko-fi.com/arpatell">Buy me a coffee</a>.</sub>
</div>
