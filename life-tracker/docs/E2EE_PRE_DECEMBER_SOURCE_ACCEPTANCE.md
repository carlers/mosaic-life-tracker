# E2EE source-only acceptance checkpoint — 2026-11-27

Owner tracking [#1662](https://github.com/carlers/mosaic-life-tracker/issues/1662), [#2083–#2087](https://github.com/carlers/mosaic-life-tracker/issues/2087). Prepared against exact isolated E2EE application staging `chatgpt/1662-e2ee-dev-privacy-fields-20261125@3908253cbd5a9dc2f94fccbd73aab13f72fdeb43`.

**Scope:** current-origin dormant E2EE source and synthetic offline tests ONLY. No normal Preview/dev/main/Production or Appwrite backend change; no actual E2EE data migration, real server AES/HPKE, old installed PWA safety guarantee or approved user account encryption. This checkpoint does not imply that the application is ready for E2EE launch.

## Completed independent source work

| M / PR | Exact source outcome | Verified public task CI |
|---|---|---|
| M1 [#2611](https://github.com/carlers/mosaic-life-tracker/pull/2611) | Account root enrollment, remembered unlock and emergency-key recovery capture owner/root/session state before async MFA; check remote epoch before storing key | [#45858143899](https://github.com/carlers/mosaic-life-tracker/actions/runs/45858143899), focused SUCCESS |
| M1 [#2610](https://github.com/carlers/mosaic-life-tracker/pull/2610) | Remembered-device root vault first-write-wins; prevent wrong root/key overwrite, caller-switched owner delete, stale generation and two-tab races | [#45859601323](https://github.com/carlers/mosaic-life-tracker/actions/runs/45859601323), focused + 2 Chromium shards SUCCESS |
| M1/M2 [#2618](https://github.com/carlers/mosaic-life-tracker/pull/2618) | Core WebCrypto context/root/AEAD snapshot before awaited HKDF; concurrent mutation negative tests | [#45861367692](https://github.com/carlers/mosaic-life-tracker/actions/runs/45861367692), focused SUCCESS |
| M2 [#2614](https://github.com/carlers/mosaic-life-tracker/pull/2614) | Owner-v2 record sealed/opened against stable context and source; server syntax vs owner-AEAD trust boundary explicitly tested | [#45860075772](https://github.com/carlers/mosaic-life-tracker/actions/runs/45860075772), focused SUCCESS |
| M2 [#2615](https://github.com/carlers/mosaic-life-tracker/pull/2615) | Full saved owner/media/outbox local rescue capture uses original owner/root across all async source and final audit steps | [#45860279663](https://github.com/carlers/mosaic-life-tracker/actions/runs/45860279663), focused SUCCESS |
| Cutover [#2613](https://github.com/carlers/mosaic-life-tracker/pull/2613) | Exact current `dev` source inventory of old plaintext direct browser, Function, Storage, TodoMate, MCP and DR writer bypasses, negative future hosted cutover matrix | [#45859286553](https://github.com/carlers/mosaic-life-tracker/actions/runs/45859286553), focused SUCCESS |
| M4 [#2612](https://github.com/carlers/mosaic-life-tracker/pull/2612) | P-256 approval request single validated canonical transcript, human fingerprint derived from identical bytes | [#45858863542](https://github.com/carlers/mosaic-life-tracker/actions/runs/45858863542), focused SUCCESS |
| M3/M4 [#2617](https://github.com/carlers/mosaic-life-tracker/pull/2617) | Exact-version crypto dependency approval gate; refuse unreviewed HPKE/MLS install and known vulnerable @hpke/core <=1.7.4; no crypto vendor adopted | [#45861021026](https://github.com/carlers/mosaic-life-tracker/actions/runs/45861021026), focused SUCCESS |

Earlier source-only migration/replay/recipient-pin/old-source work remains on the staging branch. The security hardening above does **not** replace current root authority, provider authorization or independent cryptographic review.

## Cross-batch verification boundary

This checkpoint will trigger the app's actual **full public Quality Gate** at its own committed exact SHA using `[verify:full]`. The resulting workflow must independently report focused/full contract tests, TypeScript/build, browser behavior, dependency audit and any other required canonical jobs; **a completed Classify job alone is not full acceptance**. Record the exact workflow run in issue #2087 after it completes. Do not infer a full pass from an earlier test of a different SHA. This Quality Gate is on the public application repository; it is **not** a substitute for private Oracle protected Actions.

## Real hosted implementation blockers

1. Private Oracle [PR #386](https://github.com/carlers/mosaic-server-ops/pull/386) remains open at source `838d7d2d7217167eb16829fefc2ea3ecaf21d433`, with required protected Actions #45767505571 and #45767505635 failing before runner allocation due the recorded billing restriction. An unsigned or unprotected substitute is NOT accepted.
2. Vercel Scratch Sandbox attempted and returned **HTTP 402** quota exhausted, reset `2026-12-01T00:00:00Z`. Vercel quota bypass, project switching or an unreviewed new host is not an authorization or environment-equivalent verification.
3. Isolated Scratch Appwrite project `6b00671500279e901846` currently reports `media_ready` bootstrapping and the existing signed **single-synthetic v1 Function** deployment `6b05b467aab85dc4f4a1` at source SHA `143d9513b140825ecf5b7a24044a3df48adcaf2a`; no verified v2 schema/Function, actual installed serializable root-generation CAS, protected owner write floor or cross-environment migration acceptance.
4. Existing installed PWAs from other origins and all Function/direct TablesDB, Storage, privileged MCP, previous batch import, chat/share and backup/restore plaintext writers must be refused by a reviewed **server-enforced owner epoch floor**. A client toggle or latest source alone cannot achieve this.
5. No selected independently reviewed browser-safe MLS/Signal-like messaging implementation, HPKE device relay, authenticated recipient change/revoke, real single-use MFA journal, full multi-device/historical installed PWA recovery, disaster recovery/erasure or security release approval. Known `@hpke/core` AEAD nonce advisory must remain gated.

## Consolidated future synthetic acceptance packet (not executed yet)

Once *separately approved* private CI, installed runtime CAS, source/host pins and Scratch-only v2 Function/schema readiness are evidenced, perform a single synthetic owner+recipient multi-device batch: restored original file with tombstones and orphan photos; offline old PWA writer denial + local queue retention; new encrypted owner row media original nonce/id retry with interrupted response; restored root via new device and emergency key; recipient key change+revocation; stale MFA and simultaneous old Function/Storage/MCP writer denial; data-at-rest/log/backup canary scan; logout/erase and reinstall; browser/installed iOS-Android PWA interoperability; independent owner manual review. Any missing gate remains NO-GO.

This is not a release checklist that can be satisfied by documentation alone. Never infer permission to promote Preview/dev/main or activate Production.


## December 1: current-Dev v0.156.1 source reconciliation (verification-only)

This branch is **not** a user-enabled E2EE Preview. It preserves the accepted application Dev base `ef727f737d85aa661424385677ad72230814d726` (v0.156.1) with complete tree `86203834488a6ac2512a6d786a008ec7637a77e1`; original dormant E2EE head `9fbbe5e0eb51d4fe202d03e35a60b4ae6db73a72` was based on old Dev `44b18d14891f9a6e9cc8ea19c1e1266644dd619d`. Independently read back complete recursive Git trees and verified 141 changes (133 new files, 8 modified), all modified original-to-current-Dev paths matching exact base Git blob and mode identities, zero overlap/conflicts. Copied the original 141 E2EE feature Git blobs into a Dev descendant; no unrelated Dev application code was replaced.

**CI evidence boundary:** The initial `chatgpt/*` branch `Quality Gate` returned success after executing only its classifier; all substantive jobs were skipped. That is NOT a canonical acceptance. This checkpoint forces the full canonical test suite on a task branch with an explicit `[verify:full]` commit. It must include executed checks, browser contracts, production build, dependency audit, and PWA release-note gate; do not infer a PASS merely from a green classifier. No normal Dev/Main promotion or Production/Preview/Scratch database, Function, data, root or media changes. E2EE Scratch v2 root actor remains blocked on source/runtime proof and transaction readiness; even full app source CI is not launch permission.
