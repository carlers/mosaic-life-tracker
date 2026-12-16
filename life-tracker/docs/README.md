# Documentation
| MCP production release readiness | [MCP rollout gates](MCP_PRODUCTION_ROLLOUT.md), [separate sidecar](../mcp-server/README.md) | Production OAuth currently off; no Scratch/Production credential reuse |

This is a **navigation index**, not an additional source of policy. Read only what
applies to the current task. Current source/configuration defines shipped behavior;
live Git branches, issues, PRs, Actions, and deployments establish current status.
The dated [session checkpoint](SESSION_STATE.md) is a handoff snapshot and can lag
behind a completed promotion.

Operator-controlled optional features: [Operational feature controls](FEATURE_CONTROLS.md).
Build capability and personal social mode: [Capability profiles](CAPABILITY_PROFILES.md).
Isolated E2EE Scratch inactive v2 Function source: [byte-pinned signed M2 legacy barrier and nine UNWIRED modules](E2EE_INACTIVE_M2_V2_FUNCTION_BUNDLE.md) — source only, not deployed or activation-ready.
Isolated E2EE Scratch M2 Function plugin acceptance: [live rehearsal checklist](E2EE_M2_PLUGIN_LIVE_REHEARSAL.md) — documentation-only source-identical test marker; never a Production rollout.
E2EE B–E source reconciliation and browser messaging feasibility: [integration gate](E2EE_B_E_INTEGRATION_FEASIBILITY.md) — unselected protocol, dev divergence and protected release path.
E2EE local-only encrypted legacy pending queue capsule: [recovery source checkpoint](E2EE_LOCAL_PENDING_RECOVERY.md) — not a historical installed-client export/restore or account cutover.
E2EE source-only read-only queue snapshot: [local pending collector](E2EE_LOCAL_PENDING_SNAPSHOT.md) — covers known localStorage intent queues only, not RxDB edits or old installed PWAs.
E2EE source-only local owner AEAD page codec: [isolated encrypted cache codec](E2EE_LOCAL_OWNER_PAGE_CODEC.md) — no IndexedDB writes or normal sync.
E2EE owner change-feed checkpoint: [Scratch-only verified cursor and durable local apply contract](E2EE_OWNER_CHANGE_FEED_CHECKPOINT.md) — not active normal RxDB sync.
E2EE root-encrypted local recovery file carrier: [source-only capsule Blob/readback](E2EE_LOCAL_PENDING_FILE.md) — no actual file save, import/replay, old PWA recovery, or backend activation.

## Task-to-context shortcuts

Read the [agent entrypoint](../AGENTS.md), then the **smallest relevant set** below.
Check the current implementation/tests and live issue/PR evidence before treating
historical prose or a checkpoint as the state of a feature.

| Working on… | Read first | Verify against |
|---|---|---|
| Locating UI source from a feature description | [Source map](REPO_MAP.md), [generated component/page index](COMPONENT_INDEX.md) (optional) | Exact branch-SHA files; map is only a starting hint |
| Secure chat photo attachment rollout | [Chat photos](CHAT_PHOTOS.md) | Scratch Storage ACL, Function, compatibility, and device checks |
| Sync races, offline startup, owner isolation | [Sync scenario matrix](SYNC_SCENARIO_MATRIX.md), [project reference](PROJECT_REFERENCE.md) §§18, 19, 24.18 | `src/lib/` sync implementation, relevant unit/DOM regressions |
| Appwrite schema, Functions, or scratch previews | [Backend workflow](APPWRITE_BACKEND_WORKFLOW.md), [Scratch readiness](SCRATCH_PREVIEW_WORKFLOW.md) | `infrastructure/`, `appwrite-functions/`, migrations and actual target project |
| Pre-1.0 Production migration, compatibility and acceptance | [Production readiness](PRODUCTION_RELEASE_READINESS.md), [Production acceptance](PRODUCTION_ACCEPTANCE.md), [Client/backend compatibility](CLIENT_BACKEND_COMPATIBILITY.md), [Disaster recovery](DISASTER_RECOVERY.md) | Live Production schema/Function, historical PWA sources and separate approvals |
| Alerts, notifications or push | [Project reference](PROJECT_REFERENCE.md) §2 (Alerts), [Mobile Push](MOBILE_PUSH_SETUP.md) | Alerts UI, Function authorization and browser contracts |
| Theme, contrast or component styling | [Theme guide](THEMING.md) | `src/index.css`, `tailwind.config.js`, modified components and light/dark/black states |
| Move tasks to previous/next calendar day | [Relative task-day integration handoff](TASK_RELATIVE_DAY_INTEGRATION.md), [Task date interaction](TASK_DATE_INTERACTION.md) | `TaskActionSheet`, `BulkTaskActionSheet`, `DayViewSheet` and date helper; confirm stable Preview/Dev CI and alias |
| Gestures, calendars, task reorder | [Project reference](PROJECT_REFERENCE.md) §§2, 13, 24; [manual reorder checklist](MANUAL_TASK_REORDER_ACCEPTANCE.md) when relevant | Gesture owners, interaction regressions and appropriate device acceptance |
| Docs, workflows or CI | [AI workflow](AI_WORKFLOW.md), [Delivery](DELIVERY.md), [Test workflow](TEST_WORKFLOW.md) | `scripts/check-project-contracts.mjs`, workflow YAML and current Actions evidence |
| Private bug reports and operator intake | [Bug reporting](BUG_REPORTS.md) | `src/components/modals/BugReportSheet.tsx`, `appwrite-functions/message-action/bug-reports.js`, private table and deletion worker |
| Transactional email, password recovery, and optional verification | [Email verification](EMAIL_VERIFICATION.md), [Backend workflow](APPWRITE_BACKEND_WORKFLOW.md) | `src/hooks/AuthProvider.tsx`, `src/pages/VerifyEmailPage.tsx`, registered Preview origin and real-inbox acceptance |
| Historic E2EE PWA offline recovery and row ACL rehearsal | [Old client recovery rehearsal](E2EE_OLD_CLIENT_OFFLINE_RECOVERY_REHEARSAL.md) | Source-only tests, real installed-controller/queue evidence, independent row-ACL environment; no real cutover |
| End-to-end encryption research and staged implementation | [E2EE execution checkpoint](E2EE_CORE_EXECUTION_CHECKPOINT.md), [account root lifecycle](E2EE_ACCOUNT_ROOT_LIFECYCLE.md), [owner ciphertext staging](E2EE_OWNER_CIPHERTEXT_TRANSPORT.md), [full rollout blueprint](https://github.com/carlers/mosaic-life-tracker/blob/chatgpt/1662-pin-vault-adr-20261117/life-tracker/docs/E2EE_FULL_ROLLOUT_IMPLEMENTATION_BLUEPRINT.md) | Current dev source, issue #1662, Scratch crypto and migration gates; not a shipped feature |\n| Account deletion or disaster recovery | [Account erasure](ACCOUNT_ERASURE.md), [Disaster recovery](DISASTER_RECOVERY.md) | Managed backend contracts, migrations and explicit rollout evidence |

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

| Domain | Canonical owner |
|---|---|
| Product behavior and architecture, with stable numbered § references | [Project reference](PROJECT_REFERENCE.md) |
| Theme, semantic tokens, contrast, component checklists | [Theme guide](THEMING.md) |
| Sync races and edge-case evidence | [Sync scenario matrix](SYNC_SCENARIO_MATRIX.md) |
| Irreversible account deletion, privacy fencing, and DR non-resurrection | [Account erasure](ACCOUNT_ERASURE.md) |
| Tombstones, garbage collection, and stale-client recovery | [Retention procedure](TOMBSTONE_RETENTION.md) |
| Category Delete All undo, task provenance and safe recovery | [Category recovery](CATEGORY_RECOVERY.md) |
| User-controlled backup format and restore behavior | [Backup and restore](BACKUP_RESTORE.md) |
| Device cache reporting and safe media eviction | [Device storage](DEVICE_STORAGE.md) |
| Cloud media lifecycle, safe task detach, and private audit | [Cloud media lifecycle](CLOUD_MEDIA_LIFECYCLE.md) |
| Private Bucket List and canonical task links | [Bucket List links](BUCKET_LIST_LINKS.md) |
| One-way TodoMate personal-data import and mapping | [TodoMate import](TODOMATE_IMPORT.md) |

## Backend and operational runbooks

| Operation | Canonical owner |
|---|---|
| Git-owned Appwrite manifests, migrations, and Function deployments | [Appwrite backend workflow](APPWRITE_BACKEND_WORKFLOW.md) |
| Historical client/read-write schema compatibility, supported-client policy | [Client/backend compatibility](CLIENT_BACKEND_COMPATIBILITY.md) |
| Isolated old/new PWA, queued-write and server permission compatibility exercise (#914 Phase B) | [Compatibility rehearsal](COMPATIBILITY_REHEARSAL.md) |
| Isolated scratch Preview parity, synthetic accounts, and readiness | [Scratch Preview workflow](SCRATCH_PREVIEW_WORKFLOW.md) |
| Isolated Oracle E2EE Scratch lab bootstrap, CI and root operator | [E2EE Scratch lab runbook](E2EE_SCRATCH_LAB.md) |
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
| [Task reorder acceptance](MANUAL_TASK_REORDER_ACCEPTANCE.md) | Human mobile gesture checklist; not an automated test result |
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
