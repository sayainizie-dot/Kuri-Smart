import React, { useRef, useState } from 'react';
import {
  Archive,
  Cloud,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  History,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { DriveFileItem } from '../../services/workspaceService';
import {
  AcademicBackupSummary,
  Jenjang,
  ScheduleSlot,
  SchoolSettings,
  TeacherAllocation,
  UserRole,
} from '../../types/kurismart';
import { exportToCsv } from '../../utils/csvExport';

interface IntegrasiModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  schoolSettings?: SchoolSettings;
  firebaseUser: User | null;
  schoolId: string | null;
  firestoreConnected: boolean;
  isSyncingFirestore: boolean;
  onSignInGoogle: () => void;
  onSyncAllToFirestore: () => Promise<void>;
  workspaceUser: User | null;
  workspaceConnected: boolean;
  driveFiles: DriveFileItem[];
  isLoadingDrive: boolean;
  onConnectWorkspace: () => Promise<void>;
  onDisconnectWorkspace: () => Promise<void>;
  onRefreshDriveFiles: () => Promise<void>;
  onRequestDeleteDriveFile: (file: DriveFileItem) => void;
  onUploadCustomNoteToDrive: (title: string, content: string) => Promise<void>;
  onExportGoogleSheet: (
    title: string,
    tabName: string,
    headers: string[],
    rows: (string | number)[][]
  ) => void;
  teachers: TeacherAllocation[];
  schedules: ScheduleSlot[];
  lastCreatedSheetUrl: string | null;
  backups: AcademicBackupSummary[];
  isBackingUp: boolean;
  isRestoring: boolean;
  onCreateBackup: (label?: string) => Promise<void>;
  onDownloadBackupJson: (backupId?: string) => Promise<void>;
  onRestoreBackup: (summary: AcademicBackupSummary) => void;
  onRestoreFromJsonFile: (file: File) => void;
  onDeleteBackup: (summary: AcademicBackupSummary) => void;
  onUploadBackupToDrive: () => Promise<void>;
}

export const IntegrasiModule: React.FC<IntegrasiModuleProps> = ({
  jenjang,
  role,
  academicYear,
  semester,
  schoolSettings,
  firebaseUser,
  schoolId,
  firestoreConnected,
  isSyncingFirestore,
  onSignInGoogle,
  onSyncAllToFirestore,
  workspaceUser,
  workspaceConnected,
  driveFiles,
  isLoadingDrive,
  onConnectWorkspace,
  onDisconnectWorkspace,
  onRefreshDriveFiles,
  onRequestDeleteDriveFile,
  onUploadCustomNoteToDrive,
  onExportGoogleSheet,
  teachers,
  schedules,
  lastCreatedSheetUrl,
  backups,
  isBackingUp,
  isRestoring,
  onCreateBackup,
  onDownloadBackupJson,
  onRestoreBackup,
  onRestoreFromJsonFile,
  onDeleteBackup,
  onUploadBackupToDrive,
}) => {
  const [docName, setDocName] = useState(`Ringkasan Kurikulum ${jenjang} ${academicYear.replace('/', '-')}.txt`);
  const [docBody, setDocBody] = useState(
    `Laporan Ringkas KuriSmart Jenjang ${jenjang}\nTotal Guru Terdata: ${teachers.length}\nTotal Slot Jadwal: ${schedules.length}`
  );
  const [uploading, setUploading] = useState(false);
  const [backupLabel, setBackupLabel] = useState('');
  const restoreFileRef = useRef<HTMLInputElement>(null);

  const canManageBackups = role === 'wakasek' || role === 'staff_kurikulum';

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    setUploading(true);
    try {
      await onUploadCustomNoteToDrive(docName.trim(), docBody);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateManualBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateBackup(backupLabel.trim() || undefined);
    setBackupLabel('');
  };

  return (
    <div className="space-y-6">
      {/* Firebase Firestore & Auth Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Penyimpanan Cloud Firebase Firestore &amp; Autentikasi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menyimpan data Kaldik, KSP, Pembagian JTM, Jadwal Pelajaran, Supervisi, E-Rapor, dan Projek secara persisten.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-semibold whitespace-nowrap ${
              firestoreConnected
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {firestoreConnected ? 'Firestore Siap' : 'Menunggu Koneksi'}
          </span>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {firebaseUser
                ? `Masuk sebagai ${firebaseUser.displayName || firebaseUser.email}`
                : 'Belum masuk akun Google untuk sinkronisasi cloud'}
            </div>
            <div className="text-slate-500 dark:text-slate-400 font-mono">
              {schoolId ? `Workspace ID: ${schoolId}` : 'Mode simulasi lokal aktif (data otomatis tersinkron saat masuk)'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!firebaseUser ? (
              <button
                type="button"
                onClick={() => onSignInGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
              >
                Masuk dengan Google
              </button>
            ) : (
              <button
                type="button"
                disabled={isSyncingFirestore}
                onClick={onSyncAllToFirestore}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingFirestore ? 'animate-spin' : ''}`} />
                {isSyncingFirestore ? 'Menyinkronkan...' : 'Sinkronkan Data ke Firestore'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Google Drive & Google Sheets Integration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Google Drive */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Cloud className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Google Drive — Arsip Dokumen KSP &amp; Perangkat Ajar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Simpan berkas perangkat ajar, soal asesmen, dan projek langsung ke folder Google Drive tujuan yang ditetapkan Superadmin.
                </p>
              </div>
            </div>
          </div>

          {schoolSettings && (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                Folder Tujuan Superadmin:
              </div>
              <div>
                • Perangkat Ajar: <strong>{schoolSettings.driveFolderPerangkatName || schoolSettings.driveFolderPerangkatId || 'KuriSmart_Perangkat_Ajar'}</strong>
              </div>
              <div>
                • Soal Asesmen: <strong>{schoolSettings.driveFolderSoalName || schoolSettings.driveFolderSoalId || 'KuriSmart_Soal_Asesmen'}</strong>
              </div>
              <div>
                • Projek Kokurikuler: <strong>{schoolSettings.driveFolderProjekName || schoolSettings.driveFolderProjekId || 'KuriSmart_Projek_Kokurikuler'}</strong>
              </div>
            </div>
          )}

          {!workspaceConnected ? (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Hubungkan akun Google Anda untuk mengakses folder Google Drive dan membuat Google Sheets langsung dari KuriSmart.
              </p>
              <button
                type="button"
                onClick={onConnectWorkspace}
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm whitespace-nowrap"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                Sign in with Google (Drive &amp; Sheets)
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Terhubung: {workspaceUser?.email}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefreshDriveFiles}
                    className="text-[#0F294A] dark:text-sky-400 hover:underline font-medium"
                  >
                    Muat Ulang
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectWorkspace}
                    className="text-slate-500 hover:text-rose-600"
                  >
                    Putuskan
                  </button>
                </div>
              </div>

              <form onSubmit={handleUpload} className="space-y-2.5">
                <input
                  type="text"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  placeholder="Nama file..."
                />
                <textarea
                  rows={2}
                  value={docBody}
                  onChange={(e) => setDocBody(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {uploading ? 'Mengunggah ke Drive...' : 'Unggah ke KuriSmart Repository'}
                </button>
              </form>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <FolderOpen className="w-3.5 h-3.5" />
                  Berkas Google Drive ({driveFiles.length})
                </div>
                {isLoadingDrive ? (
                  <div className="text-xs text-slate-500 py-3">Memuat daftar berkas...</div>
                ) : driveFiles.length === 0 ? (
                  <div className="text-xs text-slate-500 py-3">
                    Belum ada berkas tersimpan melalui KuriSmart.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {file.name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0F294A] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                            >
                              Buka <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onRequestDeleteDriveFile(file)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Hapus file dari Drive"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Google Sheets & CSV Export Center */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Google Sheets &amp; Ekspor Laporan Excel (CSV)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buat Spreadsheet Google baru secara instan atau unduh laporan CSV siap buka di Microsoft Excel.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Laporan Pembagian Tugas Mengajar (JTM {jenjang})
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {teachers.length} guru beserta validasi minimal 24 JP
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Nama Guru', 'NIP', 'Mapel', 'JP Mengajar', 'JP Tambahan', 'Total JTM'];
                    const rows = teachers.map((t) => [
                      t.name,
                      t.nip,
                      t.subjects.join('; '),
                      t.teachingHours,
                      t.additionalHours,
                      t.teachingHours + t.additionalHours,
                    ]);
                    exportToCsv(`KuriSmart_JTM_${jenjang}.csv`, headers, rows);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Nama Guru', 'NIP', 'Mapel', 'JP Mengajar', 'JP Tambahan', 'Total JTM'];
                    const rows = teachers.map((t) => [
                      t.name,
                      t.nip,
                      t.subjects.join('; '),
                      t.teachingHours,
                      t.additionalHours,
                      t.teachingHours + t.additionalHours,
                    ]);
                    onExportGoogleSheet(`KuriSmart — Rekap JTM ${jenjang}`, 'Rekap JTM', headers, rows);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Sheets
                </button>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Matriks Jadwal Pelajaran ({jenjang})
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {schedules.length} slot pelajaran aktif per rombel
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Hari', 'Jam Ke', 'Waktu', 'Kelas', 'Mapel', 'Guru', 'Ruang'];
                    const rows = schedules.map((s) => [
                      s.day,
                      s.period,
                      s.timeLabel,
                      s.className,
                      s.subject,
                      s.teacherName,
                      s.room,
                    ]);
                    exportToCsv(`KuriSmart_Jadwal_${jenjang}.csv`, headers, rows);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Hari', 'Jam Ke', 'Waktu', 'Kelas', 'Mapel', 'Guru', 'Ruang'];
                    const rows = schedules.map((s) => [
                      s.day,
                      s.period,
                      s.timeLabel,
                      s.className,
                      s.subject,
                      s.teacherName,
                      s.room,
                    ]);
                    onExportGoogleSheet(`KuriSmart — Jadwal ${jenjang}`, 'Jadwal Pelajaran', headers, rows);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Sheets
                </button>
              </div>
            </div>

            {lastCreatedSheetUrl && (
              <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between text-xs">
                <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                  Spreadsheet terakhir berhasil dibuat di Google Sheets!
                </span>
                <a
                  href={lastCreatedSheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 underline"
                >
                  Buka Spreadsheet <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Backup, Restore & Arsip Pergantian Tahun Ajaran */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Archive className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Backup, Restore &amp; Arsip Pergantian Tahun Ajaran
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadangan utuh seluruh data kurikulum disimpan di server lokal, penyimpanan peramban, dan file JSON untuk pemulihan cepat jika sistem cloud mengalami kendala. Saat Tahun Ajaran diubah di Pengaturan Sekolah, arsip tahun sebelumnya dibuat otomatis.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 self-start">
            <ShieldCheck className="w-3.5 h-3.5" />
            Aktif: TA {academicYear} ({semester})
          </span>
        </div>

        {/* Action Toolbar */}
        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {canManageBackups ? (
              <form
                onSubmit={handleCreateManualBackup}
                className="flex flex-1 flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={backupLabel}
                  onChange={(e) => setBackupLabel(e.target.value)}
                  placeholder={`Label backup (opsional, mis. Arsip Pra-UAS ${academicYear})`}
                  className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={isBackingUp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
                >
                  <Archive className="w-3.5 h-3.5" />
                  {isBackingUp ? 'Membuat Backup...' : 'Buat Backup Sekarang'}
                </button>
              </form>
            ) : (
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Hanya Superadmin (Wakasek) dan Admin (Staff Kurikulum) yang dapat membuat atau memulihkan snapshot sistem.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadBackupJson()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh File Backup (.json)
              </button>

              {canManageBackups && (
                <>
                  <input
                    ref={restoreFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onRestoreFromJsonFile(f);
                      if (restoreFileRef.current) restoreFileRef.current.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => restoreFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Pulihkan dari File (.json)
                  </button>
                </>
              )}

              {workspaceConnected && (
                <button
                  type="button"
                  onClick={onUploadBackupToDrive}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Simpan Backup ke Drive
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Saved Snapshots Table */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <History className="w-3.5 h-3.5" />
            Daftar Arsip &amp; Snapshot Tersimpan ({backups.length})
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Label Snapshot</th>
                  <th className="py-2 px-3 font-medium">Kategori</th>
                  <th className="py-2 px-3 font-medium">Tahun Ajaran</th>
                  <th className="py-2 px-3 font-medium">Cakupan Data</th>
                  <th className="py-2 px-3 font-medium">Waktu &amp; Pembuat</th>
                  <th className="py-2 pl-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {backups.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Belum ada snapshot backup tersimpan. Klik "Buat Backup Sekarang" atau ubah Tahun Ajaran untuk membuat arsip otomatis.
                    </td>
                  </tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                        {b.label}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {b.reason === 'academic_year_change' ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                            Pergantian Tahun Ajaran
                          </span>
                        ) : b.reason === 'pre_restore' ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
                            Pra-Restore
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-[#0F294A] dark:text-sky-300 text-[11px] font-semibold">
                            Manual
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        {b.academicYear} ({b.semester})
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300">
                        Guru: <strong>{b.stats.teachers}</strong> · Mapel: <strong>{b.stats.subjects}</strong> · Rombel: <strong>{b.stats.classrooms}</strong> · Jadwal: <strong>{b.stats.schedules}</strong> · Nilai: <strong>{b.stats.studentGrades}</strong>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="font-mono">{new Date(b.createdAt).toLocaleString('id-ID')}</div>
                        <div>oleh {b.createdBy}</div>
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onDownloadBackupJson(b.id)}
                            title="Unduh File Backup JSON"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {canManageBackups && (
                            <>
                              <button
                                type="button"
                                disabled={isRestoring}
                                onClick={() => onRestoreBackup(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Pulihkan
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBackup(b)}
                                title="Hapus Snapshot Backup"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
