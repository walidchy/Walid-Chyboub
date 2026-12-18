# Walid Chyboub

[walidchyboub.com](https://walidchyboub.com/) is a static portfolio for full-stack development, software engineering and AI.

## Preview

Run `node tools/build.cjs` with Node.js 20 or later. Serve the resulting directory locally with `python -m http.server 4173 --bind 127.0.0.1 --directory dist` and open [localhost:4173](http://localhost:4173). Vercel runs the same build and publishes only `dist/`.

## Edit the portfolio

- The [Daleel guide](https://walidchyboub.com/demos/daleel/) runs from a static copy of [Daleel](https://github.com/walidchy/Daleel). With the browser test dependencies installed, run `node tools/daleel.cjs ../daleel` to refresh its six public files, screenshots and thumbnails from a local checkout. Review the changes before committing.
- Update the project entries under `#archive` in `index.html`. The map, gallery, standalone case studies and sitemap share those entries. Run the build again after changes.
- Maintain the screenshot order and workflow shortcuts in `js/gallery.js`. Full-size images live under `images/`, with smaller files in `images/previews/` and `images/galleries/`.
- The space scenes, project map and About hologram use browser APIs. Visitors can pause animations, press M for the map, use arrow keys to move between projects or screenshots, and press Escape to return.
- Edit the About introduction and skill examples in `index.html`. In `#skills`, each heading is followed by the technology list and its case study link. The full text remains available without JavaScript.
- Page styles live in `css/`. The two local typefaces include their licenses under `fonts/`.

## Browser tests

Install the test-only package with `npm install --no-save --package-lock=false playwright-core`. Install Chromium with `npx playwright-core install chromium` or set `CHROMIUM_PATH` to an existing executable. Run `node --test tests/portfolio.test.cjs`. Tests build the site and serve browser requests from local files. They intercept contact form submission.

## Explore

- Use the search button or Ctrl/Command + K to find a project by name or technology.
- Explore work opens the first case study section. Star map lets visitors move between all ten projects.
- In About, drag the hologram or use the left and right arrows while focused to rotate it. Click, tap, or press Enter or Space to cycle through the four skill categories. The site’s pause control and reduced-motion preference stop automatic movement.
