import React, { useState, useRef, useEffect } from 'react';
import {
  Building2,
  FolderCheck,
  FolderPlus,
  HardDrive,
  ImagePlus,
  RefreshCw,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Jenjang, SchoolSettings, UserRole } from '../../types/kurismart';
import { DriveFolderItem, extractDriveFolderId } from '../../services/workspaceService';

interface SchoolSettingsModuleProps {
  settings: SchoolSettings;
  role: UserRole;
  canEdit: boolean;
  workspaceConnected: boolean;
  driveFolders: DriveFolderItem[];
  onConnectWorkspace: () => Promise<void>;
  onRefreshDriveFolders: () => Promise<void>;
  onCreateDriveFolderSetting: (
    targetKey: 'perangkat' | 'soal' | 'projek',
    folderName: string
  ) => Promise<DriveFolderItem | null>;
  onSaveSettings: (next: SchoolSettings) => Promise<void>;
}

export const SchoolSettingsModule: React.FC<SchoolSettingsModuleProps> = ({
  settings,
  role,
  canEdit,
  workspaceConnected,
  driveFolders,
  onConnectWorkspace,
  onRefreshDriveFolders,
  onCreateDriveFolderSetting,
  onSaveSettings,
}) => {
  const [form, setForm] = useState<SchoolSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [creatingKey, setCreatingKey] = useState<'perangkat' | 'soal' | 'projek' | null>(null);
  const [logoError, setLogoError] = useState('');
  const [wallpaperError, setWallpaperError] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  const isSuperAdmin = role === 'wakasek';
  const academicYearChanged = form.academicYear.trim() !== settings.academicYear.trim();

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setLogoError('Format logo harus PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 450 * 1024) {
      setLogoError('Ukuran file logo maksimal 450 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWallpaperError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setWallpaperError('Format wallpaper harus PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setWallpaperError('Ukuran wallpaper maksimal 2,5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, loginWallpaperDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateOrBindFolder = async (
    targetKey: 'perangkat' | 'soal' | 'projek',
    folderName: string
  ) => {
    setCreatingKey(targetKey);
    try {
      const created = await onCreateDriveFolderSetting(targetKey, folderName);
      if (created) {
        setForm((prev) => {
          if (targetKey === 'perangkat') {
            return {
              ...prev,
              driveFolderPerangkatId: created.id,
              driveFolderPerangkatName: created.name,
            };
          }
          if (targetKey === 'soal') {
            return {
              ...prev,
              driveFolderSoalId: created.id,
              driveFolderSoalName: created.name,
            };
          }
          return {
            ...prev,
            driveFolderProjekId: created.id,
            driveFolderProjekName: created.name,
          };
        });
      }
    } finally {
      setCreatingKey(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const folderConfigs: Array<{
    key: 'perangkat' | 'soal' | 'projek';
    label: string;
    desc: string;
    idValue: string;
    nameValue: string;
    defaultName: string;
    onChangeId: (val: string) => void;
    onChangeName: (val: string) => void;
  }> = [
    {
      key: 'perangkat',
      label: 'Folder Google Drive — Perangkat Ajar Guru',
      desc: 'Menyimpan unggahan ATP, Modul Ajar, Prota, dan Promes guru.',
      idValue: form.driveFolderPerangkatId || '',
      nameValue: form.driveFolderPerangkatName || 'Perangkat Ajar KuriSmart',
      defaultName: 'Perangkat Ajar KuriSmart',
      onChangeId: (val) =>
        setForm((prev) => ({ ...prev, driveFolderPerangkatId: extractDriveFolderId(val) })),
      onChangeName: (val) =>
        setForm((prev) => ({ ...prev, driveFolderPerangkatName: val })),
    },
    {
      key: 'soal',
      label: 'Folder Google Drive — Soal Asesmen Ujian',
      desc: 'Menyimpan naskah soal ATS, AAS, dan Asesmen Sumatif yang diunggah guru.',
      idValue: form.driveFolderSoalId || '',
      nameValue: form.driveFolderSoalName || 'Bank Soal Asesmen KuriSmart',
      defaultName: 'Bank Soal Asesmen KuriSmart',
      onChangeId: (val) =>
        setForm((prev) => ({ ...prev, driveFolderSoalId: extractDriveFolderId(val) })),
      onChangeName: (val) =>
        setForm((prev) => ({ ...prev, driveFolderSoalName: val })),
    },
    {
      key: 'projek',
      label: 'Folder Google Drive — Perangkat Projek Kokurikuler',
      desc: 'Menyimpan modul projek, LKPD, dan rubrik kokurikuler STEAM / Projek.',
      idValue: form.driveFolderProjekId || '',
      nameValue: form.driveFolderProjekName || 'Projek Kokurikuler KuriSmart',
      defaultName: 'Projek Kokurikuler KuriSmart',
      onChangeId: (val) =>
        setForm((prev) => ({ ...prev, driveFolderProjekId: extractDriveFolderId(val) })),
      onChangeName: (val) =>
        setForm((prev) => ({ ...prev, driveFolderProjekName: val })),
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Building2 className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Pengaturan Identitas Sekolah, Logo &amp; Folder Google Drive
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Menentukan jenjang aktif sekolah, logo resmi portal, identitas Kepala Sekolah, serta folder Google Drive tujuan unggahan guru.
            </p>
          </div>
        </div>

        {canEdit && (
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap self-start sm:self-auto"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Identitas Sekolah */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Profil Satuan Pendidikan
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenjang Pendidikan Utama
              </label>
              <select
                value={form.jenjang}
                disabled={!canEdit}
                onChange={(e) => setForm({ ...form, jenjang: e.target.value as Jenjang })}
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="SD">SD (Sekolah Dasar — Guru Kelas)</option>
                <option value="SMP">SMP (Sekolah Menengah Pertama — Guru Mapel)</option>
                <option value="SMA">SMA (Sekolah Menengah Atas — Mapel Pilihan &amp; SNBP)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Sekolah
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                NPSN
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.npsn}
                onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Akreditasi Sekolah (Mempengaruhi Kuota SNBP)
              </label>
              <select
                value={form.accreditation}
                disabled={!canEdit}
                onChange={(e) =>
                  setForm({ ...form, accreditation: e.target.value as 'A' | 'B' | 'C' })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="A">Akreditasi A (Kuota SNBP 40%)</option>
                <option value="B">Akreditasi B (Kuota SNBP 25%)</option>
                <option value="C">Akreditasi C (Kuota SNBP 5%)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {academicYearChanged && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  Pergantian Tahun Ajaran ({settings.academicYear} → {form.academicYear}) akan otomatis membuat arsip backup utuh seluruh data saat disimpan.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Semester Aktif
              </label>
              <select
                value={form.semester}
                disabled={!canEdit}
                onChange={(e) =>
                  setForm({ ...form, semester: e.target.value as 'Ganjil' | 'Genap' })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Ganjil">Semester Ganjil</option>
                <option value="Genap">Semester Genap</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Alamat Lengkap Sekolah
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {/* Identitas Kepala Sekolah */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Identitas Kepala Sekolah
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama &amp; Gelar Kepala Sekolah
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.principalName}
                  onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.principalNip}
                  onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Kepala Sekolah
                </label>
                <input
                  type="email"
                  disabled={!canEdit}
                  value={form.principalEmail}
                  onChange={(e) => setForm({ ...form, principalEmail: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Logo Sekolah */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Logo Resmi Sekolah
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Logo akan ditampilkan pada halaman login, sidebar navigasi, dan tajuk laporan sekolah.
          </p>

          <div className="h-44 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 flex flex-col items-center justify-center p-4">
            {form.logoDataUrl ? (
              <img
                src={form.logoDataUrl}
                alt="Pratinjau Logo Sekolah"
                className="max-h-32 max-w-full object-contain rounded-lg"
              />
            ) : (
              <div className="text-center space-y-2">
                <div className="w-14 h-14 mx-auto rounded-xl bg-[#0F294A] text-emerald-400 flex items-center justify-center text-lg font-bold">
                  KS
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Menggunakan emblem bawaan KuriSmart
                </div>
              </div>
            )}
          </div>

          {logoError && (
            <div className="text-xs text-rose-600 dark:text-rose-400">{logoError}</div>
          )}

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Unggah Logo Baru
              </button>
              {form.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoDataUrl: '' })}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          )}

          {/* Wallpaper Halaman Login (Hanya Superadmin) */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                Wallpaper Background Halaman Login (Superadmin)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Gambar latar belakang halaman login (maks. 2,5 MB). Hanya dapat diubah oleh Superadmin.
              </p>
            </div>
            <div className="h-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 overflow-hidden flex items-center justify-center">
              {form.loginWallpaperDataUrl ? (
                <img
                  src={form.loginWallpaperDataUrl}
                  alt="Pratinjau Wallpaper Login"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Belum ada wallpaper khusus
                </span>
              )}
            </div>
            {wallpaperError && (
              <div className="text-xs text-rose-600 dark:text-rose-400">{wallpaperError}</div>
            )}
            {isSuperAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={wallpaperInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleWallpaperUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => wallpaperInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Unggah Wallpaper Login
                </button>
                {form.loginWallpaperDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, loginWallpaperDataUrl: '' })}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                Hanya Superadmin (Wakasek Kurikulum) yang memiliki akses mengganti wallpaper halaman login.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Superadmin Google Drive Destination Folder Settings */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            <HardDrive className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pengaturan Folder Google Drive Tujuan (Superadmin)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tentukan folder Google Drive untuk menyimpan unggahan Perangkat Ajar, Soal Asesmen, dan Perangkat Projek Kokurikuler. Anda dapat menempelkan Link/ID Folder Drive atau langsung membuat folder otomatis.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!workspaceConnected ? (
              <button
                type="button"
                onClick={onConnectWorkspace}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Hubungkan Google Drive
              </button>
            ) : (
              <button
                type="button"
                onClick={onRefreshDriveFolders}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat Daftar Folder Drive
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {folderConfigs.map((cfg) => (
            <div
              key={cfg.key}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {cfg.label}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {cfg.desc}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Nama Folder Tujuan
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={cfg.nameValue}
                  onChange={(e) => cfg.onChangeName(e.target.value)}
                  placeholder={cfg.defaultName}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Link atau ID Folder Google Drive
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={cfg.idValue}
                  onChange={(e) => cfg.onChangeId(e.target.value)}
                  placeholder="Tempel URL folder atau ID Drive..."
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {workspaceConnected && driveFolders.length > 0 && isSuperAdmin && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Pilih dari Folder Drive Terhubung
                  </label>
                  <select
                    value={cfg.idValue}
                    onChange={(e) => {
                      const picked = driveFolders.find((f) => f.id === e.target.value);
                      if (picked) {
                        cfg.onChangeId(picked.id);
                        cfg.onChangeName(picked.name);
                      }
                    }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">-- Pilih Folder Drive --</option>
                    {driveFolders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {cfg.idValue ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <FolderCheck className="w-3.5 h-3.5" />
                    ID Terkonfigurasi
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400">
                    Otomatis di KuriSmart Repository
                  </span>
                )}

                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={creatingKey === cfg.key}
                    onClick={() => handleCreateOrBindFolder(cfg.key, cfg.nameValue)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
                  >
                    <FolderPlus className="w-3 h-3" />
                    {creatingKey === cfg.key ? 'Membuat...' : 'Buat Folder Drive'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};
