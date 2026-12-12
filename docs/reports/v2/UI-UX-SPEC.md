# COMMUNITY CONNECT V2.0 - UI/UX SPEC

Status: DRAFT CONTRACT
Owner: CHAT 01

## Layouts

- Shared Header: six primary sections.
- Marketplace: conventional full-width website.
- Community: existing social rails and feed.
- Personal Management: dedicated account/activity workspace.
- Full Workspace: Map, Nova and Messenger.
- Admin and Auth: preserve specialized layouts.

## Proposed design tokens

- Font: Be Vietnam Pro.
- Primary: #176B50.
- Surface: #FFFFFF.
- Secondary surface: #F5F7F6.
- Maximum container: 1440px.
- Section spacing: 48-64px.
- Component spacing: 16-24px.
- Radius: 8-12px.
- Responsive breakpoints: 640, 768, 1024, 1280px.

## Component reuse

Reuse Button, IconButton, Input, Textarea, Select,
FileUpload, Pagination, Tabs, Modal, ConfirmDialog,
Loading, Skeleton, EmptyState, ErrorState, Avatar,
AccountMenu and HeaderSearch.

Do not globally restyle Community or Admin.

## Accessibility

Keyboard navigation, visible focus, semantic labels,
responsive menus, accessible dialogs and error feedback.

## Integration

Shared Header must preserve auth-aware actions.
Do not duplicate realtime subscriptions.
Guest links must not bypass protected routes.
Shared Footer must not obstruct immersive workspaces.
