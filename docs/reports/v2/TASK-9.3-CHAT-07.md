# CHAT 07 - TASK 9.3 - MAP FIRST UI
- Date: 2026-12-11T22:16:38.555Z
- Mode: apply
- Original CommunityMap SHA256 matched Task 9.2.
- Proposed TSX parse: PASS (0 diagnostics).
- Existing code outside CommunityMap and added CSS import preserved.
- APPLIED: apps/web/src/pages/community/MutualAidWorkspace.tsx
- CREATED: apps/web/src/pages/community/charity-map-first-v2.css
- Map provider, data adapters, feature flags, API, schema and shared Header/Router unchanged.
- Location directory search remains inside existing directory; organization/campaign requires selected area.
- All tab still uses existing activity-only adapter.
- Marker data remains area-based; no clustering or fake coordinates.
- Mobile uses collapsible lower panel (not drag sheet).
- Browser QA / Production / Foundation compatibility: NOT VERIFIED.
- Phase acceptance: NOT ACCEPTED.

## Frontend checks
- Frontend typecheck : PASS (exit 0)
- Frontend build : PASS (exit 0)
- Backend checks: NOT RUN (no backend changes).
- Local/Production API and browser checks: NOT RUN.
- Commit/push/deploy: NOT RUN.
