# Documentation
| MCP production release readiness | [MCP rollout gates](MCP_PRODUCTION_ROLLOUT.md), [separate sidecar](../mcp-server/README.md) | Production OAuth currently off; no Scratch/Production credential reuse |

E2EE owner-root epoch: [unwired Scratch deterministic unique-claim source and backend proof requirements](E2EE_ROOT_EPOCH_CLAIM_DESIGN.md) — NOT a functioning installed transaction.
E2EE root device signing: [nonextractable P-256 browser/device signature, strict server verification and uninstalled proof-use journal](E2EE_ROOT_DEVICE_SIGNATURE_PROTOTYPE.md) — source-only, NOT a trusted enrollment or live replay fence.
E2EE pre-December source acceptance: [exact staging CI evidence and remaining non-bypassable hosted gates](E2EE_PRE_DECEMBER_SOURCE_ACCEPTANCE.md) — **not launch-ready**.
E2EE browser cryptography selection: [HPKE/MLS supply-chain advisories and exact-version approval gate](E2EE_CRYPTO_LIBRARY_SECURITY_GATE.md) — no vendor selected or enabled.
E2EE plaintext migration writer closure: [live dev source sink and negative-replay matrix](E2EE_PLAINTEXT_WRITER_CLOSURE_MATRIX.md) — read-only inventory; **no server write fence proven**.
E2EE current-dev dormant core portability: [source-only checkpoint](E2EE_DEV_CRYPTO_PORT_CHECKPOINT.md) — no encrypted normal sync, backend or release activation.
E2EE dormant pending-image rescue: [read-only owner Blob inventory and client-encrypted media checkpoint](E2EE_DEV_PENDING_IMAGES_RESCUE.md) — no old-PWA, normal sync or backend activation.
E2EE staged private owner v2 protocol: [isolated source-only client AEAD and prospective Function routing contract](E2EE_DEV_OWNER_V2_PROTOCOL.md) — not active Function, normal sync or release.
E2EE Scratch owner v2 schema: [read-only v2 table/ACL preflight and absent-table detection](E2EE_DEV_V2_PREFLIGHT.md) — not an additive migration or backend activation.
E2EE v1-to-v2 compatibility: [read-only six-domain historical ciphertext decoder](E2EE_DEV_V1_COMPAT.md) — no legacy plaintext write, re-encryption or account migration.
E2EE synthetic migration: [locally authenticated v1→v2 owner ciphertext rehearsal](E2EE_DEV_V1_TO_V2_MIGRATION.md) — no persistent outbox, network upload, server CAS or account cutover.
E2EE raw owner to v2 plan: [offline-only authenticated current-origin tombstones to opaque ciphertext intents](E2EE_DEV_RAW_TO_V2_MIGRATION.md) — requires separate durable queue and atomic backend fence.
E2EE durable raw v2 intent: [first-write-wins encrypted IndexedDB staging and reload/concurrent retry](E2EE_DEV_RAW_V2_DURABLE_INTENT.md) — no network, remote ack or old-PWA cutover.
E2EE v2 migration intent: [atomic owner-scoped authenticated encrypted pending IndexedDB and browser reload acceptance](E2EE_DEV_V2_PENDING_INTENTS.md) — no network replay/ack, old-client sync or Function.
E2EE dormant owner-record rescue: [current RxDB owner rows including tombstones and orphan links](E2EE_DEV_OWNER_OFFLINE_ROWS.md) — not a complete old-PWA backup or sync cutover.
E2EE dormant authenticated local rescue bundle: [saved-file ciphertext verification and read-only in-memory unpack](E2EE_DEV_LOCAL_RESCUE_BUNDLE.md) — no restoration, old-PWA or backend cutover.
E2EE rescued-owner staging gate: [offline all-domain validation before owner-v2 IndexedDB staging](E2EE_DEV_RESCUE_TO_V2.md) — legacy row-only path blocks media/outbox; separate saved-file mixed row/photo local path remains unacknowledged and non-atomic across stores.
E2EE recipient trust pins: [encrypted local manual recipient/device fingerprint persistence](E2EE_DEV_RECIPIENT_PINS.md) — no chat/HPKE/MLS or live recipient key directory.
E2EE device approval preflight: [ephemeral P-256 request and full-transcript human fingerprint check](E2EE_DEV_DEVICE_APPROVAL_PREFLIGHT.md) — no HPKE root transfer or signed relay.
E2EE v2 prospective Function roundtrip: [persisted encrypted owner-intent byte-for-byte synthetic PUT/GET proof](E2EE_DEV_OWNER_V2_ROUNDTRIP.md) — no real network, queue ACK or backend root CAS.
E2EE Scratch v2 schema provisioning: [deterministic GET-only additive/resume plan](E2EE_DEV_V2_PROVISION_PLAN.md) — no privileged apply, live table or backend activation.
E2EE dormant saved photo replay: [verified original ciphertext and atomic local media queue](E2EE_DEV_SAVED_MEDIA_INTENTS.md) — no upload, ACK, old-PWA cutoff or remote media Function.
E2EE current-origin bridge: [real RxDB 17 storage → encrypted saved rescue → guarded local staging](E2EE_DEV_CURRENT_ORIGIN_RESCUE_BRIDGE.md) — no live sync or old-PWA cutover.
E2EE dormant known pending-action queues: [source-only capsule portability checkpoint](E2EE_DEV_CRYPTO_PORT_CHECKPOINT.md) — no legacy installed-PWA lossless recovery or replay.

This is a **navigation index**, not an additional source of policy. Read only what
applies to the current task. Current source/configuration defines shipped behavior;
live Git branches, issues, PRs, Actions, and deployments establish current status.
The dated [session checkpoint](SESSION_STATE.md) is a handoff snapshot and can lag
behind a completed promotion.

Operator-controlled optional features: [Operational feature controls](FEATURE_CONTROLS.md).
Build capability and personal social mode: [Capability profiles](CAPABILITY_PROFILES.md).
Friends graph browsing and sorting: [Friends discovery](FRIENDS_DISCOVERY.md).

## Task-to-context shortcuts

Read the [agent entrypoint](../AGENTS.md), then the **smallest relevant set** below.
Check the current implementation/tests and live issue/PR evidence before treating
historical prose or a checkpoint as the state of a feature.

| Working on… | Read first | Verify against |
|---|---|---|
| Locating UI source from a feature description | [Source map](REPO_MAP.md), [generated component/page index](COMPONENT_INDEX.md) (optional) | Exact branch-SHA files; map is only a starting hint |
| Secure chat photo attachment rollout | [Chat photos](CHAT_PHOTOS.md) | Scratch Storage ACL, Function, compatibility, and device checks |
| Sync races, offline startup, owner isolation | [Sync scenario matrix](SYNC_SCENARIO_MATRIX.md), [project reference](PROJECT_REFERENCE.md) §§18, 19, 24.18 | `src/lib/` sync implementation, relevant unit/DOM regressions |
| Appwrite Preview vs Scratch environment routing and parallel agents | [Canonical environment map](APPWRITE_ENVIRONMENTS.md), [Preview readiness](SCRATCH_PREVIEW_WORKFLOW.md) | Confirm exact project ID, Oracle typed service, Vercel project and task ownership; legacy appwrite-scratch means Preview |
| Appwrite schema, Functions, or scratch previews | [Backend workflow](APPWRITE_BACKEND_WORKFLOW.md), [Scratch readiness](SCRATCH_PREVIEW_WORKFLOW.md) | `infrastructure/`, `appwrite-functions/`, migrations and actual target project |
| Connected-chat Appwrite Preview Function release via existing Oracle plugin | [Installed Preview release operator](APPWRITE_BACKEND_WORKFLOW.md#connected-chat-preview-function-delivery--already-installed), [Oracle environment aliases](APPWRITE_ENVIRONMENTS.md#legacy-aliases-compatibility-only) | Source-pinned security branch, exact push CI, root journal, inactive prepare and separate activation; **not** E2EE Scratch |
| Pre-1.0 Production migration, compatibility and acceptance | [Production readiness](PRODUCTION_RELEASE_READINESS.md), [Production acceptance](PRODUCTION_ACCEPTANCE.md), [Client/backend compatibility](CLIENT_BACKEND_COMPATIBILITY.md), [Disaster recovery](DISASTER_RECOVERY.md) | Live Production schema/Function, historical PWA sources and separate approvals |
| Alerts, notifications or push | [Project reference](PROJECT_REFERENCE.md) §2 (Alerts), [Mobile Push](MOBILE_PUSH_SETUP.md) | Alerts UI, Function authorization and browser contracts |
| Theme, contrast or component styling | [Theme guide](THEMING.md) | `src/index.css`, `tailwind.config.js`, modified components and light/dark/black states |
| Move tasks to previous/next calendar day | [Relative task-day integration handoff](TASK_RELATIVE_DAY_INTEGRATION.md), [Task date interaction](TASK_DATE_INTERACTION.md) | `TaskActionSheet`, `BulkTaskActionSheet`, `DayViewSheet` and date helper; confirm stable Preview/Dev CI and alias |
| Gestures, calendars, task reorder | [Project reference](PROJECT_REFERENCE.md) §§2, 13, 24; [manual reorder checklist](MANUAL_TASK_REORDER_ACCEPTANCE.md) when relevant | Gesture owners, interaction regressions and appropriate device acceptance |
| Docs, workflows or CI | [AI workflow](AI_WORKFLOW.md), [Delivery](DELIVERY.md), [Test workflow](TEST_WORKFLOW.md) | `scripts/check-project-contracts.mjs`, workflow YAML and current Actions evidence |
| Private bug reports and operator intake | [Bug reporting](BUG_REPORTS.md) | `src/components/modals/BugReportSheet.tsx`, `appwrite-functions/message-action/bug-reports.js`, private table and deletion worker |
| Transactional email, password recovery, and optional verification | [Email verification](EMAIL_VERIFICATION.md), [Backend workflow](APPWRITE_BACKEND_WORKFLOW.md) | `src/hooks/AuthProvider.tsx`, `src/pages/VerifyEmailPage.tsx`, registered Preview origin and real-inbox acceptance |
| Account deletion or disaster recovery | [Account erasure](ACCOUNT_ERASURE.md), [Disaster recovery](DISASTER_RECOVERY.md) | Managed backend contracts, migrations and explicit rollout evidence |

These routes select **reading context**, not permission to skip required tests,
authorization, Scratch checks, or release gates.

## Agent and delivery workflow

| Question | Canonical owner |
|---|---|
| Where do I begin? | [Project instructions](../AGENTS.md) — concise mandatory guardrails |
| What task is in progress? | [Session checkpoint](SESSION_STATE.md) — next action and recovery context, verified against live Git |
| What ideas or approvals are recorded? | [GitHub Issues workflow](ISSUE_WORKFLOW.md) — intake, planning, and issue lifecycle; actual issues hold task decisions |
| What workstreams are planned or historically delivered? | [Roadmap](PLAN.md) — durable milestones, not live task status |
| How should an AI agent work or hand off? | [AI workflow](AI_WORKFLOW.md) — execution and connected-chat practices |
| Which branch, CI, Preview, and release gates apply? | [Delivery](DELIVERY.md) — approval and promotion policy |
| How does the protected-main trusted CI-first Preview receiver work? | [Trusted Preview main bootstrap](TRUSTED_PREVIEW_MAIN_BOOTSTRAP.md) — historical pinned trust design; verify current protected main and dev before use |
| Which automated/manual tests are appropriate? | [Test workflow](TEST_WORKFLOW.md) — test ownership and verification |
| When do Preview versions change? | [Versioning protocol](VERSIONING.md) — semantic version and build identity |

## Product and data contracts

Optional floating navigation and device display modes: [Floating navigation](FLOATING_NAVIGATION.md).

| Domain | Canonical owner |
|---|---|
| Product behavior and architecture, with stable numbered § references | [Project reference](PROJECT_REFERENCE.md) |
| Theme, semantic tokens, contrast, component checklists | [Theme guide](THEMING.md) |
| Sync races and edge-case evidence | [Sync scenario matrix](SYNC_SCENARIO_MATRIX.md) |
| Irreversible account deletion, privacy fencing, and DR non-resurrection | [Account erasure](ACCOUNT_ERASURE.md) |
| Tombstones, garbage collection, and stale-client recovery | [Retention procedure](TOMBSTONE_RETENTION.md) |
| Category Delete All undo, task provenance and safe recovery | [Category recovery](CATEGORY_RECOVERY.md) |
| Category manager compact actions, inclusive start and end dates | [Category manager dates](CATEGORY_MANAGER_DATES.md) |
| Category-first Home View, quick task input and safe swipe shortcuts | [Category View](CATEGORY_VIEW.md) |
| Daily Review gestures, glass surfaces and manual acceptance | [Daily Review](DAILY_REVIEW.md) |
| User-controlled backup format and restore behavior | [Backup and restore](BACKUP_RESTORE.md) |
| Device cache reporting and safe media eviction | [Device storage](DEVICE_STORAGE.md) |
| Cloud media lifecycle, safe task detach, and private audit | [Cloud media lifecycle](CLOUD_MEDIA_LIFECYCLE.md) |
| Private Bucket List and canonical task links | [Bucket List links](BUCKET_LIST_LINKS.md) |
| One-way TodoMate personal-data import and mapping | [TodoMate import](TODOMATE_IMPORT.md) |

## Backend and operational runbooks

| Operation | Canonical owner |
|---|---|
| Appwrite project names, IDs and parallel agent ownership | [Appwrite environment routing](APPWRITE_ENVIRONMENTS.md) |
| Git-owned Appwrite manifests, migrations, and Function deployments | [Appwrite backend workflow](APPWRITE_BACKEND_WORKFLOW.md) |
| Historical client/read-write schema compatibility, supported-client policy | [Client/backend compatibility](CLIENT_BACKEND_COMPATIBILITY.md) |
| Isolated old/new PWA, queued-write and server permission compatibility exercise (#914 Phase B) | [Compatibility rehearsal](COMPATIBILITY_REHEARSAL.md) |
| Isolated scratch Preview parity, synthetic accounts, and readiness | [Scratch Preview workflow](SCRATCH_PREVIEW_WORKFLOW.md) |
| Administrator recovery, encrypted snapshots, restore drills, watcher | [Disaster recovery](DISASTER_RECOVERY.md) |
| Exact-source local Production-target pre-release testing (not a Vercel Preview) | [Production acceptance](PRODUCTION_ACCEPTANCE.md) |
| Independent forks and maintainer continuity | [Forking and recovery](FORKING.md) |
| Friendship rollout, permissions, and legacy repair | [Friendship recovery](FRIENDSHIP_RECOVERY.md) |
| Android/iOS Web Push and VAPID setup | [Mobile Push setup](MOBILE_PUSH_SETUP.md) |

## Audits, acceptance evidence, and optional tools

| Artifact | How to use it |
|---|---|
| [Accessibility review](ACCESSIBILITY_AUDIT.md) | Dated audit findings and manual/browser verification protocol |
| [Build-vs-reuse audit](BUILD_VS_REUSE_AUDIT.md) | Completed architectural tradeoff evidence; reassess against current code |
| [#2298 cross-day Dev integration](2298_CROSS_DAY_DEV_RECONCILE.md) | Exact accepted source, approved Dev baseline, conflict choices, CI and manual gates |
| [Task reorder acceptance](MANUAL_TASK_REORDER_ACCEPTANCE.md) | Human mobile gesture checklist; not an automated test result |
| [#2298 dnd-kit feedback style performance candidate](2298_DND_STYLE_FIX_CHECKPOINT.md) | Native Brave layout roots, upstream dependency scope, and exact Preview acceptance gates |
| [Workflow telemetry](WORKFLOW_TELEMETRY.md) | Optional local-only measurement protocol, not a required gate |
| [Mobile startup size/performance lab](MOBILE_STARTUP_AUDIT.md) | Read-only throttled Chromium benchmark and nonblocking metrics, not real-device acceptance |
| [Build parity diagnostics](BUILD_PARITY_DIAGNOSTICS.md) | Sanitized GitHub/Vercel exact-SHA size comparison and acceptance steps for #592 |

**Ownership rule:** Specialist runbooks contain unique safety and operational contracts;
the [project reference](PROJECT_REFERENCE.md) owns stable product/architecture invariants;
the [delivery guide](DELIVERY.md) owns release gates. Entrypoints should summarize and
link rather than duplicate these rules. Audit/acceptance documents retain historical
evidence, not permission to override executable code or current release status.
Do not renumber project-reference sections merely to reorganize documentation.

- [Shared tasks owner and collaborator contract](SHARED_TASKS.md)
- [Default task Change Date calendar](TASK_DATE_INTERACTION.md)
