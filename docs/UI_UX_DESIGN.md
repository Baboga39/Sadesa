# UI/UX Design Specification
## Chemical MSDS Portal — Modern SaaS + Minimalist + Premium Enterprise

---

## 1. Design Direction & Tokens

- **Aesthetic**: Modern SaaS, minimalist, high-craft enterprise (inspired by Linear, Vercel, Stripe, Notion, Apple).
- **Color System**:
  - Primary Accent: `#2563EB` (`primary`), Hover `#1D4ED8` (`primary-hover`)
  - Backgrounds: `#FFFFFF` (main), `#F8FAFC` (secondary), `#F1F5F9` (subtle surface)
  - Text: `#111827` (primary), `#64748B` (secondary), `#94A3B8` (muted)
  - Borders: `#E2E8F0` (`1px solid`)
  - Semantic: Success `#16A34A`, Warning `#F59E0B`, Error `#DC2626`, Info `#3B82F6`
- **Typography (`Inter`)**:
  - Display / Hero Title: `28px–32px`, `font-semibold (600)`, `tracking-tight (-0.025em)`
  - Page Title: `20px–24px`, `font-semibold (600)`, `tracking-tight`
  - Section Heading: `16px`, `font-semibold (600)`
  - Card Title: `15px–16px`, `font-semibold (600)`
  - Body: `14px`, `leading-relaxed (1.6)`
  - Labels / Badges / Metadata: `11px–12px`, `font-medium (500)`, `tabular-nums` for codes, versions, dates, counts
- **Spacing & Radius**:
  - 4px / 8px spatial grid (`gap-4`, `p-5`, `p-6`, `py-8`, `py-12`)
  - Border radius: `8px` (small buttons/inputs), `10px–12px` (cards/dialogs), `16px` (hero/QR frame)
  - Subtle elevation: `shadow-subtle` at rest, `shadow-card` on hover, `shadow-elevated` on modals/popovers.

---

## 2. Screen-by-Screen Layout & Responsive Specification

### Public Portal (Mobile-First: 375px → 768px → 1440px)

1. **Chemical Library Homepage (`/`)**
   - **Layout**: Sticky `56px` minimal header (`BrandMark` + `"Safety Data Portal"`), centered-max-width (`max-w-5xl`) hero + search + responsive grid (`1 col` mobile, `2 cols` tablet, `3 cols` desktop).
   - **Visual Hierarchy**: Subtle repository badge → `"Chemical Safety Library"` → subtitle → prominent `44px` search bar (`/` shortcut on desktop, clear button) → chemical count → clean white cards (`Code` monospace chip + `EN`/`VI` badges + Chemical Name + description + revision date + `View MSDS →`).
   - **Mobile**: Full-width search bar, single-column stacked cards with `≥ 44px` touch targets, zero horizontal overflow.

2. **Chemical Detail Page (`/chemicals/:id`)**
   - **Layout**: Breadcrumb (`Library / Chemical Name`) → Chemical summary card (`max-w-3xl`) → 2-column language selection grid (`1 col` mobile, `2 cols` tablet/desktop).
   - **Visual Hierarchy**: Monospace code badge + active status dot → Chemical Name → description → distinct `English (EN)` and `Vietnamese (VI)` cards with PDF icon, version (`v3`), revision date, file size, and `"Open document"` CTA. Unavailable languages are omitted.

3. **MSDS Document Viewer (`/chemicals/:id/documents/:docId`)**
   - **Layout**: Sticky minimal toolbar (`Back`, Chemical Name + Language badge + metadata, Zoom `- / % / +`, `Download PDF`) + full-bleed `#F8FAFC` reading canvas + floating bottom pagination pill (`Page X of Y`).
   - **Mobile**: Full-width canvas fitting viewport width (`fitScale`), compact toolbar, touch-friendly pagination pill.

### Admin Portal (Desktop-First SaaS + Mobile Drawer)

4. **Admin Login (`/admin/login`)**
   - **Layout**: Centered `max-w-sm` card on `#F8FAFC` with subtle dot-grid backdrop, `BrandMark`, clean form with `id`/`name` attributes, inline validation, and return link.

5. **Admin Dashboard (`/admin`)**
   - **Layout**: Collapsible `240px` sidebar (`Overview`, `Chemicals`, `Documents`, `QR Code`, `Settings`) + `56px` top bar with breadcrumbs & user menu.
   - **Visual Hierarchy**: Header + Quick CTAs → 4 KPI cards (`Total Chemicals`, `Active Chemicals`, `Total Documents`, `Recently Updated` with tabular numbers) → 2/3 `Recently Updated Documents` + 1/3 `Quick Actions` & `Recent Activity` timeline.

6. **Chemical Management (`/admin/chemicals`)**
   - **Layout**: Header + `Add Chemical` CTA → Search & segmented status filter (`All`, `Active`, `Inactive`) → clean bordered table (`overflow-x-auto` on mobile) → Add/Edit Dialog, View Detail Dialog, and Activate/Deactivate Confirmation Dialog.

7. **Document Management & Upload (`/admin/documents`)**
   - **Layout**: Header + `Upload MSDS` CTA → Search + Language/Status segmented filters → Document table → Drag-and-Drop PDF Upload Dialog (with progress bar, PDF validation, and replace confirmation) + Timeline Version History Dialog (`Current` vs `Archived` + restore confirmation).

8. **QR Code Management (`/admin/qr-code`)**
   - **Layout**: Header + `Print Poster` CTA → Centered print-ready card (`max-w-xl`) with high-contrast QR SVG frame, `"This QR Code provides access to the public Chemical MSDS Library."`, Public URL copy bar, `Download PNG`, `Download SVG`, and `Open Portal`.
