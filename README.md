# utkarsh-dev.com

My portfolio. Plain HTML, CSS and JavaScript with three.js for the hero; no framework.

- `site/` is the whole site. `npm run build` copies it to `dist/`, which Vercel serves.
- `api/last.js` is a Vercel function that returns the last track I played on Spotify (for the Music tile). It reads `CLIENT_ID`, `CLIENT_SECRET` and `REFRESH_TOKEN` from the environment.
- `site/404.html` is Vercel's not-found page.

Run it locally: `npm run dev` (the Music tile needs `vercel dev` to reach the API).

The Day/Night switch in `site/js/eclipse.js` (not loaded for now) is a lightweight rewrite of the design of [Eclipse](https://github.com/apoorvdarshan/eclipse-toggle) by Apoorv Darshan (MIT). three.js is MIT (`site/lib/three.LICENSE.txt`).

The hero uses Michelangelo's *The Creation of Adam* (c. 1512, public domain). The 404 statues are photos by Daderot (CC0, Wikimedia Commons).
