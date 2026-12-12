# CHAT 07 - TASK 9.6A - VIETNAM VIEW AND WHEEL ZOOM
- Date: 2026-12-11T22:37:10.072Z
- Mode: apply
- Source guard and proposed TSX parse: PASS.
- APPLIED: NationalAidMap only.
- Camera restriction: approximate Vietnam-focused rectangle; not a border mask.
- minZoom 5 (4 for short canvas), maxZoom 18; gestureHandling greedy.
- National reset uses fixed viewport even when there are no markers; clears local location and pending location request.
- Existing cluster logic, detail map, API, schema, Header/Router and environment unchanged.
- Browser wheel/trackpad/touch, pan limits and mobile fit: NOT RUN.
- Production and Foundation compatibility: NOT VERIFIED.
- Phase acceptance: NOT ACCEPTED.

## Frontend checks
- Frontend typecheck : PASS (exit 0)
- Frontend build : PASS (exit 0)
- Backend checks: NOT RUN (no backend changes).
- Local/Production API and browser QA: NOT RUN.
- Commit/push/deploy: NOT RUN.
