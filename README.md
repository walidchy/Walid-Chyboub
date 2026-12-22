# Walid Chyboub

![Walid Chyboub — Full-Stack Developer, Software & AI Engineer](brand/github.svg)

[walidchyboub.com](https://walidchyboub.com/) is a static portfolio for full-stack development, software engineering and AI.

## WC identity

Open [the visual guide](brand/guide.html) locally or at `/brand/guide.html` after building. It shows the primary and daylight marks, single-color options, spacing, minimum widths and palette. The name is drawn as paths in [the wordmark](brand/wordmark.svg). Use [the horizontal signature](brand/horizontal.svg) when space allows.

- Start from [the WC symbol](brand/wc.svg) for a dark navbar, loader or hero. The separate [favicon drawing](favicon.svg) has heavier strokes and hides the point below 28 px.
- The [avatar](brand/avatar.svg), [repository banner](brand/github.svg) and [social preview](brand/social.svg) are standalone drawings. Keep the shared paths in sync when changing the symbol.
- With the browser test dependencies installed, run `node tools/brand.cjs` to regenerate the checked-in PNG, ICO and JPEG files. Run `node tools/brand.cjs --icons` to refresh only the tab icons. Compare 16 px and 32 px exports at native size before committing.
- Run `node tools/brand.cjs ../WC-Brand-Kit` to also export the guide as a PDF and PNG, transparent artwork, social assets and an offline copy of the guide. Choose a new or empty output directory. The normal site build uses the committed artwork directly.

## Preview

Run `node tools/build.cjs` with Node.js 20 or later. Serve the resulting directory locally with `python -m http.server 4173 --bind 127.0.0.1 --directory dist` and open [localhost:4173](http://localhost:4173). Vercel runs the same build and publishes only `dist/`.

## Edit the portfolio

- A featured study can include a Results heading with a `data-jump` label. The case viewer uses that label for the shortcut to the evidence. Keep benchmark descriptions and source links together.
- Dashboard cards with a `data-detail` value use a closer crop in the index. Check its framing in `css/style.css` when changing the first screenshot. For an alternate capture, set `data-cover` to a frame key from the same gallery, as on NotebookCW. The first full image still comes from `data-full`.
- The [Daleel guide](https://walidchyboub.com/demos/daleel/) runs from a static copy of [Daleel](https://github.com/walidchy/Daleel). With the browser test dependencies installed, run `node tools/daleel.cjs ../daleel` to refresh its six public files, screenshots and thumbnails from a local checkout. Review the changes before committing.
- Update the project entries under `#archive` in `index.html`. The map, gallery, standalone case studies and sitemap share those entries. Use space-separated disciplines in `data-type` and include `live` only for verified demos. The first four technologies appear on cards. Keep the overview, Main features list, Architecture and Technical challenge in each entry. Link measured results to the corresponding evaluation. Run the build again after changes.
- Maintain four to six captioned frames per project in `js/galleries.js`. Security Lab keeps three distinct views in order (portal, React, Angular). The build publishes only listed gallery files. Store each pair as `images/galleries/<slug>/<key>.webp` and `<key>-thumb.webp` in that directory. The first frame must match `data-full` in the directory. Use a matching preview in `images/previews/` or reuse the original first frame for small files. The production build excludes unused previews.
- Each workflow shortcut in `js/gallery.js` references a key in `js/galleries.js`. Keep those keys stable. Shared links use one-based screen numbers, so review published links before reordering images. The build verifies image pairs before replacing the generated image directory. Run the browser tests to verify decoding, captions and navigation.
- On phones up to 600 px wide, expanded portraits offer Fit Width and Fit Whole. Captures taller than twice their width start in Fit Width. Verify the bottom of Daleel screen 4 at 390 px, then switch to the landscape screen and check keyboard navigation.
- On first visit, the WC overlay fades once the static hero is parsed and its mark is ready. A timeout releases it if the image stalls. Test it in a fresh tab with storage cleared. Reduced motion, data saving and deep links bypass it.
- The space scenes and project map use browser APIs. Visitors can pause animations, press M for the map, use arrow keys to move between projects or screenshots, and press Escape to return.
- Edit the About introduction and the three case study links in `index.html`. Drag the circuit stack to rotate it. Its projection uses the main animation clock in `js/stack.js`. Replace `Walid-Chyboub.pdf` when updating the project résumé.
- Page styles live in `css/`. The two local typefaces include their licenses under `fonts/`.

## Event Horizon rendering

The homepage uses the existing WebGL 2 sky, Canvas 2D star field and a single animation loop. The three featured previews link to the same project details used by the gallery. Star map opens Project orbit.

- `js/script.js` measures the hero against its text, tracks native scroll progress and pointer proximity, and pauses work when the document is hidden or a dialog is open.
- `js/cosmos.js` owns the WebGL context, lighting, scene transitions and context recovery. The static reactor stays behind the WC mark until the first WebGL draw. The two shader programs link in parallel where supported. See the [startup measurements](tests/startup.md) for the local profiling procedure.
- `js/reactor.js` draws instanced orbital ribbons, a rotating spherical particle lattice and trails. The hero leaves the render path after the transition to DevBrain AI. Small screens use fewer particles and a lower frame cap. Sustained slow frames reduce the pixel budget.
- `js/singularity.js` owns the black hole at the centre of Project orbit. The lensed accretion disk is baked once on first open and resampled per size. Hot spots orbit at Keplerian speeds in four batched strokes.
- `js/planets.js` draws Project orbit. Planets follow Keplerian orbits around the black hole, turn on their axes, and pass behind or in front of the disk by depth. Background stars drift with the camera and are point-lensed (primary and secondary images) near the shadow. Each planet's turning surface is composed on a small canvas, refreshed on every fourth frame and staggered. `js/map.js` glides the camera to bring the selected world toward the viewer.
- Reduced motion skips the entrance and freezes the sky. All essential content, project links and navigation remain in HTML.

## Browser tests

Install the test-only package with `npm install --no-save --package-lock=false playwright-core`. Install Chromium with `npx playwright-core install chromium` or set `CHROMIUM_PATH` to an existing executable. Run `node --test tests/portfolio.test.cjs`. Tests build the site and serve browser requests from local files. They intercept contact form submission.

## Explore

- Use the search button or Ctrl/Command + K to find a project by name, discipline, feature or technology. Search follows the active index filter. Select All to include every project.
- Select a card image to open its gallery in place, or use Case study for the standalone page. Previous and Next follow the selected collection. The return arrow restores the starting card.
- In the gallery, use the arrow keys to change frames. When magnified, the arrows pan the image. Escape exits inspection. Retry screenshot repeats a failed download without changing the link.
- Explore work opens the first case study section. Star map lets visitors move between all ten projects.

## AI citation lab and CV

Open `/demos/trace/` or choose **Try the citation lab** in the DevBrain walkthrough. The answers and verdicts are authored examples. No external model or API receives input. Retrieval counts distinct matching tokens, while a separate check resolves the file and line. Only the first verdict for each example counts toward the score. The controls after each verdict call the same functions displayed in the source panel.

To add a case, edit `demos/trace/cases.mjs` and add a boundary test in `tests/trace.test.mjs`. Keep the expected line number synchronized with the function source. Run `node --test tests/trace.test.mjs tests/portfolio.test.cjs` with the Chromium setup above.

Edit `tools/resume.html`, `tools/resume-fr.html` and the shared `tools/resume.css`. Run `node tools/resume.cjs` from the repository root using the same browser setup. Check the generated single-page files `Walid-Chyboub.pdf` and `Walid-Chyboub-fr.pdf` and their links before committing. The production build publishes only the French PDF without requiring Chromium.

## Orbit

Select AI Mode on the homepage to launch Orbit. The guide uses weighted term overlap, cosine similarity and aliases to select authored records in `demos/orbit/knowledge.mjs`. It does not call a generative API. Update these records alongside the public CV and project index. Only the GitHub button requests live public profile statistics.

Speech input depends on browser support and permission. The browser may process audio remotely. Voice output uses original pre-rendered British English clips created using Kokoro-82M (Apache 2.0) with a mixture of bm_fable, bm_george and bm_daniel. Browser speech synthesis is a fallback. Voice output is on by default: AI Mode greets the visitor once the scene has lit, if the browser allows sound from the click that opened it, and otherwise stays quiet until the next reply. Speech input never starts automatically. Reduced motion freezes the scene and dragging remains available.

AI Mode is independent of the star map: it opens Orbit in full screen from the click, with an iris, and Escape (or leaving full screen) or ← Portfolio closes it the same way and restores focus and scroll position. Orbit is a 3D brain map on Canvas 2D (`demos/orbit/`): the original globe as a nucleus inside a particle shell and three orbital rings (`core.mjs`), six topic regions of meshed, firing neurons (`regions.mjs`), luminous fibres with pulses (`fibers.mjs`), drifting dust and a deep-space backdrop (`backdrop.mjs`), all seen through a perspective camera (`camera.mjs`) and drawn behind and in front of the nucleus in depth passes. Topic tags float beside their regions with live neuron counts and firing rates (`labels.mjs`); hover a tag or region to light it, click either to open the topic, drag to turn the scene, scroll or pinch to zoom and double-click to reset. The beacon and the scene show four states: standby, listening, thinking (while a clip loads) and speaking. Replies are analysed live with Web Audio (`audio.mjs`), so the rings, waveform, neurons and fibre pulses follow the actual voice; before the first gesture the scene follows each clip's measured loudness in `levels.mjs`. Briefing (or a request for a recap) plays a three-part narrated tour, and starting another question interrupts it.
