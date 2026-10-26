/**
 * Sorting Preview Session Persistence Helpers
 *
 * Provides durable client-side storage for sorting preview sessions in IndexedDB
 * (`PlaylistOrganizerDB.previewSessions`, with automatic synchronization and
 * fallback to `localStorage` in environments without IndexedDB) so users can
 * close the browser, return later, and resume their sorting preview on `/review`
 * without incurring duplicate LLM token charges.
 */

import type {
  CategorySuggestion,
  PreviewSession,
  PreviewSessionStatus,
  TierId,
  TokenEstimate,
  Video,
} from './types';

export type StoredPreviewSession = PreviewSession;

export interface SavePreviewSessionInput {
  playlistId: string;
  playlistTitle: string;
  videos: Video[];
  categories: CategorySuggestion[];
  contentHash: string;
  tokenEstimate?: TokenEstimate | null;
  tier?: TierId | null;
  model?: string | null;
}

const STORAGE_KEY = 'youtube-playlist-organizer-preview-sessions';
const IDB_NAME = 'PlaylistOrganizerDB';
const IDB_VERSION = 2;
const IDB_STORE_NAME = 'previewSessions';

function hasIndexedDB(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.indexedDB !== 'undefined' &&
    window.indexedDB !== null
  );
}

function openPreviewDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME, { keyPath: 'playlistId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbReadAll(): Promise<Record<string, PreviewSession> | null> {
  if (!hasIndexedDB()) return null;
  try {
    const db = await openPreviewDB();
    return await new Promise<Record<string, PreviewSession>>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_STORE_NAME, 'readonly');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = (req.result as PreviewSession[]) ?? [];
          const map: Record<string, PreviewSession> = {};
          for (const item of items) {
            if (item && item.playlistId) {
              map[item.playlistId] = item;
            }
          }
          resolve(map);
        };
        req.onerror = () =>
          reject(req.error ?? new Error('IndexedDB read error'));
        tx.oncomplete = () => db.close();
      },
    );
  } catch {
    return null;
  }
}

async function idbPut(session: PreviewSession): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openPreviewDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.put(session);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB put error'));
      tx.oncomplete = () => db.close();
    });
    return true;
  } catch {
    return false;
  }
}

async function idbDelete(playlistId: string): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openPreviewDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.delete(playlistId);
      req.onsuccess = () => resolve();
      req.onerror = () =>
        reject(req.error ?? new Error('IndexedDB delete error'));
      tx.oncomplete = () => db.close();
    });
    return true;
  } catch {
    return false;
  }
}

async function idbClear(): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openPreviewDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () =>
        reject(req.error ?? new Error('IndexedDB clear error'));
      tx.oncomplete = () => db.close();
    });
    return true;
  } catch {
    return false;
  }
}

function readLocalStorageMap(): Record<string, PreviewSession> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalStorageMap(
  map: Record<string, PreviewSession>,
  throwOnError = false,
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    if (throwOnError) {
      throw err;
    }
  }
}

async function readSessionsMap(): Promise<Record<string, PreviewSession>> {
  const localMap = readLocalStorageMap();
  const idbMap = await idbReadAll();
  if (!idbMap) {
    return localMap;
  }
  return { ...localMap, ...idbMap };
}

/**
 * Save or overwrite a sorting preview session for a playlist.
 * Sets status to `pending_review` and updates timestamps.
 */
export async function savePreviewSession(
  input: SavePreviewSessionInput,
): Promise<PreviewSession> {
  const map = await readSessionsMap();
  const existing = map[input.playlistId];
  const now = new Date().toISOString();

  const record: PreviewSession = {
    playlistId: input.playlistId,
    playlistTitle: input.playlistTitle,
    videos: input.videos,
    videosCount: input.videos.length,
    categories: input.categories,
    contentHash: input.contentHash,
    tokenEstimate: input.tokenEstimate ?? null,
    tier: input.tier ?? null,
    model: input.model ?? null,
    status: 'pending_review',
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  map[input.playlistId] = record;
  const savedInIdb = await idbPut(record);
  // If IndexedDB is unavailable or failed, throw if localStorage also fails (e.g. QuotaExceededError)
  writeLocalStorageMap(map, !savedInIdb);
  return record;
}

/**
 * Retrieve a preview session for a specific playlist ID.
 * Returns null if not found or if session was discarded/completed.
 */
export async function getPreviewSession(
  playlistId: string,
  includeInactive = false,
): Promise<PreviewSession | null> {
  if (!playlistId) return null;
  const map = await readSessionsMap();
  const session = map[playlistId];
  if (!session) return null;

  if (
    !includeInactive &&
    (session.status === 'completed' || session.status === 'discarded')
  ) {
    return null;
  }

  return session;
}

/**
 * Retrieve all active (`pending_review` or `in_execution`) preview sessions,
 * ordered by most recently updated first.
 */
export async function getActivePreviewSessions(): Promise<PreviewSession[]> {
  const map = await readSessionsMap();
  const all = Object.values(map);
  return all
    .filter(
      (s) => s.status === 'pending_review' || s.status === 'in_execution',
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Retrieve the most recently updated `pending_review` preview session across all playlists.
 */
export async function getLatestPendingPreviewSession(): Promise<PreviewSession | null> {
  const active = await getActivePreviewSessions();
  return active.find((s) => s.status === 'pending_review') ?? null;
}

/**
 * Update the categories of an existing preview session (e.g., when user renames,
 * merges, splits, or moves videos on `/review`).
 */
export async function updatePreviewSessionCategories(
  playlistId: string,
  categories: CategorySuggestion[],
): Promise<PreviewSession | null> {
  if (!playlistId) return null;
  const map = await readSessionsMap();
  const existing = map[playlistId];
  if (!existing) return null;

  const updated: PreviewSession = {
    ...existing,
    categories,
    updatedAt: new Date().toISOString(),
  };

  map[playlistId] = updated;
  const savedInIdb = await idbPut(updated);
  writeLocalStorageMap(map, !savedInIdb);
  return updated;
}

/**
 * Update the status of a preview session.
 */
export async function updatePreviewSessionStatus(
  playlistId: string,
  status: PreviewSessionStatus,
): Promise<PreviewSession | null> {
  if (!playlistId) return null;
  const map = await readSessionsMap();
  const existing = map[playlistId];
  if (!existing) return null;

  const updated: PreviewSession = {
    ...existing,
    status,
    updatedAt: new Date().toISOString(),
  };

  map[playlistId] = updated;
  const savedInIdb = await idbPut(updated);
  writeLocalStorageMap(map, !savedInIdb);
  return updated;
}

/**
 * Discard and remove a preview session for a playlist.
 */
export async function discardPreviewSession(playlistId: string): Promise<void> {
  if (!playlistId) return;
  const map = await readSessionsMap();
  delete map[playlistId];
  await idbDelete(playlistId);
  writeLocalStorageMap(map);
}

/**
 * Mark a preview session as completed and remove it from active storage.
 */
export async function completePreviewSession(
  playlistId: string,
): Promise<void> {
  if (!playlistId) return;
  const map = await readSessionsMap();
  delete map[playlistId];
  await idbDelete(playlistId);
  writeLocalStorageMap(map);
}

/**
 * Clear all stored preview sessions (primarily for testing).
 */
export async function clearAllPreviewSessions(): Promise<void> {
  await idbClear();
  writeLocalStorageMap({});
}

/**
 * Check whether the current playlist content hash differs from the stored preview session's hash.
 */
export function hasPreviewContentDrifted(
  session: Pick<PreviewSession, 'contentHash'>,
  currentContentHash: string,
): boolean {
  return Boolean(
    session.contentHash &&
      currentContentHash &&
      session.contentHash !== currentContentHash,
  );
}
