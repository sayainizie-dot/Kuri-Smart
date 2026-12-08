import React, { useState } from 'react';
import {
  CalendarCheck2,
  CalendarPlus,
  Calculator,
  CheckCircle2,
  Clock3,
  Edit3,
  ExternalLink,
  FileText,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  Jenjang,
  KaldikCategory,
  KaldikEvent,
  KspDocument,
  PmeMonthEntry,
  UserRole,
} from '../../types/kurismart';

interface KaldikKspModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  events: KaldikEvent[];
  pmeEntries: PmeMonthEntry[];
  kspDocs: KspDocument[];
  onAddEvent: (ev: Omit<KaldikEvent, 'id'>) => void;
  onUpdateEvent: (id: string, patch: Partial<KaldikEvent>) => void;
  onDeleteEvent: (id: string) => void;
  onInitPmeTemplate: (semester: 'Ganjil' | 'Genap') => void;
  onAddPmeEntry: (entry: Omit<PmeMonthEntry, 'id'>) => void;
  onUpdatePmeEntry: (id: string, patch: Partial<PmeMonthEntry>) => void;
  onDeletePmeEntry: (id: string) => void;
  onAddKspDoc: (doc: Omit<KspDocument, 'id'>) => void;
  onUpdateKspDoc: (id: string, patch: Partial<KspDocument>) => void;
  onDeleteKspDoc: (docItem: KspDocument) => void;
  onUpdateKspStatus: (id: string, status: KspDocument['status']) => void;
  onUploadKspToDrive: (docItem: KspDocument) => Promise<void>;
  workspaceConnected: boolean;
}

const CATEGORY_STYLE: Record<
  KaldikCategory,
  { accent: string; bar: string; bg: string; label: string }
> = {
  Efektif: {
    accent: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-600 dark:bg-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
    label: 'KBM Efektif',
  },
  Ujian: {
    accent: 'text-[#0F294A] dark:text-sky-300',
    bar: 'bg-[#0F294A] dark:bg-sky-500',
    bg: 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900',
    label: 'Ujian (ATS/AAS)',
  },
  Kokurikuler: {
    accent: 'text-indigo-700 dark:text-indigo-300',
    bar: 'bg-indigo-600 dark:bg-indigo-500',
    bg: 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900',
    label: 'Kokurikuler',
  },
  Libur: {
    accent: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-600 dark:bg-rose-500',
    bg: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900',
    label: 'Hari Libur',
  },
  Rapat: {
    accent: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500 dark:bg-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
    label: 'Rapat Guru',
  },
};

export const KaldikKspModule: React.FC<KaldikKspModuleProps> = ({
  jenjang,
  role,
  events,
  pmeEntries,
  kspDocs,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onInitPmeTemplate,
  onAddPmeEntry,
  onUpdatePmeEntry,
  onDeletePmeEntry,
  onAddKspDoc,
  onUpdateKspDoc,
  onDeleteKspDoc,
  onUpdateKspStatus,
  onUploadKspToDrive,
  workspaceConnected,
}) => {
  const [semesterFilter, setSemesterFilter] = useState<'Semua' | 'Ganjil' | 'Genap'>('Semua');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | KaldikCategory>('Semua');

  // PME Manual Row Add Form
  const [pmeMonthName, setPmeMonthName] = useState('');
  const [pmeSem, setPmeSem] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [pmeTotalWeeks, setPmeTotalWeeks] = useState(4);
  const [pmeNonEffWeeks, setPmeNonEffWeeks] = useState(1);
  const [pmeJpPerWeek, setPmeJpPerWeek] = useState(jenjang === 'SD' ? 36 : jenjang === 'SMP' ? 40 : 42);
  const [pmeNote, setPmeNote] = useState('');

  // Kaldik Event Form
  const [title, setTitle] = useState('');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [month, setMonth] = useState('Oktober 2026');
  const [startDate, setStartDate] = useState('2026-10-12');
  const [endDate, setEndDate] = useState('2026-10-16');
  const [category, setCategory] = useState<KaldikCategory>('Efektif');
  const [daysCount, setDaysCount] = useState(5);

  // KSP Form (Add / Edit)
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCat, setDocCat] = useState<KspDocument['category']>('Bab III - Struktur Kurikulum');
  const [docVer, setDocVer] = useState('v2.2 (2026/2027)');
  const [docStatus, setDocStatus] = useState<KspDocument['status']>('Menunggu Pengesahan');
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const canEdit = role === 'wakasek' || role === 'staff_kurikulum';
  const canApprove = role === 'wakasek' || role === 'staff_kurikulum' || role === 'kepsek';

  const filteredEvents = events.filter(
    (e) =>
      (semesterFilter === 'Semua' || e.semester === semesterFilter) &&
      (categoryFilter === 'Semua' || e.category === categoryFilter)
  );

  const filteredPme = [...pmeEntries]
    .filter((p) => semesterFilter === 'Semua' || p.semester === semesterFilter)
    .sort((a, b) => {
      if (a.semester !== b.semester) return a.semester === 'Ganjil' ? -1 : 1;
      return a.monthOrder - b.monthOrder;
    });

  // Automatic Effective Week Calculator per Semester (prioritizes Curriculum PME inputs; falls back to Kaldik events)
  const calcStats = (semFilter: 'Semua' | 'Ganjil' | 'Genap') => {
    const semPme = pmeEntries.filter((p) => semFilter === 'Semua' || p.semester === semFilter);
    const semEvents = events.filter((e) => semFilter === 'Semua' || e.semester === semFilter);
    const targetStandardWeeks = semFilter === 'Semua' ? 36 : 18;

    if (semPme.length > 0) {
      const totalWeeks = semPme.reduce((acc, p) => acc + Math.max(0, p.totalWeeks), 0);
      const nonEffectiveWeeks = semPme.reduce(
        (acc, p) => acc + Math.min(Math.max(0, p.nonEffectiveWeeks), Math.max(0, p.totalWeeks)),
        0
      );
      const effectiveWeeks = Math.max(0, totalWeeks - nonEffectiveWeeks);
      const totalEffectiveJp = semPme.reduce((acc, p) => {
        const eff = Math.max(0, p.totalWeeks - Math.min(p.nonEffectiveWeeks, p.totalWeeks));
        return acc + eff * Math.max(0, p.jpPerWeek);
      }, 0);
      const effectiveDays = effectiveWeeks * 5;
      const ratioPct = totalWeeks > 0 ? Math.round((effectiveWeeks / totalWeeks) * 100) : 0;
      const examDays = semEvents
        .filter((e) => e.category === 'Ujian')
        .reduce((acc, e) => acc + e.daysCount, 0);

      return {
        source: 'pme' as const,
        totalWeeks,
        nonEffectiveWeeks,
        effectiveWeeks,
        effectiveDays,
        totalEffectiveJp,
        ratioPct,
        targetStandardWeeks,
        examDays,
      };
    }

    const effectiveDaysRaw = semEvents
      .filter((e) => e.category === 'Efektif')
      .reduce((acc, e) => acc + e.daysCount, 0);
    const examDays = semEvents
      .filter((e) => e.category === 'Ujian')
      .reduce((acc, e) => acc + e.daysCount, 0);
    const nonEffectiveDays = semEvents
      .filter((e) => e.category !== 'Efektif')
      .reduce((acc, e) => acc + e.daysCount, 0);

    const totalWeeks = Math.round((effectiveDaysRaw + nonEffectiveDays) / 5);
    const nonEffectiveWeeks = Math.round(nonEffectiveDays / 5);
    const effectiveWeeks = Math.max(totalWeeks - nonEffectiveWeeks, 0);
    const defaultJp = jenjang === 'SD' ? 36 : jenjang === 'SMP' ? 40 : 42;
    const ratioPct = totalWeeks > 0 ? Math.round((effectiveWeeks / totalWeeks) * 100) : 0;

    return {
      source: 'kaldik' as const,
      totalWeeks,
      nonEffectiveWeeks,
      effectiveWeeks,
      effectiveDays: effectiveDaysRaw,
      totalEffectiveJp: effectiveWeeks * defaultJp,
      ratioPct,
      targetStandardWeeks,
      examDays,
    };
  };

  const activeCalc = calcStats(semesterFilter);
  const pmeCompliant = activeCalc.effectiveWeeks >= activeCalc.targetStandardWeeks;
  const pmeGap = activeCalc.effectiveWeeks - activeCalc.targetStandardWeeks;

  const handleAddPmeRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pmeMonthName.trim()) return;
    const sameSemCount = pmeEntries.filter((p) => p.semester === pmeSem).length;
    onAddPmeEntry({
      jenjang,
      semester: pmeSem,
      monthName: pmeMonthName.trim(),
      monthOrder: sameSemCount + 1,
      totalWeeks: Math.max(1, Number(pmeTotalWeeks) || 4),
      nonEffectiveWeeks: Math.max(0, Number(pmeNonEffWeeks) || 0),
      jpPerWeek: Math.max(1, Number(pmeJpPerWeek) || 36),
      note: pmeNote.trim() || '-',
    });
    setPmeMonthName('');
    setPmeNote('');
  };

  // Overall Execution Progress Stats
  const normalizedEvents = filteredEvents.map((e) => {
    const pct =
      typeof e.progressPct === 'number'
        ? e.progressPct
        : e.executionStatus === 'Selesai'
        ? 100
        : e.executionStatus === 'Berlangsung'
        ? 50
        : 0;
    const status =
      e.executionStatus || (pct >= 100 ? 'Selesai' : pct > 0 ? 'Berlangsung' : 'Direncanakan');
    return { ...e, pct, status };
  });

  const avgProgress =
    normalizedEvents.length > 0
      ? Math.round(
          normalizedEvents.reduce((sum, ev) => sum + ev.pct, 0) / normalizedEvents.length
        )
      : 0;
  const completedCount = normalizedEvents.filter((e) => e.pct >= 100).length;
  const ongoingCount = normalizedEvents.filter((e) => e.pct > 0 && e.pct < 100).length;
  const plannedCount = normalizedEvents.filter((e) => e.pct === 0).length;

  const categoryBreakdown: Array<{ cat: KaldikCategory; pct: number; count: number }> = (
    ['Efektif', 'Ujian', 'Kokurikuler', 'Libur', 'Rapat'] as KaldikCategory[]
  ).map((cat) => {
    const group = normalizedEvents.filter((e) => e.category === cat);
    const pct =
      group.length > 0
        ? Math.round(group.reduce((s, item) => s + item.pct, 0) / group.length)
        : 0;
    return { cat, pct, count: group.length };
  });

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      jenjang,
      semester,
      month,
      title: title.trim(),
      startDate,
      endDate,
      category,
      daysCount: Math.max(1, Number(daysCount) || 1),
      progressPct: 0,
      executionStatus: 'Direncanakan',
    });
    setTitle('');
  };

  const resetKspForm = () => {
    setEditingDocId(null);
    setDocTitle('');
    setDocCat('Bab III - Struktur Kurikulum');
    setDocVer('v2.2 (2026/2027)');
    setDocStatus(role === 'wakasek' ? 'Menunggu Pengesahan' : 'Draft');
  };

  const handleStartEditDoc = (docItem: KspDocument) => {
    setEditingDocId(docItem.id);
    setDocTitle(docItem.title);
    setDocCat(docItem.category);
    setDocVer(docItem.version);
    setDocStatus(docItem.status);
  };

  const handleSaveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    if (editingDocId) {
      onUpdateKspDoc(editingDocId, {
        title: docTitle.trim(),
        category: docCat,
        version: docVer.trim() || 'v1.0',
        status: docStatus,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
      resetKspForm();
    } else {
      onAddKspDoc({
        jenjang,
        title: docTitle.trim(),
        category: docCat,
        version: docVer.trim() || 'v1.0',
        updatedAt: new Date().toISOString().slice(0, 10),
        uploadedBy: role === 'wakasek' ? 'Wakasek Kurikulum' : 'Staff Kurikulum',
        status: role === 'wakasek' ? 'Menunggu Pengesahan' : 'Draft',
      });
      resetKspForm();
    }
  };

  const handleDriveUpload = async (docItem: KspDocument) => {
    setUploadingId(docItem.id);
    try {
      await onUploadKspToDrive(docItem);
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Kalkulator & Analisis Otomatis Minggu Efektif Belajar (PME) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#0F294A] dark:text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Kalkulator Otomatis Minggu Efektif Belajar / PME ({jenjang})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kurikulum menginput data Perhitungan Minggu Efektif (PME) per bulan untuk diolah dan dianalisis kecukupan JP &amp; pekan efektif secara otomatis.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
            {(['Semua', 'Ganjil', 'Genap'] as const).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setSemesterFilter(sem)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  semesterFilter === sem
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {sem === 'Semua' ? 'Semua Semester' : `Semester ${sem}`}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Minggu Kalender
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {activeCalc.totalWeeks} Minggu
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Minggu Tidak Efektif
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
              {activeCalc.nonEffectiveWeeks} Minggu
            </div>
          </div>
          <div className="p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
            <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              Minggu Efektif Belajar
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
              {activeCalc.effectiveWeeks} Minggu
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Proyeksi Jam Efektif
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#0F294A] dark:text-sky-400 mt-1">
              {activeCalc.totalEffectiveJp} JP
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Rasio Efektivitas KBM
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {activeCalc.ratioPct}%
            </div>
          </div>
        </div>

        {/* Automatic PME Analysis Result Card */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0F294A] dark:text-sky-400" />
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Hasil Analisis Otomatis PME ({semesterFilter === 'Semua' ? 'Tahun Ajaran' : `Semester ${semesterFilter}`})
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                {activeCalc.source === 'pme'
                  ? 'Sumber: Tabel Input PME Kurikulum'
                  : 'Sumber: Agenda Kaldik'}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                activeCalc.totalWeeks === 0
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  : pmeCompliant
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
              }`}
            >
              {activeCalc.totalWeeks === 0
                ? 'Menunggu Input PME'
                : pmeCompliant
                ? `Memenuhi Standar (≥ ${activeCalc.targetStandardWeeks} ME)`
                : `Di Bawah Target (< ${activeCalc.targetStandardWeeks} ME)`}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex">
            <div
              className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all"
              style={{ width: `${activeCalc.ratioPct}%` }}
              title={`Minggu Efektif: ${activeCalc.ratioPct}%`}
            />
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${Math.max(0, 100 - activeCalc.ratioPct)}%` }}
              title={`Minggu Tidak Efektif: ${Math.max(0, 100 - activeCalc.ratioPct)}%`}
            />
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {activeCalc.totalWeeks === 0
              ? 'Belum ada rincian bulan PME yang diinput. Gunakan tombol "Muat Template 6 Bulan" atau tambah baris bulan di bawah untuk menganalisis distribusi minggu efektif dan total JP semester.'
              : pmeCompliant
              ? `Efektivitas KBM sebesar ${activeCalc.ratioPct}% (${activeCalc.effectiveWeeks} dari ${activeCalc.totalWeeks} minggu kalender, estimasi ${activeCalc.effectiveDays} hari efektif / ${activeCalc.totalEffectiveJp} JP). Kelebihan ${pmeGap} minggu terhadap standar minimal ${activeCalc.targetStandardWeeks} minggu dapat dialokasikan untuk penguatan projek kokurikuler, pengayaan, atau cadangan asesmen.`
              : `Efektivitas KBM sebesar ${activeCalc.ratioPct}% (${activeCalc.effectiveWeeks} dari ${activeCalc.totalWeeks} minggu kalender) masih kurang ${Math.abs(pmeGap)} minggu dari standar minimal ${activeCalc.targetStandardWeeks} minggu. Kurikulum disarankan memadatkan agenda non-KBM atau mengoptimalkan jam kokurikuler agar capaian ${activeCalc.totalEffectiveJp} JP tidak terganggu.`}
          </p>
        </div>

        {/* Interactive PME Input Table */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Input Data PME per Bulan oleh Kurikulum
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ubah langsung angka Minggu Kalender, Minggu Tidak Efektif, JP/Minggu, atau Keterangan pada setiap bulan.
              </p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onInitPmeTemplate('Ganjil')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Muat Template Ganjil (Jul–Des)
                </button>
                <button
                  type="button"
                  onClick={() => onInitPmeTemplate('Genap')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Muat Template Genap (Jan–Jun)
                </button>
              </div>
            )}
          </div>

          {canEdit && (
            <form
              onSubmit={handleAddPmeRow}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={pmeSem}
                onChange={(e) => setPmeSem(e.target.value as 'Ganjil' | 'Genap')}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
              <input
                type="text"
                value={pmeMonthName}
                onChange={(e) => setPmeMonthName(e.target.value)}
                placeholder="Nama Bulan (mis. Juli 2026)"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                required
              />
              <input
                type="number"
                min={1}
                max={6}
                value={pmeTotalWeeks}
                onChange={(e) => setPmeTotalWeeks(Number(e.target.value))}
                placeholder="Jml Minggu"
                title="Jumlah Minggu Kalender"
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="number"
                min={0}
                max={6}
                value={pmeNonEffWeeks}
                onChange={(e) => setPmeNonEffWeeks(Number(e.target.value))}
                placeholder="Tdk Efektif"
                title="Minggu Tidak Efektif"
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="number"
                min={1}
                max={60}
                value={pmeJpPerWeek}
                onChange={(e) => setPmeJpPerWeek(Number(e.target.value))}
                placeholder="JP/Minggu"
                title="Target JP per Minggu"
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={pmeNote}
                onChange={(e) => setPmeNote(e.target.value)}
                placeholder="Keterangan (Libur/ATS/AAS)"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah PME
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Semester</th>
                  <th className="py-2 px-3 font-medium">Bulan</th>
                  <th className="py-2 px-3 font-medium text-right">Minggu Kalender</th>
                  <th className="py-2 px-3 font-medium text-right">Tdk Efektif</th>
                  <th className="py-2 px-3 font-medium text-right">Minggu Efektif</th>
                  <th className="py-2 px-3 font-medium text-right">JP / Minggu</th>
                  <th className="py-2 px-3 font-medium text-right">Total JP</th>
                  <th className="py-2 px-3 font-medium">Keterangan</th>
                  {canEdit && <th className="py-2 pl-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPme.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 9 : 8} className="py-5 text-center text-slate-500">
                      Belum ada baris PME diinput. Klik "Muat Template Ganjil/Genap" atau tambah manual di atas.
                    </td>
                  </tr>
                ) : (
                  filteredPme.map((row) => {
                    const eff = Math.max(0, row.totalWeeks - Math.min(row.nonEffectiveWeeks, row.totalWeeks));
                    const totalJp = eff * row.jpPerWeek;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 pr-3 font-medium text-slate-700 dark:text-slate-300">
                          {row.semester}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                          {row.monthName}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {canEdit ? (
                            <input
                              type="number"
                              min={1}
                              max={6}
                              value={row.totalWeeks}
                              onChange={(e) =>
                                onUpdatePmeEntry(row.id, {
                                  totalWeeks: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-14 px-1.5 py-1 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          ) : (
                            <span className="font-mono">{row.totalWeeks}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {canEdit ? (
                            <input
                              type="number"
                              min={0}
                              max={row.totalWeeks}
                              value={row.nonEffectiveWeeks}
                              onChange={(e) =>
                                onUpdatePmeEntry(row.id, {
                                  nonEffectiveWeeks: Math.min(
                                    row.totalWeeks,
                                    Math.max(0, Number(e.target.value) || 0)
                                  ),
                                })
                              }
                              className="w-14 px-1.5 py-1 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          ) : (
                            <span className="font-mono text-amber-600">{row.nonEffectiveWeeks}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {eff}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {canEdit ? (
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={row.jpPerWeek}
                              onChange={(e) =>
                                onUpdatePmeEntry(row.id, {
                                  jpPerWeek: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-14 px-1.5 py-1 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          ) : (
                            <span className="font-mono">{row.jpPerWeek}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-[#0F294A] dark:text-sky-400">
                          {totalJp} JP
                        </td>
                        <td className="py-2 px-3">
                          {canEdit ? (
                            <input
                              type="text"
                              value={row.note}
                              onChange={(e) => onUpdatePmeEntry(row.id, { note: e.target.value })}
                              className="w-full min-w-[140px] px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          ) : (
                            <span className="text-slate-600 dark:text-slate-300">{row.note}</span>
                          )}
                        </td>
                        {canEdit && (
                          <td className="py-2 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeletePmeEntry(row.id)}
                              title="Hapus baris PME"
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Kalender Akademik Interaktif + Progres Pelaksanaan */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        {/* Highlight Banner Progres Pelaksanaan Kaldik */}
        <div className="rounded-xl bg-[#0F294A] text-white p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <CalendarCheck2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-base font-bold tracking-tight">
                  Kalender Akademik Interaktif (Kaldik {jenjang})
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Pemantauan realisasi agenda akademik, minggu efektif, ujian, dan kokurikuler sepanjang tahun ajaran.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <div className="text-[11px] text-slate-300">Progres Pelaksanaan Total</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                  {avgProgress}%
                </div>
              </div>
              <div className="h-10 w-px bg-white/15 hidden sm:block" />
              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="px-2.5 py-1.5 rounded-lg bg-white/10">
                  <div className="font-mono font-bold text-emerald-300 tabular-nums">
                    {completedCount}
                  </div>
                  <div className="text-[10px] text-slate-300">Selesai</div>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white/10">
                  <div className="font-mono font-bold text-sky-300 tabular-nums">
                    {ongoingCount}
                  </div>
                  <div className="text-[10px] text-slate-300">Berlangsung</div>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white/10">
                  <div className="font-mono font-bold text-slate-200 tabular-nums">
                    {plannedCount}
                  </div>
                  <div className="text-[10px] text-slate-300">Terjadwal</div>
                </div>
              </div>
            </div>
          </div>

          {/* Overall Progress Track */}
          <div className="space-y-1.5">
            <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${avgProgress}%` }}
              />
            </div>
          </div>

          {/* Category Progress Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
            {categoryBreakdown.map((item) => (
              <button
                key={item.cat}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === item.cat ? 'Semua' : item.cat))
                }
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  categoryFilter === item.cat
                    ? 'bg-white/20 border-emerald-400'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-white">
                    {CATEGORY_STYLE[item.cat].label}
                  </span>
                  <span className="font-mono text-emerald-300 tabular-nums">{item.pct}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-emerald-400 rounded-full"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-300 mt-1">{item.count} agenda</div>
              </button>
            ))}
          </div>
        </div>

        {canEdit && (
          <form
            onSubmit={handleAddEvent}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
          >
            <input
              type="text"
              placeholder="Nama kegiatan / agenda kaldik..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              required
            />
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value as 'Ganjil' | 'Genap')}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="Ganjil">Semester Ganjil</option>
              <option value="Genap">Semester Genap</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as KaldikCategory)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="Efektif">Efektif Belajar</option>
              <option value="Ujian">Ujian (ATS/AAS)</option>
              <option value="Kokurikuler">Kokurikuler / Projek</option>
              <option value="Libur">Libur Nasional / Semester</option>
              <option value="Rapat">Rapat Dewan Guru</option>
            </select>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={30}
                value={daysCount}
                onChange={(e) => setDaysCount(Number(e.target.value))}
                className="w-20 px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                title="Jumlah Hari"
              />
              <span className="text-xs text-slate-500">Hari</span>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Tambah Agenda
            </button>
            <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                placeholder="Bulan (mis. Oktober 2026)"
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          </form>
        )}

        {/* Agenda Cards + Progress Tracking */}
        <div className="space-y-2.5">
          {normalizedEvents.map((ev) => {
            const catStyle = CATEGORY_STYLE[ev.category];
            return (
              <div
                key={ev.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${catStyle.bg} ${catStyle.accent}`}
                    >
                      {ev.category}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Semester {ev.semester} · {ev.month}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {ev.startDate} s.d. {ev.endDate} ({ev.daysCount} hari)
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {ev.title}
                  </div>
                </div>

                {/* Progress Bar & Status Controls */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
                  <div className="w-44 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          ev.pct >= 100
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : ev.pct > 0
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {ev.pct >= 100 ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock3 className="w-3 h-3" />
                        )}
                        {ev.status}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200">
                        {ev.pct}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          ev.pct >= 100 ? 'bg-emerald-600 dark:bg-emerald-500' : catStyle.bar
                        }`}
                        style={{ width: `${ev.pct}%` }}
                      />
                    </div>
                    {canEdit && (
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        value={ev.pct}
                        onChange={(e) => {
                          const nextPct = Number(e.target.value);
                          onUpdateEvent(ev.id, {
                            progressPct: nextPct,
                            executionStatus:
                              nextPct >= 100
                                ? 'Selesai'
                                : nextPct > 0
                                ? 'Berlangsung'
                                : 'Direncanakan',
                          });
                        }}
                        className="w-full accent-emerald-600 cursor-pointer h-1.5"
                        aria-label={`Ubah progres ${ev.title}`}
                      />
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      {ev.pct < 100 && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEvent(ev.id, {
                              progressPct: 100,
                              executionStatus: 'Selesai',
                            })
                          }
                          className="px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
                          title="Tandai selesai 100%"
                        >
                          Selesai
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Hapus agenda"
                        aria-label={`Hapus ${ev.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Repositori Dokumen KSP */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#0F294A] dark:text-sky-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Repositori Kurikulum Satuan Pendidikan (KSP — {jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Penyimpanan dokumen KSP resmi dengan pengesahan Kepala Sekolah, ubah/hapus dokumen, dan arsip Google Drive.
              </p>
            </div>
          </div>
          {!workspaceConnected && (
            <span className="text-xs text-amber-600 dark:text-amber-400">
              Hubungkan Google Drive di menu Integrasi Cloud untuk unggah langsung
            </span>
          )}
        </div>

        {canEdit && (
          <form
            onSubmit={handleSaveDoc}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
          >
            <input
              type="text"
              placeholder="Judul dokumen KSP..."
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              required
            />
            <select
              value={docCat}
              onChange={(e) => setDocCat(e.target.value as KspDocument['category'])}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="Bab I - Karakteristik">Bab I - Karakteristik</option>
              <option value="Bab II - Visi Misi">Bab II - Visi Misi</option>
              <option value="Bab III - Struktur Kurikulum">Bab III - Struktur Kurikulum</option>
              <option value="Bab IV - Perencanaan">Bab IV - Perencanaan</option>
              <option value="Lampiran SK">Lampiran SK</option>
            </select>
            <input
              type="text"
              value={docVer}
              onChange={(e) => setDocVer(e.target.value)}
              placeholder="Versi"
              className="px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
            {editingDocId ? (
              <select
                value={docStatus}
                onChange={(e) => setDocStatus(e.target.value as KspDocument['status'])}
                className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="Draft">Draft</option>
                <option value="Menunggu Pengesahan">Menunggu Pengesahan</option>
                <option value="Disahkan">Disahkan</option>
              </select>
            ) : (
              <div className="hidden md:block" />
            )}
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {editingDocId ? 'Simpan Perubahan' : 'Simpan KSP'}
              </button>
              {editingDocId && (
                <button
                  type="button"
                  onClick={resetKspForm}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Batal edit dokumen"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {kspDocs.map((docItem) => (
            <div
              key={docItem.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {docItem.title}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{docItem.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{docItem.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Diperbarui {docItem.updatedAt} oleh {docItem.uploadedBy}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    docItem.status === 'Disahkan'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : docItem.status === 'Menunggu Pengesahan'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {docItem.status}
                </span>

                {canApprove && docItem.status !== 'Disahkan' && (
                  <button
                    type="button"
                    onClick={() => onUpdateKspStatus(docItem.id, 'Disahkan')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sahkan
                  </button>
                )}

                {docItem.driveUrl ? (
                  <a
                    href={docItem.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Drive
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingId === docItem.id}
                    onClick={() => handleDriveUpload(docItem)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    {uploadingId === docItem.id ? 'Mengunggah...' : 'Arsip ke Drive'}
                  </button>
                )}

                {canEdit && (
                  <div className="flex items-center gap-1 pl-1 border-l border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => handleStartEditDoc(docItem)}
                      className="p-1.5 rounded-md text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Ubah dokumen KSP"
                      aria-label={`Ubah ${docItem.title}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteKspDoc(docItem)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Hapus dokumen KSP"
                      aria-label={`Hapus ${docItem.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
