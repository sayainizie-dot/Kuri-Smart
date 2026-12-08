import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  AlertTriangle,
} from 'lucide-react';
import { UserAccount, UserRole } from '../../types/kurismart';
import {
  downloadAccountsTemplateExcel,
  exportAccountsToExcel,
  parseAccountsExcelFile,
  ParsedAccountImportRow,
} from '../../utils/excelAccounts';

interface AccountManagementModuleProps {
  currentUserId: string;
  accounts: UserAccount[];
  onCreateAccount: (payload: {
    name: string;
    username: string;
    nip: string;
    role: UserRole;
    password: string;
  }) => Promise<void>;
  onImportAccounts: (rows: ParsedAccountImportRow[]) => Promise<void>;
  onUpdateAccount: (
    id: string,
    patch: { role?: UserRole; active?: boolean; password?: string }
  ) => Promise<void>;
  onDeleteAccount: (acc: UserAccount) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  wakasek: 'Wakasek Kurikulum (Super Admin)',
  staff_kurikulum: 'Staff Kurikulum (Admin)',
  kepsek: 'Kepala Sekolah',
  guru: 'Guru (Viewer)',
};

export const AccountManagementModule: React.FC<AccountManagementModuleProps> = ({
  currentUserId,
  accounts,
  onCreateAccount,
  onImportAccounts,
  onUpdateAccount,
  onDeleteAccount,
}) => {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [nip, setNip] = useState('');
  const [role, setRole] = useState<UserRole>('guru');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [importPreview, setImportPreview] = useState<ParsedAccountImportRow[] | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim() || password.length < 6) return;
    setSubmitting(true);
    try {
      await onCreateAccount({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        nip: nip.trim() || '-',
        role,
        password,
      });
      setName('');
      setUsername('');
      setNip('');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseAccountsExcelFile(file);
    setImportFileName(file.name);
    setImportPreview(parsed);
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      await onImportAccounts(validRows);
      setImportPreview(null);
      setImportFileName('');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Excel Actions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Manajemen Akun Pengguna (Khusus Super Admin)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daftarkan akun Guru (Viewer), Kepala Sekolah, Staff Kurikulum (Admin), dan Wakasek Kurikulum (Super Admin) secara manual atau melalui Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => downloadAccountsTemplateExcel()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Template Excel (.xlsx)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Excel / CSV
          </button>

          <button
            type="button"
            onClick={() => exportAccountsToExcel(accounts)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Akun (.xlsx)
          </button>
        </div>
      </div>

      {/* Excel Import Preview Panel */}
      {importPreview && (
        <div className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pratinjau Import Akun dari "{importFileName}"
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {importPreview.filter((r) => r.valid).length} baris valid siap didaftarkan ·{' '}
                {importPreview.filter((r) => !r.valid).length} baris bermasalah akan dilewati.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importing || importPreview.filter((r) => r.valid).length === 0}
                onClick={handleConfirmImport}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {importing ? 'Mengimpor...' : 'Konfirmasi & Daftarkan Akun'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Nama Lengkap</th>
                  <th className="py-2 px-3 font-medium">Username / Email</th>
                  <th className="py-2 px-3 font-medium">NIP</th>
                  <th className="py-2 px-3 font-medium">Role</th>
                  <th className="py-2 pl-3 font-medium">Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {importPreview.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">
                      {row.name || '-'}
                    </td>
                    <td className="py-2 px-3 font-mono">{row.username || '-'}</td>
                    <td className="py-2 px-3 font-mono">{row.nip}</td>
                    <td className="py-2 px-3">{ROLE_LABELS[row.role]}</td>
                    <td className="py-2 pl-3">
                      {row.valid ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" /> {row.error}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Register Account Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Daftarkan Akun Baru
        </h3>
        <form
          onSubmit={handleSubmitCreate}
          className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
        >
          <input
            type="text"
            placeholder="Nama lengkap & gelar..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            required
          />
          <input
            type="text"
            placeholder="Username / Email sekolah..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            required
          />
          <input
            type="text"
            placeholder="NIP (opsional)"
            value={nip}
            onChange={(e) => setNip(e.target.value)}
            className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="guru">Guru (Viewer)</option>
            <option value="kepsek">Kepala Sekolah</option>
            <option value="staff_kurikulum">Staff Kurikulum (Admin)</option>
            <option value="wakasek">Wakasek Kurikulum (Super Admin)</option>
          </select>
          <input
            type="password"
            placeholder="Kata sandi (min 6 char)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {submitting ? 'Menyimpan...' : 'Daftarkan Akun'}
          </button>
        </form>

        {/* Accounts Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Nama Pengguna</th>
                <th className="py-2.5 px-3 font-medium">Username / Email</th>
                <th className="py-2.5 px-3 font-medium">NIP</th>
                <th className="py-2.5 px-3 font-medium">Peran Akses</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.map((acc) => {
                const isSelf = acc.id === currentUserId;
                return (
                  <tr key={acc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-white">
                      {acc.name} {isSelf && <span className="text-emerald-600">(Anda)</span>}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {acc.username}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-500">
                      {acc.nip}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={acc.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          onUpdateAccount(acc.id, { role: e.target.value as UserRole })
                        }
                        className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-60"
                      >
                        <option value="guru">Guru (Viewer)</option>
                        <option value="kepsek">Kepala Sekolah</option>
                        <option value="staff_kurikulum">Staff Kurikulum (Admin)</option>
                        <option value="wakasek">Wakasek Kurikulum (Super Admin)</option>
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => onUpdateAccount(acc.id, { active: !acc.active })}
                        className={`inline-flex items-center gap-1 font-semibold disabled:opacity-60 ${
                          acc.active
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {acc.active ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" /> Aktif
                          </>
                        ) : (
                          <>
                            <UserX className="w-3.5 h-3.5" /> Nonaktif
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3 pl-3 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(acc);
                          setResetPassValue('');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Atur ulang kata sandi"
                      >
                        <KeyRound className="w-3 h-3" />
                        Reset Sandi
                      </button>
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => onDeleteAccount(acc)}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Hapus akun"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-xl">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Atur Ulang Kata Sandi — {resetTarget.name}
            </h4>
            <input
              type="password"
              placeholder="Kata sandi baru (minimal 6 karakter)"
              value={resetPassValue}
              onChange={(e) => setResetPassValue(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetPassValue.length < 6}
                onClick={async () => {
                  await onUpdateAccount(resetTarget.id, { password: resetPassValue });
                  setResetTarget(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F294A] text-white hover:bg-[#173B69] disabled:opacity-50"
              >
                Simpan Sandi Baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
