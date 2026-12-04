<div align="center">

# Chromatify

**Discover your musical aura.**

Chromatify turns the songs you play most on Spotify into color. It pulls the colors from their album covers, blends them into one aura with its own name, and makes an image you can post to your story.

[![Live site](https://img.shields.io/website?url=https%3A%2F%2Fchromatify.vercel.app&label=live&up_message=online)](https://chromatify.vercel.app)
[![License: PolyForm Strict 1.0.0](https://img.shields.io/badge/license-PolyForm%20Strict%201.0.0-8a4429)](LICENSE)

**Try it at: [chromatify.vercel.app](https://chromatify.vercel.app)**

<a href="https://chromatify.vercel.app"><img src="docs/preview.jpg" alt="Chromatify's connect page: 'Discover your musical aura.' in lime beside an example aura card named Chroma Refrain, with its three colors listed below" width="900" /></a>

</div>

## How to use it

1. Open [chromatify.vercel.app](https://chromatify.vercel.app) and select **Connect Spotify**.
2. Pick a time frame: the last month, the last six months, or all time.
3. Select **Generate my aura**.
4. Share it. Save the image, send it from your phone's share sheet, or copy a link. Anyone can open the link, with or without Spotify.

## What you get

- **Your aura**, with a name of its own. The same mix of songs always gets the same name.
- **Your top three colors**, each with a name and its hex code. Tap a color to copy it.
- **The top tracks behind it**, linked to Spotify.
- **A story-sized image** (1080 × 1920) ready for Instagram, TikTok or anywhere else.

## How your colors are chosen

Chromatify looks at the album cover of each of your top tracks and picks its most vivid color. Songs higher in your top tracks count for more. Those colors are blended into your aura, which is kept bright so it never turns muddy, and your three most distinct colors become your palette.

```mermaid
flowchart LR
  A[Spotify top 12 tracks] --> B[Album art]
  B -->|ColorThief palette| C[Most vibrant color per track]
  C -->|weight by rank| D[Color pool]
  D -->|circular hue mean,<br/>saturation & lightness clamps| E[Aura color]
  C -->|top 3 distinct| F[Palette]
  E & F --> G[Deterministic name]
  F -->|Color.pizza or local catalog| H[Swatch names]
  E & F & G & H --> I[Aura card · PNG · share link]
```

## Privacy

- **Chromatify doesn't collect your data.** There are no accounts, no database and no server. Everything runs in your browser and talks directly to Spotify.
- **You sign in on Spotify's own page.** Chromatify never sees your password, and it only asks to read your top tracks.
- **Your access stays on your device.** It expires after an hour, and **Disconnect** removes it straight away.
- **Share links hold only what's on your card:** the aura, its colors, up to five track titles and artists, your Spotify display name and the date.
- **Analytics are anonymous page counts,** with no cookies and no profiles.

You can remove Chromatify's access at any time from the [Apps page of your Spotify account](https://www.spotify.com/account/apps/).

## License

Chromatify's source is available under the [PolyForm Strict License 1.0.0](LICENSE): you may use it for noncommercial purposes, but not redistribute or modify it. See [`LICENSE`](LICENSE) for the fonts and color names it includes.

Chromatify is not affiliated with or endorsed by Spotify. Spotify and the Spotify logo are trademarks of Spotify AB.

<div align="center">
<sub>Enjoying it? <a href="https://ko-fi.com/arpatell">Buy me a coffee</a>.</sub>
</div>
