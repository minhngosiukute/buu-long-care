import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, LogIn, User } from 'lucide-react';
import type { AppSettings } from '../types/care';
import { LeftOrgLogo, RightOrgLogo } from './OrgLogos';

interface LoginViewProps {
  settings: AppSettings;
  isRemoteConfigured: boolean;
  onLogin: (username: string, password: string, remember: boolean) => Promise<string | null>;
}

export function LoginView({ settings, isRemoteConfigured, onLogin }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const errMsg = await onLogin(username, password, remember);
      if (errMsg) {
        setError(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-[#F8F7F4] px-4 py-8 text-[#1C2421]">
      <div className="w-full max-w-[440px]">
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 shadow-[0_8px_30px_rgba(28,36,33,0.06)] sm:p-8">
          {/* Dual Transparent Organization Logos */}
          <div className="flex items-center justify-center gap-6 bg-transparent">
            <LeftOrgLogo
              src={settings.leftLogoUrl}
              alt="Logo Hội Nam Y"
              className="h-14 w-14 shrink-0 bg-transparent object-contain sm:h-16 sm:w-16"
            />
            <div className="h-10 w-px bg-[#E5E1D8]" aria-hidden="true" />
            <RightOrgLogo
              src={settings.rightLogoUrl}
              alt="Logo Chùa Bửu Long"
              className="h-14 w-14 shrink-0 bg-transparent object-contain sm:h-16 sm:w-16"
            />
          </div>

          {/* Organization Title */}
          <div className="mt-4 text-center">
            <div className="text-[11px] font-bold tracking-wider text-[#0F6B5D] uppercase">
              {settings.orgLine1}
            </div>
            <h1 className="mt-1 text-base font-bold leading-snug text-[#1C2421] sm:text-lg">
              {settings.orgLine2}
            </h1>
            <p className="mt-1 text-xs text-[#78716C]">{settings.orgAddress}</p>
          </div>

          <div className="my-5 border-t border-[#EDEAE2]" />

          <div className="mb-4 text-center">
            <h2 className="text-lg font-bold text-[#1C2421]">Đăng nhập hệ thống</h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Chỉ nhân viên được cấp tài khoản mới có quyền truy cập dữ liệu
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-medium text-[#B91C1C]"
              >
                {error}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-sm font-semibold text-[#1C2421]"
              >
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[#78716C]" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => {
                    setError('');
                    setUsername(e.target.value);
                  }}
                  placeholder="Nhập tên đăng nhập..."
                  className="min-h-[48px] w-full rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] pr-4 pl-11 text-base text-[#1C2421] focus:border-[#0F6B5D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-semibold text-[#1C2421]"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[#78716C]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setError('');
                    setPassword(e.target.value);
                  }}
                  placeholder="Nhập mật khẩu..."
                  className="min-h-[48px] w-full rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] pr-12 pl-11 text-base text-[#1C2421] focus:border-[#0F6B5D] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#57534E] hover:text-[#1C2421]"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[#44403C] select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-5 w-5 rounded accent-[#0F6B5D]"
              />
              <span>Ghi nhớ đăng nhập trên thiết bị này</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F6B5D] px-5 text-base font-semibold text-white transition-colors hover:bg-[#0B5247] disabled:cursor-wait disabled:opacity-75"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <LogIn className="h-5 w-5" />
              )}
              {loading ? 'Đang kiểm tra...' : 'Đăng nhập'}
            </button>
          </form>

          {!isRemoteConfigured ? (
            <p className="mt-4 rounded-xl bg-[#FAF9F6] px-3.5 py-2.5 text-center text-xs leading-relaxed text-[#57534E]">
              Chế độ nội bộ chưa nối Google Sheets · Tài khoản quản trị mặc định:{' '}
              <span className="font-mono font-semibold text-[#1C2421]">admin</span> /{' '}
              <span className="font-mono font-semibold text-[#1C2421]">123456</span>
            </p>
          ) : (
            <p className="mt-4 text-center text-xs text-[#78716C]">
              Cần cấp mới hoặc mở khóa tài khoản? Vui lòng liên hệ Quản trị viên.
            </p>
          )}
        </div>
        <p className="mt-4 text-center text-[11px] text-[#78716C]">
          Bửu Long Care · Hệ thống theo dõi chăm sóc sức khỏe
        </p>
      </div>
    </div>
  );
}
