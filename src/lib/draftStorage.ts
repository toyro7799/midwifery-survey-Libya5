import { SurveyDraft } from '../types/survey';

const DB_NAME = 'libya_midwifery_survey_db';
const STORE_NAME = 'drafts';
const LS_PREFIX = 'lms_draft_';
const CONSENT_KEY = 'lms_pending_consent';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'uid' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadDraft(uid: string): Promise<SurveyDraft | null> {
  try {
    const db = await openDb();
    if (db) {
      const fromIdb = await new Promise<SurveyDraft | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(uid);
        req.onsuccess = () => resolve((req.result as SurveyDraft) ?? null);
        req.onerror = () => resolve(null);
      });
      if (fromIdb) return fromIdb;
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${uid}`);
    return raw ? (JSON.parse(raw) as SurveyDraft) : null;
  } catch {
    return null;
  }
}

export async function saveDraft(draft: SurveyDraft): Promise<void> {
  try {
    localStorage.setItem(`${LS_PREFIX}${draft.uid}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }

  try {
    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(draft);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch {
    // Ignore
  }
}

export async function clearDraft(uid: string): Promise<void> {
  try {
    localStorage.removeItem(`${LS_PREFIX}${uid}`);
  } catch {
    // Ignore
  }

  try {
    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(uid);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch {
    // Ignore
  }
}

export function savePendingConsent(consentAtIso: string): void {
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ accepted: true, consentAtIso }));
  } catch {
    // Ignore
  }
}

export function loadPendingConsent(): { accepted: boolean; consentAtIso: string } | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    return raw ? (JSON.parse(raw) as { accepted: boolean; consentAtIso: string }) : null;
  } catch {
    return null;
  }
}

export function clearPendingConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Ignore
  }
}
