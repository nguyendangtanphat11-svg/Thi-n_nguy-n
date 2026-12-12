# CHAT 07 - TASK 9.4 - MAP DATA INTEGRATION
- Date: 2026-12-11T22:26:57.702Z
- Mode: apply
- apps/web/src/pages/community/MutualAidWorkspace.tsx: source guard and proposed parse PASS; changes=7
- apps/web/src/pages/community/InteractiveAidMap.tsx: source guard and proposed parse PASS; changes=1
- Map data source applied; no backend, database, shared route/Header or env changes.
- All: support/resource/volunteer + bounded org/campaign + existing paged public location directory when enabled.
- Public directory rows require explicit valid public area ID. Missing/unknown area rows remain excluded. Valid public areas without coordinates remain list-only.
- Counts are loaded records, not system totals. Location category/search and paging can still use existing directory controls.
- Directory query uses q/areaId only. Runtime contract/response parity NOT VERIFIED.
- Browser QA / Production / Foundation compatibility: NOT VERIFIED.
- Phase acceptance: NOT ACCEPTED.

## Frontend checks
- Frontend typecheck : PASS (exit 0)
- Frontend build : PASS (exit 0)
- Backend checks: NOT RUN (no backend changes).
- Local/Production API and browser QA: NOT RUN.
- Commit/push/deploy: NOT RUN.
