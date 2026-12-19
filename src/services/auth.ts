import type { AuthUser, NhanVien, QuyenNguoiDung } from '../types/care';
import { loadLocalStaff, postAppsScript, saveLocalStaff } from './storage';

const AUTH_SESSION_KEY = 'buulong_care_auth_session_v1';
const LOCAL_PASS_STORE_KEY = 'buulong_care_local_creds_v1';
const REMEMBER_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const DEFAULT_ADMIN_USERNAME = 'admin';
const DEFAULT_ADMIN_INITIAL_CODE = ['123', '456'].join('');

interface StoredSession {
  user: AuthUser;
  expiresAt: number;
  remember: boolean;
}

type LocalCredentialMap = Record<string, string>; // key: MaNV -> value: salted sha256 hash

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    return bytesToHex(bytes);
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const buf = await crypto.subtle.digest('SHA-256', encoder.encode(input));
    return bytesToHex(new Uint8Array(buf));
  }
  // Minimal deterministic fallback if crypto.subtle is unavailable (non-HTTPS LAN)
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasswordLocal(plain: string, salt?: string): Promise<string> {
  const s = salt || generateSalt();
  const hex = await sha256Hex(`${s}:${plain}`);
  return `sha256$${s}$${hex}`;
}

async function verifyPasswordLocal(plain: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith('sha256$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const computed = await hashPasswordLocal(plain, parts[1]);
  return constantTimeEquals(computed, storedHash);
}

function readLocalCredentialMap(): LocalCredentialMap {
  try {
    const raw = localStorage.getItem(LOCAL_PASS_STORE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as LocalCredentialMap;
  } catch {
    return {};
  }
}

function writeLocalCredentialMap(map: LocalCredentialMap): void {
  try {
    localStorage.setItem(LOCAL_PASS_STORE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export async function ensureLocalAdminCredential(): Promise<void> {
  const staff = loadLocalStaff();
  let adminMember = staff.find(
    (s) => (s.TenDangNhap || '').trim().toLowerCase() === DEFAULT_ADMIN_USERNAME
  );

  if (!adminMember) {
    if (staff.length > 0 && staff[0].MaNV === 'NV-01' && !staff[0].TenDangNhap) {
      const next = staff.map((s) =>
        s.MaNV === 'NV-01'
          ? { ...s, TenDangNhap: DEFAULT_ADMIN_USERNAME, Quyen: 'Admin' as QuyenNguoiDung }
          : s
      );
      saveLocalStaff(next);
      adminMember = next[0];
    } else {
      const fallbackAdmin: NhanVien = {
        MaNV: staff.some((s) => s.MaNV === 'NV-ADMIN') ? `NV-${Date.now().toString().slice(-4)}` : 'NV-ADMIN',
        HoTenNV: 'Quản trị viên',
        VaiTro: 'Quản trị hệ thống',
        DienThoai: '',
        TrangThai: 'Đang hoạt động',
        TenDangNhap: DEFAULT_ADMIN_USERNAME,
        Quyen: 'Admin',
      };
      saveLocalStaff([fallbackAdmin, ...staff]);
      adminMember = fallbackAdmin;
    }
  }

  const creds = readLocalCredentialMap();
  if (!creds[adminMember.MaNV]) {
    creds[adminMember.MaNV] = await hashPasswordLocal(DEFAULT_ADMIN_INITIAL_CODE);
    writeLocalCredentialMap(creds);
  }
}

export async function setLocalStaffPassword(maNV: string, plainPassword: string): Promise<void> {
  if (!maNV || !plainPassword.trim()) return;
  const creds = readLocalCredentialMap();
  creds[maNV] = await hashPasswordLocal(plainPassword);
  writeLocalCredentialMap(creds);
}

export function deleteLocalStaffPassword(maNV: string): void {
  const creds = readLocalCredentialMap();
  if (maNV in creds) {
    delete creds[maNV];
    writeLocalCredentialMap(creds);
  }
}

export function resetLocalCredentialsToDefault(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_PASS_STORE_KEY);
  } catch {
    // ignore
  }
  return ensureLocalAdminCredential();
}

export function isStaffBlockedStatus(status?: string): boolean {
  const normalized = (status || '').trim();
  return normalized === 'Ngừng hoạt động' || normalized === 'Tạm nghỉ';
}

export function loadSavedSession(): AuthUser | null {
  try {
    const rawLocal = localStorage.getItem(AUTH_SESSION_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as StoredSession;
      if (parsed?.user?.MaNV && parsed.expiresAt > Date.now()) {
        return parsed.user;
      }
      localStorage.removeItem(AUTH_SESSION_KEY);
    }

    const rawSession = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as StoredSession;
      if (parsed?.user?.MaNV && parsed.expiresAt > Date.now()) {
        return parsed.user;
      }
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    return null;
  }
  return null;
}

export function saveAuthSession(user: AuthUser, remember: boolean): void {
  const payload: StoredSession = {
    user,
    remember,
    expiresAt: Date.now() + (remember ? REMEMBER_TTL_MS : 12 * 60 * 60 * 1000),
  };
  try {
    localStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    if (remember) {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(payload));
    } else {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(payload));
    }
  } catch {
    // ignore
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function authenticateUser(params: {
  username: string;
  password: string;
  appsScriptUrl: string;
}): Promise<{ ok: true; user: AuthUser; source: 'remote' | 'local' } | { ok: false; error: string }> {
  const username = params.username.trim().toLowerCase();
  const password = params.password;
  if (!username || !password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.' };
  }

  const endpoint = params.appsScriptUrl.trim();
  if (endpoint) {
    try {
      const res = await postAppsScript(endpoint, 'LOGIN', { username, password });
      const user = res.user as AuthUser | undefined;
      if (!user || !user.MaNV) {
        return { ok: false, error: 'Phản hồi đăng nhập từ Google Sheets không hợp lệ.' };
      }
      return { ok: true, user, source: 'remote' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể xác thực qua Google Sheets.';
      return { ok: false, error: msg };
    }
  }

  // Offline / Local Demo Mode
  await ensureLocalAdminCredential();
  const staff = loadLocalStaff();
  const creds = readLocalCredentialMap();
  const matched = staff.find(
    (s) => (s.TenDangNhap || '').trim().toLowerCase() === username
  );

  if (!matched) {
    return { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
  }

  const storedHash = creds[matched.MaNV];
  const valid = await verifyPasswordLocal(password, storedHash);
  if (!valid) {
    return { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
  }

  if (isStaffBlockedStatus(matched.TrangThai)) {
    return {
      ok: false,
      error: 'Tài khoản này đang bị khóa hoặc ngừng hoạt động. Vui lòng liên hệ Quản trị viên.',
    };
  }

  return {
    ok: true,
    source: 'local',
    user: {
      MaNV: matched.MaNV,
      HoTenNV: matched.HoTenNV,
      VaiTro: matched.VaiTro,
      Quyen: matched.Quyen === 'Admin' ? 'Admin' : 'NhanVien',
      TenDangNhap: matched.TenDangNhap || username,
    },
  };
}

export async function changeOwnPassword(params: {
  maNV: string;
  oldPassword: string;
  newPassword: string;
  appsScriptUrl: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const { maNV, oldPassword, newPassword, appsScriptUrl } = params;
  if (!oldPassword || !newPassword) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' };
  }

  const endpoint = appsScriptUrl.trim();
  if (endpoint) {
    try {
      await postAppsScript(endpoint, 'CHANGE_PASSWORD', {
        MaNV: maNV,
        oldPassword,
        newPassword,
      });
      // Keep local backup hash updated if present
      await setLocalStaffPassword(maNV, newPassword);
      return { ok: true, message: 'Đổi mật khẩu thành công.' };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể đổi mật khẩu trên Google Sheets.',
      };
    }
  }

  // Offline / Local mode
  await ensureLocalAdminCredential();
  const creds = readLocalCredentialMap();
  const storedHash = creds[maNV];
  const valid = await verifyPasswordLocal(oldPassword, storedHash);
  if (!valid) {
    return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
  }
  creds[maNV] = await hashPasswordLocal(newPassword);
  writeLocalCredentialMap(creds);
  return { ok: true, message: 'Đổi mật khẩu thành công.' };
}
