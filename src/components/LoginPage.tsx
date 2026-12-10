import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  LogIn,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { Jenjang, SchoolSettings, UserAccount, UserRole } from '../types/kurismart';

interface LoginPageProps {
  schoolSettings: SchoolSettings;
  needsBootstrap: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLoginSuccess: (token: string, user: UserAccount, selectedJenjang: Jenjang) => void;
  onGoogleLogin: (selectedJenjang: Jenjang, selectedRole: UserRole) => Promise<void>;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'wakasek', label: 'Superadmin (Wakasek)' },
  { value: 'staff_kurikulum', label: 'Admin (Staff Kurikulum)' },
  { value: 'kepsek', label: 'Kepala Sekolah' },
  { value: 'guru', label: 'Guru' },
];

export const LoginPage: React.FC<LoginPageProps> = ({
  schoolSettings,
  needsBootstrap,
  theme,
  onToggleTheme,
  onLoginSuccess,
  onGoogleLogin,
}) => {
  const initialJenjang: Jenjang =
    schoolSettings.jenjang === 'SD' ||
    schoolSettings.jenjang === 'SMP' ||
    schoolSettings.jenjang === 'SMA'
      ? schoolSettings.jenjang
      : 'SMA';
  const [selectedJenjang, setSelectedJenjang] = useState<Jenjang>(initialJenjang);
  const [selectedRole, setSelectedRole] = useState<UserRole>('wakasek');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run Super Admin registration fields
  const [bootName, setBootName] = useState('Wakasek Kurikulum');
  const [bootUsername, setBootUsername] = useState('sayainizie@gmail.com');
  const [bootNip, setBootNip] = useState('197906112005011008');
  const [bootPassword, setBootPassword] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const activeWallpaper = schoolSettings.loginWallpaperDataUrl || '';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, selectedRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data?.error === 'string' && data.error
            ? data.error
            : 'Gagal masuk. Periksa kembali kredensial Anda.'
        );
        return;
      }
      onLoginSuccess(data.token, data.user, selectedJenjang);
    } catch {
      setError('Tidak dapat terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: bootName,
          username: bootUsername,
          nip: bootNip,
          password: bootPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data?.error === 'string' && data.error
            ? data.error
            : 'Gagal mengaktifkan akun Superadmin.'
        );
        return;
      }
      onLoginSuccess(data.token, data.user, selectedJenjang);
    } catch {
      setError('Tidak dapat terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col relative bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 bg-cover bg-center bg-no-repeat"
      style={activeWallpaper ? { backgroundImage: `url(${activeWallpaper})` } : undefined}
    >
      {/* Background readability overlay when wallpaper is set */}
      {activeWallpaper && (
        <div
          className="absolute inset-0 bg-slate-950/45 dark:bg-slate-950/65 backdrop-blur-[2px] pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Minimal Header */}
      <header className="relative z-10 h-14 px-4 sm:px-6 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          {schoolSettings.logoDataUrl ? (
            <img
              src={schoolSettings.logoDataUrl}
              alt={`Logo ${schoolSettings.schoolName}`}
              className="w-8 h-8 rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-[#0F294A] text-emerald-400 flex items-center justify-center text-xs font-bold">
              KS
            </div>
          )}
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            KuriSmart
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Terang' : 'Gelap'}
          </button>
        </div>
      </header>

      {/* Centered Clean Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
          <div className="flex items-center gap-3">
            {schoolSettings.logoDataUrl ? (
              <img
                src={schoolSettings.logoDataUrl}
                alt={`Logo ${schoolSettings.schoolName}`}
                className="w-11 h-11 rounded-xl object-contain border border-slate-200 dark:border-slate-700 bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#0F294A] text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {needsBootstrap ? 'Aktivasi Superadmin' : 'Masuk KuriSmart'}
              </h1>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {schoolSettings.schoolName}
              </div>
            </div>
          </div>

          {/* Dropdowns: Jenjang Pendidikan & Masuk Sebagai */}
          <div className={`grid gap-3 ${needsBootstrap ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
            <div className="space-y-1">
              <label
                htmlFor="login-jenjang"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Jenjang Pendidikan
              </label>
              <select
                id="login-jenjang"
                value={selectedJenjang}
                onChange={(e) => setSelectedJenjang(e.target.value as Jenjang)}
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/30 dark:focus:ring-sky-500/40"
              >
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
              </select>
            </div>

            {!needsBootstrap && (
              <div className="space-y-1">
                <label
                  htmlFor="login-role"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Masuk Sebagai
                </label>
                <select
                  id="login-role"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {needsBootstrap ? (
            <form onSubmit={handleBootstrapSubmit} className="space-y-3">
              <input
                type="text"
                placeholder="Nama Lengkap"
                value={bootName}
                onChange={(e) => setBootName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                required
              />
              <input
                type="text"
                placeholder="Email / Username Superadmin"
                value={bootUsername}
                onChange={(e) => setBootUsername(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                required
              />
              <input
                type="text"
                placeholder="NIP"
                value={bootNip}
                onChange={(e) => setBootNip(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={bootPassword}
                  onChange={(e) => setBootPassword(e.target.value)}
                  placeholder="Kata sandi baru (min. 6 karakter)"
                  className="w-full px-3 py-2 pr-9 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Lihat sandi"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                {loading ? 'Memproses...' : `Aktifkan & Masuk (${selectedJenjang})`}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email / Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="email@sekolah.sch.id"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full px-3 py-2 pr-9 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Lihat sandi"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Memverifikasi...' : `Masuk (${selectedJenjang})`}
              </button>
            </form>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-[11px]">
              <span className="px-2 bg-white dark:bg-slate-900 text-slate-400">atau</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onGoogleLogin(selectedJenjang, selectedRole)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            Masuk dengan Google ({selectedJenjang})
          </button>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-slate-400">
            Copyright by zieridho13
          </div>
        </div>
      </main>
    </div>
  );
};
