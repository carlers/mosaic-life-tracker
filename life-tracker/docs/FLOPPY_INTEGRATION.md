# Floppy movie and TV provider contract — issue #2402

This is **source work only**, not a live Mosaic integration. It intentionally
does not expose credentials in the client, create Appwrite user records,
turn movies into tasks, or enable the feature in Home.

## Upstream verified surface

Floppy `GET /api/v1/history/?flat=1&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD&types=movie,episode`
accepts `watchlist:read` app tokens, with `limit` up to 200 and `offset`.
The flat endpoint returns per-*history card* rows; **Floppy's movie card is a
tracker-level item with `play_count`**, so this response does **not** provide
the original date of every rewatch. Per-media `/api/v1/media/movie/{source}/{id}/history/`
can return individual `MoviePlay` rows. We must prove pagination, identity,
date semantics and cost of rewatch expansion against the pinned running
release **before showing per-rewatch events in Mosaic**.

`src/lib/floppyHistory.ts` holds a deliberately strict parser and bounded
date query helper for a trusted connector. The browser must never call Floppy
directly with a provider token. Do not surface this work as completed until
the Oracle install, credential vault, authenticated broker, data classification
and feature Preview are verified.

## Readiness gates

- Independently authorize and install a narrowly allowlisted Oracle media
  operator; verify memory/disk headroom and no impact to Appwrite.
- Pin a tested upstream Floppy image, route private HTTPS, close signups,
  back up and restore synthetic data. Never use shared demo credentials.
- Pin API response fixtures from actual `/history` and per-movie-history.
- Implement per-account credential grant/rotation/revocation in a trusted
  server gateway, with an explicit #1662 E2EE compatibility decision.
- Load the integration UI only after enabling the verified backend; no
  startup dependency on Floppy. Test offline, date changes, deletes and
  multi-account isolation.
- Complete focused + canonical CI and exact-SHA official Mosaic Preview
  before asking the owner to accept it. All promotions separately approved.

## November 27, 2026 — source-only pagination and account-scope hardening

The Preview-only broker returns `pagination.scanned`, counting **raw upstream
rows consumed**, while `results` contains only sanitized movie/episode rows.
The browser advances its bounded offset by `scanned` rather than counting
filtered records. A page with no visible entries can still offer the next
page; an upstream empty page that advertises more records fails closed. This
prevents repeated requests and missing results when unsupported media types
are removed. No original private notes, provider URLs, token, or other
unsupported payload fields are returned.

The lazy Day View media activity is also keyed by both the active Mosaic
account ID and selected day so an account switch unmounts outstanding
owner-scoped requests and cannot reuse the previous owner's displayed media.
The server's independent JWT/owner/project check remains authoritative.

These changes are synthetic-source behavior only, not proof of a live Floppy
API response, Appwrite Preview Function deployment, an authenticated user
session, or private tailnet reachability. Keep the pilot disabled until
those checks pass; no Production or shared backend changes.

## Pinned upstream source contract proof (synthetic, no owner data)

Reviewed exact upstream Floppy commit
[`11901654d30fd1f7881f1a45c5d97aa09a9cd88e`](https://github.com/dannyvfilms/Floppy/tree/11901654d30fd1f7881f1a45c5d97aa09a9cd88e).
The [API HistoryView source](https://github.com/dannyvfilms/Floppy/blob/11901654d30fd1f7881f1a45c5d97aa09a9cd88e/src/api/fork_views_tracking.py)
accepts `types`, a day range, `flat=1`, `limit` and `offset`;
flat mode pages the nested cache-derived entry rows, not date groups.
The [record builders](https://github.com/dannyvfilms/Floppy/blob/11901654d30fd1f7881f1a45c5d97aa09a9cd88e/src/app/history_entry_builders.py)
produce a `movie_tracker` row with tracker `instance_id`, title, `played_at_local`
and `item`; episodes have an episode `instance_id`, `episode_code`
and `show.title`.
The [history cache](https://github.com/dannyvfilms/Floppy/blob/11901654d30fd1f7881f1a45c5d97aa09a9cd88e/src/app/history_cache.py)
overrides each movie tracker's `play_count` with a per-item aggregate.
Therefore a single movie tracker may represent multiple historical watches;
the current Day View MUST NOT manufacture dates or separate entries for
those watches. For actual rewatch dates, verify the separate per-media play
endpoint on the pinned running service before adding any expansion.

The unit-test fixture models these verified upstream fields with invented
media IDs, titles and timestamps. It is **not** a live Floppy HTTP fixture
and cannot prove actual configured permissions, response pagination, tailnet
HTTPS, user credentials or Appwrite Function delivery.

## Source-only per-play rewatch expansion groundwork

At pinned upstream Floppy commit `11901654d30fd1f7881f1a45c5d97aa09a9cd88e`,
[`api.views.MediaConsumptionHistoryView`](https://github.com/dannyvfilms/Floppy/blob/11901654d30fd1f7881f1a45c5d97aa09a9cd88e/src/api/views.py)
exposes a *different* endpoint, `GET /api/v1/media/movie/{source}/{media_id}/history/`,
that returns per-media tracked consumption entries. Once MoviePlay records
exist, it returns those play rows; otherwise it falls back to the single movie
tracker. [`HistorySerializer`](https://github.com/dannyvfilms/Floppy/blob/11901654d30fd1f7881f1a45c5d97aa09a9cd88e/src/api/serializers.py)
provides `consumption_id`, `end_date`, `score` and private fields such as
`notes`, which Mosaic must not surface. The upstream scope registry maps
both read-only history endpoints to `watchlist:read`.

`src/lib/floppyMoviePlays.ts` now parses bounded synthetic MoviePlay
pages into just stable play IDs and UTC instants. It **never** assigns a
Floppy-local calendar day from a UTC timestamp, returns notes, or automatically
fetches from the network. Rewatch expansion and fetching remain disabled:
validate the actual service version, owner timezone, credential scope and
per-play pagination before wiring a trusted broker to Day View. This is
isolated, source-only future capability, not a confirmed live per-play result.

## 2026-11-27 — private origin and canonical pagination hardening

The Oracle root cohost manifest uses **Tailscale Serve HTTPS on port 8443**,
not the default 443. The first broker draft accidentally allowed only HTTPS
443 and thus would reject the intended host. The read-only Appwrite Preview
broker now **only** accepts exact `https://<machine>.<tailnet>.ts.net:8443`
origins without credentials, path, query, fragment, or an alternate port.
The provider bearer token is never sent to generic public HTTPS or an IP
literal. The authenticated `status` reply now checks token length consistently
with `history`; pagination rejects a page whose rows overrun the upstream
advertised total. Synthetic negative tests cover those constraints.

This is a static allowlist, not a live proof of Tailnet name resolution,
certificate trust or the Function container's ability to reach the local
Tailscale Serve endpoint. Keep the pilot disabled pending that proof.

## 2026-11-27 — JWT destination pin

The Function checks that its injected `APPWRITE_FUNCTION_API_ENDPOINT` is the
currently approved Oracle Appwrite endpoint
`https://129-221-244-67.sslip.io/v1` *before* sending the invoking
user's short-lived Appwrite JWT to `/account`. This prevents silent JWT
disclosure to a misconfigured external HTTPS origin. All Mosaic Appwrite
projects share that endpoint, so the **independent Preview project-ID check**
remains required, plus the returned account ID check. A future Oracle domain
change requires a reviewed source edit; arbitrary or caller-specified
identity URL overrides are not allowed. No credentials or live account data
were used in these synthetic tests.

## 2026-11-27 — local calendar isolation

A previous parser fallback to `end_date` silently contradicted its timezone
contract: an upstream UTC datetime cannot safely determine the Floppy-local
calendar day. History normalization now requires valid `played_at_local`
from the provider. Date-only local records carry a day without inventing a
viewing time, while malformed/offset-free times are rejected. A UTC
`end_date` is never substituted for missing local data. Synthetic tests
cover midnight crossings and malformed provider datetimes; no live owner
records used.

## November 29, 2026 — concrete Preview-only backend release plan

**Source checkpoint:** app PR #2629 has been reconciled onto signed
dev v0.155.4 (44b18d14891f9a6e9cc8ea19c1e1266644dd619d).
It is still a DRAFT branch, with Vercel feature Preview unverified.
The separate root deployment is still activating / HEALTH_NOT_VERIFIED,
Tailscale Serve HTTPS inactive, and backup unverified. This procedure
must not be described as an already operational integration.

### Correct service, project and non-secret evidence

- **Only normal Appwrite Preview**, project ID
  6ae94a2100014d01f5ed, is an allowed Function deployment target.
  Confirm the project ID through the Mosaic Oracle Operations
  appwrite-preview service and its Function list immediately before and
  after each approved step. Its read-only November 29 inventory lists
  ONLY 6aa8057f002a4c306fdd and dr_backup. The
  floppy_media_preview Function is **not installed**.
- Do not use the Cloud Appwrite plugin as a substitute: it connects
  to https://cloud.appwrite.io/v1, which returned project_not_found
  for the Oracle Preview ID. Do not use appwrite.config.json; it
  explicitly targets Oracle Production 6ae9599c002ab812f9c3.
  Do not redirect this service to the E2EE Scratch lab project.
- Existing legacy Preview Function release tooling can update the
  narrowly registered message-action only; it has no independently
  verified permission to CREATE floppy_media_preview or provision
  arbitrary new secrets. A new, independently approved and audited
  **Preview-only** Function/variable provisioning capability is needed,
  or a separately authorized owner-private Appwrite Console action.
  Never widen the existing Production or shared root operator.
- The reviewed source config is
  appwrite-functions/floppy-activity/function.config.json:
  function ID floppy_media_preview, Node.js runtime node-18.0,
  user-only execution, logging false, no Appwrite API key scopes,
  15-second timeout. Before release, query the **actual Oracle
  Appwrite runtime list** and make sure Node 18 is enabled, built
  successfully and supported on the current ARM64 executor;
  documentation that Node 18 exists is not live-host verification.
  Official references:
  https://appwrite.io/docs/products/functions/runtimes
  https://appwrite.io/docs/advanced/self-hosting/configuration/functions

### Two independent source/transport stages

**Stage A — inactive source install and private host connectivity:**
after specific Function-provisioning approval, create ONLY
floppy_media_preview inside exact Appwrite Preview and set
MOSAIC_FLOPPY_PREVIEW_ENABLED=false. Verify immutable source
deployment, runtime, build, Appwrite API endpoint/project variables,
user execution permission, registered web origin and missing-token
fail-closed behavior. Do not set the read-only provider credential
while proving transport. Probe only a non-sensitive Floppy
health path **from an actual isolated Function runtime container**
to the exact operator-pinned HTTPS origin
https://<machine>.<tailnet>.ts.net:8443.
Verify DNS, TLS certificate hostname/chain, 5-second timeout,
no redirects, expected health response, no public/open ingress,
and that a same-host Appwrite API request still works. Tailscale
Serve requires tailnet membership and DNS/certificates:
https://tailscale.com/docs/features/tailscale-serve
A successful external phone browser or Oracle host curl is NOT
a proof that an isolated Appwrite Function runtime can resolve
and reach the same private route.

**If isolated Function connectivity fails:** STOP. Tailscale
tailnet-only Serve cannot be assumed reachable from non-tailnet
Docker/function containers. Do not change Oracle DNS, Docker
networks, host Tailscale ACLs, Appwrite Traefik, public firewall,
Funnel, or Floppy's loopback binding to fake a pass. Record
the actual bounded failure category and prepare a separately
reviewed narrowly scoped Preview-only relay/egress route if
necessary. Public tunnel exposure is not an automatic fallback.

**Stage B — owner-private token and synthetic contract:** only after
Stage A and standalone Floppy phone/laptop authentication pass:
- Keep REGISTRATION=false, DEMO_ACCOUNT_ENABLED=false. The first
  owner is provisioned privately using pinned Floppy
  createsuperuser. Use disposable synthetic history only while
  the owner-approved backup deferral remains unverified.
- In Floppy, issue a per-user revocable IntegrationToken with
  strictly watchlist:read; never use a legacy broad/writable token,
  static global account shared across users, or any Production key.
- Provision FLOPPY_READ_TOKEN only as a secret on the **exact**
  Preview Function; also enroll operator-pinned FLOPPY_ORIGIN,
  exact FLOPPY_PILOT_USER_ID and explicit feature enablement.
  No secret goes into a browser environment variable, repository,
  CLI argument, issue, screenshot or Function response/log.
  Read back variable *names*, secret flags and counts, not values.
- Verify actual runtime x-appwrite-user-id and
  x-appwrite-user-jwt headers, fixed Preview project ID and
  approved Oracle /v1/account verification, owner isolation,
  unauthorized/revoked behavior, provider pagination,
  exact played_at_local date semantics, MoviePlay multiple-watch
  identity and silent redaction of notes, token and private URLs.
  Test wrong user and account switching with synthetic accounts.
- Only then set the **feature branch Preview** build variable
  VITE_FLOPPY_ACTIVITY_FUNCTION_ID=floppy_media_preview and
  deploy an official versioned Vercel Preview tied to exact
  source SHA. Do not change stable dev/main or enable the pilot
  in Production. Run grouped owner acceptance on phone+laptop,
  offline core tasks, day slides, movie + rewatch + episode,
  invalid JWT, Floppy 401/429/timeout, and disconnect behavior.

### Separate source checks and handoff status

Public Quality Gate is valuable synthetic source validation, not
a real Function deploy, TLS/cross-container transport test or
device acceptance. The upstream flat movie tracker aggregates
play_count; never represent it as multiple exact watch dates.
The extra per-media MoviePlay parser remains disabled until
authenticated live contract data proves per-play ID/date rules.
No E2EE plaintext replica, account-shared provider cache,
unverified public origin or blanket Function token is allowed.

Private root release prerequisites: see Oracle ops PR #388 and
ops/infrastructure-operator/LIVE_RECOVERY.md. Exact private
source/push CI, separate protected owner media trust, and
existing-activation receipt finalization remain mandatory.
A new Function provisioning operator or relay requires its own
scope review/approval; preparation of this checklist alone
does not grant those permissions.

**Status/score:** current Floppy preparation milestone is 80%
(8/10) in Oracle ops #339; target 90% requires finished source
reconciliation with exact public CI, security review evidence
and a viable approved backend/transport plan. Unexecuted
host/Function/phone tests remain open.
