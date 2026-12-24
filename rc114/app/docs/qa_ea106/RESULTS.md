# EA106 QA results

Node v22.16.0, Linux, synthetic data only. Full regression runner executed with all 92 Node test files: critical 142/142, media 4/4, extended 942/942; total 1,088/1,088. Three new preference normalization/scope tests are included in critical (not additive). No failures, skips or cancellations. See summary.json and TAP logs.

Chromium via injected asset/HTTP bridge to actual synthetic backend: onboarding 8/8 checkpoints; receipt 4/4 checkpoints. Final receipt rerun after desktop-only CSS layout correction passed all four, including side-by-side desktop assertion, saved preferences, invalid text rejection, immutable receipt, mobile width. No direct browser navigation, Windows or hardware claim. Node suite began before final CSS-only correction; no Node code was modified afterward. Initial receipt log retained.

Remaining blockers: no direct historical opening-balance migration; no shared receipt configuration, full provisioning wizard or mutable operational policy; Android toolchain not rechecked this batch; no physical Windows, phone LAN, printer or independent UAT. No production go-live.
