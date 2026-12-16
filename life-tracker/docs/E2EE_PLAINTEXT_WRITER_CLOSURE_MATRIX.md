# E2EE plaintext writer closure — source inventory and negative acceptance matrix

**Evidence snapshot:** live application `dev@af9617596f5c9831eb1ba036481717cccc28c070` examined on 2026-11-27; dormant isolated E2EE source branch `chatgpt/1662-e2ee-dev-privacy-fields-20261125@2cc00591ad1fbb1e79178abfb91843eff6c3e3ce`. This is **source-level discovery only**; no installed Function, TablesDB/Storage ACL, legacy PWA, private Oracle operator, or Production endpoint was mutated or attested. Source path existence does not prove a remote write is currently reachable. The default-off E2EE code is **not** live app sync.

A client-side E2EE toggle or upgraded PWA cannot fence older browsers, scripts or privileged server paths. An owner-specific server-enforced encrypted-write floor, checked in the same authoritative transaction as each accepted mutation, is essential. This inventory identifies distinct surfaces that must be explicitly reconciled, not automatic proof of their closure.

## Current plaintext sinks to close or classify explicitly

| Surface and exact source | Current source-observed behavior | Required E2EE-floor decision / negative proof |
|---|---|---|
| `src/db/ownerWriteCas.ts` | `compare_and_set_owner_row` Function call falls back to direct `guardedTablesDB.updateRow` on an `Unknown action` error | For an owner whose encrypted epoch is active, **both** old Function CAS and direct TablesDB row update must reject plaintext; old clients retain local unsent edits. An unrecognized Function action must never be interpreted as a permitted E2EE bypass |
| `src/db/taskReplicationPilot.ts` | A task-create attempt still has a direct `guardedTablesDB.createRow` path after trying `createOwnerRowViaFunction` | Encryption-floor ACL / signed Function must deny direct plaintext task creation, including offline replay from a previously installed PWA |
| `src/db/simpleOwnerReplicationPilot.ts` | Generic owner-domain creation uses direct `guardedTablesDB.createRow`; categories may first use the Function | Inventory categories, Diary, Bucket List, activity links and every mapped table; deny legacy direct creates/updates for protected owner domains without blocking ciphertext migration in the separately provisioned v2 table |
| `src/db/settingsReplicationPilot.ts` | Owner settings can be created through `guardedTablesDB.createRow` | Explicitly separate public profile fields from protected private settings; encrypted owner epoch must not accept plaintext settings writes |
| `appwrite-functions/message-action/owner-row-create.js` | Authenticated server-side create of task/category rows, with owner read permissions | Require signed, epoch-aware rejection of old plaintext create and category compensation paths; server-only permissions are not themselves encryption |
| `appwrite-functions/message-action/todomate-task-batch.js` | Function-created owner task rows and category compensation updates for TodoMate import | During encrypted owner epoch, old plaintext batch imports must fail with durable unsent-file recovery guidance, not insert owner task rows. Test retry of the same batch |
| `appwrite-functions/message-action/task-shares.js` | Shares/membership are changed in a server transaction, with some owner task patches | Protect shared task body and authorization epochs; reject stale or blocked recipient, prevent Function writes that revive plaintext body after a private-owner floor |
| `appwrite-functions/message-action/main.js` | Existing message deliver/edit/unsend/reaction and Diary-reference paths create/update rows with plaintext message content, quote/ref excerpts or dates | A reviewed browser-compatible messaging protocol, recipient identity and revocation are required before any E2EE messaging claim; ensure server never reconstructs private text in notifications or logs |
| `src/lib/social.ts` | Social profile writes can fall back to direct TablesDB creates/updates | Classify public profile separately from protected user content and encrypted share metadata; server floor must not rely on this newer client honoring a local flag |
| `src/lib/storage.ts` | Direct Storage upload of compressed images as `image/webp` files | For owner-private media, encrypt and authenticate bytes on the client **before** Storage; close pre-floor file write grants or reject plaintext uploaded by old clients; never infer encryption from bucket ACL/encryption-at-rest |
| `src/lib/chatPhotoStorage.ts` | Direct private chat-photo Storage create/delete with owner permissions | Separate future encrypted attachment manifests and recipient keys from current plaintext WebP; prevent old chat-photo upload after encrypted cutoff and retain unsent originals |
| `src/lib/wallpaperUploadStorage.ts` | Direct owner wallpaper Storage create/delete | Decide and document whether wallpapers are E2EE-protected private user media; if yes, require encrypted bytes and old-client Storage fencing. Do not silently exempt this path |
| `mcp-server/server/repository.js` | MCP `createTask` writes a plaintext owner task row via **server** `TablesDB.createRow` outside the PWA. Source currently disables Production MCP writes, not necessarily all environments | **Independent cutover sink:** owner encrypted-floor guard must cover privileged MCP callers, and the ChatGPT integration must not reintroduce plaintext or claim it can read encrypted private rows without the user's device key |
| `scripts/dr-restore.mjs` and `appwrite-functions/dr-backup/backup.mjs` | Disaster recovery can reproduce historical TablesDB rows and Storage files | Enforce target-project/owner-floor and restore approval; account for historic plaintext snapshots that cannot be made retrospectively operator-blind. Never silently import old plaintext over encrypted owner rows |

Additional adjacent Functions to evaluate before declaring closure include `message-action/notifications.js`, `activity-notifications.js`, `media-provenance.js`, `owner-media-reclamation.js`, `chat-photo-auth.js`, `account-deletion.js`, share/Diary reaction handlers and external import paths. Their data flows and server/admin privileges require explicit classification rather than automatic inclusion in the same private-owner scope. This table is not an exhaustive automated call graph or a live server inventory.

## Required hosted Scratch test sequence (NOT performed)

1. Freeze and attest installed Appwrite version, project ID `6b00671500279e901846`, old/v2 schemas, Function deployment and per-owner root state; prove real atomic generation CAS under concurrent clients *before* owner write cutover.
2. Use disposable synthetic accounts only. Save authenticated full owner+media+pending rescue first, preserving old historical PWA files and queue bytes. Create a protected owner epoch through the separately authorized signed backend operation.
3. Re-run actual supported historical installed PWA builds, new current PWA, browser direct TablesDB create/update, old Function `compare_and_set_owner_row`, `createOwnerRowViaFunction`, TodoMate batch, chat/share/Diary reactions and read/write MCP calls. Every protected legacy plaintext write must produce an exact authenticated deny without creating/altering owner or recipient rows; local user edits must remain recoverable. No client-side-only preflight may stand in for this check.
4. Attempt old/new direct Storage puts/deletes for task, chat and wallpaper media; prove protected owner floor is server-authoritative and bytes at rest in the new private media domain are original client-side ciphertext with readback/decryption. A direct classic bucket grant must not defeat the cutover.
5. Inspect bounded Table rows, Storage payload/metadata, Function logs, alerts/push, scripts, MCP responses and DR snapshots for synthetic canary plaintext; report **unassessed** any channel inaccessible to the authorized test operator. Do not log real-user data.
6. Interrupt migration after one encrypted row, after a photo write and before final readback; re-run with exact source file and original nonce/op IDs. Verify no partial state is marked fully migrated; ensure stale devices, revoked epochs and a simultaneous old-client writer cannot write plaintext.
7. Independently verify compatibility, key rotation, social/key delivery, old backup handling, account deletion/DR non-resurrection and the approved release checklist. Owner manual installed-PWA testing is a distinct later gate.

## Current conclusion

**No E2EE plaintext writer floor can be claimed.** A signed v2 Function/ACL transaction, runtime serializability proof, complete legacy writer closure, installed historical PWA compatibility and data-retention review are still needed; private Oracle protected Actions for [server-ops PR #386](https://github.com/carlers/mosaic-server-ops/pull/386) remain a dependency. Completing synthetic client-side encryption alone would not satisfy this. This document is a migration risk register, not an executable bypass or a authorization to enable live E2EE, promote Preview/dev/main, or modify Production.

## 2026-12-15 existing direct-writer grants and source-only encrypted-floor preflight

**Current Git source verified:** infrastructure/mosaic-backend.mjs assigns create("users") for each of six classic private tables: tasks, categories, diary, bucket_list_items, bucket_task_links and settings. The shared Storage bucket task_images grants create("users") with fileSecurity enabled. Browser task, category, settings and generic owner replication still contains direct TablesDB create/update fallback paths; historical client-created rows/files use owner update/delete permissions. The MCP server separately creates plaintext task rows as privileged API client. This is source evidence only, NOT verified hosted ACL state.

**Fundamental migration dependency:** Appwrite table create ACL and bucket create ACL operate across all eligible account users, not selectively for one encrypted owner. Revoking global create rights affects nonencrypted accounts as well; a new compatible authenticated Function-based classic writer or separate controlled route must be ready for other users BEFORE this change. Merely removing CREATE does not revoke per-row UPDATE or per-file UPDATE on historical objects. A new client-only toggle or Function refusal cannot prevent an old PWA or another privileged backend from using those grants. Any shared media bucket policy also affects profile, chat and wallpaper uploads.

New scripts/e2ee-legacy-plaintext-cutover-preflight.mjs performs only a side-effect-free inspection of Git schema and an intentionally hypothetical signed-operator attestation model. Its source-only inventory reports the six present create("users") grants and task_images create("users") plus historical row/file ACL status NOT_INSPECTED. The evaluator demands the exact isolated Scratch project, complete six-table and one shared-bucket audit, zero direct browser/table/bucket CREATE rights, zero residual old row UPDATE or file UPDATE rights, zero uninspected objects, and exact true for 13 separate old-writer/protected-owner/compatibility checks, including Functions, MCP, DR, offline PWAs and encrypted media readback. It also requires synthetic owner backup, unsent-edit retention and root recovery.

Even when fed a wholly synthetic all-true model, it returns ONLY SOURCE_MODEL_PASS_NOT_HOSTED_OR_AUTHORIZED. Caller-supplied Git hashes, counts and booleans do not establish root signature, real live Appwrite ACLs, proof of a server-enforced encryption floor, or release authorization. This code cannot write, migrate, inspect real user data, or switch E2EE ON. Only an independently protected, reviewed and source-pinned Scratch operator could perform those hosted tests after a compatibility-preserving migration design. All runtime integrations and any Production/backend promotion remain NO-GO.

## 2026-12-15 verified owner Scratch metadata census — CREATE grants absent

The owner executed the source-pinned, exact private Ops Main/CI, root/HMAC and installed Appwrite 2.6.2 **READ-ONLY** `MOSAIC_E2EE_ACL_AUDIT_*` operator (Ops #295, PR #468). It reported **ABSENT** `create("users")` for all six installed classic owner tables and the shared `task_images` bucket. Its explicit final markers were `BROWSER_CREATE_GRANTS_ABSENT_BUT_ROW_FILE_FLOOR_UNPROVEN` and `OWNER_READ_ONLY_COMPLETE`. The tool made seven metadata GETs only, not row/file reads or mutations. Installed Scratch has one API container. The signed v1/M2 selected Function remains unchanged.

**Important drift:** Git `infrastructure/mosaic-backend.mjs` still defines `create("users")` for those six tables and the bucket. The installed isolated Scratch ACLs therefore **do not match this source manifest**. Do not apply a generic schema reconciliation that reintroduces broad CREATE grants as an incidental “repair”. Reconcile compatibility for nonencrypted owners, then preserve least-privilege grants through a separately approved, exact-source migration. The metadata audit establishes no per-row or per-file UPDATE/DELETE cutoff, old PWA denial, trusted Function/MCP/DR guard, or serializable owner encrypted-floor switch. The fact that CREATE rights are absent does NOT prove existing rows/files are immutable.

`classifyOwnerSharedScratchAclAudit` is a **pure parser of owner-provided marker strings**, not a verifier of host identity, source/HMAC signatures or execution authenticity. It rejects incomplete or contradictory markers and explicitly returns `writerFloorVerified:false` and `activationAuthorized:false`. Its scope is documentation/review only; do not wire to active runtime or use as release readiness. Required next checks: bounded read-only row/file permission inventory without disclosing user data, followed by synthetic old-PWA and privileged writer negative tests under independently approved runtime guards. Full E2EE remains NO-GO.


## 2026-12-15 trusted owner Scratch bounded row/file ACL census — seven empty inventories

Owner executed the *corrected*, source/CI/HMAC and Appwrite 2.6.2 pinned private Ops read-only
audit after the first malformed REST-select attempt failed closed. Current private Ops
`main@97de73c817ee1f82a7bb6b910df2c2f0d4f2de1a` contains the corrected
flat `select.values=["$id","$permissions"]` query, fixed 100-entry/resource limit,
GET-only paths and sanitized errors. All three exact-main push CI workflows passed.
Owner transcript markers verified the source/host/M2/backup/single API/version and
confirmed the seven table/bucket-level browser CREATE grants were ABSENT.

For each current isolated Scratch surface — `tasks`, `categories`, `diary`,
`bucket_list_items`, `bucket_task_links`, `settings`, and Storage bucket
`task_images` — the completed per-row/per-file metadata scan reported
**TOTAL 0 / MUTABLE 0 / UNKNOWN 0**. No historical owner row or file exists on
these **seven scoped** surfaces to carry a directly mutable legacy ACL at audit time.
This is neither a serializable snapshot nor evidence about all Scratch tables,
any other project, backups, browser caches, or historical production data.

The protected audit **explicitly** reports
`ROW_FILE_CENSUS_NOT_SERIALIZABLE_NOT_OLD_PWA_REPLAY`,
`PRIVILEGED_FUNCTION_MCP_DR_WRITERS_NOT_ASSESSED`, and
`READ_ONLY_NO_E2EE_WRITER_FLOOR_OR_ACTIVATION`. Therefore the next acceptance
step is **not another row/file census**: it is separate, authorized
**synthetic-only historical PWA/direct-write and privileged-writer denial**
testing, after a source-pinned server-enforced protected-owner floor and a
compatible non-E2EE writer route are designed. The old active signed v1/M2
Function is not that new floor; the protected v2 tables, authorized
enrollment/revocation transaction, and encrypted sync/media/communication path
are still missing. Do not create synthetic rows or change ACLs under a
read-only audit approval.

`classifyOwnerSharedScratchRowFileAclAudit` is an offline, strict 18-marker
aggregate classifier with 100-item/resource bounds and no secret/ID/raw ACL
inputs. Its output is **owner-shared text, not independent root attestation**;
even a complete all-zero transcript returns
`writerFloorVerified:false`, `activationAuthorized:false`, and
`oldPwaReplayAssessed:false`. It must remain disconnected from active
authorization/rollout decisions. Source-only evidence is tracked in
[app issue #1662](https://github.com/carlers/mosaic-life-tracker/issues/1662)
and [private Ops #295](https://github.com/carlers/mosaic-server-ops/issues/295).

### Narrow synthetic-only old-writer gate design (not executed or approved as a write)

Before a future Scratch mutation, independently review an installed
server-authoritative encrypted-owner epoch gate and classic nonencrypted-owner
writer compatibility. For a **new disposable, MFA-enrolled synthetic account
only**, save its local unsent-edit rescue fixture; record exact app/Function/
schema/permissions source and Scratch identity. Attempt a historical PWA
queued/direct TablesDB CREATE/UPDATE, trusted Function owner-row CREATE/CAS,
TodoMate batch, direct classic Storage create/update, separately privileged MCP
create and a DR restore-mode *preflight* (never a restore to a shared database).
For an epoch-locked encrypted owner, require explicit server DENY with
readback that no synthetic plaintext row, file or cross-user change occurred.
For an ordinary compatible synthetic owner, require the reviewed server route
continue to function without exposing broad browser CREATE. Any inaccessible
Function, MCP, DR or historical installed-PWA route is **UNASSESSED**,
not an implicit pass; any uncertain mutation stops and preserves forensic
state. Proof requires distinct owner authorization, fresh source/CI/runtime
pins, scoped synthetic cleanup and exact post-test readback. No current
approval grants these writes.


## 2026-12-15 completed synthetic JWT direct-CREATE denial — exact seven resource scope

The owner executed the private Ops source/CI/HMAC/installed Appwrite 2.6.2-pinned
one-shot **synthetic-only** legacy direct-write probe. All success markers
`MOSAIC_E2EE_SYNTHETIC_LEGACY_DENIAL_*` passed, including the six classic
TablesDB CREATE denials (`tasks`, `categories`, `diary`,
`bucket_list_items`, `bucket_task_links`, `settings`), the
`task_images` CREATE denial, and the final seven-resource empty/zero-residue
readback. The script verified the existing MFA-enabled synthetic account and
used a short-lived **admin-issued user JWT** for each client-scoped attempted
write, never an Appwrite admin key for the candidate POST. Connected read-only
postchecks confirmed zero task rows and zero files. The signed original v1/M2
Function and backup were preserved, and E2EE remains OFF. The exact operator
output and private Ops commit are recorded in
[Ops #295](https://github.com/carlers/mosaic-server-ops/issues/295#issuecomment-7752848896).

**Claim ceiling:** This is evidence of **seven authenticated JWT direct CREATE
denials under the installed ACLs**, not authenticated historical installed-PWA
replay, old-client owner-row UPDATE/DELETE (empty old objects), login-based MFA,
conditional per-encrypted-owner write fencing, social/private media
compatibility, privileged Function/MCP/DR denial, ciphertext at rest, or a
whole-app E2EE approval. Do not rerun the one-shot script or erase its
protective intent journal.

## 2026-12-15 privileged writer triage — MCP routing and legacy DR refusal (source only)

Independent Git source inspection of the current dormant E2EE draft shows
`mcp-server/server/config.js` pins the existing OAuth/MCP writer to the
**legacy Appwrite Cloud scratch and production projects**, not the isolated
Oracle E2EE Scratch project `6b00671500279e901846`.
`mcp-server/server/repository.js` explicitly blocks Production writes but
has a privileged `TablesDB.createRow` task-writing route in its configured
scratch tenant. The isolated Oracle E2EE Scratch environment is **not**
reachable through that existing pinned configuration without a future
authorized code/config/credential change. This is source-level scope
classification, **not** hosted MCP rejection, encrypted-owner enforcement
or protection against arbitrary future privileged integrations.

`scripts/dr-restore.mjs` historically accepted a caller-selected
`--target-project` and can recreate user records, plaintext owner rows and
legacy Storage files using an administrative target key; its generic
nonempty-target preflight is not an E2EE owner-epoch security policy. As
additional source-only defense in depth, the CLI `parseArgs` and
`assertSafeTarget` now reject **exact** isolated Oracle E2EE Scratch ID
`6b00671500279e901846`, even with `--verify-only`, **before** credential
lookup, R2 fetch or Appwrite network operations. Unit negatives confirm
that other project selectors keep their previous parsing semantics, while
the isolated Scratch project always fails closed.

This change does **not** guard direct programmatic invocation of
`restoreSnapshot`, an independently installed DR operator, a privileged
Appwrite API key, Function or MCP, and does not change existing Preview or
Production DR policies. E2EE-encrypted-owner restore requires a separate
target-pinned signed operator with owner epoch, ciphertext and backup
compatibility checks, independent approval, and actual hosted negative
replay/restore tests. E2EE remains NO-GO.


### Offline evidence classification, not authorization

`classifyOwnerSharedScratchSyntheticLegacyDenial` in
`scripts/e2ee-scratch-legacy-acl-audit-receipt.mjs` strictly accepts only the
**19 expected synthetic owner-reported diagnostic markers**, including the
seven exact 401/403-and-absent result markers and all explicit limitations. It
rejects missing/duplicate/foreign/contradictory or elevated `PASS` claims.
Returned immutable classification always sets
`independentHostAttestationVerified:false`,
`installedOldPwaReplayVerified:false`,
`privilegedFunctionMcpDrVerified:false`,
`writerFloorVerified:false`, and `activationAuthorized:false`.
These are user-supplied text markers; the helper neither verifies a signed
receipt nor performs a protected host, network, database or Function call.
No runtime or release authorization may consume its output.
