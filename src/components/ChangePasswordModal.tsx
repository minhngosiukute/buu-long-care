import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react';
import type { AuthUser } from '../types/care';

interface ChangePasswordModalProps {
  user: AuthUser;
  onSubmit: (oldPassword: string, newPassword: string) => Promise<string | null>;
  onClose: () => void;
}

export function ChangePasswordModal({ user, onSubmit, onClose }: ChangePasswordModalProps) {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!oldPassword || !newPassword || !confirmPassword) {
      setError('Vui lòng nhập đầy đủ cả 3 ô mật khẩu.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Mật khẩu mới cần tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    if (newPassword === oldPassword) {
      setError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const errMsg = await onSubmit(oldPassword, newPassword);
      if (errMsg) {
        setError(errMsg);
      } else {
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#E5E1D8] bg-white p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EDEAE2] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F6B5D]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C2421]">Đổi mật khẩu</h2>
              <p className="text-xs text-[#78716C]">
                {user.HoTenNV} · <span className="font-mono">{user.TenDangNhap}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3F1EC]"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {error ? (
            <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
              {error}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C2421]">
              Mật khẩu hiện tại
            </label>
            <div className="relative">
              <input
                type={showOld ? 'text' : 'password'}
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] pr-11 pl-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowOld((p) => !p)}
                className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#57534E]"
                aria-label={showOld ? 'Ẩn' : 'Hiện'}
              >
                {showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C2421]">
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] pr-11 pl-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#57534E]"
                aria-label={showNew ? 'Ẩn' : 'Hiện'}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C2421]">
              Nhập lại mật khẩu mới
            </label>
            <input
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex gap-3 sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl border border-[#E5E1D8] bg-white px-4 text-base font-medium text-[#1C2421] sm:flex-none"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[46px] flex-[1.5] items-center justify-center gap-2 rounded-xl bg-[#0F6B5D] px-5 text-base font-semibold text-white hover:bg-[#0B5247] disabled:opacity-70 sm:flex-none"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Lưu mật khẩu mới
          </button>
        </div>
      </form>
    </div>
  );
}
