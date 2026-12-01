const DEBUG = import.meta.env.DEV;
const MAX_ATTEMPTS = 5;
const MAX_ENTRIES_PER_USER = 100;

export interface OutboxEntryBase {
  id: string;
  userId: string;
  action: string;
  attempts: number;
  enqueuedAt: string;
  /** A signed cutover stopped this legacy intent; never replay automatically. */
  encryptionCutoverHold?: true;
}

export interface OutboxDropInfo<TEntry extends OutboxEntryBase> {
  entry: TEntry;
}

export interface OutboxConfig<TPayload, TSendInput, TEntry extends OutboxEntryBase> {
  storageKey: string;
  logPrefix: string;
  makeEntry: (
    input: {
      userId: string;
      action: string;
      payload: TPayload;
      dedupKey: string;
      extra?: Record<string, unknown>;
    },
    previousAttempts: number
  ) => TEntry;
  parseEntry: (raw: unknown) => TEntry | null;
  send: (input: TSendInput) => Promise<void>;
  toSendInput: (entry: TEntry) => TSendInput;
  onDrop?: (info: OutboxDropInfo<TEntry>) => void;
  preserveOnEncryptionCutover?: (error: unknown) => boolean;
}

export interface PersistentOutbox<TPayload, TEntry extends OutboxEntryBase> {
  setSender: (fn: (entry: TEntry) => Promise<void>) => void;
  enqueue: (
    userId: string,
    input: {
      action: string;
      payload: TPayload;
      dedupKey: string;
      extra?: Record<string, unknown>;
    }
  ) => void;
  flush: (userId: string, shouldContinue?: () => boolean) => Promise<void>;
  clear: (userId?: string) => void;
  size: (userId?: string) => number;
  resetForTests: () => void;
}

export function createPersistentOutbox<
  TPayload,
  TSendInput,
  TEntry extends OutboxEntryBase
>(config: OutboxConfig<TPayload, TSendInput, TEntry>): PersistentOutbox<TPayload, TEntry> {
  const { storageKey, logPrefix, makeEntry, parseEntry, send, toSendInput, onDrop, preserveOnEncryptionCutover } = config;
  const entryPrefix = `${storageKey}:entry:`;
  const knownEntryKeys = new Set<string>();
  const isFlushingUsers = new Set<string>();
  const heldUsers = new Set<string>();
  let sendOverride: ((entry: TEntry) => Promise<void>) | null = null;

  function entryKey(userId: string, id: string): string {
    return `${entryPrefix}${encodeURIComponent(userId)}:${encodeURIComponent(id)}`;
  }

  function parseStored(raw: string | null): TEntry | null {
    if (!raw) return null;
    try {
      return parseEntry(JSON.parse(raw) as unknown);
    } catch {
      return null;
    }
  }

  function listKeys(): string[] {
    const keys = new Set(knownEntryKeys);
    try {
      // Storage exposes numeric length and key() in browsers. The loop also
      // safely skips minimal offline storage mocks without these methods.
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(entryPrefix)) keys.add(key);
      }
    } catch {
    }
    return [...keys];
  }

  function writeEntry(entry: TEntry): void {
    try {
      const key = entryKey(entry.userId, entry.id);
      localStorage.setItem(key, JSON.stringify(entry));
      knownEntryKeys.add(key);
    } catch {
    }
  }

  function migrateLegacyQueue(): void {
    let raw: string | null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      return;
    }
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;

      for (const element of parsed) {
        const legacyEntry = parseEntry(element);
        if (!legacyEntry) return;
        const key = entryKey(legacyEntry.userId, legacyEntry.id);
        const rawCurrent = localStorage.getItem(key);
        const current = parseStored(rawCurrent);
        // An unknown/corrupt per-entry record is not an empty slot. Keep
        // both that original byte string and the legacy queue intact for
        // explicit recovery instead of destroying either during migration.
        if (rawCurrent !== null && (!current ||
            entryKey(current.userId, current.id) !== key)) return;
        if (
          !current ||
          current.enqueuedAt.localeCompare(legacyEntry.enqueuedAt) < 0
        ) {
          writeEntry(legacyEntry);
          if (!storedEntryMatches(legacyEntry)) return;
        }
      }
      localStorage.removeItem(storageKey);
    } catch {
      // Keep malformed/unavailable legacy storage untouched so a later
      // successful read can retry migration instead of destroying intents.
    }
  }

  function readEntries(userId?: string): TEntry[] {
    migrateLegacyQueue();
    const entries: TEntry[] = [];
    for (const key of listKeys()) {
      let raw: string | null;
      try {
        raw = localStorage.getItem(key);
      } catch {
        continue;
      }
      const entry = parseStored(raw);
      // The locally stored owner/id is untrusted. Never reassign an action to
      // another account or clear its queue by trusting a forged JSON owner.
      // Preserve mismatched historical bytes for explicit local recovery.
      if (!entry || entryKey(entry.userId, entry.id) !== key) continue;
      if (!userId || entry.userId === userId) entries.push(entry);
    }
    return entries;
  }

  function storedEntryMatches(entry: TEntry): boolean {
    try {
      const current = parseStored(
        localStorage.getItem(entryKey(entry.userId, entry.id))
      );
      return !!current && JSON.stringify(current) === JSON.stringify(entry);
    } catch {
      return false;
    }
  }

  function removeEntryIfUnchanged(entry: TEntry): boolean {
    if (!storedEntryMatches(entry)) return false;
    try {
      const key = entryKey(entry.userId, entry.id);
      localStorage.removeItem(key);
      knownEntryKeys.delete(key);
      return true;
    } catch {
      return false;
    }
  }

  function dropEntry(entry: TEntry): void {
    if (!removeEntryIfUnchanged(entry)) return;
    if (DEBUG) {
      console.log(`${logPrefix} Dropping ${entry.id} (${entry.action})`);
    }
    if (onDrop) {
      try {
        onDrop({ entry });
      } catch (err) {
        if (DEBUG) {
          console.error(`${logPrefix} onDrop threw:`, err);
        }
      }
    }
  }


  function enqueue(
    userId: string,
    input: {
      action: string;
      payload: TPayload;
      dedupKey: string;
      extra?: Record<string, unknown>;
    }
  ): void {
    migrateLegacyQueue();
    // Never accept fresh edits while an unmigrated historical array still exists.
    if (localStorage.getItem(storageKey) !== null) throw new Error('Queue needs recovery.');
    if (preserveOnEncryptionCutover && (heldUsers.has(userId) ||
      readEntries(userId).some(e => e.encryptionCutoverHold || e.attempts >= MAX_ATTEMPTS))) {
      throw new Error('Secure recovery required.');
    }
    const key = entryKey(userId, input.dedupKey);
    // A corrupt older action must not be overwritten or pruned by a new one.
    let raw: string | null;
    try { raw = localStorage.getItem(key); } catch { throw new Error('Storage unavailable.'); }
    const previous = parseStored(raw);
    if (raw !== null && (!previous || previous.userId !== userId || previous.id !== input.dedupKey)) {
      throw new Error('Queue needs recovery.');
    }
    // Refuse capacity overflow without losing the oldest unsent intent.
    if (!previous && readEntries(userId).length >= MAX_ENTRIES_PER_USER) {
      throw new Error('Queue is full.');
    }
    const previousAttempts = previous?.attempts ?? 0;
    const entry = makeEntry(
      {
        userId,
        action: input.action,
        payload: input.payload,
        dedupKey: input.dedupKey,
        extra: input.extra,
      },
      previousAttempts
    );
    writeEntry(entry);
    if (!storedEntryMatches(entry)) throw new Error('Storage unavailable.');
  }

  async function flush(
    userId: string,
    shouldContinue: () => boolean = () => true
  ): Promise<void> {
    migrateLegacyQueue();
    if (!shouldContinue()) return;
    // Delivery and retry logic is deferred until a flush is requested.
    // Enqueue, local recovery holds and readback remain synchronous.
    const { flushPersistentOutbox } = await import('./outboxDelivery');
    if (!shouldContinue()) return;
    await flushPersistentOutbox(userId, shouldContinue, {
      storageKey,
      logPrefix,
      isFlushingUsers,
      heldUsers,
      readEntries,
      storedEntryMatches,
      writeEntry,
      removeEntryIfUnchanged,
      dropEntry,
      preserveOnEncryptionCutover,
      sendEntry: (entry: TEntry) =>
        sendOverride ? sendOverride(entry) : send(toSendInput(entry)),
    });
  }

  function clear(userId?: string): void {
    migrateLegacyQueue();
    if (userId) heldUsers.delete(userId);
    else heldUsers.clear();
    for (const entry of readEntries(userId)) {
      try {
        const key = entryKey(entry.userId, entry.id);
        localStorage.removeItem(key);
        knownEntryKeys.delete(key);
      } catch {
      }
    }
  }

  function size(userId?: string): number {
    return readEntries(userId).length;
  }

  function setSender(fn: (entry: TEntry) => Promise<void>): void {
    sendOverride = fn;
  }

  function resetForTests(): void {
    sendOverride = null;
    knownEntryKeys.clear();
    isFlushingUsers.clear();
    heldUsers.clear();
  }

  return {
    setSender,
    enqueue,
    flush,
    clear,
    size,
    resetForTests,
  };
}
