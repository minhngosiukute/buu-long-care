import { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { APPS_SCRIPT_CODE } from '../data/appsScriptTemplate';
import type {
  AppSettings,
  BenhNhan,
  NhanVien,
  PhieuChamSoc,
  SyncQueueItem,
  SyncState,
} from '../types/care';
import { ConfirmDialog } from './ConfirmDialog';
import { LeftOrgLogo, RightOrgLogo } from './OrgLogos';

interface SettingsViewProps {
  settings: AppSettings;
  syncState: SyncState;
  syncMessage: string;
  queue: SyncQueueItem[];
  patients: BenhNhan[];
  records: PhieuChamSoc[];
  staff: NhanVien[];
  onSaveSettings: (next: AppSettings) => void;
  onTestAndSync: (url: string) => Promise<void>;
  onPushAllToSheets: (url: string) => Promise<void>;
  onFlushQueue: () => Promise<void>;
  onResetSeed: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function SettingsView({
  settings,
  syncState,
  syncMessage,
  queue,
  patients,
  records,
  staff,
  onSaveSettings,
  onTestAndSync,
  onPushAllToSheets,
  onFlushQueue,
  onResetSeed,
  onNotify,
}: SettingsViewProps) {
  const [urlInput, setUrlInput] = useState(settings.appsScriptUrl);
  const [orgLine1, setOrgLine1] = useState(settings.orgLine1);
  const [orgLine2, setOrgLine2] = useState(settings.orgLine2);
  const [orgAddress, setOrgAddress] = useState(settings.orgAddress);
  const [leftLogoUrl, setLeftLogoUrl] = useState(settings.leftLogoUrl);
  const [rightLogoUrl, setRightLogoUrl] = useState(settings.rightLogoUrl);
  const [autoSync, setAutoSync] = useState(settings.autoSync);

  const [copied, setCopied] = useState(false);
  const [confirmPush, setConfirmPush] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);

  const handleSaveOrgAndLogos = () => {
    onSaveSettings({
      ...settings,
      orgLine1: orgLine1.trim() || settings.orgLine1,
      orgLine2: orgLine2.trim() || settings.orgLine2,
      orgAddress: orgAddress.trim() || settings.orgAddress,
      leftLogoUrl: leftLogoUrl.trim(),
      rightLogoUrl: rightLogoUrl.trim(),
      appsScriptUrl: urlInput.trim(),
      autoSync,
    });
    onNotify('success', 'Đã lưu thông tin đơn vị & cấu hình logo.');
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    side: 'left' | 'right'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.8 * 1024 * 1024) {
      onNotify('error', 'Ảnh logo quá lớn (vui lòng chọn file dưới 1.8MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (side === 'left') {
        setLeftLogoUrl(dataUrl);
        onSaveSettings({ ...settings, leftLogoUrl: dataUrl });
        onNotify('success', 'Đã cập nhật Logo Hội Nam Y (bên trái).');
      } else {
        setRightLogoUrl(dataUrl);
        onSaveSettings({ ...settings, rightLogoUrl: dataUrl });
        onNotify('success', 'Đã cập nhật Logo đơn vị (bên phải).');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopied(true);
      onNotify('success', 'Đã sao chép toàn bộ mã Code.gs vào bộ nhớ tạm.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify('error', 'Không thể tự động sao chép, vui lòng chọn mã thủ công.');
    }
  };

  const handleExportJSON = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      patients,
      records,
      staff,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `buu-long-care-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'Đã tải xuống bản sao lưu JSON.');
  };

  const statusColor =
    syncState === 'synced'
      ? 'text-[#0F6B5D]'
      : syncState === 'syncing'
      ? 'text-[#B45309]'
      : syncState === 'error'
      ? 'text-[#B91C1C]'
      : 'text-[#57534E]';

  const statusText =
    syncState === 'synced'
      ? 'Đã đồng bộ với Google Sheets'
      : syncState === 'syncing'
      ? 'Đang đồng bộ dữ liệu...'
      : syncState === 'offline'
      ? 'Đang chạy Offline (lưu cục bộ)'
      : syncState === 'error'
      ? 'Lỗi đồng bộ Google Sheets'
      : settings.appsScriptUrl
      ? 'Đã lưu URL, sẵn sàng đồng bộ'
      : 'Chế độ dữ liệu cục bộ (chưa gắn Google Sheets)';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C2421] sm:text-[26px]">
          Cài đặt & Kết nối Google Sheets
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Đồng bộ 2 chiều qua Google Apps Script Web App, cấu hình 2 logo và thông tin đơn vị.
        </p>
      </div>

      {/* Section A: Google Sheets Connection */}
      <section className="rounded-xl border border-[#E5E1D8] bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-[#EDEAE2] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-[#0F6B5D]" />
            <div>
              <h2 className="text-base font-bold text-[#1C2421]">
                Kết nối Google Sheets Database
              </h2>
              <p className={`text-xs font-medium ${statusColor}`}>
                {statusText}
                {syncMessage ? ` · ${syncMessage}` : ''}
              </p>
            </div>
          </div>
          {settings.lastSyncedAt ? (
            <div className="tabular-nums text-xs text-[#78716C]">
              Đồng bộ cuối: {new Date(settings.lastSyncedAt).toLocaleString('vi-VN')}
            </div>
          ) : null}
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
              Google Apps Script Web App URL (kết thúc bằng <span className="font-mono">/exec</span>)
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="font-mono min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] px-3.5 text-base focus:border-[#0F6B5D] focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[#44403C]">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => {
                setAutoSync(e.target.checked);
                onSaveSettings({ ...settings, autoSync: e.target.checked });
              }}
              className="h-5 w-5 shrink-0 accent-[#0F6B5D]"
            />
            <span>Tự động gửi thay đổi lên Google Sheets ngay khi Thêm / Sửa / Xóa</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={syncState === 'syncing'}
              onClick={() => {
                onSaveSettings({ ...settings, appsScriptUrl: urlInput.trim(), autoSync });
                void onTestAndSync(urlInput.trim());
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F6B5D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
              Kiểm tra kết nối & Đồng bộ ngay
            </button>

            <button
              type="button"
              disabled={syncState === 'syncing' || !urlInput.trim()}
              onClick={() => setConfirmPush(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E5E1D8] bg-white px-4 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC] disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-[#0F6B5D]" />
              Đẩy toàn bộ dữ liệu hiện tại lên Sheet
            </button>

            {queue.length > 0 ? (
              <button
                type="button"
                disabled={syncState === 'syncing'}
                onClick={() => void onFlushQueue()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] px-4 text-sm font-medium text-[#92400E]"
              >
                Đồng bộ {queue.length} thay đổi đang chờ
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section B: Code.gs Script + Instructions */}
      <section className="rounded-xl border border-[#E5E1D8] bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#EDEAE2] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#1C2421]">
              Mã Google Apps Script (<span className="font-mono">Code.gs</span>) hoàn chỉnh
            </h2>
            <p className="text-xs text-[#57534E]">
              Tự động tạo 3 tab: <span className="font-mono">BenhNhan</span>,{' '}
              <span className="font-mono">PhieuChamSoc</span>,{' '}
              <span className="font-mono">NhanVien</span> và xử lý đồng bộ 2 chiều.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyScript()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F6B5D] px-4 text-sm font-semibold text-white hover:bg-[#0B5247]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Đã sao chép' : 'Copy mã Apps Script'}
          </button>
        </div>

        <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-[#44403C]">
          <li>Tạo một file Google Sheet mới (hoặc mở file sẵn có).</li>
          <li>
            Chọn menu <strong>Tiện ích mở rộng (Extensions)</strong> &rarr;{' '}
            <strong>Apps Script</strong>.
          </li>
          <li>
            Xóa hết mã mặc định trong <span className="font-mono">Code.gs</span>, dán đoạn mã bên
            dưới vào rồi nhấn <strong>Lưu (Ctrl + S)</strong>.
          </li>
          <li>
            Nhấn <strong>Triển khai (Deploy)</strong> &rarr;{' '}
            <strong>Tùy chọn triển khai mới (New deployment)</strong> &rarr; chọn loại{' '}
            <strong>Ứng dụng web (Web app)</strong>.
          </li>
          <li>
            Đặt quyền <em>Thực thi dưới dạng: Tôi (Me)</em> và{' '}
            <em>Ai có quyền truy cập: Bất kỳ ai (Anyone)</em> &rarr; nhấn Triển khai, cấp quyền và
            dán URL <span className="font-mono">/exec</span> vào ô phía trên.
          </li>
        </ol>

        <pre className="font-mono mt-4 max-h-72 overflow-auto rounded-xl border border-[#2C3632] bg-[#161E1B] p-4 text-xs leading-relaxed text-[#E2ECE8]">
          {APPS_SCRIPT_CODE}
        </pre>
      </section>

      {/* Section C: Organization info & 2 transparent logos */}
      <section className="rounded-xl border border-[#E5E1D8] bg-white p-5 sm:p-6">
        <div className="border-b border-[#EDEAE2] pb-4">
          <h2 className="text-base font-bold text-[#1C2421]">
            Thông tin đơn vị & 2 Logo tiêu đề
          </h2>
          <p className="text-xs text-[#57534E]">
            Logo Hội Nam Y (bên trái) luôn hiển thị nền trong suốt, không đóng khung vuông màu xanh.
            Khuyến nghị tải ảnh PNG nền trong suốt.
          </p>
        </div>

        {/* Live Header Preview */}
        <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-[#EDEAE2] bg-[#FAF9F6] px-4 py-4 sm:px-6">
          <LeftOrgLogo
            src={leftLogoUrl}
            alt="Xem trước Logo Hội Nam Y"
            className="h-14 w-14 shrink-0 bg-transparent object-contain sm:h-16 sm:w-16"
          />
          <div className="flex-1 text-center">
            <div className="text-xs font-bold tracking-wide text-[#0F6B5D] uppercase sm:text-sm">
              {orgLine1}
            </div>
            <div className="mt-0.5 text-sm font-bold text-[#1C2421] uppercase sm:text-base">
              {orgLine2}
            </div>
            <div className="mt-0.5 text-xs text-[#57534E]">Địa chỉ: {orgAddress}</div>
          </div>
          <RightOrgLogo
            src={rightLogoUrl}
            alt="Xem trước Logo đơn vị"
            className="h-14 w-14 shrink-0 bg-transparent object-contain sm:h-16 sm:w-16"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Left Logo Config */}
          <div className="space-y-2.5 rounded-xl border border-[#EDEAE2] p-4">
            <div className="text-sm font-semibold text-[#1C2421]">
              Logo bên trái (Hội Nam Y — nền trong suốt)
            </div>
            <input
              type="url"
              value={leftLogoUrl.startsWith('data:') ? '' : leftLogoUrl}
              onChange={(e) => setLeftLogoUrl(e.target.value)}
              placeholder="Dán link ảnh PNG hoặc tải ảnh từ máy..."
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <input
                ref={leftFileRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                className="hidden"
                onChange={(e) => handleFileUpload(e, 'left')}
              />
              <button
                type="button"
                onClick={() => leftFileRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E1D8] bg-white px-3.5 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
              >
                <Upload className="h-4 w-4 text-[#0F6B5D]" />
                Tải ảnh Logo trái
              </button>
              {leftLogoUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    setLeftLogoUrl('');
                    onSaveSettings({ ...settings, leftLogoUrl: '' });
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  Dùng mặc định
                </button>
              ) : null}
            </div>
          </div>

          {/* Right Logo Config */}
          <div className="space-y-2.5 rounded-xl border border-[#EDEAE2] p-4">
            <div className="text-sm font-semibold text-[#1C2421]">
              Logo bên phải (Đơn vị — Chùa Bửu Long)
            </div>
            <input
              type="url"
              value={rightLogoUrl.startsWith('data:') ? '' : rightLogoUrl}
              onChange={(e) => setRightLogoUrl(e.target.value)}
              placeholder="Dán link ảnh PNG hoặc tải ảnh từ máy..."
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <input
                ref={rightFileRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                className="hidden"
                onChange={(e) => handleFileUpload(e, 'right')}
              />
              <button
                type="button"
                onClick={() => rightFileRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E1D8] bg-white px-3.5 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
              >
                <Upload className="h-4 w-4 text-[#0F6B5D]" />
                Tải ảnh Logo phải
              </button>
              {rightLogoUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    setRightLogoUrl('');
                    onSaveSettings({ ...settings, rightLogoUrl: '' });
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  Dùng mặc định
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Tên chi hội (dòng 1)
            </label>
            <input
              type="text"
              value={orgLine1}
              onChange={(e) => setOrgLine1(e.target.value)}
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Tên đơn vị (dòng 2)
            </label>
            <input
              type="text"
              value={orgLine2}
              onChange={(e) => setOrgLine2(e.target.value)}
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#57534E]">Địa chỉ</label>
            <input
              type="text"
              value={orgAddress}
              onChange={(e) => setOrgAddress(e.target.value)}
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleSaveOrgAndLogos}
            className="min-h-[44px] rounded-lg bg-[#0F6B5D] px-5 text-sm font-semibold text-white hover:bg-[#0B5247]"
          >
            Lưu thông tin & logo
          </button>
        </div>
      </section>

      {/* Section D: Backup & Reset */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#E5E1D8] bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-[#1C2421]">Sao lưu & Dữ liệu mẫu</h2>
          <p className="text-xs text-[#57534E]">
            Hiện có {patients.length} người bệnh · {records.length} phiếu chăm sóc · {staff.length}{' '}
            nhân viên.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E5E1D8] bg-white px-4 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
          >
            <Download className="h-4 w-4 text-[#0F6B5D]" />
            Tải sao lưu JSON
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#FECACA] bg-white px-4 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            <RotateCcw className="h-4 w-4" />
            Khôi phục dữ liệu mẫu
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmPush}
        danger={false}
        title="Đẩy toàn bộ dữ liệu cục bộ lên Google Sheets?"
        message="Thao tác này sẽ ghi đè nội dung 3 tab BenhNhan, PhieuChamSoc, NhanVien trên Google Sheet bằng dữ liệu hiện tại trên máy của bạn."
        confirmLabel="Đẩy dữ liệu"
        onConfirm={() => {
          setConfirmPush(false);
          onSaveSettings({ ...settings, appsScriptUrl: urlInput.trim(), autoSync });
          void onPushAllToSheets(urlInput.trim());
        }}
        onCancel={() => setConfirmPush(false)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Khôi phục dữ liệu mẫu ban đầu?"
        message="Dữ liệu cục bộ hiện tại (localStorage) sẽ được đặt lại về bộ dữ liệu mẫu tiếng Việt ban đầu."
        confirmLabel="Khôi phục"
        onConfirm={() => {
          setConfirmReset(false);
          onResetSeed();
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
