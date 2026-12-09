import { QuizEntry } from '../types/quiz';
import { SAMPLE_PRACTICE_ENTRIES } from '../constants/gasCode';

export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycby8Snsmv1tRrHJ8w8PFc0FGq-iaIysxYKtXJdNJYSHHnC_LdJFj5WWgspMeZ30UaaEH7Q/exec';

const STORAGE_GAS_URL = 'keyword_quiz_gas_url';
const STORAGE_SESSION_ID = 'keyword_quiz_session_id';
const STORAGE_LOCAL_ENTRIES = 'keyword_quiz_local_entries';

export function getSavedGasUrl(): string {
  const saved = localStorage.getItem(STORAGE_GAS_URL);
  return saved !== null ? saved : DEFAULT_GAS_URL;
}

export function saveGasUrl(url: string): void {
  localStorage.setItem(STORAGE_GAS_URL, url.trim());
}

export function getSavedSessionId(): string {
  return localStorage.getItem(STORAGE_SESSION_ID) || 'default';
}

export function saveSessionId(sessionId: string): void {
  const trimmed = sessionId.trim() || 'default';
  localStorage.setItem(STORAGE_SESSION_ID, trimmed);
}

export function isValidGasUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(trimmed);
}

// Practice mode (localStorage) helpers when GAS URL is not yet connected
export function getLocalEntries(sessionId: string): QuizEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_ENTRIES);
    if (!raw) return [];
    const parsed: QuizEntry[] = JSON.parse(raw);
    if (sessionId === 'all') return parsed;
    return parsed.filter((item) => (item.session || 'default') === sessionId);
  } catch {
    return [];
  }
}

export function addLocalEntry(name: string, keywords: string[], sessionId: string): QuizEntry {
  const raw = localStorage.getItem(STORAGE_LOCAL_ENTRIES);
  const existing: QuizEntry[] = raw ? JSON.parse(raw) : [];
  const entry: QuizEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    name: name.trim(),
    keywords: keywords.map((k) => k.trim()).filter(Boolean).slice(0, 5),
    session: sessionId || 'default',
  };
  existing.push(entry);
  localStorage.setItem(STORAGE_LOCAL_ENTRIES, JSON.stringify(existing));
  return entry;
}

export function seedLocalPracticeEntries(sessionId: string): QuizEntry[] {
  const raw = localStorage.getItem(STORAGE_LOCAL_ENTRIES);
  const existing: QuizEntry[] = raw ? JSON.parse(raw) : [];
  const now = Date.now();
  const added: QuizEntry[] = SAMPLE_PRACTICE_ENTRIES.map((sample, idx) => ({
    id: `sample-${now}-${idx}`,
    timestamp: new Date(now + idx * 1000).toISOString(),
    name: sample.name,
    keywords: sample.keywords,
    session: sessionId || 'default',
  }));
  const merged = [...existing, ...added];
  localStorage.setItem(STORAGE_LOCAL_ENTRIES, JSON.stringify(merged));
  return getLocalEntries(sessionId);
}

export function clearLocalEntries(sessionId: string): void {
  if (sessionId === 'all') {
    localStorage.removeItem(STORAGE_LOCAL_ENTRIES);
    return;
  }
  const raw = localStorage.getItem(STORAGE_LOCAL_ENTRIES);
  if (!raw) return;
  try {
    const parsed: QuizEntry[] = JSON.parse(raw);
    const remaining = parsed.filter((item) => (item.session || 'default') !== sessionId);
    localStorage.setItem(STORAGE_LOCAL_ENTRIES, JSON.stringify(remaining));
  } catch {
    localStorage.removeItem(STORAGE_LOCAL_ENTRIES);
  }
}

// Remote Google Apps Script API calls
export async function pingGas(gasUrl: string): Promise<{ ok: boolean; sheetName?: string; rowCount?: number; error?: string }> {
  const url = new URL(gasUrl.trim());
  url.searchParams.set('action', 'ping');
  url.searchParams.set('_t', String(Date.now()));

  const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchEntriesFromGas(gasUrl: string, sessionId: string): Promise<QuizEntry[]> {
  const url = new URL(gasUrl.trim());
  url.searchParams.set('action', 'list');
  if (sessionId) {
    url.searchParams.set('session', sessionId);
  }
  url.searchParams.set('_t', String(Date.now()));

  const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`서버 응답 오류 (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || '데이터를 불러오지 못했습니다.');
  }
  return Array.isArray(data.entries) ? data.entries : [];
}

export async function submitEntryToGas(
  gasUrl: string,
  payload: { name: string; keywords: string[]; session: string }
): Promise<{ ok: boolean; message?: string; error?: string }> {
  // text/plain avoids CORS preflight OPTIONS which GAS does not handle
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'submit',
      name: payload.name,
      keywords: payload.keywords,
      session: payload.session || 'default',
    }),
  });

  if (!res.ok) {
    throw new Error(`전송 실패 (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || '저장에 실패했습니다.');
  }
  return data;
}

export async function clearEntriesInGas(gasUrl: string, sessionId: string): Promise<void> {
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'clear',
      session: sessionId || 'default',
    }),
  });

  if (!res.ok) {
    throw new Error(`초기화 실패 (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || '데이터를 초기화하지 못했습니다.');
  }
}
