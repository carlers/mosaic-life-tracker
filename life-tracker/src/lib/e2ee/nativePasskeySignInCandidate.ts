/** Scratch-only, INACTIVE native Appwrite passkey sign-in ceremony.
 *
 * Not wired into AuthProvider or ordinary Mosaic login. The caller must
 * independently suspend cached-account work and enable a verified Scratch RP.
 * A passkey authenticates an Appwrite account, NOT possession of an E2EE root.
 */
export const ISOLATED_E2EE_SCRATCH_PROJECT = "6b00671500279e901846";

export type PasskeyChallenge = Readonly<{
  $id: string;
  publicKey: object;
  expire: string;
}>;
export type PasskeyToken = Readonly<{ $id: string; secret: string }>;
export interface NativePasskeyAccountPort {
  createPasskeyToken(): Promise<PasskeyChallenge>;
  updatePasskeyToken(input: { challengeId: string; credential: object }): Promise<PasskeyToken>;
  createSession(input: { tokenId: string; secret: string }): Promise<{ $id: string; userId: string }>;
  get(): Promise<{ $id: string }>;
  /** Revoke only the exact returned provisional session, never a later account. */
  deleteSession(id: string): Promise<unknown>;
}
export interface NativePasskeyBrowserPort {
  getCredential(options: object): Promise<object | null>;
}
export interface ScratchPasskeyPolicy {
  /** A literal, independently approved RP origin. Never infer from QR. */
  readonly approvedOrigin: string;
  /** Must stay false until installed backend, domain and MFA gates pass. */
  readonly enabled: boolean;
}
export type PasskeySignInResult = Readonly<{
  authenticatedOwnerId: string;
  method: "native-passkey";
  e2eeKeyStatus: "locked-until-independent-proof";
}>;

export class PasskeySignInUnavailable extends Error {
  constructor() {
    super("Secure passkey sign-in is not available for this device or project.");
    this.name = "PasskeySignInUnavailable";
  }
}
function refuse(): never {
  throw new PasskeySignInUnavailable();
}
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.getPrototypeOf(value) === Object.prototype;
}
function isNonEmptyId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 255
    && /^[a-zA-Z0-9._-]+$/.test(value);
}
function verifiedOrigin(current: string, policy: ScratchPasskeyPolicy): void {
  if (policy.enabled !== true || typeof policy.approvedOrigin !== "string"
    || !/^https:\/\/[a-z0-9.-]+$/.test(policy.approvedOrigin)
    || !policy.approvedOrigin.includes(".")
    || current !== policy.approvedOrigin) refuse();
}
/**
 * Source-only candidate. Caller `assertCurrentAttempt` must be a fresh
 * generation-based auth fence, not a cached user or UI flag. The function
 * refuses pending MFA and never returns a root/wrapper/secret.
 */
export async function signInWithNativeScratchPasskey(
  args: Readonly<{
    projectId: string;
    currentOrigin: string;
    policy: ScratchPasskeyPolicy;
    account: NativePasskeyAccountPort;
    browser: NativePasskeyBrowserPort;
    assertCurrentAttempt(): void | Promise<void>;
    now(): number;
  }>,
): Promise<PasskeySignInResult> {
  if (args.projectId !== ISOLATED_E2EE_SCRATCH_PROJECT) refuse();
  verifiedOrigin(args.currentOrigin, args.policy);
  await args.assertCurrentAttempt();

  const challenge = await args.account.createPasskeyToken();
  await args.assertCurrentAttempt();
  if (!isNonEmptyId(challenge?.$id) || !isPlainObject(challenge?.publicKey)) refuse();
  const expiry = Date.parse(challenge.expire);
  // Never accept a stale or implausibly long server-supplied challenge.
  const observedNow = args.now();
  if (!Number.isFinite(observedNow) || !Number.isFinite(expiry)
    || expiry <= observedNow || expiry > observedNow + 6 * 60_000) refuse();

  const credential = await args.browser.getCredential(challenge.publicKey);
  await args.assertCurrentAttempt();
  if (!isPlainObject(credential) || credential.type !== "public-key"
    || !isNonEmptyId(credential.id) || !isPlainObject(credential.response)) refuse();

  // Appwrite validates WebAuthn origin, RP, signature, user verification,
  // challenge, counter and the single-use token. Mosaic must not replicate
  // or bypass that cryptographic verifier.
  if (args.now() >= expiry) refuse();
  const token = await args.account.updatePasskeyToken({
    challengeId: challenge.$id,
    credential,
  });
  await args.assertCurrentAttempt();
  if (!isNonEmptyId(token?.$id) || typeof token.secret !== "string"
    || token.secret.length === 0 || token.secret.length > 4096) refuse();

  let provisionalSessionId: string | null = null;
  let accepted = false;
  try {
    await args.assertCurrentAttempt();
    // A lost createSession ACK has no trustworthy session ID. Never delete
    // "current" in that case: it could belong to another concurrent login.
    // The integrating AuthProvider must keep cached identity quarantined
    // after any indeterminate session outcome, until explicit reconciliation.
    const session = await args.account.createSession({ tokenId: token.$id, secret: token.secret });
    if (!isNonEmptyId(session?.$id)) refuse();
    provisionalSessionId = session.$id;
    if (!isNonEmptyId(session.userId)) refuse();
    await args.assertCurrentAttempt();
    // Authoritative provider check: a pending-MFA account.get() rejects.
    const user = await args.account.get();
    await args.assertCurrentAttempt();
    if (!isNonEmptyId(user?.$id) || user.$id !== session.userId) refuse();
    accepted = true;
    return {
      authenticatedOwnerId: user.$id,
      method: "native-passkey",
      e2eeKeyStatus: "locked-until-independent-proof",
    };
  } finally {
    if (provisionalSessionId !== null && !accepted) {
      // A superseded login may have replaced the current cookie while we
      // awaited account.get(). Exact-ID cleanup cannot revoke that session.
      try { await args.account.deleteSession(provisionalSessionId); }
      catch { /* Never treat cleanup failure as success. */ }
    }
  }
}

/** Platform WebAuthn adapter, no credentials, tokens or recovery keys in URLs. */
export function nativeBrowserPasskeyPort(): NativePasskeyBrowserPort {
  const credentialClass = typeof PublicKeyCredential !== "undefined" ? PublicKeyCredential : null;
  if (!credentialClass ||
    typeof credentialClass.parseRequestOptionsFromJSON !== "function" ||
    typeof navigator === "undefined" || !navigator.credentials ||
    typeof navigator.credentials.get !== "function") refuse();
  return {
    async getCredential(options: object): Promise<object | null> {
      const publicKey = credentialClass.parseRequestOptionsFromJSON(
        options as PublicKeyCredentialRequestOptionsJSON,
      );
      const response = await navigator.credentials.get({ publicKey });
      if (!(response instanceof credentialClass)
        || typeof response.toJSON !== "function") return null;
      const serialized: unknown = response.toJSON();
      return isPlainObject(serialized) ? serialized : null;
    },
  };
}
