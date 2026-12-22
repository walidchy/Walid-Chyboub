# Chromium startup comparison

Run `node tools/build.cjs` then `node tools/profile.cjs 5` with the browser suite dependencies.
Each run launches a new headless Chromium process at 1366 × 768 with motion enabled.
Playwright fulfills requests from dist. This measures local startup on one Windows machine,
with no production network latency or reused browser cache.

Times below are milliseconds from navigation start in Chromium 160. Clear is the first
sampled frame with a hidden intro after parsing. Draw is the first instanced reactor
submission, not a GPU completion fence. Longest is the largest observed main-thread
task starting in the first four seconds.

| Baseline 545161e | First content | Clear | Draw | Longest |
| --- | ---: | ---: | ---: | ---: |
| 1 | 364 | 2113 | 1839 | 1195 |
| 2 | 2108 | 2247 | 2114 | 1168 |
| 3 | 404 | 2409 | 2189 | 1485 |
| 4 | 392 | 2429 | 2189 | 1570 |
| 5 | 384 | 2360 | 2078 | 1342 |

The first blocking program status query in cosmos.js took 852–1100 ms.
Creating the context took 73–326 ms. Both ran inside a deferred script before
DOMContentLoaded. The old hidden rule forced display off immediately on dismissal.
