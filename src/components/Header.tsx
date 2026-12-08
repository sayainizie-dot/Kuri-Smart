import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Menu,
  Moon,
  Sun,
  CheckCheck,
  LogOut,
  UserCircle2,
} from 'lucide-react';
import {
  Jenjang,
  ModuleId,
  SchoolSettings,
  SystemNotification,
  UserAccount,
  UserRole,
} from '../types/kurismart';

interface HeaderProps {
  activeModule: ModuleId;
  jenjang: Jenjang;
  role: UserRole;
  currentUser: UserAccount;
  schoolSettings: SchoolSettings;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  notifications: SystemNotification[];
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
  onLogout: () => void;
}

const MODULE_TITLES: Record<ModuleId, string> = {
  dashboard: 'Dashboard Eksekutif',
  kaldik: 'Kalender Akademik & KSP',
  jadwal: 'Distribusi JTM & Penjadwalan',
  perangkat: 'Perangkat Ajar & Supervisi',
  asesmen: 'Asesmen, Nilai Siswa & SNBP',
  projek: 'Projek Kokurikuler & STEAM',
  master_data: 'Identitas Guru & Mata Pelajaran',
  akun: 'Manajemen Akun Pengguna',
  setting: 'Pengaturan Identitas Sekolah',
  integrasi: 'Integrasi Database & Cloud',
};

const ROLE_SHORT_LABEL: Record<UserRole, string> = {
  wakasek: 'Wakasek (Super Admin)',
  staff_kurikulum: 'Staff Kurikulum (Admin)',
  kepsek: 'Kepala Sekolah',
  guru: 'Guru (Viewer)',
};

export const Header: React.FC<HeaderProps> = ({
  activeModule,
  jenjang,
  role,
  currentUser,
  schoolSettings,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  notifications,
  onMarkAllRead,
  onMarkOneRead,
  onLogout,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile Trigger & Contextual Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Buka navigasi"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
              {schoolSettings.schoolName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#0F294A] dark:text-sky-400">
              Jenjang {jenjang}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{MODULE_TITLES[activeModule]}</span>
          </div>
          <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
            {MODULE_TITLES[activeModule]}
          </h1>
        </div>
      </div>

      {/* Right Controls: Notif, Theme, Logged-in Account & Logout */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Notifikasi Perubahan Jadwal"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Notifikasi Akademik ({unreadCount} belum dibaca)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F294A] dark:text-sky-400 hover:underline whitespace-nowrap"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada notifikasi perubahan jadwal atau supervisi.
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => onMarkOneRead(notif.id)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                        !notif.read ? 'bg-sky-50/60 dark:bg-sky-950/30' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-[#0F294A] dark:text-sky-400">
                          {notif.category} · {notif.jenjang}
                        </span>
                        <span className="tabular-nums">{notif.timestamp}</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {notif.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {notif.message}
                      </p>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Penerima: {notif.recipientName}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Light / Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          aria-label="Ubah tema warna"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Active User & Logout */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
          <UserCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 hidden sm:block" />
          <div className="hidden md:block text-left leading-tight">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[140px] truncate">
              {currentUser.name}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {ROLE_SHORT_LABEL[role]}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap"
            title="Keluar dari akun"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
