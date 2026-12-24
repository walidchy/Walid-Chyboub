# Orbit and Star Map handoff

Parallel sessions have edited this portfolio. The integrated version at `16be8cd` includes the AI Mode work through `663100c`. These hashes describe the integration point. Check the current `origin/main` for later work.

If you have a separate task in progress, keep your local edits. Run `git status --short --branch`, `git fetch origin` and `git log --left-right --oneline HEAD...origin/main`. Check `git diff --name-only HEAD...origin/main` against the files you are editing. Bring the latest changes into your working branch before publishing. Merge overlapping changes by function and rerun the relevant tests. Avoid replacing shared files with older copies or force-pushing over another session.

## What landed

| History on main | Contribution |
| --- | --- |
| `1ea8215` through `fb87606` | Separated the black hole from the neural scene. Added full-screen AI Mode, the six topic regions, depth, voice analysis, greeting and assistant states. |
| Portfolio updates, `cf6a9ab` through `62ac00d` | Kept the homepage silent, retired TRACE, saved mute preferences, improved topic spacing, refined the map and updated the French CV. AutoSphere remains a portfolio project and was removed from the CV. |
| `2c15619` through `663100c` | Added the Three.js WebGL2 renderer, Canvas fallback, six-phase entrance, adaptive quality, camera motion, holograms, audio bands, keyboard controls, GPU cleanup and visual tests. |
| `fc6aac6` | Added the shared Star Map controller, planet close-ups, technology paths, a star-field worker and an interactive event horizon. |
| `e7a2c0f` | Connected Orbit to the map with local voice and text commands, a neuron-to-star transition, five narrated clips, project routes and return to AI Mode. |
| `16be8cd` | Kept the scene inspector usable without GPU timers and tested both renderers, mobile layouts, audio interruption and the handoff between scenes. |
| `714c9fd` through `9e7fe72` | Gave errors a coral flare, made closing AI Mode implode the network into a point of light, released the AI Mode frame as soon as it closes and stopped repainting a closing scene. |
| Hero emblem | Turned the homepage WC emblem 3D on hardware GPUs (`js/emblem.mjs` loads `js/emblem-scene.mjs` once the hero is on screen). Reworked on request: the original reactor (every rail, the lattice, the orbits) stays exactly as it was and only the mark becomes 3D, with a neon glow, a light sweep and an energy pulse (`state.waveAge`) that lights each rail it crosses. The flat emblem stays as the fallback. |
| Neural core | Rebuilt the middle of AI Mode as one core that changes shape. At rest it is a web of neurons in glass. Opening or hovering a topic turns it into that topic's form. AI projects became part of Projects, so there are five topics. Spoken conversations now continue until the microphone is turned off. |
| Pictures | The core pictures what Orbit says: real logos for Skills, a shop and an association for the two internships, a letter and paper planes for Contact, a sign for each project, the figures of the briefing as they are spoken, and the time of day in the greeting. Left alone it daydreams about the projects, with a caption that opens them. |
| Workshop | Replaced the UI / API / Data boards in About with a developer's desk on a small island: an astronaut who types, waves and talks, a zellige floor, mint tea and a sleeping cat. The three case studies run on his monitors (`js/workshop.mjs`, `js/workshop/`). Stills in `images/workshop/`, rendered by `tools/workshop.cjs`, cover every screen without a hardware GPU. |
| Neurons | Rebuilt AI Mode's networks as neurons with cell bodies and axons. Replaced on request by the threads below. |
| Threads | Walid found the neurons and their colours childish and the core unrelated to the topics. The mind is now one network of fine threads in one icy blue (`gl/threads.mjs`): the core and the five topics are wound from the same threads. The glass ball, plasma arcs and topic colours are gone. Keep it to one colour; only errors are coral. |
| 3D Star Map | Star Map opens as a 3D galaxy on hardware GPUs (`js/space/`): a traced black hole, a world per project, constellations of shared technologies, a ship to fly, a fall through the hole and full screen. The 2D chart (`js/planets.js`) stays for every other screen and takes over if the scene fails. |
| Eleventh project | Added GENESIS to every surface: the directory, its gallery and case page, Orbit's answers and recorded voice, and a green world on both maps. A new project also needs a line in `tours` (`js/gallery.js`), a colour in the palette of `js/planets.js`, and the world count in `narrate()` (`demos/orbit/expedition.mjs`). |

## Where the work overlaps

- **Assistant controls** in `demos/orbit/index.html`, `orbit.css` and `guide.mjs`. The tour moves the existing question bar and voice control into the map and restores them on return. Keep one microphone consent flow, mute preference and audio player. The homepage map opens silently.
- **Rendering** in `demos/orbit/sky.mjs` and `gl/stage.mjs`. Preserve Orbit's renderer selection, motion preferences and disposal alongside `departure()`, `level()` and `arrive()`. The neural scene pauses during the tour. The map waits for its first frame before the transition.
- **The core** in `demos/orbit/gl/`. `pulse.mjs` turns Orbit's state, voice and pointer into the uniforms every layer reads. `threads.mjs` plans and draws the network, `mind.mjs` owns the change of form and the dark space behind it, `forms.mjs` the forms, `pictures.mjs` the pictures drawn from icons and words, `windows.mjs` the project windows and `rings.mjs` the scale around the core and the voice spectrum. `marks.mjs` holds the labels around the core. The order of `topics` and `details` in `knowledge.mjs`, the regions, `BUILDERS` and `STANDS` must match. `palette.mjs` holds the one colour (a test keeps every other hue out). Pictures use `images/tech.svg` and `demos/orbit/pictures.svg`; `details`, `signs` and `dreams` in `knowledge.mjs` name them, so a new project needs a symbol there. The guide calls `scene.imagine({icon}|{text})` and `scene.imagine(null)`. Canvas 2D keeps the plain globe and shows the same answers.
- **3D Star Map** in `js/space/`. `atlas.js` keeps one API for the homepage and Orbit and passes commands to `galaxy.mjs` when `support.mjs` finds a hardware GPU (`?mapRenderer=webgl` or `2d` forces one). `galaxy.mjs` holds the stage, travel, ship and panel, `hole.mjs` the black hole and the lens every layer uses, `stars.mjs` the arms, and `worlds.mjs` one look per project slug: add an entry to `LOOK` with each new project. `css/galaxy.css` loads with the scene. Closing the map disposes everything.
- **Project data** in `tools/build.cjs`. The homepage directory and map dialog generate `dist/demos/orbit/expedition.json`. Edit the source entries and check `demos/orbit/knowledge.mjs` and the recorded answers if project names or facts change. Both entry points use `js/atlas.js`.
- **Hero emblem** in `js/script.js`, `js/reactor.js` and `css/style.css`. `script.js` calls `window.drawEmblem` after `drawCosmos` and owns the pulse clock (`waveAge`, `waveRadius`, `waveLevel`), which `reactor.js` reads to light its rails. While `html.emblem` is set the portal's flat mark (and its dark disc, which the emblem redraws) fades out; the reactor always draws. Software renderers and `static-sky` keep the flat emblem.
- **Tests** in `tests/portfolio.test.cjs` and the four Orbit PNGs under `tests/screenshots/`. Review visual changes on desktop and phone before updating the affected baselines. The two Star Map PNGs cover the separate map.

## Quick verification

Run `node tools/build.cjs` and `node --test tests/portfolio.test.cjs` with the browser setup in [README](README.md#browser-tests). At `16be8cd`, all 99 tests passed.

Open AI Mode and try “Orbit, take me on a journey”, “Show me projects built with Laravel”, “Take me to Sentinel AI”, “Explore the black hole” and “Take me back to AI Mode”. Check that a new question interrupts narration and returning restores the five topics. Open Star Map directly from the homepage and verify that it stays silent and closes back to the same page position.

This history covers committed work only. If another session has a pending assignment, compare its scope with the changes above, carry forward any independent work and flag conflicting requirements to Walid.
