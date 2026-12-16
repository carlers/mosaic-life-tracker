# E2EE v2 — inactive-only Function source package from signed isolated M2

The owner authorized Scratch-only **inactive Function preparation**, not
activation, changing Function variables, encrypted-owner cutover, normal
Preview/dev/main or Production promotion. This source branch is a **separate
child of the exact original signed Scratch M2 release branch** and is NOT
merged into that trusted release branch or any normal app branch.

## Threat model: preserve the actual signed M2 dispatcher

The normal E2EE draft branch has a different `main.js` that does not contain
the currently installed M2's `denyScratchLegacyAction` /
`denyScratchLegacyEvent` function barrier. Archiving that draft as an
inactive candidate would be a potentially unsafe future activation target.
The reviewed composite therefore preserves, **byte-for-byte**, the existing
trusted original signed Scratch `main.js` Git blob
`cd08b1d482994342b0d99763786855a6b523cfcf`, original legacy fence
`06e43458dadf4a08aad6beb778db27b508a3fad2`, original
`package.json` and `function.config.json`. It **adds exactly nine
previously dormant, independently hashed** owner v2, root claim, signing
device, and transaction candidate modules to the archive, **not imported by
`main.js`**. Future Function invocation remains existing v1/M2 behavior,
with v2 disabled/not reachable from its action dispatch. Source files and
their Git blobs are validated by the offline
`scripts/e2ee-v2-inactive-function-bundle-proof.mjs`.

## Preparation is not activation

This branch is a **source-only, independent reviewed candidate**, not a
deployed or enabled Function. No new Function environment variable or user
allowlist is configured, and the proposed v2/signature candidates require
extra genuine independently trusted owner MFA/session and device-possession
authorization not yet implemented in the deployed Function. The candidate
modules cannot be treated as functioning v2 root security merely because
they are shipped inside an inactive archive.

The existing installed E2EE lab Function release operator is pinned to
`chatgpt/1662-isolated-lab-bootstrap-20261120`. Its **preflight writes a
signed release journal** and its **prepare updates pilot Function variables**
before creating a deployment. It MUST NOT be repurposed to prepare this
new composite or pointed at a different branch/sha. A new dedicated
source-pinned, inactive-only operator is required that creates a separate
root 0600 journal, verifies the exact active signed M2 root/backup, original
source+CI, additive v2 schema and all disabled owner-epoch/device tables,
archives only the reviewed composite, POSTs `activate=false` and verifies
the exact selected old deployment and ALL Function variable values unchanged
before and after. Its result is `INACTIVE_PREPARED_NOT_ACTIVATED`, never
`E2EE_READY`. Any uncertain deployment or source change must stop, preserve
original active Function, and quarantine for explicit recovery.

This candidate does not authorize any deployment, installation, E2EE owner
activation, schema owner writes, or app promotion by itself. After
the additive v2 schema one-shot trusted-host test, a separate owner-controlled
inactive prepare/attestation will be required if no appropriate existing
protected operator is installed. Security activation requires a new explicit
owner authorization and proven per-owner plaintext write floor, trusted
enrollment/revocation and independent multi-node transaction testing.
