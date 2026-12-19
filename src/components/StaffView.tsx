import { useState } from 'react';
import {
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { AuthUser, NhanVien, QuyenNguoiDung, TrangThaiNhanVien } from '../types/care';
import { isStaffBlockedStatus } from '../services/auth';
import { generateMaNV } from '../utils/health';
import { ConfirmDialog } from './ConfirmDialog';

interface StaffViewProps {
  staff: NhanVien[];
  currentUser: AuthUser;
  onSaveStaff: (member: NhanVien, newPassword: string | undefined, isNew: boolean) => void;
  onToggleStaffStatus: (member: NhanVien, nextStatus: TrangThaiNhanVien) => void;
  onDeleteStaff: (maNV: string) => void;
  onOpenChangePassword: () => void;
}

export function StaffView({
  staff,
  currentUser,
  onSaveStaff,
  onToggleStaffStatus,
  onDeleteStaff,
  onOpenChangePassword,
}: StaffViewProps) {
  const isAdmin = currentUser.Quyen === 'Admin';
  const [editing, setEditing] = useState<NhanVien | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NhanVien | null>(null);
  const [error, setError] = useState('');

  const openAdd = () => {
    if (!isAdmin) return;
    setIsNew(true);
    setPasswordInput('');
    setShowPassword(false);
    setError('');
    setEditing({
      MaNV: generateMaNV(
        staff.length,
        staff.map((s) => s.MaNV)
      ),
      HoTenNV: '',
      VaiTro: 'Kỹ thuật viên chăm sóc',
      DienThoai: '',
      TrangThai: 'Đang hoạt động',
      TenDangNhap: '',
      Quyen: 'NhanVien',
    });
  };

  const openEdit = (member: NhanVien) => {
    if (!isAdmin) return;
    setIsNew(false);
    setPasswordInput('');
    setShowPassword(false);
    setError('');
    setEditing({
      MaNV: member.MaNV,
      HoTenNV: member.HoTenNV,
      VaiTro: member.VaiTro,
      DienThoai: member.DienThoai,
      TrangThai: member.TrangThai || 'Đang hoạt động',
      TenDangNhap: member.TenDangNhap || '',
      Quyen: member.Quyen === 'Admin' ? 'Admin' : 'NhanVien',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !isAdmin) return;

    const cleanName = editing.HoTenNV.trim();
    const cleanUsername = (editing.TenDangNhap || '').trim().toLowerCase().replace(/\s+/g, '');

    if (!cleanName) {
      setError('Vui lòng nhập họ tên nhân viên.');
      return;
    }
    if (!cleanUsername) {
      setError('Vui lòng nhập tên đăng nhập (viết liền, không dấu).');
      return;
    }
    const duplicated = staff.some(
      (s) =>
        s.MaNV !== editing.MaNV &&
        (s.TenDangNhap || '').trim().toLowerCase() === cleanUsername
    );
    if (duplicated) {
      setError(`Tên đăng nhập "${cleanUsername}" đã được sử dụng cho nhân viên khác.`);
      return;
    }
    if (isNew && !passwordInput.trim()) {
      setError('Vui lòng đặt mật khẩu ban đầu cho tài khoản mới.');
      return;
    }
    if (passwordInput.trim() && passwordInput.trim().length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    if (editing.MaNV === currentUser.MaNV && isStaffBlockedStatus(editing.TrangThai)) {
      setError('Không thể tự khóa tài khoản đang đăng nhập của chính mình.');
      return;
    }

    onSaveStaff(
      {
        MaNV: editing.MaNV,
        HoTenNV: cleanName,
        VaiTro: editing.VaiTro.trim(),
        DienThoai: editing.DienThoai.trim(),
        TrangThai: editing.TrangThai,
        TenDangNhap: cleanUsername,
        Quyen: editing.Quyen === 'Admin' ? 'Admin' : 'NhanVien',
      },
      passwordInput.trim() || undefined,
      isNew
    );
    setEditing(null);
    setPasswordInput('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2421] sm:text-[26px]">
            Nhân viên & Tài khoản
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            {isAdmin
              ? 'Quản lý danh sách nhân sự, phân quyền và cấp/đổi mật khẩu đăng nhập.'
              : 'Danh bạ nhân viên đang làm việc tại phòng chăm sóc sức khỏe.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#E5E1D8] bg-white px-4 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
          >
            <KeyRound className="h-4 w-4 text-[#0F6B5D]" />
            Đổi mật khẩu của tôi
          </button>
          {isAdmin ? (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F6B5D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B5247]"
            >
              <Plus className="h-4 w-4" />
              Thêm nhân viên
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 lg:gap-0 lg:overflow-hidden lg:rounded-xl lg:border lg:border-[#E5E1D8] lg:bg-white lg:divide-y lg:divide-[#EFECE5]">
        {staff.length === 0 ? (
          <div className="rounded-xl border border-[#E5E1D8] bg-white px-6 py-12 text-center text-sm text-[#78716C] lg:border-0">
            Chưa có nhân viên nào trong danh mục.
          </div>
        ) : (
          staff.map((m) => {
            const telHref = m.DienThoai ? `tel:${m.DienThoai.replace(/\s+/g, '')}` : '';
            const blocked = isStaffBlockedStatus(m.TrangThai);
            const isSelf = m.MaNV === currentUser.MaNV;
            const roleLabel = m.Quyen === 'Admin' ? 'Admin' : 'Nhân viên';

            return (
              <div
                key={m.MaNV}
                className={`flex flex-col justify-between gap-3 rounded-xl border border-[#E5E1D8] bg-white p-4 hover:bg-[#FAF9F6] lg:flex-row lg:items-center lg:rounded-none lg:border-0 lg:px-5 lg:py-3.5 ${
                  blocked ? 'bg-[#FAF9F6]/70 opacity-85' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#1C2421]">{m.HoTenNV}</span>
                    <span className="font-mono text-xs text-[#78716C]">{m.MaNV}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                        m.Quyen === 'Admin'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#F3F1EC] text-[#57534E]'
                      }`}
                    >
                      {m.Quyen === 'Admin' ? <ShieldCheck className="h-3 w-3" /> : null}
                      {roleLabel}
                    </span>
                    {isSelf ? (
                      <span className="rounded bg-[#E6F2F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#0B5247]">
                        Bạn
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[#57534E]">
                    <span>{m.VaiTro || 'Nhân viên'}</span>
                    {isAdmin && m.TenDangNhap ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-xs text-[#44403C]">@{m.TenDangNhap}</span>
                      </>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        blocked ? 'font-medium text-[#B91C1C]' : 'font-medium text-[#0F6B5D]'
                      }
                    >
                      {m.TrangThai}
                    </span>
                  </div>

                  {m.DienThoai ? (
                    <div className="tabular-nums mt-1 inline-flex items-center gap-1.5 text-sm text-[#44403C]">
                      <Phone className="h-3.5 w-3.5 text-[#0F6B5D]" />
                      {m.DienThoai}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0">
                  {telHref ? (
                    <a
                      href={telHref}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D8E5E2] bg-[#F2FAF8] px-3 text-sm font-medium text-[#0B5247] lg:flex-none"
                    >
                      <Phone className="h-4 w-4" />
                      Gọi
                    </a>
                  ) : null}

                  {isAdmin ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC] lg:flex-none"
                      >
                        <Edit3 className="h-4 w-4 text-[#0F6B5D]" />
                        Sửa
                      </button>

                      {!isSelf ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onToggleStaffStatus(
                                m,
                                blocked ? 'Đang hoạt động' : 'Ngừng hoạt động'
                              )
                            }
                            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors ${
                              blocked
                                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]'
                            }`}
                            title={blocked ? 'Mở khóa tài khoản' : 'Khóa / ngừng hoạt động'}
                            aria-label={blocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          >
                            {blocked ? (
                              <Unlock className="h-4 w-4" />
                            ) : (
                              <Lock className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                            aria-label="Xóa nhân viên"
                            title="Xóa nhân viên"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Staff Modal (Admin only) */}
      {isAdmin && editing ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="flex max-h-[95dvh] w-full max-w-md flex-col overflow-hidden bg-white shadow-xl sm:rounded-2xl sm:border sm:border-[#E5E1D8]"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#EDEAE2] px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-[#1C2421]">
                  {isNew ? 'Thêm tài khoản nhân viên' : 'Cập nhật nhân viên & quyền'}
                </h2>
                <p className="font-mono text-xs text-[#78716C]">{editing.MaNV}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3F1EC]"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              {error ? (
                <p className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                  {error}
                </p>
              ) : null}

              <div>
                <label className="mb-1 block text-sm font-medium text-[#1C2421]">
                  Họ và tên <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  value={editing.HoTenNV}
                  onChange={(e) => {
                    setError('');
                    setEditing({ ...editing, HoTenNV: e.target.value });
                  }}
                  placeholder="Ví dụ: Lương y Nguyễn Văn Minh"
                  className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#1C2421]">Vai trò</label>
                  <input
                    type="text"
                    value={editing.VaiTro}
                    onChange={(e) => setEditing({ ...editing, VaiTro: e.target.value })}
                    placeholder="Lương y / KTV..."
                    className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#1C2421]">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={editing.DienThoai}
                    onChange={(e) => setEditing({ ...editing, DienThoai: e.target.value })}
                    placeholder="0903 xxx xxx"
                    className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-[#EDEAE2] pt-3">
                <p className="mb-2.5 text-xs font-bold tracking-wide text-[#0F6B5D] uppercase">
                  Thông tin đăng nhập & Phân quyền
                </p>

                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#1C2421]">
                      Tên đăng nhập <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      type="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={editing.TenDangNhap || ''}
                      onChange={(e) => {
                        setError('');
                        setEditing({ ...editing, TenDangNhap: e.target.value });
                      }}
                      placeholder="Ví dụ: hangtt, namlh..."
                      className="font-mono min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#1C2421]">
                      {isNew ? (
                        <>
                          Mật khẩu ban đầu <span className="text-[#B91C1C]">*</span>
                        </>
                      ) : (
                        'Đặt lại mật khẩu mới (để trống nếu giữ nguyên)'
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={passwordInput}
                        onChange={(e) => {
                          setError('');
                          setPasswordInput(e.target.value);
                        }}
                        placeholder={isNew ? 'Tối thiểu 6 ký tự' : 'Không đổi thì bỏ trống'}
                        className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] pr-11 pl-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#57534E]"
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[#1C2421]">
                        Quyền hạn
                      </label>
                      <select
                        value={editing.Quyen || 'NhanVien'}
                        disabled={editing.MaNV === currentUser.MaNV}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            Quyen: e.target.value as QuyenNguoiDung,
                          })
                        }
                        className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-white px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none disabled:bg-[#F3F1EC]"
                      >
                        <option value="NhanVien">Nhân viên</option>
                        <option value="Admin">Admin (Toàn quyền)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-[#1C2421]">
                        Trạng thái tài khoản
                      </label>
                      <select
                        value={editing.TrangThai}
                        disabled={editing.MaNV === currentUser.MaNV}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            TrangThai: e.target.value as TrangThaiNhanVien,
                          })
                        }
                        className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-white px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none disabled:bg-[#F3F1EC]"
                      >
                        <option value="Đang hoạt động">Đang hoạt động</option>
                        <option value="Ngừng hoạt động">Ngừng hoạt động (Khóa)</option>
                        <option value="Tạm nghỉ">Tạm nghỉ</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 gap-3 border-t border-[#EDEAE2] bg-white px-5 py-3.5 pb-safe sm:justify-end">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[46px] flex-1 rounded-xl border border-[#E5E1D8] bg-white px-4 text-base font-medium text-[#1C2421] sm:flex-none"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="min-h-[46px] flex-[1.5] rounded-xl bg-[#0F6B5D] px-5 text-base font-semibold text-white hover:bg-[#0B5247] sm:flex-none"
              >
                Lưu nhân viên
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa nhân viên?"
        message={
          deleteTarget
            ? `Bạn muốn xóa tài khoản "${deleteTarget.HoTenNV}" (${deleteTarget.MaNV}) khỏi danh mục?`
            : ''
        }
        confirmLabel="Xóa"
        onConfirm={() => {
          if (deleteTarget) onDeleteStaff(deleteTarget.MaNV);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
