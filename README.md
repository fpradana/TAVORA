# TAVORA — Beta 0.1 / RC114

Restaurant operating system for Indonesia. This repository is a migration of the existing RC114 Unified QA Handoff, not a rewrite or a production release.

- **Frozen package:** [rc114/README_RC114_START_HERE.txt](rc114/README_RC114_START_HERE.txt)
- **Application sources:** `rc114/app/`
- **QA and release evidence:** `rc114/qa/`, `rc114/release/`
- **Portable project context:** [docs/project-context/PROJECT_CONTEXT.md](docs/project-context/PROJECT_CONTEXT.md)
- **Agent instructions:** [AGENTS.md](AGENTS.md)

Keep the verified RC114 package intact: new context files live outside the package so its original manifest remains valid. Do not overwrite or delete operational data. Synthetic local evaluation only; commercial release remains HOLD.

## First steps

1. Read AGENTS.md, project context and RC114 start guide.
2. Verify package integrity. Use Node 22.x (>=22.13, <23 as declared by the app). Do not upgrade dependencies to bypass an environment issue.
3. For Windows use the original package scripts. For Linux/cloud use the corresponding verified Python/Node entry points. Create the QA output directory outside rc114; it must not exist beforehand.
4. Track actual QA evidence and unresolved acceptance gates. Do not mark unseen tests PASS.
