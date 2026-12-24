# EA52 QA results

Linux, Node 22.16.0, synthetic data only. Baseline release suites rerun on EA52 workflow changes: critical 95/95, media 4/4, extended 942/942 = 1041/1041. Four new EA52 package-integrity tests ran separately (4/4), then registered in the release-suite manifest. Total distinct Node test executions across those suites: 1045/1045. Final stock header-sort and release-label refinements were followed by 40/40 focused regression tests (repeat, not added to total). No backend changes. Full baseline suites were not rerun after the final small header-sort change.

Browser: six final workflow checkpoints and four settlement/analytics/procurement checkpoints passed using injected Chromium assets and an HTTP bridge to the actual synthetic backend. The checkout settlement checkpoint observed exactly one successful settle request. These are not direct browser-network or hardware acceptance. Screenshots in visual/ are actual rendered app surfaces. The four settlement checkpoints were performed before the final stock-only header refinement. Native, Windows physical host, LAN from a phone, printer, production and AI inference are NOT_RUN/BLOCKED as before.

The manifest identifies the distributed source bytes; it is not a cryptographic signature. No generated databases, credentials or temporary QA directories are included.
