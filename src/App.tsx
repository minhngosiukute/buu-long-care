import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  Cloud,
  CloudOff,
  FilePlus2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { CareRecordFormModal } from './components/CareRecordFormModal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { DashboardView } from './components/DashboardView';
import { LoginView } from './components/LoginView';
import { LeftOrgLogo, RightOrgLogo } from './components/OrgLogos';
import { PatientsView } from './components/PatientsView';
import { RecordDetailPrintView } from './components/RecordDetailPrintView';
import { RecordsView } from './components/RecordsView';
import { SettingsView } from './components/SettingsView';
import { StaffView } from './components/StaffView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import {
  authenticateUser,
  changeOwnPassword,
  clearAuthSession,
  deleteLocalStaffPassword,
  ensureLocalAdminCredential,
  hashPasswordLocal,
  isStaffBlockedStatus,
  loadSavedSession,
  resetLocalCredentialsToDefault,
  saveAuthSession,
  setLocalStaffPassword,
} from './services/auth';
import {
  enqueueSyncItem,
  fetchAllFromSheets,
  flushSyncQueueToSheets,
  loadLocalPatients,
  loadLocalRecords,
  loadLocalSettings,
  loadLocalStaff,
  loadSyncQueue,
  postAppsScript,
  pushAllToSheets,
  resetAllLocalSeedData,
  saveLocalPatients,
  saveLocalRecords,
  saveLocalSettings,
  saveLocalStaff,
} from './services/storage';
import type {
  AppSettings,
  AppView,
  AuthUser,
  BenhNhan,
  NhanVien,
  PhieuChamSoc,
  SyncQueueAction,
  SyncQueueItem,
  SyncState,
  TrangThaiNhanVien,
} from './types/care';

const NAV_ITEMS: { id: AppView; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard },
  { id: 'patients', label: 'Người được chăm sóc', shortLabel: 'Người bệnh', icon: Users },
  { id: 'records', label: 'Phiếu chăm sóc', shortLabel: 'Phiếu', icon: ClipboardList },
  { id: 'staff', label: 'Nhân viên', shortLabel: 'Nhân viên', icon: UserCheck },
  //  { id: 'settings', label: 'Google Sheets & Cài đặt', shortLabel: 'Cài đặt', icon: Settings },
];

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadLocalSettings());
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => loadSavedSession());
  const [patients, setPatients] = useState<BenhNhan[]>([]);
  const [records, setRecords] = useState<PhieuChamSoc[]>([]);
  const [staff, setStaff] = useState<NhanVien[]>([]);
  const [queue, setQueue] = useState<SyncQueueItem[]>(() => loadSyncQueue());

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<{
    record: PhieuChamSoc;
    mode: 'detail' | 'print';
  } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PhieuChamSoc | null>(null);
  const [preselectedPatient, setPreselectedPatient] = useState<BenhNhan | null>(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);

  const [syncState, setSyncState] = useState<SyncState>(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    return 'idle';
  });
  const [syncMessage, setSyncMessage] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveLocalSettings(next);
  }, []);

  const clearSessionAndData = useCallback(() => {
    clearAuthSession();
    setCurrentUser(null);
    setPatients([]);
    setRecords([]);
    setStaff([]);
    setViewingRecord(null);
    setSelectedPatientId(null);
    setFormOpen(false);
    setEditingRecord(null);
    setPreselectedPatient(null);
    setChangePasswordOpen(false);
    setTabletDrawerOpen(false);
    setActiveView('dashboard');
  }, []);

  const handleLogout = useCallback(() => {
    clearSessionAndData();
    notify('info', 'Đã đăng xuất khỏi hệ thống.');
  }, [clearSessionAndData, notify]);

  const handleFlushQueue = useCallback(async () => {
    const url = settings.appsScriptUrl.trim();
    if (!url) return;
    const currentQueue = loadSyncQueue();
    if (currentQueue.length === 0) return;

    setSyncState('syncing');
    setSyncMessage('Đang gửi hàng đợi...');
    const result = await flushSyncQueueToSheets(url, currentQueue);
    setQueue(result.remaining);
    if (result.flushed) {
      const now = new Date().toISOString();
      setSyncState('synced');
      setSyncMessage('Đã đồng bộ thay đổi chờ');
      setSettings((prev) => {
        const updated = { ...prev, lastSyncedAt: now };
        saveLocalSettings(updated);
        return updated;
      });
      notify('success', 'Đã đồng bộ tất cả thay đổi offline lên Google Sheets.');
    } else {
      setSyncState(navigator.onLine ? 'error' : 'offline');
      setSyncMessage(result.error || 'Chưa gửi được hàng đợi');
    }
  }, [settings.appsScriptUrl, notify]);

  const hydrateDataAfterAuth = useCallback(
    async (user: AuthUser, endpointUrl: string) => {
      // Load local cache immediately so workspace renders instantaneously
      const localPatients = loadLocalPatients();
      const localRecords = loadLocalRecords();
      const localStaff = loadLocalStaff();
      setPatients(localPatients);
      setRecords(localRecords);
      setStaff(localStaff);

      const url = endpointUrl.trim();
      if (!url || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        const matchedLocal = localStaff.find((s) => s.MaNV === user.MaNV);
        if (matchedLocal && isStaffBlockedStatus(matchedLocal.TrangThai)) {
          clearSessionAndData();
          notify('error', 'Tài khoản đã bị khóa hoặc ngừng hoạt động.');
        }
        return;
      }

      if (loadSyncQueue().length > 0) {
        await handleFlushQueue();
      }

      try {
        setSyncState('syncing');
        const res = await fetchAllFromSheets(url);
        if (res.patients) {
          setPatients(res.patients);
          saveLocalPatients(res.patients);
        }
        if (res.records) {
          setRecords(res.records);
          saveLocalRecords(res.records);
        }
        if (res.staff && res.staff.length > 0) {
          setStaff(res.staff);
          saveLocalStaff(res.staff);
          const remoteSelf = res.staff.find((s) => s.MaNV === user.MaNV);
          if (!remoteSelf || isStaffBlockedStatus(remoteSelf.TrangThai)) {
            clearSessionAndData();
            notify('error', 'Tài khoản đã bị khóa hoặc không còn tồn tại trên hệ thống.');
            return;
          }
        }
        setSyncState('synced');
        setSyncMessage('');
        setSettings((prev) => {
          const updated = { ...prev, lastSyncedAt: new Date().toISOString() };
          saveLocalSettings(updated);
          return updated;
        });
      } catch {
        setSyncState('error');
        setSyncMessage('Đang dùng dữ liệu cục bộ');
      }
    },
    [clearSessionAndData, handleFlushQueue, notify]
  );

  // Initialize local default admin credential hash & load data ONLY if already authenticated
  useEffect(() => {
    void (async () => {
      await ensureLocalAdminCredential();
      const saved = loadSavedSession();
      if (saved) {
        setCurrentUser(saved);
        await hydrateDataAfterAuth(saved, settings.appsScriptUrl);
      }
    })();
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = useCallback(
    async (username: string, password: string, remember: boolean): Promise<string | null> => {
      const result = await authenticateUser({
        username,
        password,
        appsScriptUrl: settings.appsScriptUrl,
      });
      if (!result.ok) {
        return result.error;
      }
      saveAuthSession(result.user, remember);
      setCurrentUser(result.user);
      setActiveView('dashboard');
      notify('success', `Xin chào, ${result.user.HoTenNV}!`);
      await hydrateDataAfterAuth(result.user, settings.appsScriptUrl);
      return null;
    },
    [settings.appsScriptUrl, hydrateDataAfterAuth, notify]
  );

  const handleChangeOwnPassword = useCallback(
    async (oldPassword: string, newPassword: string): Promise<string | null> => {
      if (!currentUser) return 'Phiên đăng nhập không hợp lệ.';
      const res = await changeOwnPassword({
        maNV: currentUser.MaNV,
        oldPassword,
        newPassword,
        appsScriptUrl: settings.appsScriptUrl,
      });
      if (!res.ok) {
        return res.error;
      }
      notify('success', 'Đã đổi mật khẩu thành công.');
      return null;
    },
    [currentUser, settings.appsScriptUrl, notify]
  );

  const queueAndSync = useCallback(
    async (action: SyncQueueAction, payload: Record<string, unknown>) => {
      const url = settings.appsScriptUrl.trim();
      if (!url || !settings.autoSync) return;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const nextQueue = enqueueSyncItem(action, payload);
        setQueue(nextQueue);
        setSyncState('offline');
        setSyncMessage(`${nextQueue.length} thay đổi chờ có mạng`);
        return;
      }

      setSyncState('syncing');
      try {
        await postAppsScript(url, action, payload);
        const now = new Date().toISOString();
        setSyncState('synced');
        setSyncMessage('');
        setSettings((prev) => {
          const updated = { ...prev, lastSyncedAt: now };
          saveLocalSettings(updated);
          return updated;
        });
      } catch (err) {
        const nextQueue = enqueueSyncItem(action, payload);
        setQueue(nextQueue);
        setSyncState('error');
        setSyncMessage(
          err instanceof Error
            ? `Lưu cục bộ (${nextQueue.length} chờ đồng bộ)`
            : 'Chưa kết nối được Sheet'
        );
      }
    },
    [settings.appsScriptUrl, settings.autoSync]
  );

  // Auto-detect online/offline & flush queue when back online
  useEffect(() => {
    const handleOnline = () => {
      if (currentUser && settings.appsScriptUrl.trim() && loadSyncQueue().length > 0) {
        void handleFlushQueue();
      } else {
        setSyncState((prev) => (prev === 'offline' ? 'idle' : prev));
      }
    };
    const handleOffline = () => {
      setSyncState('offline');
      setSyncMessage('Mất kết nối mạng');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [currentUser, settings.appsScriptUrl, handleFlushQueue]);

  const handleTestAndSync = useCallback(
    async (url: string) => {
      const endpoint = url.trim();
      if (!endpoint) {
        notify('error', 'Vui lòng dán URL Apps Script (/exec) trước khi kiểm tra.');
        return;
      }
      setSyncState('syncing');
      setSyncMessage('Đang kiểm tra kết nối...');
      try {
        const pending = loadSyncQueue();
        if (pending.length > 0) {
          const flushRes = await flushSyncQueueToSheets(endpoint, pending);
          setQueue(flushRes.remaining);
          if (!flushRes.flushed) {
            throw new Error(flushRes.error || 'Không thể gửi dữ liệu đang chờ');
          }
        }
        const res = await fetchAllFromSheets(endpoint);
        const remotePatients = res.patients || [];
        const remoteRecords = res.records || [];
        const remoteStaff = res.staff || [];

        const isRemoteEmpty =
          remotePatients.length === 0 && remoteRecords.length === 0 && remoteStaff.length === 0;

        if (isRemoteEmpty && (patients.length > 0 || records.length > 0 || staff.length > 0)) {
          setSyncState('synced');
          setSyncMessage('Kết nối thành công (Sheet đang trống)');
          notify(
            'info',
            'Kết nối thành công! Google Sheet đã tạo đủ 3 tab. Bạn có thể bấm "Đẩy toàn bộ dữ liệu hiện tại lên Sheet" để khởi tạo.'
          );
        } else {
          setPatients(remotePatients);
          setRecords(remoteRecords);
          setStaff(remoteStaff);
          saveLocalPatients(remotePatients);
          saveLocalRecords(remoteRecords);
          saveLocalStaff(remoteStaff);
          setSyncState('synced');
          setSyncMessage('');
          notify(
            'success',
            `Đồng bộ thành công: ${remotePatients.length} người bệnh, ${remoteRecords.length} phiếu chăm sóc.`
          );
        }

        updateSettings({
          ...settings,
          appsScriptUrl: endpoint,
          lastSyncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể kết nối Google Sheets';
        setSyncState('error');
        setSyncMessage(msg);
        notify('error', msg);
      }
    },
    [patients.length, records.length, staff.length, settings, updateSettings, notify]
  );

  const handlePushAllToSheets = useCallback(
    async (url: string) => {
      const endpoint = url.trim();
      if (!endpoint) return;
      setSyncState('syncing');
      setSyncMessage('Đang đẩy toàn bộ dữ liệu...');
      try {
        await pushAllToSheets(endpoint, patients, records, staff);
        setQueue([]);
        const now = new Date().toISOString();
        setSyncState('synced');
        setSyncMessage('');
        updateSettings({ ...settings, appsScriptUrl: endpoint, lastSyncedAt: now });
        notify('success', 'Đã đẩy toàn bộ 3 bảng dữ liệu lên Google Sheets thành công!');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Đẩy dữ liệu thất bại';
        setSyncState('error');
        setSyncMessage(msg);
        notify('error', msg);
      }
    },
    [patients, records, staff, settings, updateSettings, notify]
  );

  // Patient CRUD
  const handleSavePatient = useCallback(
    (patient: BenhNhan, isNew: boolean) => {
      setPatients((prev) => {
        const next = isNew
          ? [patient, ...prev.filter((p) => p.MaBN !== patient.MaBN)]
          : prev.map((p) => (p.MaBN === patient.MaBN ? patient : p));
        saveLocalPatients(next);
        return next;
      });
      notify('success', isNew ? `Đã thêm hồ sơ ${patient.HoTen}.` : `Đã cập nhật ${patient.HoTen}.`);
      void queueAndSync('UPSERT_PATIENT', patient as unknown as Record<string, unknown>);
    },
    [notify, queueAndSync]
  );

  const handleDeletePatient = useCallback(
    (maBN: string) => {
      setPatients((prev) => {
        const next = prev.filter((p) => p.MaBN !== maBN);
        saveLocalPatients(next);
        return next;
      });
      notify('info', `Đã xóa hồ sơ ${maBN}.`);
      void queueAndSync('DELETE_PATIENT', { MaBN: maBN });
    },
    [notify, queueAndSync]
  );

  // Record CRUD
  const handleSaveRecord = useCallback(
    (record: PhieuChamSoc, linkedPatient: BenhNhan, isNewRecord: boolean) => {
      setRecords((prev) => {
        const next = isNewRecord
          ? [record, ...prev.filter((r) => r.MaPhieu !== record.MaPhieu)]
          : prev.map((r) => (r.MaPhieu === record.MaPhieu ? record : r));
        saveLocalRecords(next);
        return next;
      });

      setPatients((prev) => {
        const exists = prev.some((p) => p.MaBN === linkedPatient.MaBN);
        const next = exists
          ? prev.map((p) => (p.MaBN === linkedPatient.MaBN ? linkedPatient : p))
          : [linkedPatient, ...prev];
        saveLocalPatients(next);
        return next;
      });

      setFormOpen(false);
      setEditingRecord(null);
      setPreselectedPatient(null);
      setViewingRecord({ record, mode: 'detail' });
      notify(
        'success',
        isNewRecord
          ? `Đã lưu phiếu chăm sóc ${record.MaPhieu}.`
          : `Đã cập nhật phiếu ${record.MaPhieu}.`
      );
      void queueAndSync('UPSERT_PATIENT', linkedPatient as unknown as Record<string, unknown>);
      void queueAndSync('UPSERT_RECORD', record as unknown as Record<string, unknown>);
    },
    [notify, queueAndSync]
  );

  const handleDeleteRecord = useCallback(
    (maPhieu: string) => {
      setRecords((prev) => {
        const next = prev.filter((r) => r.MaPhieu !== maPhieu);
        saveLocalRecords(next);
        return next;
      });
      if (viewingRecord?.record.MaPhieu === maPhieu) {
        setViewingRecord(null);
      }
      notify('info', `Đã xóa phiếu ${maPhieu}.`);
      void queueAndSync('DELETE_RECORD', { MaPhieu: maPhieu });
    },
    [notify, queueAndSync, viewingRecord]
  );

  // Staff CRUD (Admin only)
  const handleSaveStaff = useCallback(
    async (member: NhanVien, newPassword: string | undefined, isNew: boolean) => {
      if (currentUser?.Quyen !== 'Admin') {
        notify('error', 'Chỉ tài khoản Admin mới có quyền quản lý nhân viên.');
        return;
      }

      const cleanMember: NhanVien = {
        MaNV: member.MaNV,
        HoTenNV: member.HoTenNV,
        VaiTro: member.VaiTro,
        DienThoai: member.DienThoai,
        TrangThai: member.TrangThai,
        TenDangNhap: (member.TenDangNhap || '').trim().toLowerCase(),
        Quyen: member.Quyen === 'Admin' ? 'Admin' : 'NhanVien',
      };

      setStaff((prev) => {
        const next = isNew
          ? [...prev.filter((s) => s.MaNV !== cleanMember.MaNV), cleanMember]
          : prev.map((s) => (s.MaNV === cleanMember.MaNV ? cleanMember : s));
        saveLocalStaff(next);
        return next;
      });

      let hashedForSync: string | undefined;
      if (newPassword && newPassword.trim()) {
        hashedForSync = await hashPasswordLocal(newPassword.trim());
        await setLocalStaffPassword(cleanMember.MaNV, newPassword.trim());
      }

      notify(
        'success',
        isNew ? `Đã thêm tài khoản ${cleanMember.HoTenNV}.` : 'Đã cập nhật thông tin nhân viên.'
      );

      // Update currentUser display info if Admin edited their own profile
      if (currentUser && cleanMember.MaNV === currentUser.MaNV) {
        const refreshedUser: AuthUser = {
          MaNV: cleanMember.MaNV,
          HoTenNV: cleanMember.HoTenNV,
          VaiTro: cleanMember.VaiTro,
          Quyen: cleanMember.Quyen || 'Admin',
          TenDangNhap: cleanMember.TenDangNhap || currentUser.TenDangNhap,
        };
        setCurrentUser(refreshedUser);
        saveAuthSession(refreshedUser, Boolean(localStorage.getItem('buulong_care_auth_session_v1')));
      }

      const syncPayload: Record<string, unknown> = { ...cleanMember };
      if (hashedForSync) {
        // Send salted SHA-256 hash so plaintext passwords never enter offline queues or logs
        syncPayload.MatKhau = hashedForSync;
      }
      void queueAndSync('UPSERT_STAFF', syncPayload);
    },
    [currentUser, notify, queueAndSync]
  );

  const handleToggleStaffStatus = useCallback(
    (member: NhanVien, nextStatus: TrangThaiNhanVien) => {
      if (currentUser?.Quyen !== 'Admin') return;
      if (member.MaNV === currentUser.MaNV) {
        notify('error', 'Không thể tự khóa tài khoản đang đăng nhập.');
        return;
      }
      const updated: NhanVien = { ...member, TrangThai: nextStatus };
      setStaff((prev) => {
        const next = prev.map((s) => (s.MaNV === member.MaNV ? updated : s));
        saveLocalStaff(next);
        return next;
      });
      notify(
        'info',
        nextStatus === 'Đang hoạt động'
          ? `Đã mở khóa tài khoản ${member.HoTenNV}.`
          : `Đã khóa tài khoản ${member.HoTenNV}.`
      );
      void queueAndSync('UPSERT_STAFF', updated as unknown as Record<string, unknown>);
    },
    [currentUser, notify, queueAndSync]
  );

  const handleDeleteStaff = useCallback(
    (maNV: string) => {
      if (currentUser?.Quyen !== 'Admin') {
        notify('error', 'Chỉ tài khoản Admin mới có quyền xóa nhân viên.');
        return;
      }
      if (maNV === currentUser.MaNV) {
        notify('error', 'Không thể tự xóa tài khoản đang đăng nhập.');
        return;
      }
      setStaff((prev) => {
        const next = prev.filter((s) => s.MaNV !== maNV);
        saveLocalStaff(next);
        return next;
      });
      deleteLocalStaffPassword(maNV);
      notify('info', `Đã xóa nhân viên ${maNV}.`);
      void queueAndSync('DELETE_STAFF', { MaNV: maNV });
    },
    [currentUser, notify, queueAndSync]
  );

  const handleResetSeed = useCallback(() => {
    const data = resetAllLocalSeedData();
    void resetLocalCredentialsToDefault();
    setPatients(data.patients);
    setRecords(data.records);
    setStaff(data.staff);
    setQueue([]);
    setViewingRecord(null);
    setSelectedPatientId(null);
    notify('success', 'Đã khôi phục dữ liệu mẫu tiếng Việt ban đầu.');
  }, [notify]);

  const openNewRecordModal = (patient: BenhNhan | null = null) => {
    setEditingRecord(null);
    setPreselectedPatient(patient);
    setFormOpen(true);
  };

  const openEditRecordModal = (record: PhieuChamSoc) => {
    setPreselectedPatient(null);
    setEditingRecord(record);
    setFormOpen(true);
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'settings' && currentUser?.Quyen !== 'Admin') {
      notify('info', 'Chỉ tài khoản Admin mới có quyền truy cập cài đặt hệ thống.');
      return;
    }
    setViewingRecord(null);
    setActiveView(view);
    setTabletDrawerOpen(false);
  };

  // STRICT AUTH GATE — Hide entire workspace, navigation & all records when unauthenticated
  if (!currentUser) {
    return (
      <>
        <LoginView
          settings={settings}
          isRemoteConfigured={Boolean(settings.appsScriptUrl.trim())}
          onLogin={handleLogin}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const isAdmin = currentUser.Quyen === 'Admin';
  const roleLabel = isAdmin ? 'Admin' : 'Nhân viên';
  const visibleNavItems = isAdmin
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== 'settings');

  const activeNavLabel = viewingRecord
    ? viewingRecord.mode === 'print'
      ? 'Bản in A4'
      : 'Chi tiết phiếu'
    : activeView === 'settings'
    ? 'Google Sheets & Cài đặt'
    : visibleNavItems.find((item) => item.id === activeView)?.label || 'Bửu Long Care';

  const syncStatusLabel =
    syncState === 'synced'
      ? 'Google Sheets đã đồng bộ'
      : syncState === 'syncing'
      ? 'Đang đồng bộ...'
      : syncState === 'offline'
      ? `Offline (${queue.length} chờ)`
      : syncState === 'error'
      ? `Lỗi sync (${queue.length} chờ)`
      : settings.appsScriptUrl
      ? 'Đã cấu hình Sheet'
      : 'Dữ liệu cục bộ';

  const renderSyncIcon = (sizeClass = 'h-4 w-4') => {
    if (syncState === 'syncing') {
      return <RefreshCw className={`${sizeClass} shrink-0 animate-spin text-[#B45309]`} />;
    }
    if (syncState === 'offline') {
      return <CloudOff className={`${sizeClass} shrink-0 text-[#78716C]`} />;
    }
    return (
      <Cloud
        className={`${sizeClass} shrink-0 ${
          syncState === 'synced'
            ? 'text-[#0F6B5D]'
            : syncState === 'error'
            ? 'text-[#B91C1C]'
            : 'text-[#78716C]'
        }`}
      />
    );
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F8F7F4] text-[#1C2421]">
      <div className="flex min-h-screen w-full overflow-x-hidden">
        {/* TABLET COLLAPSED ICON RAIL (768px – 1023px) */}
        <aside className="no-print sticky top-0 hidden h-screen w-[72px] shrink-0 flex-col items-center border-r border-[#E5E1D8] bg-white py-3 md:flex lg:hidden">
          <button
            type="button"
            onClick={() => setTabletDrawerOpen(true)}
            className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl text-[#1C2421] transition-colors hover:bg-[#F3F1EC]"
            aria-label="Mở rộng menu"
            title="Mở rộng menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="mb-4 flex h-11 w-11 items-center justify-center bg-transparent"
            title="Bửu Long Care"
          >
            <LeftOrgLogo
              src={settings.leftLogoUrl}
              alt="Logo Hội Nam Y"
              className="h-9 w-9 bg-transparent object-contain"
            />
          </button>

          <nav className="flex flex-1 flex-col items-center gap-1.5" aria-label="Điều hướng máy tính bảng">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = !viewingRecord && activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                    active
                      ? 'bg-[#E6F2F0] text-[#0F6B5D]'
                      : 'text-[#57534E] hover:bg-[#F5F3EE] hover:text-[#1C2421]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-1.5 border-t border-[#EDEAE2] pt-3">
            <button
              type="button"
              onClick={() => openNewRecordModal(null)}
              title="Tạo phiếu mới"
              aria-label="Tạo phiếu mới"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F6B5D] text-white transition-colors hover:bg-[#0B5247]"
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setChangePasswordOpen(true)}
              title="Đổi mật khẩu"
              aria-label="Đổi mật khẩu"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F5F3EE]"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              <LogOut className="h-4 w-4" />
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => handleNavigate('settings')}
                title={syncStatusLabel}
                aria-label={syncStatusLabel}
                className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[#F5F3EE]"
              >
                {renderSyncIcon('h-4 w-4')}
              </button>
            ) : (
              <div className="flex h-10 w-10 items-center justify-center" title={syncStatusLabel}>
                {renderSyncIcon('h-4 w-4')}
              </div>
            )}
          </div>
        </aside>

        {/* TABLET EXPANDED DRAWER */}
        {tabletDrawerOpen ? (
          <div className="no-print fixed inset-0 z-50 flex md:flex lg:hidden" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
              onClick={() => setTabletDrawerOpen(false)}
            />
            <aside className="relative z-10 flex h-full w-[276px] flex-col border-r border-[#E5E1D8] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#EDEAE2] px-4 py-4">
                <div className="flex items-center gap-3">
                  <LeftOrgLogo
                    src={settings.leftLogoUrl}
                    alt="Logo Hội Nam Y"
                    className="h-10 w-10 shrink-0 bg-transparent object-contain"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-[#0F6B5D]">Bửu Long Care</div>
                    <div className="truncate text-[11px] text-[#78716C]">Chăm sóc sức khỏe Nam Y</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTabletDrawerOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3F1EC]"
                  aria-label="Đóng menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = !viewingRecord && activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`flex min-h-[46px] w-full items-center gap-3 rounded-lg px-3.5 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#E6F2F0] font-semibold text-[#0B5247]'
                          : 'text-[#44403C] hover:bg-[#F5F3EE]'
                      }`}
                    >
                      <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#0F6B5D]' : 'text-[#78716C]'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="space-y-3 border-t border-[#EDEAE2] p-4">
                <button
                  type="button"
                  onClick={() => {
                    setTabletDrawerOpen(false);
                    openNewRecordModal(null);
                  }}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F6B5D] px-4 text-sm font-semibold text-white hover:bg-[#0B5247]"
                >
                  <FilePlus2 className="h-4 w-4" />
                  Tạo phiếu mới
                </button>

                <div className="rounded-xl border border-[#EDEAE2] bg-[#FAF9F6] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[#1C2421]">
                      {currentUser.HoTenNV}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isAdmin ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#E6F2F0] text-[#0B5247]'
                      }`}
                    >
                      {isAdmin ? <ShieldCheck className="h-3 w-3" /> : null}
                      {roleLabel}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTabletDrawerOpen(false);
                        setChangePasswordOpen(true);
                      }}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#E5E1D8] bg-white px-2 text-xs font-medium text-[#1C2421]"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#0F6B5D]" />
                      Đổi MK
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2 text-xs font-medium text-[#B91C1C]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Đăng xuất
                    </button>
                  </div>
                </div>

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => handleNavigate('settings')}
                    className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs text-[#57534E] hover:bg-[#F5F3EE]"
                  >
                    {renderSyncIcon('h-4 w-4')}
                    <span className="truncate">{syncStatusLabel}</span>
                  </button>
                ) : null}
              </div>
            </aside>
          </div>
        ) : null}

        {/* DESKTOP SIDEBAR (AppSheet-style navigation, >= 1024px) */}
        <aside className="no-print sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[#E5E1D8] bg-white lg:flex">
          <div className="border-b border-[#EDEAE2] px-5 py-5">
            <div className="flex items-center gap-3">
              <LeftOrgLogo
                src={settings.leftLogoUrl}
                alt="Logo Hội Nam Y"
                className="h-10 w-10 shrink-0 bg-transparent object-contain"
              />
              <div className="min-w-0">
                <div className="truncate text-lg font-bold tracking-tight text-[#0F6B5D]">
                  Bửu Long Care
                </div>
                <div className="truncate text-[11px] font-medium text-[#78716C]">
                  Chăm sóc sức khỏe Nam Y
                </div>
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Điều hướng chính">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = !viewingRecord && activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3.5 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#E6F2F0] font-semibold text-[#0B5247]'
                      : 'text-[#44403C] hover:bg-[#F5F3EE] hover:text-[#1C2421]'
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[#0F6B5D]' : 'text-[#78716C]'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-3 border-t border-[#EDEAE2] p-4">
            <button
              type="button"
              onClick={() => openNewRecordModal(null)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F6B5D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247]"
            >
              <FilePlus2 className="h-4 w-4" />
              Tạo phiếu mới
            </button>

            {/* Current logged-in user card */}
            <div className="rounded-xl border border-[#EDEAE2] bg-[#FAF9F6] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#1C2421]">
                    {currentUser.HoTenNV}
                  </div>
                  <div className="truncate text-[11px] text-[#78716C]">
                    @{currentUser.TenDangNhap}
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    isAdmin ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#E6F2F0] text-[#0B5247]'
                  }`}
                >
                  {isAdmin ? <ShieldCheck className="h-3 w-3" /> : null}
                  {roleLabel}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setChangePasswordOpen(true)}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#E5E1D8] bg-white px-2 text-xs font-medium text-[#1C2421] transition-colors hover:bg-[#F3F1EC]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#0F6B5D]" />
                  Đổi MK
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => handleNavigate('settings')}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[#57534E] transition-colors hover:bg-[#F5F3EE]"
                title="Mở cài đặt kết nối Google Sheets (Admin)"
              >
                {renderSyncIcon('h-3.5 w-3.5')}
                <span className="truncate">{syncStatusLabel}</span>
              </button>
            ) : (
              <div className="flex w-full items-center gap-2 px-2 py-1 text-xs text-[#78716C]">
                {renderSyncIcon('h-3.5 w-3.5')}
                <span className="truncate">{syncStatusLabel}</span>
              </div>
            )}
          </div>
        </aside>

        {/* MAIN COLUMN */}
        <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
          {/* MOBILE COMPACT STICKY HEADER (< 768px) */}
          <header className="no-print sticky top-0 z-30 flex min-h-[58px] items-center justify-between gap-2 border-b border-[#E5E1D8] bg-white/95 px-3 py-1.5 backdrop-blur-md md:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <LeftOrgLogo
                src={settings.leftLogoUrl}
                alt="Logo Hội Nam Y"
                className="h-8 w-8 shrink-0 bg-transparent object-contain"
              />
              <div className="min-w-0">
                <div className="truncate text-[14px] font-bold leading-tight text-[#1C2421]">
                  {activeNavLabel}
                </div>
                <div className="truncate text-[10.5px] font-medium text-[#0F6B5D]">
                  {currentUser.HoTenNV} · {roleLabel}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setChangePasswordOpen(true)}
                className="flex h-11 w-10 items-center justify-center rounded-xl text-[#57534E] active:bg-[#EFECE5]"
                aria-label="Đổi mật khẩu"
                title="Đổi mật khẩu"
              >
                <KeyRound className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-11 w-10 items-center justify-center rounded-xl text-[#B91C1C] active:bg-[#FEF2F2]"
                aria-label="Đăng xuất"
                title="Đăng xuất"
              >
                <LogOut className="h-[18px] w-[18px]" />
              </button>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => handleNavigate('settings')}
                  className="flex h-11 w-10 items-center justify-center rounded-xl border border-[#EDEAE2] bg-[#FAF9F6] text-[#57534E] active:bg-[#EFECE5]"
                  aria-label={syncStatusLabel}
                  title={syncStatusLabel}
                >
                  {renderSyncIcon('h-[17px] w-[17px]')}
                </button>
              ) : null}
            </div>
          </header>

          {/* TABLET & DESKTOP ORGANIZATION HEADER (>= 768px) */}
          <header className="no-print hidden border-b border-[#E5E1D8] bg-white md:block">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 lg:px-8">
              <div className="flex shrink-0 items-center bg-transparent">
                <LeftOrgLogo
                  src={settings.leftLogoUrl}
                  alt="Logo Hội Nam Y"
                  className="h-12 w-12 bg-transparent object-contain lg:h-14 lg:w-14"
                />
              </div>

              <div className="min-w-0 flex-1 text-center">
                <div className="truncate text-xs font-bold tracking-wide text-[#0F6B5D] uppercase">
                  {settings.orgLine1}
                </div>
                <div className="truncate text-sm font-bold tracking-wide text-[#1C2421] uppercase lg:text-[15px]">
                  {settings.orgLine2}
                </div>
                <div className="truncate text-xs text-[#78716C]">
                  Địa chỉ: {settings.orgAddress}
                </div>
              </div>

              <div className="flex shrink-0 items-center bg-transparent">
                <RightOrgLogo
                  src={settings.rightLogoUrl}
                  alt="Logo đơn vị"
                  className="h-12 w-12 bg-transparent object-contain lg:h-14 lg:w-14"
                />
              </div>
            </div>
          </header>

          {/* Main content area — pb-24 on mobile to clear Bottom Nav Bar cleanly */}
          <main className="mx-auto w-full max-w-6xl flex-1 overflow-x-hidden px-3.5 pt-4 pb-24 sm:px-5 md:pt-5 md:pb-10 lg:px-8">
            {viewingRecord ? (
              <RecordDetailPrintView
                record={viewingRecord.record}
                settings={settings}
                defaultMode={viewingRecord.mode}
                onBack={() => setViewingRecord(null)}
                onEdit={(rec) => openEditRecordModal(rec)}
                onDelete={handleDeleteRecord}
                onNotify={notify}
              />
            ) : activeView === 'dashboard' ? (
              <DashboardView
                patients={patients}
                records={records}
                onCreateRecord={() => openNewRecordModal(null)}
                onViewRecord={(rec) => setViewingRecord({ record: rec, mode: 'detail' })}
                onOpenPrint={(rec) => setViewingRecord({ record: rec, mode: 'print' })}
                onNavigatePatients={() => handleNavigate('patients')}
                onNavigateRecords={() => handleNavigate('records')}
              />
            ) : activeView === 'patients' ? (
              <PatientsView
                patients={patients}
                records={records}
                selectedPatientId={selectedPatientId}
                onSelectPatient={setSelectedPatientId}
                onSavePatient={handleSavePatient}
                onDeletePatient={handleDeletePatient}
                onCreateRecordForPatient={(patient) => openNewRecordModal(patient)}
                onViewRecord={(rec) => setViewingRecord({ record: rec, mode: 'detail' })}
                onOpenPrint={(rec) => setViewingRecord({ record: rec, mode: 'print' })}
              />
            ) : activeView === 'records' ? (
              <RecordsView
                records={records}
                staff={staff}
                onCreateRecord={() => openNewRecordModal(null)}
                onViewRecord={(rec) => setViewingRecord({ record: rec, mode: 'detail' })}
                onEditRecord={(rec) => openEditRecordModal(rec)}
                onDeleteRecord={handleDeleteRecord}
                onOpenPrint={(rec) => setViewingRecord({ record: rec, mode: 'print' })}
              />
            ) : activeView === 'staff' ? (
              <StaffView
                staff={staff}
                currentUser={currentUser}
                onSaveStaff={(member, newPassword, isNew) =>
                  void handleSaveStaff(member, newPassword, isNew)
                }
                onToggleStaffStatus={handleToggleStaffStatus}
                onDeleteStaff={handleDeleteStaff}
                onOpenChangePassword={() => setChangePasswordOpen(true)}
              />
            ) : isAdmin ? (
              <SettingsView
                settings={settings}
                syncState={syncState}
                syncMessage={syncMessage}
                queue={queue}
                patients={patients}
                records={records}
                staff={staff}
                onSaveSettings={updateSettings}
                onTestAndSync={handleTestAndSync}
                onPushAllToSheets={handlePushAllToSheets}
                onFlushQueue={handleFlushQueue}
                onResetSeed={handleResetSeed}
                onNotify={notify}
              />
            ) : null}
          </main>
        </div>
      </div>

      {/* Floating Action Button "+ Tạo phiếu" (AppSheet-style) on Mobile (< 768px) */}
      {!viewingRecord && !formOpen && activeView !== 'settings' ? (
        <button
          type="button"
          onClick={() => openNewRecordModal(null)}
          className="no-print fixed right-4 bottom-[80px] z-30 inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#0F6B5D] px-4.5 text-sm font-semibold text-white shadow-lg shadow-[#0F6B5D]/25 transition-transform hover:bg-[#0B5247] active:scale-95 md:hidden"
          aria-label="Tạo phiếu chăm sóc mới"
        >
          <Plus className="h-5 w-5" />
          <span>Tạo phiếu</span>
        </button>
      ) : null}

      {/* MOBILE BOTTOM NAVIGATION BAR (< 768px, AppSheet-style with pb-safe) */}
      <nav
        aria-label="Điều hướng di động"
        className={`no-print fixed right-0 bottom-0 left-0 z-40 grid ${
          visibleNavItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
        } border-t border-[#E5E1D8] bg-white/95 pb-safe backdrop-blur-md md:hidden`}
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = !viewingRecord && activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 transition-colors active:bg-[#F3F1EC] ${
                active ? 'text-[#0F6B5D]' : 'text-[#78716C]'
              }`}
            >
              <Icon className={`h-[21px] w-[21px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className={`truncate text-[10.5px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Smart 6-section Care Record Form Modal */}
      {formOpen ? (
        <CareRecordFormModal
          patients={patients}
          records={records}
          staff={staff}
          editingRecord={editingRecord}
          preselectedPatient={preselectedPatient}
          currentUserName={currentUser.HoTenNV}
          onSave={handleSaveRecord}
          onClose={() => {
            setFormOpen(false);
            setEditingRecord(null);
            setPreselectedPatient(null);
          }}
        />
      ) : null}

      {/* Change own password modal */}
      {changePasswordOpen ? (
        <ChangePasswordModal
          user={currentUser}
          onSubmit={handleChangeOwnPassword}
          onClose={() => setChangePasswordOpen(false)}
        />
      ) : null}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
