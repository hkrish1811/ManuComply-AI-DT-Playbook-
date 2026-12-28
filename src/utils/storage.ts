const STORAGE_PREFIX = 'manucomply_v1_';

export const STORAGE_KEYS = {
  specs: `${STORAGE_PREFIX}specs`,
  inspections: `${STORAGE_PREFIX}inspections`,
  auditLogs: `${STORAGE_PREFIX}audit_logs`,
  currentUser: `${STORAGE_PREFIX}current_user`,
  chatHistory: `${STORAGE_PREFIX}chat_history`,
} as const;

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota issues
  }
}

export function removeFromStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

export function clearAllAppStorage(): void {
  Object.values(STORAGE_KEYS).forEach(removeFromStorage);
}
