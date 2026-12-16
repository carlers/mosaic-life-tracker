# E2EE isolated Scratch v2 schema migration plan (source-only)

Tracking #1662 / #2084 / private Oracle #295. A **pure read-only** planner, scripts/e2ee-owner-v2-provision-plan.mjs, now prepares the exact additive v2 ciphertext table schema as a deterministic list of proposed actions. This is intended to reduce manual retry loops when the private Oracle CI/root attestation gate is restored. The planner is NOT installed as a migration, does not call Appwrite with credentials, has no CLI or POST and cannot mutate any project.

Only the exact isolated Scratch project 6b00671500279e901846 and life_tracker database are accepted. The caller-supplied read capability receives only GET requests. Existing owner-v1 and root-v2 tables must retain empty table ACLs, row security enabled and expected IDs. Missing v2 generates the exact create_table, 12 required columns and owner-cursor index proposal. A partially provisioned v2 is rechecked against **exact subsets** of the Git-owned frozen schema, rejecting all extra/duplicate columns or indexes, changed types/sizes, broad ACLs and not-available metadata. Only missing reviewed columns/indexes are proposed in order; an already matching schema yields zero actions, not permission to activate a Function. No destructive repair, downgrade, cross-project transfer or data migration is represented.

An actual privileged release worker would still need: private Oracle PR #386 exact-head protected CI; host-installed Appwrite runtime/version attestation; verified synthetic transaction **root-generation concurrency** safety or a separately reviewed serialization architecture (upstream appwrite/appwrite#14489 remains open); an approved migration owner/operator; exact-schema create with per-column/index ready polling, independent GET/ACL readback and an explicit checkpoint journal; signed v2 Function with real MFA+owner authorization and old-client plaintext writer floor. In particular, generating a plan **does not** make the missing table present or unblock E2EE. Preview, dev, main and Production remain unchanged.

## 2026-11-28 root-claim counterpart and combined review packet

`planScratchRootClaimSchema` in `scripts/e2ee-root-claim-provision-plan.mjs` independently GET-attests the existing owner v1/root tables and returns only additive proposed actions for the **disabled** `owner_root_epoch_claims_v2` table. It refuses any active claim table, broad permissions, extra or duplicate columns/indexes, unavailable schema status, drifted security settings, or a wrong project. The closed root-claim table has eight reviewed metadata columns plus a generation index; its contents must never contain a root, recovery secret or proof bytes.

`planScratchV2WithRootClaim` composes the original v2 ciphertext table planner and this root-claim plan into one immutable, **read-only** two-table action set, without skipping either independent baseline/ACL validation. Both modules are unregistered, carry no credentials and issue **GET only**. A planned or matching disabled claim table is *not executable transaction readiness*. Later, a separately approved Git/CI-pinned privileged operator must create missing resources in order, verify their readiness/ACLs by GET, prove installed Appwrite transaction semantics and authenticated owner root proof, activate only the approved isolated Function, and demonstrate old-client write denial. This preparatory plan does not authorize opening the disabled claim table, enabling a Function or promoting any environment.


## 2026-12-16 authorized four-table additive Scratch schema contract — not applied

After the owner explicitly authorized *isolated Scratch-only additive v2 schema
and inactive Function preparation*, the live connected Oracle
`appwrite-scratch-lab` GET inventory still lists only the 20 original
`life_tracker` tables, including `account_crypto_roots_v2` and
`private_owner_ciphertexts_v1`. The new v2 owner ciphertext table, root
epoch-claim table, signing-device key directory, and device-proof-use journal
are absent. The original signed v1/M2 selected Function and recovery receipt
remain unchanged.

`scripts/e2ee-scratch-v2-schema-contract.mjs` is the new fixed, read-only
review bundle. It imports all **three existing frozen source manifests**,
compares their exact four IDs and enablement, validates column types/sizes,
requires empty table ACLs and row security, and produces exactly 39 typed
management action descriptions: 4 new tables, 33 new columns and 2 indexes.
Only `private_owner_ciphertexts_v2` is enabled as a server-only empty table;
the epoch-claim, signing-device and proof-use tables are **disabled** until
trusted, independently reviewed server authority can be installed. Every
table has `permissions:[]`; the connected typed manager accepts no caller
permissions field, so a trusted administrative GET must independently prove
the installed permission arrays are empty after table creation.

This module never executes those operations. It has no HTTP client or
credentials and returns `writesExecuted:0`, `functionActivated:false`.
Before any authorized application, a separately source/CI-pinned operator must
verify the exact isolated project and restored original M2/backup/runtime
state; verify that all four target tables are absent (or reconcile a
reviewed interrupted attempt); create only the 39 agreed schema resources;
poll every 2.6.2 asynchronous column/index to **available** with exact
type/size/ACL readback; and retain a root-only one-shot journal.
Any partial failure must stay quarantined until reviewed and reconciled;
do not delete real or older tables as a rollback.

**No Function activation is authorized.** The existing connected inactive
Function prepare operator is pinned to
`chatgpt/1662-isolated-lab-bootstrap-20261120`, a different source branch,
and its prepare path modifies pilot variables. Do not bypass source/CI or
independently installed signed M2 with a generic deploy; prepare a vetted
separately disabled Function package only through a reviewed Scratch-only
release guard that leaves the selected deployment and variables unchanged.
Future installed-PWA, privileged Function/MCP/DR denial, per-owner write
floor, trusted-device enrollment/revocation and multi-API concurrency proof
remain required.
