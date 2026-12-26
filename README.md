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
- Each card in the project index shows its first full screenshot (`data-full`) in a browser window, on the project's own colour. Set `data-phone` to a portrait frame key from the same gallery to stand a phone in front of it. Set `data-crop` to show one part of that screenshot, larger: the part's left, top, width and height, then the full width of the frame, in the frame's own pixels (`data-crop="302 111 500 312 1440"`).
- The [AMAN demo](https://walidchyboub.com/demos/aman/) includes the local QR decoder and English, Arabic and French OCR packs. Run `npm ci` and `npm run build:demo` in [AMAN](https://github.com/walidchy/aman), then `node tools/aman.cjs ../aman` here to refresh the demo, preview and gallery.
- The [Daleel guide](https://walidchyboub.com/demos/daleel/) runs from a static copy of [Daleel](https://github.com/walidchy/Daleel). With the browser test dependencies installed, run `node tools/daleel.cjs ../daleel` to refresh its public files, screenshots and thumbnails from a local checkout. Review the changes before committing.
- The [NotebookCW demo](https://walidchyboub.com/demos/notebookcw/) is a build of [NotebookCW](https://github.com/walidchy/NotebookCW) that holds only its sample notebook. Run `npm run build:demo` in its `frontend` folder, then `node tools/notebookcw.cjs ../notebookcw` here.
- Update the project entries under `#archive` in `index.html`. The map, gallery, standalone case studies and sitemap share those entries. Use space-separated disciplines in `data-type` and include `live` only for verified demos. The first four technologies appear on cards. Keep the overview, Main features list, Architecture and Technical challenge in each entry. Link measured results to the corresponding evaluation. Run the build again after changes.
- Maintain five to ten captioned frames per project in `js/galleries.js`. The build publishes only listed gallery files. Store each pair as `images/galleries/<slug>/<key>.webp` and `<key>-thumb.webp` in that directory. The first frame must match `data-full` in the directory. Use a matching preview in `images/previews/` or reuse the original first frame for small files. The production build excludes unused previews. Add `data-versioned` to a report to refresh the cover, gallery and thumbnails together whenever the image content changes. The original file URLs remain available.
- Each workflow shortcut in `js/gallery.js` references a key in `js/galleries.js`. Keep those keys stable. Shared links use one-based screen numbers, so review published links before reordering images. The build verifies image pairs before replacing the generated image directory. Run the browser tests to verify decoding, captions and navigation.
- On phones up to 600 px wide, expanded portraits offer Fit Width and Fit Whole. Captures taller than twice their width start in Fit Width. Verify the bottom of Daleel screen 4 at 390 px, then switch to the landscape screen and check keyboard navigation.
- On first visit, the WC overlay fades once the static hero is parsed and its mark is ready. A timeout releases it if the image stalls. Test it in a fresh tab with storage cleared. Reduced motion, data saving and deep links bypass it.
- The space scenes and project map use browser APIs. Visitors can pause animations, press M for the map, use arrow keys to move between projects or screenshots, and press Escape to return.
- Edit the About introduction and the three case study links in `index.html`. The workshop beside it shows rendered stills from `images/workshop/`, and hardware GPUs load the live scene. After changing `js/workshop/` or one of the three project pictures, run `node tools/workshop.cjs` with the browser setup below and commit the new stills. Replace `Walid-Chyboub.pdf` when updating the project résumé.
- The build writes a content security policy into every page and hashes its inline scripts. A new outside host, worker or frame needs a rule in `secure()` in `tools/build.cjs`. The other security headers and the cache lifetimes are in `vercel.json`. Fonts are cached for a year, so give a changed font a new file name.
- Page styles live in `css/`. The two local typefaces include their licenses under `fonts/`.

## Event Horizon rendering

The homepage uses the existing WebGL 2 sky, Canvas 2D star field and a single animation loop. The three featured previews link to the same project details used by the gallery. Star Map opens a separate scene on demand.

- `js/script.js` measures the hero against its text, tracks native scroll progress and pointer proximity, and pauses work when the document is hidden or a dialog is open.
- `js/cosmos.js` owns the WebGL context, lighting, scene transitions and context recovery. The static reactor stays behind the WC mark until the first WebGL draw. The two shader programs link in parallel where supported. See the [startup measurements](tests/startup.md) for the local profiling procedure.
- `js/reactor.js` draws instanced orbital ribbons, a rotating spherical particle lattice and trails. The hero leaves the render path after the transition to DevBrain AI. Small screens use fewer particles and a lower frame cap. Sustained slow frames reduce the pixel budget.
- `js/singularity.js` owns the black hole at the centre of Star Map. The lensed accretion disk is baked once on first open and resampled per size. Hot spots orbit at Keplerian speeds in four batched strokes.
- `js/skills.js` and `css/about.css` run the lower half of About: the headline band, the path and the rows of technologies. A tile lists the projects whose “Built with” line names it, so the wall follows the project index. `data-use` points a tile at another name, `data-note` replaces the count. Icons live in `images/tech.svg` (Simple Icons, Lucide).
- `js/workshop.mjs` runs the workshop in About: buttons, speech bubbles and the astronaut's manners. `js/workshop/` holds the live scene: `kit.mjs` (rounded boxes, limbs, merged parts), `island.mjs` (rock, zellige floor, palm, flag, moon), `desk.mjs` (monitors, tea, server, lantern, cat), `dev.mjs` (the astronaut and his poses) and `scene.mjs` (light, camera, picking). Everything is modelled in code. Use `?workshopRenderer=webgl` or `?workshopRenderer=still` to check either path.
- `js/space/` is Star Map in 3D, for hardware GPUs: `galaxy.mjs` (stage, opening, travel, labels, panel), `pilot.mjs` (the ship: launch, flight, instruments, landing, touch controls), `hole.mjs` (ray-traced black hole), `stars.mjs` (spiral arms) and `worlds.mjs` (one look per project). It uses the vendored Three.js and frees the GPU on close.
- `js/planets.js` draws the 2D Star Map used without a hardware GPU. Planets follow Keplerian orbits around the black hole, turn on their axes, and pass behind or in front of the disk by depth. Background stars drift with the camera and are point-lensed (primary and secondary images) near the shadow. Each planet's turning surface is composed on a small canvas, refreshed on every fourth frame and staggered. `js/map.js` opens the dialog and loads `js/atlas.js`, which controls the camera, selection and flight between worlds.
- `js/galaxy.js` draws the distant sky and spiral arms into two reusable layers. Where supported, a one-shot worker renders them off the main thread and hands back two image bitmaps. In close-up, `js/survey.js` projects the surface grid, light paths and satellites. Hardware WebGL2 devices load `js/terrain.js` on demand for the surface shader. The Canvas renderer stays available if the GPU is unavailable or the context is lost. Use `?mapRenderer=webgl` or `?mapRenderer=2d` to check either path.
- Reduced motion skips the entrance and freezes the sky. All essential content, project links and navigation remain in HTML.

## Browser tests

Install the test-only package with `npm install --no-save --package-lock=false playwright-core`. Install Chromium with `npx playwright-core install chromium` or set `CHROMIUM_PATH` to an existing executable. Run `node --test tests/portfolio.test.cjs`. Tests build the site and serve browser requests from local files. They intercept contact form submission.

The suite compares Star Map and both AI Mode renderers at 1366 × 768 and 390 × 844 against the PNGs in `tests/screenshots/`. It uses the seeded, reduced-motion scene with voice off. A mismatch writes the actual screenshot under `test-results/`. Review that image first. To accept a deliberate visual change, run `UPDATE_ORBIT_SNAPSHOTS=1 node --test --test-name-pattern="Orbit screenshot|Star Map screenshot" tests/portfolio.test.cjs` in Linux Chromium, inspect the baselines, and commit them with the change. Separate tests check tag spacing while dragging, landscape controls and consent before starting a mock speech recognizer.

## Explore

- Use the search button or Ctrl/Command + K to find a project by name, discipline, feature or technology. Search follows the active index filter. Select All to include every project.
- Select a card image to open its gallery in place, or use Case study for the standalone page. Previous and Next follow the selected collection. The return arrow restores the starting card.
- In the gallery, use the arrow keys to change frames. When magnified, the arrows pan the image. Escape exits inspection. Retry screenshot repeats a failed download without changing the link.
- Explore work opens the first case study section. Press M or select Star Map to explore the projects. Drag to orbit, scroll or pinch to zoom and use the arrow keys to change the selection. Inspect planet opens the close-up. Select the central black hole to inspect the accretion disk. Escape returns to the map, then to the portfolio. Press 0 to reset.
- In the 3D Star Map, press P or select Fly to pilot a ship. The mouse steers, W or a held click thrusts, Shift boosts and S brakes; on a touch screen a stick steers and a Boost button goes fast. Near a world, Enter or Land brings the ship down and opens the project. Any key skips the opening and the launch.
- Connections highlights projects that share a technology and limits the next and previous controls to those projects. Selecting a dim planet clears the filter. Open project opens the homepage gallery, or the case study page when flying inside Orbit.

## AI-Guided Space Exploration

Open AI Mode, then select the planet icon or type “Orbit, take me on a journey”. On supported browsers the microphone accepts the same phrases after consent. The guide follows the end of each recorded answer. When muted, it leaves time to read each stop. Stop tour, another command or leaving the map interrupts playback.

| Command | Result |
| --- | --- |
| Show me Walid’s AI projects | Connect the AI projects |
| Show me projects built with Laravel | Trace the matching technology route |
| Take me to Sentinel AI | Fly to a case study |
| Next planet / Previous planet | Move through the current route |
| Explore the black hole | Inspect the event horizon |
| Take me back to AI Mode | Restore the neural scene and question bar |

`tools/build.cjs` writes the shared dialog and public project data to `dist/demos/orbit/expedition.json`. Serve the built site for testing. `demos/orbit/expedition.mjs` matches commands locally and only loads the chart on a travel request. Keep the five narration clips in sync with its text. The neural scene pauses during flight. The planet glow follows the same measured voice envelope as Orbit.

## CV

Edit `tools/resume-fr.html` and the French rules in `tools/resume.css`. Run `node tools/resume.cjs --fr` from the repository root with CHROMIUM_PATH set. Check the single A4 page, selectable text and links in `Walid-Chyboub-fr.pdf` before committing. The production build publishes only the French PDF without requiring Chromium.

## Orbit

Select AI Mode on the homepage to launch Orbit. At rest there is only the core and a question bar. Visitors talk or type, the core starts to form what they name before they send it, and the answer comes out of it piece by piece. The bar types out examples, and asks the one it shows when it is sent empty. Touching the core calls out all five topics.

Every answer is written in `demos/orbit/knowledge.mjs`, with the projects, technologies and labels that belong to it. `understand.mjs` finds the answer in the browser, without a generative API: it recognises names (also when speech recognition bends them), what is asked about them, and the project under discussion, so “How is it built?” works. It knows English and common French, Darija and Arabic words. A skill that no project shows (“Does he know Rust?”) is answered as not shown, never with something else, and a question with no answer comes back with the nearest answers it shares words or names with. A question with two subjects (“his education and experience”) gets both answers in turn, and with an answer on screen “tell me more” goes a step deeper and “the second one” picks from what was offered. Answers that sum up for a recruiter (strongest skills, the three strongest projects, challenges solved) state only what other answers already say; a test checks each figure against its source. Update these records alongside the public CV and project index. A generative fallback was investigated and not built: see `docs/orbit-generative-fallback.md`. Only the GitHub button requests live public profile statistics.

Speech input depends on browser support and permission. The browser may process audio remotely. First use of the microphone opens an in-app consent dialog before the browser’s own permission prompt, and speech input never starts before that consent. After it the conversation is hands-free: Orbit listens after each spoken answer, goes on listening through a silence until nothing has been said for 25 seconds (`?idle=40` sets the limit, from 5 to 120), and can be cut short by speaking over it. While Orbit speaks recognition is off, so it never hears itself; the open microphone, with echo cancellation, only measures the room. What it hears of Orbit follows Orbit’s own loudness, so the share that comes back through the loudspeakers is learnt as the answer plays, and only a sound well above it, with the middle band of a voice in it and held for about a third of a second, interrupts. Two interruptions that nobody follows with a word turn the interruption off until the conversation ends (`?nobarge` turns it off from the start). This has been tested with a simulated microphone only: on real loudspeakers, expect to adjust it. Reduced motion rests the animation, not the hearing: the microphone is measured and interrupts all the same. Orbit thinks for as long as an answer’s clip takes to load and no longer. Recognition that ends with nothing understood, or on a dropped connection, is started again; a browser that ends it at once three times running is left alone, and a permission prompt left unanswered is named after four seconds. The language to listen in (English, French, Arabic) is chosen with the consent, on the chip beside the microphone or by asking (“parle français”); unchosen, it follows the browser’s language and then the language of a typed question. Orbit answers in English whatever it hears. Only English recognition has been used with this site; French and Arabic are passed to the browser’s recogniser as asked, and Darija speech is not claimed to work. The microphone is released when the conversation ends (the button, “stop”, closing the answer), when the tab is hidden and when AI Mode closes. A blocked microphone, a missing one and an offline recogniser each say so; a browser without speech recognition shows no microphone button. Voice output uses recordings made with Kokoro-82M (Apache 2.0) from a blend of bm_george, bm_lewis and bm_fable, set lower and finished by `tools/voice.py`. It imitates no real person. Run `python tools/voice.py` after changing an answer: it records only what changed and refreshes `levels.mjs` (loudness) and `cues.mjs` (when each sentence starts and each piece is named). Browser speech synthesis is a fallback. Voice output starts enabled, and an explicit mute persists in local storage. AI Mode greets the visitor once the scene has lit, if the browser allows sound from the click that opened it. Reduced motion freezes the scene and dragging remains available.

There is no separate mode for recruiters. Their questions (strongest skills, the three strongest projects, challenges solved, why him) are ordinary answers, two projects named together are played in turn with what their stacks share shown beside the question, and “open his CV” opens it. “I am a recruiter” shows how to reach Walid.

AI Mode opens in fullscreen on the first click wherever the browser permits it. Otherwise it fills the viewport. The exit control and leaving fullscreen return to the same scroll position and button. Escape closes the current response or exits the mode.

On WebGL 2 the core is a field of fine lines (`gl/threads.mjs`) that rise from its heart, arch over and return. Whatever belongs to an answer leaves it on a spiral (`motion.mjs`) and hangs on a link of light (`gl/links.mjs`): the topics with a small hologram of their form (`gl/seeds.mjs`), projects on windows that unroll their real screens (`gl/windows.mjs`), and technologies and facts as labels (`marks.mjs`). Each comes at the moment the voice names it. Light runs along the lines, outward while Orbit speaks and inward while it listens. When the core shows a form, its lines step aside and hold it like a shell. It wears one icy blue that turns violet in the depth. Gold marks what has just arrived, and coral only an error.

The Canvas 2D renderer projects a 3D volume through `camera.mjs`. The nucleus, flowing surface bands and three tilted rings in `core.mjs` sit between depth passes for the dust, fibers and five clusters of connected neurons. The renderer integrates velocity over time to avoid sudden phase changes when speech changes volume. Hover or select a topic, drag to rotate, scroll or pinch to zoom and double-click to reset.

The status beacon shows standby, listening, thinking, speaking and errors. Web Audio provides live amplitude, frequency bands and a waveform for supported playback. Until the first gesture, the scene uses each clip’s measured amplitude samples in `levels.mjs`. The browser speech fallback signals speaking without supplying a waveform. Briefing presents three project summaries, and a new question interrupts it.

The homepage is silent. Star Map loads its rendering modules when opened. The spiral star field is generated once and the selected planet leaves a trail on its orbit. The production build replaces the generated `dist/` folder so removed routes and assets cannot survive a rebuild.
