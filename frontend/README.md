# TechPlay frontend

The website at techplay.gg: Next.js 16 (App Router), React 19, TypeScript. All data comes from the Laravel API in `../backend`.
The project as a whole is documented in `../docs/README.md`.

## Run it

```bash
cp .env.example .env.local   # then point it at an API
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # a production build
npm run lint
```

The dev environment on the homelab (`../deployment/dev/dev.ps1`) runs this together with a backend and a cleaned copy of the database.

## How it is put together

- **Pages are the same for everyone.** They are rendered on the server and kept (ISR). What belongs to a member is fetched in the
  browser after `useSession()` is ready; the CSS classes `for-guest` and `for-member` decide what shows before that.
- `lib/api.ts` reads the API on the server. It tags every read by its path, and the backend clears those tags through
  `app/api/revalidate` when an editor saves. `need()` is for the thing a page is about, `api()` for a part that may stay away.
- `lib/client.ts` is every read and write a member makes in the browser. Errors carry the server's own words (`why()`).
- `lib/colour.ts` takes the colour of a block from its picture; the answer is kept, so a page never waits for it twice.
- `lib/shot.ts` asks for our own uploads at the size they are shown. Pictures from stores go straight to their CDN.
- `lib/premiere.ts`: `getMenus()` is what the header needs and is what a page calls; `getPremiere()` is the front page's.
- `lib/v5-seed.json` holds only which of our own pictures stands for a genre, a game's guides and the frames of the game pages.
- `app/premiere` is the front page and the parts every page shares (header menus, footer); `app/_section` the news, reviews, guides
  and hardware sections; `app/_story` one article; `app/_company` the company, legal and help pages.
- Styles are plain CSS files next to their pages. Everything sits under `.P`, and the tokens are at the top of `app/premiere/premiere.css`.
- Page titles, descriptions and share cards go through `lib/seo.ts`; what is saved in the admin (SEO, Pages) wins over the code.

## Scripts

They make art and data that are committed. None of them runs in a build.

| Script | Makes |
|---|---|
| `scripts/icons.py` | `lib/icons.json`, the icon set |
| `scripts/trophies/make.mjs` | `public/trophies`, one drawing per achievement |
| `scripts/company/*.py` | the pictures of the company pages (Blender; surfaces first with `*_tex.py`) |
| `scripts/blender/buffy/*.py`, `scripts/owl_sheet.py` | `public/ranks/o`, the rank owls (Blender) |
| `scripts/gw2_refs.py` | `app/gw2/refs.json`, the profession icons |
