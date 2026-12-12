# COMMUNITY CONNECT V2.0 — CHAT 02 → CHAT 03

## Trạng thái chuyển giao
- Người dùng xác nhận bố cục Trang chủ Revision 04 đạt yêu cầu: USER VISUAL PASS.
- CHAT 02 chốt bố cục, loại bỏ dữ liệu giả lập và chỉ sử dụng API thật trong lần closeout này.
- Không đánh đồng USER VISUAL PASS với MASTER ACCEPTED; xem kết quả kiểm thử bên dưới.
- CHAT 03 có thể chuẩn bị Phase 03 (Charity Marketplace UI/UX) độc lập; lỗi tích hợp Home chưa xử lý xong vẫn thuộc CHAT 02/MASTER. Không tự ý mở quyền truy cập để làm dữ liệu xuất hiện.

## Phạm vi và contract cần giữ
- Root: `D:\Du An\thien nguyen`; React/Vite/TypeScript; Express/Prisma; MySQL Local, TiDB Production.
- Foundation CHAT 01: SharedHeader, SharedFooter, WorkspaceFrame, site-layout-contract.ts, site-foundation.css; giữ nguyên Router, route guards, document flow và 6 mục Header.
- Primary #176B50, nền #FFFFFF / #F5F7F6, Be Vietnam Pro, container tối đa đề xuất 1440px.
- HomePage.tsx giữ nguyên wrapper/shared layout; HomeLanding.tsx và home-live.css thuộc CHAT 02. Không sửa các file Home để triển khai Phase 03 nếu chưa phối hợp.
- Trang chủ dùng các route: /mutual-aid, /mutual-aid/volunteers, /support/requests/new, /resources/new, /feed, /groups, /organizations, /campaigns, /nova. Các guard hiện có giữ nguyên.
- Public preview dùng workspaceApi.feed và request từ workspace-api; endpoint /support/requests, /resources, /volunteer/tasks, /public/organizations, /public/campaigns. Không tự suy đoán query filter hoặc bypass auth.
- Ảnh tương trợ sử dụng AidCatalogCover hiện có; ảnh post và ảnh bìa/branding gọi API đã lọc. Chỉ hiển thị bản ghi thật, không tạo số liệu quyên góp/tiến độ giả.

## Chỉ thị CHAT 03 — Phase 03
- Đọc Foundation và báo cáo này, chỉ khảo sát source trực tiếp liên quan Mutual Aid, không lặp audit toàn hệ thống.
- Thiết kế trang danh mục thiện nguyện theo Marketplace: full-width, không social rails, danh mục Cần hỗ trợ / Cho tặng / Tình nguyện, tìm kiếm/lọc, phân trang/empty/error/loading, ảnh và thông tin thật; chi tiết và biểu mẫu nhất quán.
- Giữ logic đăng ký/tiếp nhận, quyền truy cập và trạng thái nghiệp vụ hiện có; CHAT 04 phụ trách logic Backend/Hoạt động của tôi. Messenger chỉ hỗ trợ trao đổi, không bắt buộc.
- Chốt route/filter chính thức với CHAT 02 và CHAT 04 trước khi thay đổi contract liên quan; nếu thiếu API thì đề xuất có bằng chứng, không tự sửa Backend/schema.
- Không tạo dữ liệu giả trên Production; không sửa shared layout, không migration hoặc commit/push/deploy ngoài điều phối MASTER.
- Sinh PowerShell chỉnh trực tiếp source và batch test; báo cáo HANDOFF-CHAT-03.md, ghi rõ lỗi còn tồn tại, không tự ACCEPTED.

## Kiểm thử và tích hợp
- Kiểm thử responsive, detail/form, API data parity, quyền guest/auth, empty/error, media; chạy build/typecheck và kiểm tra diff.
- Local http://localhost:5173; backend http://127.0.0.1:3000. MASTER điều phối GitHub/Vercel/Render; không migration TiDB cho thay đổi UI.
- Kết quả closeout CHAT 02 được đính kèm dưới đây.


---
# COMMUNITY CONNECT V2.0 — HANDOFF CHAT 02

- Date: 2026-12-12T01:05:05.1096996+07:00
- Phase: 02 — Home Page Redesign
- Status: USER VISUAL PASS (Revision 04); LIVE-ONLY CLOSEOUT; TECHNICAL AND MASTER ACCEPTANCE PENDING
- Branch: main
- HEAD before: 484cef961e8fd8d91cd09b2a796e74a791ac1654
- HEAD after: 484cef961e8fd8d91cd09b2a796e74a791ac1654
- Commit/push/deploy: NOT EXECUTED by CHAT 02.

## Task results
- 02.1: Initial audit previously completed.
- 02.2: Foundation handoff received; landing design and component mapping implemented.
- 02.3: Hero / About implemented.
- 02.4: Community / Charity implemented.
- 02.5: Organization / Campaign introductions implemented.
- 02.6: Nova information/conditional CTA; existing SharedHeader/SharedFooter retained.
- 02.7: Batch checks below; unresolved checks not accepted.
- 02.8: Handoff to CHAT 03 prepared; production integration pending MASTER.

## Source scope
- HomePage.tsx — unchanged in Revision 04; existing shared layout retained.
- apps/web/src/pages/home/HomeLanding.tsx — seven approved sections, real API previews only; guard waits for resolved auth state.
- apps/web/src/pages/home/home-live.css — scoped styling; approved CTA spacing retained; unused preview assets not referenced or deleted.
- Removed preview query mode, sample records and stock-image references from HomeLanding; no database writes. User visual approval does not establish API parity.
- Actual data parity, media availability and signed-in access remain to be verified.
- No changes to backend, API clients, database, schema, migration, feature flags or production configuration by this script.
- Existing auth/route guards retained; Nova CTA follows existing frontend flag.

## Automated checks
- Foundation unit test: PASS (exit 0)
- Frontend typecheck: PASS (exit 0)
- Frontend build: PASS (exit 0)
- Git diff check (whole tree): FAIL (execution error)
- Git diff check (Home tracked changes): FAIL (execution error)
- Foundation integrity: PASS - protected file hashes unchanged
- Browser runner: PASS (exit 0) (individual statuses authoritative; exit 0 alone does not establish coverage)
- Browser evidence: docs/reports/v2/CHAT02-EVIDENCE-20261212-010330-361
- Authenticated / authorization regression: NOT RUN unless independently verified.
- Production / revision / deployment: NOT RUN.

## Browser results
- PASS: Live content 1920px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 1920px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":2,"network":["401:fetch","failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 1920px — {"statuses":{"support":200,"community":200,"campaigns":200,"organizations":200},"clientErrors":[]}
- REVIEW: Console 1920px — 2 console errors; network status/type: 401:fetch, failed:fetch, failed:fetch, failed:fetch, failed:fetch; raw messages omitted
- PASS: Live content 1440px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 1440px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":0,"network":["failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 1440px — {"statuses":{"organizations":200,"campaigns":200,"support":200,"community":200},"clientErrors":[]}
- PASS: Console 1440px — No console errors during observation
- PASS: Live content 1024px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 1024px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":0,"network":["failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 1024px — {"statuses":{"organizations":200,"campaigns":200,"support":200,"community":200},"clientErrors":[]}
- PASS: Console 1024px — No console errors during observation
- PASS: Live content 768px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 768px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":0,"network":["failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 768px — {"statuses":{"organizations":200,"campaigns":200,"support":200,"community":200},"clientErrors":[]}
- PASS: Console 768px — No console errors during observation
- PASS: Live content 430px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 430px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":0,"network":["failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 430px — {"statuses":{"organizations":200,"campaigns":200,"community":200,"support":200},"clientErrors":[]}
- PASS: Console 430px — No console errors during observation
- PASS: Live content 390px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 390px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":0,"network":["failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 390px — {"statuses":{"organizations":200,"campaigns":200,"support":200,"community":200},"clientErrors":[]}
- PASS: Console 390px — No console errors during observation
- PASS: Live content 360px — 3/3 cards match observed API IDs; 3 decoded images; zero records does not establish data integration
- PASS: Guest 360px — {"sections":["hero","about","community","charity","organizations","campaigns","nova"],"header":1,"footer":1,"main":1,"h1":1,"overflow":false,"innerScroll":false,"sidebar":0,"stock":0,"records":3,"images":3,"links":["/mutual-aid","#cc-landing-about","/feed","/groups","/mutual-aid","/support/requests/new","/resources/new","/mutual-aid/volunteers","/organizations","/campaigns","/nova"],"errors":0,"consoleErrors":0,"network":["failed:fetch","failed:fetch","failed:fetch","failed:fetch"]}
- PASS: API state 360px — {"statuses":{"organizations":200,"campaigns":200,"support":200,"community":200},"clientErrors":[]}
- PASS: Console 360px — No console errors during observation
- PASS: Keyboard CTA — Focus and Enter navigation
- PASS: CTA /feed — Reached /feed; not a full business-flow test
- PASS: CTA /groups — Reached /login; not a full business-flow test
- PASS: CTA /mutual-aid — Reached /mutual-aid; not a full business-flow test
- PASS: CTA /mutual-aid/volunteers — Reached /mutual-aid/volunteers; not a full business-flow test
- PASS: CTA /organizations — Reached /login; not a full business-flow test
- PASS: CTA /campaigns — Reached /login; not a full business-flow test
- PASS: CTA /support/requests/new — Reached /login; not a full business-flow test
- PASS: CTA /resources/new — Reached /login; not a full business-flow test
- PASS: Nova guest guard — Redirected to login
- PASS: CSS scope /feed — Landing root not present outside home; visual regression still requires review
- PASS: CSS scope /map — Landing root not present outside home; visual regression still requires review
- PASS: CSS scope /mutual-aid — Landing root not present outside home; visual regression still requires review
- PASS: Charity category tabs — Selection and rendering observed; API parity not established
- PASS: Sample query disabled — No preview UI or fixture records
- PASS: Guest API community — HTTP 200; list count 2; public transport probe only
- PASS: Guest API support — HTTP 200; list count 1; public transport probe only
- PASS: Guest API resource — HTTP 200; list count 1; public transport probe only
- PASS: Guest API volunteer — HTTP 200; list count 0; public transport probe only
- PASS: Guest API organizations — HTTP 200; list count 1; public transport probe only
- PASS: Guest API campaigns — HTTP 200; list count 1; public transport probe only
- NOT RUN: Authenticated / RBAC browser regression — No authenticated test session supplied; no credentials requested or fabricated

## Git working tree (after batch; includes other work packages)
```text
 M apps/web/src/features/community/CommunityRightSidebar.tsx
 M apps/web/src/features/community/HeaderSearch.tsx
 M apps/web/src/features/community/WorkspaceFrame.tsx
 M apps/web/src/features/organizations/organization-branding-capability.ts
 M apps/web/src/pages/home/HomePage.tsx
 D docs/reports/COMMUNITY-CONNECT-V1.2-MASTER-DEVELOPMENT-PLAN.md
 D docs/reports/PRODUCTION-AUDIT-REPORT.md
 D docs/reports/PRODUCTION-DEFECT-REPORT.md
 D docs/reports/PRODUCTION-DEPLOYMENT-REPORT.md
 D docs/reports/PRODUCTION-FINAL-ACCEPTANCE.md
 D docs/reports/PRODUCTION-FIX-REPORT.md
 D docs/reports/PRODUCTION-TEST-REPORT.md
 D docs/reports/WEB-ACCEPTANCE-CHECKLIST.md
?? apps/web/public/cc-home-photos/
?? apps/web/src/layouts/SharedFooter.tsx
?? apps/web/src/layouts/SharedHeader.tsx
?? apps/web/src/layouts/site-layout-contract.ts
?? apps/web/src/pages/home/HomeLanding.tsx
?? apps/web/src/pages/home/home-live.css
?? apps/web/src/pages/home/home-photos.css
?? apps/web/src/styles/site-foundation.css
?? apps/web/tests/site-layout-contract.test.mts
?? docs/reports/v2/
```

## Remaining acceptance conditions
- Resolve any FAIL/REVIEW and rerun affected batch.
- User confirmed visual layout PASS in Revision 04; no further redesign requested. Live data parity and authenticated regression remain separate conditions.
- MASTER coordinates commit, GitHub, Vercel and Render verification.
- No TiDB migration required for this frontend-only change.
- Phase 02 ACCEPTANCE: PENDING.