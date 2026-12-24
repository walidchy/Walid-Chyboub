# Chromium startup comparison

Run `node tools/build.cjs` then `node tools/profile.cjs 5` with the browser suite dependencies.
Each run launches a new headless Chromium process at 1366 × 768 with motion enabled.
Playwright fulfills requests from dist. This measures local startup on one Windows machine,
with no production network latency or reused browser cache.

Times below are milliseconds from navigation start in Chromium 160. Clear is the first
sampled frame with a hidden intro after parsing. Draw is the first instanced reactor
submission, not a GPU completion fence. Longest is the largest observed main-thread
task starting in the first four seconds.

| Baseline 20344f6 | First content | Clear | Draw | Longest |
| --- | ---: | ---: | ---: | ---: |
| 1 | 364 | 2113 | 1839 | 1195 |
| 2 | 2108 | 2247 | 2114 | 1168 |
| 3 | 404 | 2409 | 2189 | 1485 |
| 4 | 392 | 2429 | 2189 | 1570 |
| 5 | 384 | 2360 | 2078 | 1342 |

The first blocking program status query in cosmos.js took 852–1100 ms.
Creating the context took 73–326 ms. Both ran inside a deferred script before
DOMContentLoaded. The old hidden rule forced display off immediately on dismissal.

## Final paired comparison

Both builds used the same version of `tools/profile.cjs` and a fresh Chromium process per navigation.
The comparison used production files from `20344f6` and the refined build.
Each pair alternated which build ran first, starting with the baseline.
Times are rounded to the nearest millisecond. DCL measures the end of DOMContentLoaded.
Use the medians in this table for comparison since machine load changed during development.

| Build | Pair | First content | Clear | Draw | Longest | DCL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 1 | 408 | 1863 | 1701 | 1148 | 1430 |
| Original | 2 | 436 | 2210 | 1996 | 1381 | 1717 |
| Original | 3 | 476 | 1915 | 1768 | 1220 | 1532 |
| Original | 4 | 456 | 1795 | 1769 | 1152 | 1449 |
| Original | 5 | 1744 | 1963 | 1741 | 1098 | 1773 |
| Original | **Median** | 456 | 1915 | 1768 | 1152 | 1532 |
| Refined | 1 | 1108 | 1117 | 1603 | 179 | 501 |
| Refined | 2 | 780 | 874 | 2083 | 482 | 842 |
| Refined | 3 | 676 | 769 | 2056 | 486 | 736 |
| Refined | 4 | 964 | 966 | 1570 | 165 | 377 |
| Refined | 5 | 1016 | 1022 | 1583 | 184 | 466 |
| Refined | **Median** | 964 | 966 | 1603 | 184 | 501 |

The first contentful paint can be the WC intro. The clear measurement includes the fade.
The reactor can become visible later than either of these. A visible static reactor fills this gap.
Device GPU and driver behavior can affect all three times. These local runs cannot establish
production network performance or field Core Web Vitals.

The median longest task fell from 1,152 to 184 ms. The overlay cleared 949 ms sooner
and the first reactor submission moved forward by 165 ms. First contentful paint was
508 ms later in this sample. Recheck that regression on real phones before drawing
conclusions about network or mobile startup.
