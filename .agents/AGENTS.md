# Project Rules

- Whenever writing or modifying code—including new features, feature fixes, etc. (excluding adding new exams in LC Edu)—you must always automatically update the single version number in [version.ts](file:///d:/Project/WebSite/LCEdu/src/config/version.ts).
- Version format: `ver:<year (2025=0, 2026=1)>.<month>.<day>.<hour><minute>`
  Example for 22/07/2026 at 23:51 -> `ver:1.7.22.2351`
- **CORE SOURCE LANGUAGE RULE (FULL TRANSITION TO TYPESCRIPT)**:
  - **COMPLETELY STOP WRITING NEW CODE IN JAVASCRIPT (.js)**: 100% of new logic, features, components, services, and utils MUST be written in TypeScript (`.ts`, `.tsx`) inside `src/`.
  - **LEGACY .js FILES**: Have been removed from the main execution flow (bundled directly into Vite modules). Do not extend or add runtime dependencies on legacy `.js` files. All business logic imports must go through the corresponding TypeScript module.

# SEARCHABLE PICKER MODAL STANDARD (EXAMS / LESSONS / DATA)
- **Never use raw `<select>` elements for long lists of exams, lessons, quizzes, classes, or data**: Every system item selector (exam picker, lesson picker, Quiz LC picker, class picker, etc.) MUST be rendered as a **floating panel / modal** with a real-time search input, a scrollable list clearly displaying titles and metadata (subject, grade level, status), and click-to-select with auto-close. For small fixed option groups (such as grade levels), prefer a button grid (Segmented Control / Button Grid) over `<select>`.

# SYSTEM-WIDE INPUT EDITOR STANDARD: NHẬP LIỆU LC (LCRichEditor / LCInputEditor)
- **Mandatory Rule**: Any page in the LC Edu system with a text input or content editor (posts, comments, messages, question authoring, notes, discussions, etc.) MUST use the shared LC Edu editor named **"Nhập liệu LC"** (`LCRichEditor`, alias `NhapLieuLC` / `LCInputEditor` at `src/components/LCRichEditor.tsx`).
- **Mandatory Core Features Built into Nhập liệu LC**:
  1. **Markdown & LaTeX**: Full text formatting (bold, italic, underline, code, lists) and both inline `$LaTeX$` and block `$$LaTeX$$` math formulas.
  2. **User Tagging**: Supports `@lcid` tagging with a real-time suggestion menu.
  3. **Standalone Image Upload Button (ImgBB)**: Dedicated image picker that automatically compresses/optimizes to WebP, uploads directly to ImgBB cloud storage via the LC Edu API Key, and inserts Markdown image syntax `![name](url)`.
  4. **Standalone File Upload Button (ImgBB)**: Dedicated file picker supporting all file formats (PDF, Word `.docx`, Excel `.xlsx`, PowerPoint `.pptx`, Text, Zip, etc.), automatically enforcing a reasonable size limit (default max 25MB) and storing safely on ImgBB, inserting Markdown file link syntax `📎 [filename](url)`.
- **Never use raw `<textarea>` or `<input type="text">` elements** for user content authoring areas anywhere in the system.

# SHARED LARGE FLOATING MODAL STANDARD (LCFLOATINGMODAL)
- Any feature requiring a large interactive overlay on screen (similar to the LCAI Assistant modal on the Navbar, ImgBB image picker/uploader, resource browser, etc.) MUST use the shared `LCFloatingModal` component at `src/components/LCFloatingModal.tsx`.
- Do not re-implement ad-hoc overlay/backdrop/modal wrappers in individual child components, to ensure consistent sizing, border radius (`rounded-3xl`), backdrop blur (`backdrop-blur-sm`), and `Esc` key dismissal.

# WEB ENVIRONMENT & HOSTING RULES (STRICTLY MANDATORY)
- **Staging / Test Web**: `https://lcedu-vn.web.app` (Firebase Hosting site: `lcedu-vn`). When deploying a test build or whenever the staging site is on a lower version, ALWAYS deploy synchronously to `lcedu-vn`.
- **Production Web**: `https://lceduvn.web.app` (Firebase Hosting site: `lceduvn`). Only deploy to this site when the user explicitly requests a production / official deployment.
- **Staging Sync Rule**: Whenever deploying to production or detecting that staging (`lcedu-vn`) is behind the current source/build version, the Agent must automatically deploy the update to `https://lcedu-vn.web.app` as well so staging never falls behind.
- **NEVER CREATE OTHER SITES**: Do not create any additional sites, preview channels, or domains other than the two fixed sites above.

# IDENTITY, AUTHENTICATION & NO-MOCK-DATA STANDARD (STRICTLY MANDATORY)

### 0. Agent Test Account
- **LCID**: `lcedu`
- **Email/Google**: `lcedu.vn@gmail.com`
- **Password**: `03/06/25_LCEdu.vn`
- *Note*: Use this account when the Agent needs to sign in, authenticate, or test user/system features.

### 1. Strictly Forbid Fake/Mock Data in All Cases
- `lcedu.vn` is NOT a website and is NOT an LC Edu email domain. NEVER append `@lcedu.vn` to LCID, CodeID, or any data.
- Strictly FORBIDDEN to use or generate fake info, fake emails, mock data, or simulated placeholders in the auth system or database.
- STRICTLY FORBIDDEN TO CREATE MOCK / SAMPLE LESSONS OR EXAMS IN THE SYSTEM: Do not inject sample lessons or sample exams (mock/sample data) into `/learn` or `/exam`. When a user creates a new item or opens an empty page, it must be completely empty (empty state) with no pre-populated mock data.
- Every email sent to Firebase Auth must be a real user email stored in Firestore or directly provided by the user.

### 2. LCID Is the Official Login Identifier
- **LCID is the official login and identity method for users**.
- Email plays only a secondary role (for recovery or as the underlying credential in Firebase Auth).
- Google Login is also a secondary method.

### 3. Store & Load Data by CodeID, Display by LCID
- **Official Data Storage Key**: All user data in Firestore MUST be stored under CodeID (`users/{codeId}`).
- **When loading data**: Must load by CodeID (`users/{codeId}`).
- **When writing (save/update) data**: Must write by CodeID (`users/{codeId}`).
- **When rendering on UI**: Must display LCID (preserve RAW STRING, never auto-prepend `@`).

# AGENT HANDOVER & ONBOARDING PROTOCOL (MANDATORY - SAVE QUOTA & AVOID EXCESSIVE READING)
Purpose: Eliminate scanning large batches of files that waste tokens/quota and slow down execution. Ensure 100% continuity between Agent sessions.

### 1. SESSION START (ONBOARDING - MANDATORY FIRST STEP)
- **FORBIDDEN**: Do NOT scan entire directories or read large batches of code files before scoping the task.
- **MUST READ THESE 2 FILES FIRST**:
  1. [PROJECT_OVERVIEW.md](file:///d:/Project/WebSite/LCEdu/PROJECT_OVERVIEW.md): Understand the overall system architecture, folder structure, and Key Files Map.
  2. [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Read **"Trạng thái hiện tại"** and **"Nhật ký phiên gần nhất"** to see:
     - What the previous Agent completed.
     - What work is still in progress.
     - Next Steps or notes left by the previous Agent.
- Based on those 2 files, the Agent is **ONLY ALLOWED to open and read the exact files directly relevant** to the assigned task. When reading long files, prefer specifying `StartLine`/`EndLine` to save context.

### 2. SESSION END (HANDOVER / CHECK-OUT - MANDATORY BEFORE REPORTING DONE)
- Whenever completing a task or before ending a session, the Agent **MUST UPDATE [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md)** following the standard structure:
  - **Thời gian**: `YYYY-MM-DD HH:mm`
  - **Nhiệm vụ đã thực hiện**: Brief summary of changes, features implemented, or bugs fixed.
  - **Danh sách file đã thay đổi**: File paths and their roles.
  - **Trạng thái hiện tại**: Built/tested? Any remaining errors or blockers?
  - **Chỉ dẫn cho Agent tiếp theo (Next Steps)**: 1–3 clear next actions, technical notes, or files to read next.
- If the session **changed architecture, added new modules, routes, or important config files**, the Agent must also update [PROJECT_OVERVIEW.md](file:///d:/Project/WebSite/LCEdu/PROJECT_OVERVIEW.md).

# SYSTEM HEALTH & MULTI-LANGUAGE SYNTAX CHECK (MANDATORY BEFORE BUILD/DEPLOY)
- **Automated Check**: Always run `npm run check` (or `node tools/check_system_health.js`) before every build and deploy. This command is already integrated at the start of `npm run build`.
- **Automated checks cover all code types used in the system**:
  1. **JavaScript (.js, .mjs)**: AST syntax check via Node.js CLI (`node -c`), catching `await` outside `async function`, missing/extra braces, and syntax errors.
  2. **TypeScript & TSX (.ts, .tsx)**: AST parsing and compilation via `esbuild.transformSync` (JSX syntax, generics, imports/exports, React 19 syntax).
  3. **HTML (.html)**: Scans all HTML host shells & portals, checking `<html>` open/close tags and balanced `<script>` / `<style>` pairs.
  4. **JSON config (.json)**: `JSON.parse` validation for `package.json`, `firebase.json`, `tsconfig.json`, `database.rules.json`.
  5. **Config Integrity**: Checks `EDU_CONFIG` and Firebase fields in `assets/js/config.js`.
  6. **Syntax balance and permissions in `firestore.rules`**.
  7. **Version number synchronization** between `assets/js/version.js` and `src/config/version.ts`.
- If `npm run check` reports FAIL, the Agent MUST NOT deploy and must fix all reported syntax errors first.

# TSX (REACT) PAGES & SHARED RESOURCES STANDARD
- Application pages migrated to React / TSX (such as Home, LC Edu Exam, Settings):
  - **Do not use legacy `nd-navbar.js`**: Instead, use the shared React `<Navbar />` component from `src/components/Navbar.tsx`.
  - **HTML file acts as Host Shell**: Mounts `<div id="root"></div>`, loads shared core scripts from `/assets/js/` (`config.js`, `firebase-init.js`, `canonical-auth.js`, `version.js`, `nd-accounts.js`, `cloudflare-storage.js`), and loads CSS bundle `/assets/<module>-dist/style.css` and JS bundle `/assets/<module>-dist/bundle.js`.
  - **Auth & Session Management**: Streamline sign-in/sign-out via `window.canonicalAuth` (canonical auth, custom token), `window.LCAccounts` / `window.NDAccounts` (Google-style multi-account), and Firebase Web SDK.
  - **Realtime**: Sync user data via realtime listeners (`onSnapshot` for Firestore or `onValue` for Realtime Database).

# DATA SAFETY & DATABASE PERMISSION PROTECTION STANDARD (STRICTLY MANDATORY)
To prevent add/edit/delete failures, `PERMISSION_DENIED` errors, or broken pages:
1. **"Sync Auth UID and CodeID Identity" Principle**:
   - When writing new data to any collection (`status_posts`, `comments`, `direct_messages`, `quizzes`, `timetables`, `learn_lessons`, etc.), always include `authorUid` (or `creatorUid`) from `auth.currentUser.uid` alongside `authorCodeId`/`authorLcid`.
   - In `firestore.rules`, author/creator checks MUST NOT compare only `resource.data.authorCodeId == request.auth.uid`, because `request.auth.uid` is a Firebase Auth hash while `authorCodeId` is a sequential string like `0000`, `0001`. Check flexibly across `authorUid`, `fbUid`, `getCodeIdByUid(request.auth.uid)`, and test/admin accounts (`0000`, `lcedu`).
2. **Sanitize Payload Before Writing to Firestore**:
   - Firestore throws a fatal error (`Function setDoc() called with invalid data. Unsupported field value: undefined`) if any field has value `undefined`.
   - Before calling `setDoc`, `addDoc`, or `updateDoc`, every service MUST sanitize the object (strip `undefined` keys, never serialize raw `Blob`/`File` objects).
3. **Rules for New Collections**:
   - Every new collection or subcollection created in client code (e.g., `direct_messages`, `friendships`, `teacher_verification_requests`, etc.) MUST be explicitly declared in [firestore.rules](file:///d:/Project/WebSite/LCEdu/firestore.rules).
   - Never rely on implicit rules if the operation requires specific user or admin permissions.
4. **Do Not Block Owner and Admin Profile Updates**:
   - In `users/{codeId}`, `allow update` must allow Admins (`isCallerAdmin()`) to perform admin actions (lock, unlock, verify teacher) and allow the owner to update personal info without overly narrow conditions.

# LCID PROCESSING & DISPLAY STANDARD (3 CORE PRINCIPLES)

### 1. Input Forms (User Self-Registration / Self-Edit)
- Only apply Regex validation `/^[a-zA-Z0-9_.]+$/` ON FORMS where the user types their own LCID.
- NEVER run sanitize/strip functions on an existing system LCID variable.

### 2. Data From Database / Admin (Preserve RAW STRING)
- LCIDs stored in the Database or edited by Admin MAY contain any special characters (including `@`, `#`, `$`, spaces, etc.).
- When rendering LCIDs from Database / API to the screen: Preserve 100% of the original string (RAW STRING, e.g., `{user.lcid}` or `<span>${lcid}</span>`).
- NEVER use replace, filter, or regex to strip characters from LCID when rendering UI or reading data.

### 3. Never Auto-Prepend the "@" Prefix
- "Do not prepend `@`" means: Never concatenate `@` to the START of the string if the original string does not have it.
  - ❌ WRONG: `@${lcid}`, `@${user.name}`, `LCID: @{lcid}`, `chat?@username` (when LCID is `"username"`)
  - ✅ RIGHT: `${lcid}`, `${user.name}`, `LCID: {lcid}`, `chat?username`
  - If the LCID stored in DB is already `"admin@lc"` -> display `"admin@lc"` as-is (since it's part of the original DB string, not an auto-prepended prefix).

# SYMMETRIC FEATURE PARITY RULE ACROSS LINKED PAGES
- **Mandatory Rule**: Whenever any page is enhanced, modified, or upgraded with a new feature (e.g., attached exam document, exam variants, file/interactive display mode, linked lesson, matrix structure, etc.), the Agent **MUST SIMULTANEOUSLY UPGRADE ALL LINKED PAGES** (such as Teacher `/teacher/exam`, Admin `/admin/exam`, Student Exam Portal `/exam`, and Exam Runner `/exam/?id=...`).
- **Goal**: Ensure data created on one page is read and rendered with 100% feature parity across all related pages, preventing cases where "the authoring page saves it, but the viewer/runner drops the feature or fails to load the attachment."
- **Data Layers to Keep Synchronized**:
  1. **Schema & Engine Parser**: `parseExamAny`, `e:1.10.23.2329`, `e:0.0.0.0`, and Firestore services must always preserve and restore all extended fields (`attachedDocument`, `examDisplayMode`, `examVariants`, `variantShuffleMode`, `linkedLessonId`, `linkedLessonTitle`, etc.).
  2. **Preview & Runner**: Every Preview/Runner component (`RunnerTab`, `ExamInspectionModal`, `ExamReader`) must receive full data props to render the exact file and exam mode as production.
  3. **User Interface**: File cards, file preview buttons, and file/interactive mode toggles must work consistently across admin, teacher, and student pages.

# UI COPYWRITING STANDARD (VIETNAMESE END-USER UI)
- NEVER copy parenthetical explanations or notes from the user's prompt verbatim into the UI (e.g., if the user explains `đồng (thỏi trong game)`, the UI label must only show `Đồng`).
- NEVER insert raw URLs or route paths (like `/admin/exam`, `/admin/learn`, `/teacher/exam`...) into UI headings, banners, or visible text. Paths belong only in `href` or technical attributes; visible labels must be natural, refined Vietnamese.
- UI labels must be concise and use standard terminology.
- Avoid AI-sounding buzzwords in Vietnamese UI copy (e.g., `"hệ sinh thái"`, `"thúc đẩy"`, `"đột phá"`, `"tối ưu hóa"`, `"vượt trội"`, `"hỗ trợ đắc lực"`).

# MODERN UI/UX DESIGN STANDARD & ANTI-"AI SLOP"
- **Anti-Generic Mandate**:
  - Avoid generic "centered hero + 3 identical icon/emoji cards" layouts.
  - Prefer modern Bento Grid layouts (asymmetric grids, large 16–24px border radii, clear visual hierarchy).
  - Use spatial depth: subtle hairline borders (`border: 1px solid rgba(255,255,255,0.08)`), glassmorphism `backdrop-filter: blur()`, ambient glow.
  - Refined Dark Mode: Never use pure `#000000`; use deep charcoal tones (`#0A0D14`, `#0D1117`, `#0F172A`).
- **Component Completeness**:
  - Every button, input, and card must define all states: `default`, `hover`, `active`, `focus-visible`, `disabled`.
  - Always design `Skeleton Shimmer` loading states and `EmptyState` views when no data exists.
- **Micro-interactions & Smoothness**:
  - Smooth transitions: `transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1)` (150ms–250ms).
  - Tactile visual feedback: lift 2px on hover (`translateY(-2px)`), subtle scale `0.98` on click.
- **Accessibility (a11y)**:
  - Ensure WCAG AA/AAA color contrast.
  - Icon buttons must have `aria-label`.
  - Minimum touch target size 44x44px.

# MANDATORY UI EDITING & NEW PAGE PROTOCOL (ASTRYX DESIGN SYSTEM PROTOCOL)
Meta's open-source **Astryx** design system (`meta/astryx`) is integrated locally at `tools/astryx/`. When creating new pages or editing/refactoring any UI in LC Edu, the Agent MUST follow this protocol:

### 1. Templates Over Scratch
- **Never build from scratch**: Always reference Astryx's standard structural templates and layouts (`tools/astryx/packages/core/src/` and sample templates):
  - App Shell: Keep a unified AppShell architecture (fixed `Navbar`, smooth-scrolling main viewport, Bento / Section grid).
  - Layout Zones: Clearly separate header, side panel/sidebar (if any), main feed, action bar, and detail view.
  - Component Composition: Avoid meaningless nested `<div>` wrappers; use constrained containers (`max-w-* mx-auto`) with consistent spacing/gaps.

### 2. Astryx Component Conventions (`tools/astryx/packages/core/src/`)
- Before designing an interactive component (Modal, Drawer, Dialog, DropdownMenu, Tabs, Toast, Tooltip, EmptyState, CommandPalette, Breadcrumbs, SegmentedControl...), check the corresponding component in `tools/astryx/packages/core/src/` to inherit its logic, ARIA semantics, state transitions, and layout props.
- **Prop Conventions**:
  - Buttons, labels, tabs, and badges receive display strings via explicit props (or label elements).
  - Boolean state props must start with `is` or `has` (e.g., `isOpen`, `isDisabled`, `isLoading`, `hasBorder`, `hasBackdrop`).
  - All form controls / inputs must accept `value` and `onChange` (controlled components).
  - Dense data (tables/lists): Prefer row-based layouts (Table, List/Item, Divider) rather than wrapping every row in separate Cards. Use Badges only for counts, quantitative metrics, or short status tags.

### 3. Self-Check & Visual Polish Before Handover
- **Style & Token Standards**:
  - Do not scatter random hardcoded hex colors (`#123456`) in inline styles. Use Tailwind CSS color tokens (or CSS tokens) with clear hierarchy: primary, secondary, slate/zinc, surface, border, accent.
  - Check `EmptyState` when no data exists: must include an illustrative icon, clear guidance title, and CTA button.
  - Ensure Skeleton / Shimmer states while loading to prevent layout shift (CLS).
  - Every icon button must have `aria-label` or a tooltip for screen-reader accessibility.

# NON-WEB DOCUMENTS & ARTIFACTS STORAGE RULE (`documents/` DIRECTORY)
- **Standard `documents/` Directory**: Strictly for finished office documents and publications such as scientific/technical research reports (KHKT), survey forms, user manuals, and document files (`.docx`, `.pdf`, `.txt`, `.xlsx`, etc.).
- **Code vs. Document Separation**:
  - NEVER place any source code or script files (`.py`, `.js`, `.ts`, etc.) inside `documents/`. This directory is strictly for readers and finished document deliverables.
  - Python/Node scripts used to generate, convert, or process documents must be placed in `tools/doc_generators/`.
- Never leave loose document files, reports, or office files scattered in the project root.

# FULL URL RULE FOR END-USER CONTENT
- Every link inserted into user guides, text content, emails, notifications, or user-facing pages MUST use the full URL format: `https://lceduvn.web.app/<link>` (e.g., `https://lceduvn.web.app/exam`, `https://lceduvn.web.app/learn`, `https://lceduvn.web.app/teacher/class`).
- NEVER use shortened paths like `/<link>` (such as `/exam`, `/learn`, `/admin`) in user documentation or user-facing guide interfaces.

# FEATURE CATALOG & USER GUIDE UPDATE RULE
- Whenever developing a **new feature** or **updating/upgrading an existing feature**, the Agent MUST list and describe it in [FEATURE_CATALOG.md](file:///d:/Project/WebSite/LCEdu/FEATURE_CATALOG.md) with all 5 fields:
  1. **Link**: Full URL `https://lceduvn.web.app/<link>`.
  2. **Tên tính năng**: Concise name matching the UI terminology.
  3. **Cách sử dụng**: Clear step-by-step instructions, buttons, shortcuts, or relevant parameters.
  4. **Lưu ý (nếu có)**: Usage conditions, size/permission limits, or tips.
  5. **Mã phiên bản**: Corresponding `ver:...` version number at the time of addition/update.
- When the user requests adding to the user manual ([HUONG_DAN_SU_DUNG_LC_EDU.docx](file:///d:/Project/WebSite/LCEdu/documents/HUONG_DAN_SU_DUNG_LC_EDU.docx)), the Agent must follow this standard workflow:
  1. **Data Sources**: Read [FEATURE_CATALOG.md](file:///d:/Project/WebSite/LCEdu/FEATURE_CATALOG.md), [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md), and [version.ts](file:///d:/Project/WebSite/LCEdu/src/config/version.ts) to gather all new/updated features and the current version; cross-check technical specs, button names, and shortcuts directly against the source code.
  2. **Screenshots & Visual Annotations**: Use `npm run dev` + `puppeteer` (`lcedu` account, `1440x900` viewport) to capture new/updated UIs; extract DOM coordinates (`getBoundingClientRect()`) and use `Pillow` to draw bounding boxes, directional arrows, and numbered circles (`1, 2, 3...`) aligned to each button/region, then visually inspect to ensure zero misalignment.
  3. **DOCX Authoring (`python-docx`)**: Maintain the Vietnamese document structure **Trang bìa & Bảng tổng hợp** → **Công cụ dùng chung & Phím tắt hệ thống** (full guide once for `LCRichEditor` and shared components) → **Phần I: Học sinh** → **Phần II: Giáo viên** → **Phần III: Quản trị viên (Admin & Owner)**. All links must use full URLs `https://lceduvn.web.app/<link>`.
  4. **Verification & Handover**: Automatically verify no shortened links remain in the `.docx` file and update [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md).

# SHARED TOOLS FIRST & MAXIMUM REUSE RULE (STRICTLY MANDATORY)
- **Catalog First**: Before designing or coding any new UI component, editor, modal, background, printer, upload flow, or parser, the Agent MUST inspect [SHARED_TOOLS_CATALOG.md](file:///d:/Project/WebSite/LCEdu/SHARED_TOOLS_CATALOG.md) and reuse existing shared tools (`LCRichEditor`, `LCFloatingModal`, `AmbientCaroBackground`/`CaroLC`, `LatexRenderer`, `printElementInIframe`, `storageService`, `aiService`, and existing `modals/*`).
- **Zero Reinvention**: Never duplicate modal shells, image/file uploaders, KaTeX/Markdown renderers, or graph/caro grid backgrounds inside feature folders. If a shared tool lacks a needed capability (e.g., `outputFormat="markdown"` on `LCRichEditor`), extend the shared tool cleanly with backward-compatible props so every module benefits.
- **Catalog Maintenance**: Whenever a new reusable tool or shared UI primitive is added, register it in [SHARED_TOOLS_CATALOG.md](file:///d:/Project/WebSite/LCEdu/SHARED_TOOLS_CATALOG.md) with name, path, purpose, and usage.
