# axelvh.dev

Personal site for Axel VandenHeuvel, a Computer Science student at the University of Colorado Boulder.
Live at https://axelvh.dev.

This file describes the site as it actually is.
Read it before changing anything, and update it when the structure changes.

## Design

The site is deliberately minimal and a little playful: monospace type, ASCII art, and very few words.
It is not a conventional portfolio with a hero, skills grid, or contact form, and should not drift toward one.

- **Home** is a cream (`#f2ebe0`) screen with the name in ASCII letters and an animated ASCII black hole in the middle.
Clicking or pressing Enter on the black hole enters the site.
A faint moon in the top-right corner is a hidden dark mode: night background, white text, a blue glow and twinkling white kaomoji stars, never more than three symbols side by side (`src/lib/starField.js`), remembered in the browser by `src/lib/homeTheme.js`.
- **Inner pages** are night (`#050914`) with light monospace text.
The categories page has an animated three.js `ColorBends` shader behind it, with the category names in large plain monospace text.
Hovering a category brightens the shader and bends it toward the cursor.
- **Space** (`/posts/space`) is a self-updating digest: today's NASA picture, the next few launches with live countdowns, and space news headlines grouped by day, each linking out.
Headlines and links only, never article text.
News older than a week drops off, both when the feed is built and on the page itself.
- **Posts** (`/posts/posts`) are written in Markdown and rendered with the same night monospace look; code blocks are highlighted at build time.
- **Europe 2026** is the exception: a bespoke aged-paper map cutscene with its own fonts (Cinzel, IM Fell English SC, Special Elite), loaded only on that page.
- Keep it fast on mobile, keep tap targets comfortable, and avoid low-contrast or tiny text.

## Stack

- React 19 + Vite 7, Tailwind CSS 3.
- `three` for the ColorBends shader only.
- No router library: `src/lib/router.js` is a tiny History API router.
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`, and every 3 hours on a schedule so the space feed stays fresh.
The custom domain comes from `public/CNAME`.

## Routes

All routes are defined in `src/lib/routes.js`, which has no React imports so the build script can use it too.

| Path | Page |
| --- | --- |
| `/` | Home |
| `/about`, `/resume`, `/contact` | Home with that panel open |
| `/posts` | Categories (`posts`, `travel`, `space`) |
| `/posts/:category` | List of posts, newest first, or the category's own page (`space`) |
| `/posts/:category/:slug` | A single post |
| `/admin/` | The posts editor (Sveltia CMS); a static page in `public/admin/`, not a React route |
| anything else | Not-found page |

Use the `Link` component (`src/components/Link.jsx`) for internal links and `navigate()` for programmatic navigation.
Never use `window.location` for internal navigation.

`npm run build` runs `scripts/prerender-routes.mjs` afterwards, which writes an `index.html` (with the right `<title>`) for every known route into `dist/`.
That is what makes deep links return 200 on GitHub Pages.
Unknown paths fall through to `404.html`, which boots the same app and shows the not-found page.
Because routes are nested, Vite's `base` must stay `'/'`.

## Layout

```
src/
  App.jsx              route switch, page title, <html> background
  lib/router.js        usePath() + navigate()
  lib/routes.js        route table, slugs, allPaths() for prerendering
  lib/dates.js         MM/DD/YY post date parsing and sorting
  lib/postBodies.js    cache for Markdown post bodies, preloaded on hover in the post list
  lib/pageLoaders.js   preloadable lazy pages (categories, space) that render without a Suspense flash
  lib/spaceFeed.js     space feed shape, parsing, merging and display helpers (Node and browser)
  lib/loadSpaceFeed.js cached fetch of /space-feed.json
  lib/homeTheme.js     the home page's hidden dark mode (index.html reads the same key to avoid a flash)
  lib/starField.js     seeded layout of the dark mode stars
  lib/usePrefersReducedMotion.js   shared reduced-motion hook
  pages/               one component per route
  components/          Link, AsciiBlackHole, Stars, ColorBends, europe/ (cutscene parts)
  data/generated/      built from content/posts by build-posts.mjs, not committed
  data/travel.js       travel posts
  data/europe2026.js   Europe cutscene content: places, blurbs, photos, itinerary
  data/europeMedia.js  which travel footage plays on which leg, and its opacity curves
  data/europeMap.js    generated map geometry - do not edit by hand
  lib/europe*.js, projection.js, landmass.js   cutscene camera and geometry
  **/*.test.js         node:test unit tests for the cutscene, space feed and star field logic (npm test)
content/
  posts/<slug>.md      Markdown posts: front matter (title, date, draft) + body
scripts/
  build-posts.mjs        prebuild: content/posts -> src/data/generated (lib/posts.mjs parses and renders)
  build-admin.mjs        prebuild: copies the pinned Sveltia CMS bundle into public/admin/cms
  build-space-feed.mjs   prebuild: fetches the space sources into public/space-feed.json
  prerender-routes.mjs   postbuild route shells
  build-europe-map.mjs   regenerates data/europeMap.js (npm run map:build, run by hand)
public/
  admin/               index.html + config.yml for the editor (cms/ is copied in, not committed)
  images/posts/        images uploaded through the editor (converted to WebP, max 2048px)
  space-feed.json      generated by build-space-feed.mjs, not committed
  blackhole-frames.json   home page black hole animation, fetched at runtime (preloaded in index.html)
  resume/              the PDF shown in the resume panel
  images/europe2026/   trip photos (see the README there)
  video/europe2026/    travel footage clips and their poster frames
```

## Content

- **Posts** (`/posts/posts`) are Markdown files in `content/posts/<slug>.md`, normally written in the editor at https://axelvh.dev/admin/.
The editor commits straight to `main`, which deploys as usual.
It signs in with a GitHub fine-grained personal access token (Contents read and write on this repo only), kept in that browser's local storage.
Front matter is `title`, `date` (YYYY-MM-DD) and optional `draft: true`, which keeps a post off the site; the file name is the URL slug.
`scripts/build-posts.mjs` renders them (marked + Shiki) into one lazy chunk per post plus a list module that `src/lib/routes.js` imports.
An invalid post fails the build with the file name, so the live site stays as it was.
Editor settings (fields, image handling, commit messages) live in `public/admin/config.yml`.
- **Travel** entries live in `src/data/travel.js`; its header comment documents the fields.
A travel entry's URL slug defaults to its title, lowercased and hyphenated, and can be overridden with `slug`.
- **Custom post pages:** a post with a `view` field renders a bespoke lazy-loaded component registered in `customViews` in `src/App.jsx` instead of the generic `PostPage`.
Only `europe2026` exists today.
- **About, resume and contact** panel content lives in `src/pages/HomePage.jsx`.
The resume panel embeds `public/resume/Axel_VandenHeuvel_2027.pdf`; replace that file to update it.
To add a panel, add its key to `panels` in `src/lib/routes.js` and its content to `panelContent`.
- **Space feed** sources: Spaceflight News API (aggregates ~40 outlets), NASA press releases (nasa.gov's WordPress API, since its RSS feeds mix in bulk-published reference pages), Launch Library 2, and NASA APOD with NASA Image of the Day as its fallback.
News sources are asked for the whole past week rather than a fixed number of stories, and NASA's reference pages (`/aeronautics-stem/`) are filtered out wherever they come from.
Any source that fails is carried over from the feed live on axelvh.dev, so a build never fails or blanks the page because of an upstream.
`NASA_API_KEY` is a GitHub Actions secret; without it the script uses the rate-limited `DEMO_KEY`.
Categories with a `page` field in `src/lib/routes.js` render a page from `categoryPages` in `src/App.jsx` instead of a post list.
- **Europe 2026** content is edited in `src/data/europe2026.js` only; everything else in the cutscene derives from it.

## Performance

- Each Markdown post body is its own chunk, loaded on hover or focus in the post list, so posts never grow the main bundle.
- `CategoriesPage` (three.js), `SpacePage` and `Europe2026Page` are lazy-loaded so they stay out of the homepage bundle.
The home page preloads the categories page, and the categories page preloads the space page and its feed.
Keep heavy dependencies behind `lazy()`.
- The black hole's frame data (~200 kB) is a static file fetched in parallel with the JS bundle rather than imported, so it never inflates the homepage bundle.
- The Europe cutscene's scroll loop mutates the DOM through refs inside `requestAnimationFrame` and never calls `setState` per frame.
Preserve that when editing it.

## Commands

```
npm run dev        local dev server
npm run build      posts + editor + space feed, production build, route prerender
npm run preview    serve dist/
npm run lint       eslint
npm test           unit tests (node:test, src/ and scripts/)
npm run space:build  refresh public/space-feed.json (run once before npm run dev)
npm run posts:build  rebuild src/data/generated from content/posts (npm run dev does this live)
npm run map:build  regenerate the Europe map data (network, run by hand)
```

`npm run lint`, `npm test` and `npm run build` must all pass cleanly before committing.
CI runs all three before deploying.
