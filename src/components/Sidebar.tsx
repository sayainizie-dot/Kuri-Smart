import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Clock,
  FileCheck2,
  GraduationCap,
  Layers,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Users,
  UserCog,
  Settings,
} from 'lucide-react';
import { Jenjang, ModuleId, SchoolSettings, UserRole } from '../types/kurismart';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  jenjang: Jenjang;
  role: UserRole;
  schoolSettings: SchoolSettings;
}

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
}> = [
  { id: 'dashboard', label: 'Dashboard Eksekutif', icon: LayoutDashboard },
  { id: 'kaldik', label: 'Kaldik & KSP', icon: CalendarDays },
  { id: 'jadwal', label: 'Jadwal & JTM', icon: Clock },
  { id: 'perangkat', label: 'Perangkat & Supervisi', icon: FileCheck2 },
  { id: 'asesmen', label: 'Asesmen & Nilai Siswa', icon: GraduationCap },
  { id: 'projek', label: 'Projek Kokurikuler', icon: Layers },
  { id: 'master_data', label: 'Guru & Mata Pelajaran', icon: Users },
  {
    id: 'akun',
    label: 'Manajemen Akun',
    icon: UserCog,
    roles: ['wakasek'],
  },
  {
    id: 'setting',
    label: 'Pengaturan Sekolah',
    icon: Settings,
    roles: ['wakasek', 'staff_kurikulum'],
  },
  { id: 'integrasi', label: 'Integrasi Cloud', icon: Database },
];

const ROLE_LABEL: Record<UserRole, string> = {
  wakasek: 'Wakasek (Super Admin)',
  staff_kurikulum: 'Staff Kurikulum (Admin)',
  kepsek: 'Kepala Sekolah',
  guru: 'Guru (Viewer)',
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  jenjang,
  role,
  schoolSettings,
}) => {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(role)
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-[#0F294A] text-slate-100 dark:bg-slate-900 transition-[width,transform] duration-200 ease-out shrink-0 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'
        } w-[260px] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {schoolSettings.logoDataUrl ? (
              <img
                src={schoolSettings.logoDataUrl}
                alt="Logo Sekolah"
                className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 text-emerald-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                  <path d="m9 9.5 2 2 4-4" />
                </svg>
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight text-white truncate">
                  KuriSmart
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {schoolSettings.schoolName} · {jenjang}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            title={collapsed ? 'Perluas Menu' : 'Perkecil Menu'}
            aria-label={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Menu Utama">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectModule(item.id);
                  onCloseMobile();
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#0F294A] dark:bg-sky-500/20 dark:text-sky-300 shadow-sm'
                    : 'text-slate-200/85 hover:text-white hover:bg-white/10 dark:text-slate-300 dark:hover:bg-slate-800'
                } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive
                      ? 'text-[#0F294A] dark:text-sky-300'
                      : 'text-slate-300'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Active Role & Copyright Footer */}
        <div className="p-3 border-t border-white/10 dark:border-slate-800 space-y-2 shrink-0">
          {!collapsed ? (
            <>
              <div className="px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs">
                <div className="text-slate-400">Peran Aktif</div>
                <div className="font-medium text-white truncate">
                  {ROLE_LABEL[role]}
                </div>
              </div>
              <div className="px-2 pt-1 text-[11px] text-slate-300/80 text-center truncate">
                Copyright by @zieridh13
              </div>
            </>
          ) : (
            <div
              className="text-[10px] text-slate-300/80 text-center truncate"
              title="Copyright by @zieridh13"
            >
              @zieridh13
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
