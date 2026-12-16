import { describe, expect, it, vi } from "vitest";
import {
  signInWithNativeScratchPasskey,
  ISOLATED_E2EE_SCRATCH_PROJECT,
  PasskeySignInUnavailable,
  type NativePasskeyAccountPort,
  type NativePasskeyBrowserPort,
} from "../../src/lib/e2ee/nativePasskeySignInCandidate";

const now = Date.parse("2026-12-14T06:52:00Z");
const origin = "https://mosaic-e2ee-scratch.vercel.app";
function rig() {
  const events: string[] = [];
  const account: NativePasskeyAccountPort = {
    createPasskeyToken: vi.fn(async () => {
      events.push("challenge");
      return {
        $id: "c_abc",
        expire: new Date(now + 200_000).toISOString(),
        publicKey: { challenge: "original-challenge" },
      };
    }),
    updatePasskeyToken: vi.fn(async () => {
      events.push("token");
      return { $id: "t_abc", secret: "private-transient-secret" };
    }),
    createSession: vi.fn(async () => {
      events.push("session");
      return { $id: "s_abc", userId: "owner_123" };
    }),
    get: vi.fn(async () => {
      events.push("account-get");
      return { $id: "owner_123" };
    }),
    deleteSession: vi.fn(async () => {
      events.push("delete-session");
      return {};
    }),
  };
  const browser: NativePasskeyBrowserPort = {
    getCredential: vi.fn(async () => {
      events.push("webauthn");
      return {
        id: "valid-base64url-id",
        type: "public-key",
        response: { authenticatorData: "opaque", signature: "opaque" },
      };
    }),
  };
  const args = {
    projectId: ISOLATED_E2EE_SCRATCH_PROJECT,
    currentOrigin: origin,
    policy: { approvedOrigin: origin, enabled: true },
    account,
    browser,
    now: () => now,
    assertCurrentAttempt: vi.fn(() => {
      events.push("fence");
    }),
  };
  return { args, account, browser, events };
}

describe("Scratch-only native passkey login candidate", () => {
  it("only returns provider-authenticated identity; never an E2EE decryption root", async () => {
    const { args, account, events } = rig();
    const result = await signInWithNativeScratchPasskey(args);
    expect(result).toEqual({
      authenticatedOwnerId: "owner_123",
      method: "native-passkey",
      e2eeKeyStatus: "locked-until-independent-proof",
    });
    expect(Object.values(result).join(" ")).not.toContain("private-transient-secret");
    expect(events.indexOf("webauthn")).toBeLessThan(events.indexOf("token"));
    expect(events.indexOf("token")).toBeLessThan(events.indexOf("session"));
    expect(events.indexOf("session")).toBeLessThan(events.indexOf("account-get"));
    expect(account.deleteSession).not.toHaveBeenCalled();
  });

  it.each([
    ["passkeys disabled", { policy: { approvedOrigin: origin, enabled: false } }],
    ["wrong project", { projectId: "6ae9599c002ab812f9c3" }],
    ["wrong hostname", { currentOrigin: "https://attacker.example" }],
    ["unapproved origin", { policy: { approvedOrigin: "https://attacker.example", enabled: true } }],
    ["http origin", { currentOrigin: "http://mosaic-e2ee-scratch.vercel.app", policy: { approvedOrigin: "http://mosaic-e2ee-scratch.vercel.app", enabled: true } }],
  ])("%s denies before challenge or account session", async (_, changed) => {
    const { args, account } = rig();
    await expect(signInWithNativeScratchPasskey({ ...args, ...changed }))
      .rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.createPasskeyToken).not.toHaveBeenCalled();
    expect(account.createSession).not.toHaveBeenCalled();
  });

  it.each(["expired", "too-long", "nonsense"])("%s challenge denied before requesting credentials", async mode => {
    const { args, account, browser } = rig();
    vi.mocked(account.createPasskeyToken).mockResolvedValue({
      $id: "c_abc", publicKey: {},
      expire: mode === "expired" ? new Date(now - 10).toISOString()
        : mode === "too-long" ? new Date(now + 60 * 60_000).toISOString()
        : "not-a-timestamp",
    });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(browser.getCredential).not.toHaveBeenCalled();
    expect(account.createSession).not.toHaveBeenCalled();
  });

  it("refuses browser cancellation with no server session", async () => {
    const { args, browser, account } = rig();
    vi.mocked(browser.getCredential).mockResolvedValue(null);
    await expect(signInWithNativeScratchPasskey(args)).rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.updatePasskeyToken).not.toHaveBeenCalled();
  });

  it("refuses a non-WebAuthn object rather than minting a session", async () => {
    const { args, browser, account } = rig();
    vi.mocked(browser.getCredential).mockResolvedValue({ id: "fake", type: "password", response: {} });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.createSession).not.toHaveBeenCalled();
  });

  it("rejects missing or malformed server sign-in token", async () => {
    const { args, account } = rig();
    vi.mocked(account.updatePasskeyToken).mockResolvedValue({ $id: "t_abc", secret: "" });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.createSession).not.toHaveBeenCalled();
  });

  it("never accepts an MFA-pending account even after a passkey token and session", async () => {
    const { args, account } = rig();
    vi.mocked(account.get).mockRejectedValue(
      Object.assign(new Error("MFA challenge required"), { type: "user_more_factors_required" }),
    );
    await expect(signInWithNativeScratchPasskey(args)).rejects.toMatchObject({ type: "user_more_factors_required" });
    expect(account.deleteSession).toHaveBeenCalledWith("s_abc");
  });

  it("rejects cross-account Appwrite session vs authoritative account.get", async () => {
    const { args, account } = rig();
    vi.mocked(account.get).mockResolvedValue({ $id: "attacker_owner" });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.deleteSession).toHaveBeenCalledWith("s_abc");
  });

  it("never deletes a different current session after an ambiguous createSession ACK", async () => {
    const { args, account } = rig();
    vi.mocked(account.createSession).mockRejectedValue(new Error("Connection lost after commit"));
    await expect(signInWithNativeScratchPasskey(args)).rejects.toThrow("Connection lost");
    // No returned ID means no safe automatic revocation. The caller must
    // quarantine identity and reconcile the uncertain provider session.
    expect(account.deleteSession).not.toHaveBeenCalled();
    expect(account.get).not.toHaveBeenCalled();
  });

  it("releases only a known provisional ID when account identity changes", async () => {
    const { args, account } = rig();
    vi.mocked(account.get).mockResolvedValue({ $id: "new_login_owner" });
    await expect(signInWithNativeScratchPasskey(args))
      .rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.deleteSession).toHaveBeenCalledTimes(1);
    expect(account.deleteSession).toHaveBeenCalledWith("s_abc");
    expect(account.deleteSession).not.toHaveBeenCalledWith("current");
  });

  it("rejects user ID ambiguity after a returned session and revokes provisional session", async () => {
    const { args, account } = rig();
    vi.mocked(account.get).mockResolvedValue({ $id: "" });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toBeInstanceOf(PasskeySignInUnavailable);
    expect(account.deleteSession).toHaveBeenCalledTimes(1);
    expect(account.deleteSession).toHaveBeenCalledWith("s_abc");
  });

  it("aborts a stale auth generation before any server session", async () => {
    const { args, account, browser } = rig();
    let check = 0;
    args.assertCurrentAttempt = vi.fn(() => {
      check++;
      if (check >= 3) throw new Error("Superseded by account switch");
    });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toThrow("Superseded");
    expect(browser.getCredential).toHaveBeenCalled();
    expect(account.updatePasskeyToken).not.toHaveBeenCalled();
    expect(account.createSession).not.toHaveBeenCalled();
  });

  it("rechecks auth generation after Appwrite.get before granting login", async () => {
    const { args, account } = rig();
    let check = 0;
    args.assertCurrentAttempt = vi.fn(() => {
      check++;
      if (check >= 6) throw new Error("Superseded by account switch");
    });
    await expect(signInWithNativeScratchPasskey(args)).rejects.toThrow("Superseded");
    expect(account.createSession).toHaveBeenCalledTimes(1);
    expect(account.deleteSession).toHaveBeenCalledTimes(1);
    expect(account.deleteSession).toHaveBeenCalledWith("s_abc");
  });
});
