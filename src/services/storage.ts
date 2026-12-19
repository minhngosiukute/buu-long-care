import {
  DEFAULT_SETTINGS,
  SEED_PATIENTS,
  SEED_RECORDS,
  SEED_STAFF,
} from '../data/seedData';
import type {
  AppSettings,
  BenhNhan,
  NhanVien,
  PhieuChamSoc,
  SyncQueueAction,
  SyncQueueItem,
} from '../types/care';

export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzlFq84V08SgZEWHzT7Uunki7shamx2dlKokPNdL5nqE1DjD34IdYi6XECCxHwe_fzt/exec';

const KEYS = {
  PATIENTS: 'buulong_care_patients_v1',
  RECORDS: 'buulong_care_records_v1',
  STAFF: 'buulong_care_staff_v1',
  SETTINGS: 'buulong_care_settings_v1',
  QUEUE: 'buulong_care_sync_queue_v1',
  SCRIPT_MIGRATION: 'buulong_care_script_url_migrated_v2',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors silently
  }
}

export function loadLocalPatients(): BenhNhan[] {
  const existing = localStorage.getItem(KEYS.PATIENTS);
  if (!existing) {
    safeWrite(KEYS.PATIENTS, SEED_PATIENTS);
    return SEED_PATIENTS;
  }
  return safeRead<BenhNhan[]>(KEYS.PATIENTS, SEED_PATIENTS);
}

export function saveLocalPatients(data: BenhNhan[]): void {
  safeWrite(KEYS.PATIENTS, data);
}

export function loadLocalRecords(): PhieuChamSoc[] {
  const existing = localStorage.getItem(KEYS.RECORDS);
  if (!existing) {
    safeWrite(KEYS.RECORDS, SEED_RECORDS);
    return SEED_RECORDS;
  }
  return safeRead<PhieuChamSoc[]>(KEYS.RECORDS, SEED_RECORDS);
}

export function saveLocalRecords(data: PhieuChamSoc[]): void {
  safeWrite(KEYS.RECORDS, data);
}

function sanitizeStaffMember(member: NhanVien): NhanVien {
  return {
    MaNV: member.MaNV,
    HoTenNV: member.HoTenNV,
    VaiTro: member.VaiTro,
    DienThoai: member.DienThoai,
    TrangThai: member.TrangThai || 'Đang hoạt động',
    TenDangNhap: member.TenDangNhap || '',
    Quyen: member.Quyen === 'Admin' ? 'Admin' : 'NhanVien',
  };
}

export function loadLocalStaff(): NhanVien[] {
  const existing = localStorage.getItem(KEYS.STAFF);
  if (!existing) {
    safeWrite(KEYS.STAFF, SEED_STAFF);
    return SEED_STAFF;
  }
  const rawList = safeRead<NhanVien[]>(KEYS.STAFF, SEED_STAFF);
  const normalized = rawList.map((member) => {
    const clean = sanitizeStaffMember(member);
    if (!clean.TenDangNhap && clean.MaNV === 'NV-01') {
      clean.TenDangNhap = 'admin';
      clean.Quyen = 'Admin';
    }
    return clean;
  });
  return normalized;
}

export function saveLocalStaff(data: NhanVien[]): void {
  safeWrite(KEYS.STAFF, data.map(sanitizeStaffMember));
}

export function loadLocalSettings(): AppSettings {
  const saved = safeRead<Partial<AppSettings>>(KEYS.SETTINGS, {});
  const merged: AppSettings = { ...DEFAULT_SETTINGS, ...saved };
  try {
    const migrated = localStorage.getItem(KEYS.SCRIPT_MIGRATION);
    if (migrated !== DEFAULT_APPS_SCRIPT_URL || !merged.appsScriptUrl?.trim()) {
      merged.appsScriptUrl = DEFAULT_APPS_SCRIPT_URL;
      safeWrite(KEYS.SETTINGS, merged);
      localStorage.setItem(KEYS.SCRIPT_MIGRATION, DEFAULT_APPS_SCRIPT_URL);
    }
  } catch {
    merged.appsScriptUrl = DEFAULT_APPS_SCRIPT_URL;
  }
  return merged;
}

export function saveLocalSettings(data: AppSettings): void {
  safeWrite(KEYS.SETTINGS, data);
}

export function loadSyncQueue(): SyncQueueItem[] {
  return safeRead<SyncQueueItem[]>(KEYS.QUEUE, []);
}

export function saveSyncQueue(queue: SyncQueueItem[]): void {
  safeWrite(KEYS.QUEUE, queue);
}

export function enqueueSyncItem(
  action: SyncQueueAction,
  payload: Record<string, unknown>
): SyncQueueItem[] {
  const queue = loadSyncQueue();
  const item: SyncQueueItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    action,
    payload,
    createdAt: new Date().toISOString(),
  };
  const next = [...queue, item];
  saveSyncQueue(next);
  return next;
}

export function resetAllLocalSeedData(): {
  patients: BenhNhan[];
  records: PhieuChamSoc[];
  staff: NhanVien[];
} {
  saveLocalPatients(SEED_PATIENTS);
  saveLocalRecords(SEED_RECORDS);
  saveLocalStaff(SEED_STAFF);
  saveSyncQueue([]);
  return {
    patients: SEED_PATIENTS,
    records: SEED_RECORDS,
    staff: SEED_STAFF,
  };
}

export interface RemoteAllResponse {
  ok: boolean;
  patients?: BenhNhan[];
  records?: PhieuChamSoc[];
  staff?: NhanVien[];
  error?: string;
  timestamp?: string;
}

function normalizeUrl(url: string): string {
  return url.trim();
}

export async function postAppsScript(
  url: string,
  action: string,
  payload: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  const endpoint = normalizeUrl(url);
  if (!endpoint) {
    throw new Error('Chưa cấu hình Google Apps Script URL');
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({ action, payload }),
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`Lỗi máy chủ (${response.status})`);
  }
  const data = (await response.json()) as Record<string, unknown>;
  if (data && data.ok === false) {
    throw new Error(String(data.error || 'Google Apps Script trả về lỗi'));
  }
  return data;
}

export async function fetchAllFromSheets(url: string): Promise<RemoteAllResponse> {
  const endpoint = normalizeUrl(url);
  if (!endpoint) {
    throw new Error('Chưa cấu hình Google Apps Script URL');
  }
  const sep = endpoint.includes('?') ? '&' : '?';
  const response = await fetch(`${endpoint}${sep}action=GET_ALL`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`Không thể kết nối (${response.status})`);
  }
  const data = (await response.json()) as RemoteAllResponse;
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Phản hồi từ Google Sheets không hợp lệ');
  }
  return data;
}

export async function flushSyncQueueToSheets(
  url: string,
  queue: SyncQueueItem[]
): Promise<{ flushed: boolean; remaining: SyncQueueItem[]; error?: string }> {
  if (!url.trim() || queue.length === 0) {
    return { flushed: true, remaining: queue };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { flushed: false, remaining: queue, error: 'Đang ngoại tuyến' };
  }
  try {
    await postAppsScript(url, 'SYNC_BATCH', { items: queue });
    saveSyncQueue([]);
    return { flushed: true, remaining: [] };
  } catch (err) {
    return {
      flushed: false,
      remaining: queue,
      error: err instanceof Error ? err.message : 'Đồng bộ thất bại',
    };
  }
}

export async function pushAllToSheets(
  url: string,
  patients: BenhNhan[],
  records: PhieuChamSoc[],
  staff: NhanVien[]
): Promise<void> {
  await postAppsScript(url, 'PUSH_ALL', {
    patients,
    records,
    staff,
  });
}
