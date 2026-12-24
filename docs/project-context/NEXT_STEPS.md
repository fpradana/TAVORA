# Next steps

1. Inspect repo, requirements, manifests and local build scripts. Use correct Node 22.x environment; report mismatch.
2. Reproduce baseline in fresh synthetic external QA destination. Check package-mode first, then full mode if all browser probes pass. Record actual results and do not relax checks.
3. Review failed or blocked cases; reproduce proven defects and add regression tests. Do not create RC115 for cosmetic progress or expand scope.
4. Run independent supervised web UAT and capture human evidence when owner can test. Keep Windows/physical hardware NOT_RUN if not available from cloud.
5. Plan native device, offline recovery, LAN, printer, PostgreSQL/RLS, provider and production security acceptance separately. Owner approval before commercial deployment.
6. On each checkpoint update SESSION_HANDOFF.md, record actual commit hashes, precise test commands/results, remaining blockers and next action. For phone-based development, commit portable context with the source so other AI tools can continue without chat history.
