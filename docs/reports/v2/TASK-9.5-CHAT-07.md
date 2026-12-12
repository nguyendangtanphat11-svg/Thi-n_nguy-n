# CHAT 07 - TASK 9.5 - MARKERS SEARCH CLUSTERING
- Date: 2026-12-11T22:32:57.689Z
- Mode: apply
- apps/web/src/pages/community/InteractiveAidMap.tsx: source guard and proposed parse PASS; change ready
- apps/web/src/pages/community/MutualAidWorkspace.tsx: source guard and proposed parse PASS; change ready
- Cluster logic unit assertions: PASS (synthetic inputs only; no fixture data written).
- APPLIED: scoped map source and CSS only.
- Low zoom: group positive loaded counts within 48 world pixels; anchor is an existing representative point. Zoom >=9: area markers; identical coordinates may still overlap.
- Cluster click zooms; selected area excluded from groups; default hides empty markers, optional checkbox restores them.
- Search typing opens existing panel for area suggestions; no new API requests on keystrokes.
- No new package, backend, schema, env, shared router or Header changes.
- Runtime map, real data, browser, Production, Foundation: NOT VERIFIED.
- Phase acceptance: NOT ACCEPTED.

## Frontend checks
- Frontend typecheck : PASS (exit 0)
- Frontend build : PASS (exit 0)
- Backend checks: NOT RUN (no backend changes).
- Local/Production API and browser QA: NOT RUN.
- Commit/push/deploy: NOT RUN.
