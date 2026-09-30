# FACET · Cybertruck wraps · Binghamton, NY

A static marketing site built to pull Cybertruck owners in from hours away.
Four files do all the work: `index.html`, `styles.css`, `app.js` and
`truck3d.js`, plus a vendored copy of three.js in `vendor/three/`. No build
step. Host it on GitHub Pages, Netlify, Cloudflare Pages, or any web server.

## What's on the page

- **3D scroll story.** The hero is a real-time 3D Cybertruck (three.js, WebGL)
  built to the truck's actual proportions: wedge nose with the light bar at
  crease height, hood level with the belt line, long raked windshield, glass
  roof, angular wheel cutouts with black liners and flares, lathe-built tires
  with aero covers. It sits in a sunset studio environment with soft shadows,
  a reflective floor and a bloom pass on the light bars (desktop only). Scrolling walks the camera through four beats
  (front three-quarter, side profile, low rear, top-down) while the
  specialist pitch plays as captions. Drag to orbit at any point.
- **Live wrap configurator** on the first beat. 15 looks (factory stainless,
  satin, matte, gloss, color-shift, metallic, chrome, stealth PPF) drive
  physically based materials: gloss gets a clearcoat, color-shift film uses
  thin-film iridescence, chrome is a true mirror. The whole page's accent
  color adopts the chosen wrap. Every look has a shareable URL
  (`?look=gloss-hot-rod-red&flares=black`) and "Lock in this look" carries
  the choice into the quote form.
- **No-WebGL fallback.** If WebGL is unavailable the canvas is replaced by
  `assets/hero-fallback.jpg`, a render of the 3D scene.
- **Drive-time map.** Binghamton at the center, 17 cities placed on 1/2/3-hour
  rings. Click a city for the route, the time, and a travel plan.
- Why-a-specialist, four-day process, pricing tiers, FAQ, quote form,
  LocalBusiness structured data listing every served city.

## Before you go live (edit checklist)

Search the files for each item. Everything below is a placeholder.

| Placeholder | Where | Replace with |
| --- | --- | --- |
| `FACET` | `index.html`, `assets/og.html`, `app.js` (share text), `README.md` | Your business name |
| `(607) 555-0100` / `+16075550100` | `index.html` (nav, hero, quote, footer, JSON-LD), `assets/og.html` | Your real number (sms: and tel: links) |
| `hello@example.com` | `index.html` (footer, JSON-LD), `app.js` (form fallback) | Your email |
| `https://example.com/` | `index.html` (canonical, og:image, JSON-LD), `robots.txt`, `sitemap.xml` | Your live URL |
| `STREET ADDRESS`, `13901`, hours | `index.html` footer and JSON-LD | Your address and real hours |
| `YOUR_FORM_ID` | `index.html` form `action` | A Formspree (or similar) endpoint. Until then the form opens a pre-filled email |
| `from $5,400` / `$6,900` / `$900` | `index.html` pricing | Your actual starting prices |
| Instagram / TikTok / YouTube `href="#"` | `index.html` footer | Your profile links |
| Film brands "3M · Avery · KPMF · XPEL" | `index.html` hero facts | The lines you actually install |

Also true of the copy: the drive section makes promises (rides arranged, return
delivery, Saturday drop-off, video reveal, 12-month check-in). Keep the ones you
will honor, delete the rest.

## Swapping in a licensed 3D model

The truck is built in code (`truck3d.js`, the `ST` station table) so the site
ships with nothing you need a license for. If you buy or commission a detailed
Cybertruck `.glb`, set `TRUCK_MODEL_URL` at the top of `truck3d.js` to its
path. Meshes whose material is named `body` take the configurator's wrap
material. Keep it under ~5 MB and Draco-free (the loader is vendored without
the Draco decoder).

## Adding real photos

The site ships with vector art so it looks finished without photos. Real trucks
convert better. The natural spots:

1. A gallery section between "Why us" and "The drive" (a simple grid of
   `<figure>` elements works with the existing styles).
2. Replace `assets/og.png` with a photo of your best truck, 1200×630.
3. A before/after on the pricing "Stealth PPF" card.

## Regenerating the social preview image

`assets/og.html` is a 1200×630 page that layers the headline over
`assets/hero-fallback.jpg`. Screenshot it with any headless browser, e.g.
Playwright:

```
npx playwright screenshot --viewport-size=1200,630 assets/og.html assets/og.png
```

To refresh `hero-fallback.jpg` itself, screenshot the `#truckCanvas` element
of `index.html` at 1600×900 with the page UI hidden.

## Renaming the repo

This repo was `uncooker`, a retired duplicate of another site. Its old README is
in `archive/`. To rename: GitHub → Settings → General → Repository name.
GitHub redirects the old URL automatically. If you serve it from GitHub Pages
the site URL changes with the name.
