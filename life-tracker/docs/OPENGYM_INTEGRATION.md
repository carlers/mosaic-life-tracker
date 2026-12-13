# OpenGym integration — source-only pilot, issue #2677

Current work is **NOT** a deployed OpenGym service, Appwrite Function, healthy
Mosaic Preview, or encrypted integration. The read-only API contract is
synthetic-tested; actual running-instance contract is still unverified.

## Trust and API

Upstream openGym published v1.4.5 (November 14, 2026), tagged source
`2d70e026effc6602f513555166a97443520f0572`. Upstream published
`GET /api/token/me`, `GET /api/token/data/rev`,
`GET /api/token/data`; a profile can mint a scoped `ogt_` token
with **Workouts: See** only. The workout object schema is explicitly
representative, not enforced; real source-version response tests are required.
Do not copy account notes, body weight, private media, per-set loads or data
from any other provider category.

The new `opengym_activity_preview` source enforces exact normal
Appwrite Preview project `6ae94a2100014d01f5ed` and fixed Oracle
Appwrite identity endpoint before using the requester's Appwrite JWT.
It only serves a **separately enrolled synthetic single owner** whose
Appwrite JWT and OpenGym profile are checked. The Function never writes;
it uses GET and requires only See (not Change) for Workouts, all other
token permissions Off. Its provider origin is restricted to private
Tailscale HTTPS port 8444 (port provisional pending verified operator
manifest). Returns only day, revision, id/title, derived duration,
exercise count and completed set count. No full workout or private
notes/media leaves the broker. It is **disabled by default**.

## Missing before claiming a usable Preview

1. [Oracle OpenGym #394](https://github.com/carlers/mosaic-server-ops/issues/394)
   must complete original protected CI, immutable ARM64 image digests,
   safe host/isolation, service-specific operator, private TLS/passkeys,
   encrypted off-host backup and synthetic restore.
2. [Appwrite new Function provisioning #2675](https://github.com/carlers/mosaic-life-tracker/issues/2675)
   must provision/register a new Function with separate server-side token,
   project identity, a current signed deployment and an actual Function
   container's private TLS reachability proof. The existing typed plugin
   cannot provision Functions or secret variables on its own.
3. No E2EE plaintext import: no RxDB `ActivityDocument` source migration,
   durable Appwrite owner sync, task/diary writes or browser token. Show
   owner-only transient data while connected and on the selected day.
4. Exact public source CI and private protected security gates, real
   OpenGym synthetic session shape, owner account-switch and revocation,
   app startup/drag negative browser checks, official Preview build/alias
   readback and one owner phone+laptop acceptance test.

No privileged installation, backend, branch promotion or Production writes
are authorized by this source branch.

## Focused day only

The Day View virtual swiper deliberately mounts neighboring dates to preload
existing Task and Diary layout. `DayViewSheet` now passes a distinct
`openGymFocused` gate ONLY to the active day slide. A background/inactive
slide and backlog cannot fetch provider data; removed slides invalidate old
in-flight results on date or account change without clearing task/Diary cache.

## Privileged, read-only connection status

The owner Settings pilot may call only a `status` action. After independent
Mosaic JWT owner verification, the server checks OpenGym `/api/token/me`
for the exact approved profile and Workouts: See-only scope, returning only
`{status:'connected',readOnly:true}`. Status does **not** retrieve workout
history, disclose the credential or create a persisted connection record.
The user may recheck or revoke in OpenGym; there is no false client-side
Connect/Disconnect button until reviewed owner enrollment/revoke operators
exist. The Feature remains disabled unless the exact Vercel Preview flag,
real Function, protected synthetic credentials and private HTTPS are proven.

The pinned upstream v1.4.5 [api/tokens.js](https://github.com/DuarteSantos8/openGym/blob/2d70e026effc6602f513555166a97443520f0572/api/tokens.js) issues exactly 256-bit random tokens with `ogt_` + **43 base64url characters**. The Function enforces this exact shape before any credential-bearing request, and its native streaming reader refuses more than 384,000 raw response bytes (not merely trusting Content-Length) and aborts oversized responses before full buffering.
