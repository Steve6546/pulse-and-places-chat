# Current work
- [x] Inspect repository updates #5–#8 and applied migration history
- [x] Repair missing migration snapshot links without changing data
- [ ] Fix and test long-message send/edit/read/save paths with consistent limits
- [ ] Review prompt, server/channel and recent-update flows; fix confirmed regressions
- [ ] Run type checks, tests, lint, independent review and browser verification

# Preserved requirements
- Keep old messages; load history progressively; never automatically delete them
- Do not rewrite previously sent messages or existing saved records
