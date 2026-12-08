import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  ClassRoomMaster,
  DayOfWeek,
  Jenjang,
  ScheduleSlot,
  SubjectMaster,
  SubstituteAssignment,
  TeacherAllocation,
  UserRole,
} from '../../types/kurismart';
import { JENJANG_META } from '../../constants/curriculumMeta';
import { exportToCsv } from '../../utils/csvExport';

interface TimetablingModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  authToken: string | null;
  teachers: TeacherAllocation[];
  subjects: SubjectMaster[];
  classrooms: ClassRoomMaster[];
  schedules: ScheduleSlot[];
  substitutes: SubstituteAssignment[];
  onAddTeacherAllocation: (t: Omit<TeacherAllocation, 'id'>) => void;
  onUpdateTeacherHours: (id: string, teachingHours: number, additionalHours: number) => void;
  onAddScheduleSlot: (slot: Omit<ScheduleSlot, 'id'>) => void;
  onApplyAiSchedule: (slots: Omit<ScheduleSlot, 'id'>[], replaceExisting: boolean) => void;
  onDeleteScheduleSlot: (id: string) => void;
  onAssignSubstitute: (
    subId: string,
    substituteTeacherId: string,
    substituteTeacherName: string,
    notes: string
  ) => void;
  onCreateSubstituteRequest: (req: Omit<SubstituteAssignment, 'id'>) => void;
  onExportGoogleSheet: (
    title: string,
    tabName: string,
    headers: string[],
    rows: (string | number)[][]
  ) => void;
}

const DAYS: DayOfWeek[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const PERIOD_TIMES: Record<number, string> = {
  1: '07:30 - 08:15',
  2: '08:15 - 09:00',
  3: '09:15 - 10:00',
  4: '10:00 - 10:45',
  5: '10:45 - 11:30',
  6: '12:30 - 13:15',
};

export const TimetablingModule: React.FC<TimetablingModuleProps> = ({
  jenjang,
  role,
  authToken,
  teachers,
  subjects,
  classrooms,
  schedules,
  substitutes,
  onAddTeacherAllocation,
  onUpdateTeacherHours,
  onAddScheduleSlot,
  onApplyAiSchedule,
  onDeleteScheduleSlot,
  onAssignSubstitute,
  onCreateSubstituteRequest,
  onExportGoogleSheet,
}) => {
  const [activeTab, setActiveTab] = useState<'jtm' | 'jadwal' | 'pengganti'>('jtm');
  const [filterClass, setFilterClass] = useState<string>('Semua');

  // AI Auto-Schedule States
  const [aiPrefs, setAiPrefs] = useState('');
  const [aiReplaceMode, setAiReplaceMode] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPreview, setAiPreview] = useState<{
    slots: Omit<ScheduleSlot, 'id'>[];
    summary: string;
  } | null>(null);

  const meta = JENJANG_META[jenjang];
  const classOptions =
    classrooms.length > 0 ? classrooms.map((c) => c.name) : meta.classes;
  const canEdit = role === 'wakasek' || role === 'staff_kurikulum';
  const subjectNames =
    subjects.length > 0
      ? subjects.map((s) => s.name)
      : [...meta.subjects, ...meta.electiveSubjects];
  const electiveSet = new Set(
    subjects
      .filter((s) => s.category === 'Mapel Pilihan Fase F')
      .map((s) => s.name)
      .concat(meta.electiveSubjects)
  );

  // Form states for JTM
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newNip, setNewNip] = useState('');
  const [newSubject, setNewSubject] = useState(subjectNames[0] || '');
  const [newRombel, setNewRombel] = useState(classOptions[0] || '');
  const [newJp, setNewJp] = useState(24);
  const [newDuty, setNewDuty] = useState('Wali Kelas');
  const [newDutyJp, setNewDutyJp] = useState(2);

  // Form states for Schedule Slot
  const [slotDay, setSlotDay] = useState<DayOfWeek>('Senin');
  const [slotPeriod, setSlotPeriod] = useState<number>(1);
  const [slotClass, setSlotClass] = useState<string>(classOptions[0] || '');
  const [slotSubject, setSlotSubject] = useState<string>(subjectNames[0] || '');
  const [slotTeacherId, setSlotTeacherId] = useState<string>(teachers[0]?.id || '');
  const [slotRoom, setSlotRoom] = useState<string>('R. Utama');

  // Form states for Substitute assignment
  const [selectedSubTeacher, setSelectedSubTeacher] = useState<Record<string, string>>({});
  const [newAbsTeacherId, setNewAbsTeacherId] = useState<string>(teachers[0]?.id || '');
  const [newAbsReason, setNewAbsReason] = useState<'Izin' | 'Sakit' | 'Dinas Luar'>('Izin');
  const [newAbsClass, setNewAbsClass] = useState<string>(classOptions[0] || '');
  const [newAbsDay, setNewAbsDay] = useState<DayOfWeek>('Senin');
  const [newAbsPeriod, setNewAbsPeriod] = useState<number>(2);
  const [newAbsNotes, setNewAbsNotes] = useState('');

  useEffect(() => {
    setFilterClass('Semua');
    setNewRombel(classOptions[0] || '');
    setSlotClass(classOptions[0] || '');
    setNewAbsClass(classOptions[0] || '');
    setNewSubject(subjectNames[0] || '');
    setSlotSubject(subjectNames[0] || '');
    setSlotTeacherId(teachers[0]?.id || '');
    setNewAbsTeacherId(teachers[0]?.id || '');
    setAiPreview(null);
    setAiError('');
  }, [jenjang]);

  const handleGenerateAiSchedule = async () => {
    setAiError('');
    setAiPreview(null);
    if (!authToken) {
      setAiError(
        'Silakan masuk menggunakan akun Admin / Superadmin (email & kata sandi) untuk menjalankan penyusunan jadwal AI.'
      );
      return;
    }
    setAiLoading(true);
    try {
      const targetClasses =
        filterClass === 'Semua' ? classOptions : [filterClass];
      const res = await fetch('/api/ai/generate-schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          jenjang,
          classes: targetClasses,
          teachers: teachers.map((t) => ({
            id: t.id,
            name: t.name,
            subjects: t.subjects,
            rombelList: t.rombelList,
            teachingHours: t.teachingHours,
          })),
          subjects: subjects.map((s) => ({
            name: s.name,
            jpPerWeek: s.jpPerWeek,
            category: s.category,
          })),
          preferences: aiPrefs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(
          typeof data?.error === 'string' && data.error
            ? data.error
            : 'Gagal menyusun jadwal otomatis AI.'
        );
        return;
      }
      setAiPreview({
        slots: Array.isArray(data?.slots) ? data.slots : [],
        summary: typeof data?.summary === 'string' ? data.summary : '',
      });
    } catch {
      setAiError('Tidak dapat terhubung ke layanan penyusunan jadwal AI.');
    } finally {
      setAiLoading(false);
    }
  };

  // Conflict detection: same (day, period, teacherId) across >1 slot
  const conflictMap = new Map<string, ScheduleSlot[]>();
  schedules.forEach((slot) => {
    const key = `${slot.day}-${slot.period}-${slot.teacherId}`;
    const list = conflictMap.get(key) || [];
    list.push(slot);
    conflictMap.set(key, list);
  });

  const isSlotConflicted = (slot: ScheduleSlot) => {
    const key = `${slot.day}-${slot.period}-${slot.teacherId}`;
    return (conflictMap.get(key)?.length || 0) > 1;
  };

  const totalConflicts = Array.from(conflictMap.values()).filter((l) => l.length > 1).length;

  const filteredSchedules = schedules.filter(
    (s) => filterClass === 'Semua' || s.className === filterClass
  );

  const handleAddJtm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherName.trim()) return;
    const isElective = electiveSet.has(newSubject);
    onAddTeacherAllocation({
      jenjang,
      name: newTeacherName.trim(),
      nip: newNip.trim() || '199001012020121001',
      roleType:
        jenjang === 'SD'
          ? 'Guru Kelas'
          : isElective
          ? 'Guru Mapel Pilihan'
          : 'Guru Mapel',
      subjects: [newSubject],
      rombelList: [newRombel],
      teachingHours: Number(newJp) || 0,
      additionalDuty: newDuty.trim() || 'Tidak Ada',
      additionalHours: Number(newDutyJp) || 0,
      statusHadir: 'Hadir',
    });
    setNewTeacherName('');
    setNewNip('');
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const teacher = teachers.find((t) => t.id === slotTeacherId) || teachers[0];
    if (!teacher) return;
    onAddScheduleSlot({
      jenjang,
      day: slotDay,
      period: slotPeriod,
      timeLabel: PERIOD_TIMES[slotPeriod] || '07:30 - 08:15',
      className: slotClass,
      subject: slotSubject,
      teacherId: teacher.id,
      teacherName: teacher.name,
      room: slotRoom.trim() || `R.${slotClass}`,
    });
  };

  const handleCreateSubstituteReq = (e: React.FormEvent) => {
    e.preventDefault();
    const absentTeacher = teachers.find((t) => t.id === newAbsTeacherId);
    if (!absentTeacher) return;
    onCreateSubstituteRequest({
      jenjang,
      date: new Date().toISOString().slice(0, 10),
      absentTeacherId: absentTeacher.id,
      absentTeacherName: absentTeacher.name,
      reason: newAbsReason,
      day: newAbsDay,
      period: newAbsPeriod,
      className: newAbsClass,
      subject: absentTeacher.subjects[0] || 'Mapel Umum',
      substituteTeacherId: '',
      substituteTeacherName: '',
      status: 'Menunggu',
      notes: newAbsNotes.trim() || 'Penugasan mandiri sesuai modul ajar.',
    });
    setNewAbsNotes('');
  };

  const handleExportJtmCsv = () => {
    const headers = [
      'Jenjang',
      'Nama Guru',
      'NIP',
      'Jenis Tugas',
      'Mata Pelajaran',
      'Rombel',
      'JP Tatap Muka',
      'Tugas Tambahan',
      'JP Tambahan',
      'Total JTM',
      'Validasi Minimal 24 JP',
    ];
    const rows = teachers.map((t) => {
      const total = t.teachingHours + t.additionalHours;
      return [
        t.jenjang,
        t.name,
        t.nip,
        t.roleType,
        t.subjects.join('; '),
        t.rombelList.join('; '),
        t.teachingHours,
        t.additionalDuty,
        t.additionalHours,
        total,
        total >= 24 ? 'Memenuhi (>= 24 JP)' : `Kurang ${24 - total} JP`,
      ];
    });
    exportToCsv(`KuriSmart_Pembagian_JTM_${jenjang}.csv`, headers, rows);
  };

  const handleExportScheduleCsv = () => {
    const headers = ['Jenjang', 'Hari', 'Jam Ke', 'Waktu', 'Kelas', 'Mata Pelajaran', 'Guru', 'Ruang', 'Status Bentrok'];
    const rows = filteredSchedules.map((s) => [
      s.jenjang,
      s.day,
      s.period,
      s.timeLabel,
      s.className,
      s.subject,
      s.teacherName,
      s.room,
      isSlotConflicted(s) ? 'BENTROK' : 'Aman',
    ]);
    exportToCsv(`KuriSmart_Jadwal_Pelajaran_${jenjang}.csv`, headers, rows);
  };

  const handleExportJtmSheets = () => {
    const headers = [
      'Jenjang',
      'Nama Guru',
      'NIP',
      'Peran',
      'Mata Pelajaran',
      'JP Mengajar',
      'Tugas Tambahan',
      'JP Tambahan',
      'Total JTM',
      'Status 24 JP',
    ];
    const rows = teachers.map((t) => {
      const total = t.teachingHours + t.additionalHours;
      return [
        t.jenjang,
        t.name,
        t.nip,
        t.roleType,
        t.subjects.join(', '),
        t.teachingHours,
        t.additionalDuty,
        t.additionalHours,
        total,
        total >= 24 ? 'Memenuhi' : 'Kurang',
      ];
    });
    onExportGoogleSheet(`KuriSmart — Pembagian JTM ${jenjang}`, 'Distribusi JTM', headers, rows);
  };

  const handleExportScheduleSheets = () => {
    const headers = ['Hari', 'Jam Ke', 'Waktu', 'Kelas', 'Mata Pelajaran', 'Guru', 'Ruang', 'Deteksi Bentrok'];
    const rows = filteredSchedules.map((s) => [
      s.day,
      s.period,
      s.timeLabel,
      s.className,
      s.subject,
      s.teacherName,
      s.room,
      isSlotConflicted(s) ? 'BENTROK' : 'Aman',
    ]);
    onExportGoogleSheet(`KuriSmart — Jadwal Pelajaran ${jenjang}`, 'Jadwal Pelajaran', headers, rows);
  };

  const availableSubjects = subjectNames;

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs & Export Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('jtm')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'jtm'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Distribusi Jam &amp; Validasi 24 JP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('jadwal')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'jadwal'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Jadwal Pelajaran {totalConflicts > 0 ? `(${totalConflicts} Bentrok)` : ''}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pengganti')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'pengganti'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Guru Pengganti ({substitutes.filter((s) => s.status === 'Menunggu').length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={activeTab === 'jadwal' ? handleExportScheduleCsv : handleExportJtmCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV / Excel
          </button>
          <button
            type="button"
            onClick={activeTab === 'jadwal' ? handleExportScheduleSheets : handleExportJtmSheets}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Kirim ke Google Sheets
          </button>
        </div>
      </div>

      {/* TAB 1: Distribusi JTM & Validasi 24 JP */}
      {activeTab === 'jtm' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Pembagian Tugas Mengajar &amp; Validasi Beban Kerja Minimal 24 JP ({jenjang})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {jenjang === 'SD'
                ? 'Struktur SD: Guru Kelas memegang muatan pembelajaran rombel; Guru PJOK/PAI mengampu lintas kelas.'
                : jenjang === 'SMP'
                ? 'Struktur SMP: Guru Mata Pelajaran Fase D dengan ekuivalensi tugas tambahan (Wakasek, Kepala Lab, Wali Kelas).'
                : 'Struktur SMA: Mencakup Mapel Wajib Fase E serta Mapel Pilihan Fase F (Kelas XI & XII).'}
            </p>
          </div>

          {canEdit && (
            <form
              onSubmit={handleAddJtm}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <input
                type="text"
                placeholder="Nama lengkap & gelar guru..."
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                required
              />
              <select
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>
                    {electiveSet.has(s) ? `${s} (Pilihan)` : s}
                  </option>
                ))}
              </select>
              <select
                value={newRombel}
                onChange={(e) => setNewRombel(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    Rombel {c}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={newJp}
                  onChange={(e) => setNewJp(Number(e.target.value))}
                  className="w-16 px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  title="JP Tatap Muka"
                />
                <span className="text-xs text-slate-500">JP</span>
                <input
                  type="number"
                  min={0}
                  max={18}
                  value={newDutyJp}
                  onChange={(e) => setNewDutyJp(Number(e.target.value))}
                  className="w-14 px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  title="JP Tugas Tambahan"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Tugas
              </button>
              <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="NIP (opsional)"
                  value={newNip}
                  onChange={(e) => setNewNip(e.target.value)}
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Tugas Tambahan (mis. Wali Kelas, Kepala Lab)"
                  value={newDuty}
                  onChange={(e) => setNewDuty(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Nama Guru &amp; NIP</th>
                  <th className="py-2.5 px-3 font-medium">Struktur / Mapel</th>
                  <th className="py-2.5 px-3 font-medium">Rombel</th>
                  <th className="py-2.5 px-3 font-medium text-right">JP Tatap Muka</th>
                  <th className="py-2.5 px-3 font-medium">Tugas Tambahan</th>
                  <th className="py-2.5 px-3 font-medium text-right">Total JTM</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Validasi 24 JP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {teachers.map((t) => {
                  const totalJtm = t.teachingHours + t.additionalHours;
                  const valid = totalJtm >= 24;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {t.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          NIP {t.nip} · {t.roleType}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                        {t.subjects.join(', ')}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {t.rombelList.join(', ')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {canEdit ? (
                          <input
                            type="number"
                            min={0}
                            max={45}
                            value={t.teachingHours}
                            onChange={(e) =>
                              onUpdateTeacherHours(
                                t.id,
                                Number(e.target.value) || 0,
                                t.additionalHours
                              )
                            }
                            className="w-16 text-right px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          `${t.teachingHours} JP`
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {t.additionalDuty} ({t.additionalHours} JP)
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {totalJtm} JP
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        {valid ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Memenuhi (≥ 24 JP)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Kurang {24 - totalJtm} JP
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Jadwal Pelajaran & Deteksi Bentrok */}
      {activeTab === 'jadwal' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Jadwal Pelajaran &amp; Deteksi Bentrok Otomatis ({jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sistem otomatis menandai jika satu guru terjadwal pada dua rombel berbeda di hari dan jam yang sama.
              </p>
            </div>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 self-start"
            >
              <option value="Semua">Semua Kelas ({classOptions.length})</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  Kelas {c}
                </option>
              ))}
            </select>
          </div>

          {totalConflicts > 0 && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Ditemukan <strong>{totalConflicts} bentrok jadwal guru</strong> pada jenjang {jenjang}. Baris yang ditandai merah memiliki guru yang sama pada hari &amp; jam ke- yang bersamaan.
              </span>
            </div>
          )}

          {/* AI Auto-Scheduling Panel */}
          {canEdit && (
            <div className="p-4 rounded-xl border border-[#0F294A]/20 dark:border-sky-500/30 bg-[#0F294A]/[0.03] dark:bg-sky-950/20 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#0F294A] dark:text-sky-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Penyusunan Jadwal Otomatis (Bantuan AI)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Menyusun jadwal bebas bentrok secara otomatis dari data Master Guru ({teachers.length} guru), Mata Pelajaran ({subjects.length} mapel), dan Rombel jenjang {jenjang}.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleGenerateAiSchedule}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyusun Jadwal AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Susun Jadwal Otomatis (AI)
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={aiPrefs}
                  onChange={(e) => setAiPrefs(e.target.value)}
                  placeholder="Preferensi opsional (mis. Mapel eksakta di jam pagi)..."
                  className="md:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={aiReplaceMode ? 'replace' : 'append'}
                  onChange={(e) => setAiReplaceMode(e.target.value === 'replace')}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="replace">Ganti seluruh jadwal {jenjang}</option>
                  <option value="append">Tambahkan ke jadwal saat ini</option>
                </select>
              </div>

              {aiError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  {aiError}
                </div>
              )}

              {aiPreview && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs text-emerald-800 dark:text-emerald-200">
                      <strong>Hasil AI Siap Diterapkan:</strong> {aiPreview.slots.length} slot jadwal bebas bentrok ({aiPreview.summary})
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAiPreview(null)}
                        className="px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyAiSchedule(aiPreview.slots, aiReplaceMode);
                          setAiPreview(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terapkan Jadwal AI
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {canEdit && (
            <form
              onSubmit={handleAddSlot}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(e.target.value as DayOfWeek)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={slotPeriod}
                onChange={(e) => setSlotPeriod(Number(e.target.value))}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {[1, 2, 3, 4, 5, 6].map((p) => (
                  <option key={p} value={p}>
                    Jam ke-{p} ({PERIOD_TIMES[p]})
                  </option>
                ))}
              </select>
              <select
                value={slotClass}
                onChange={(e) => setSlotClass(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
              <select
                value={slotSubject}
                onChange={(e) => setSlotSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={slotTeacherId}
                onChange={(e) => setSlotTeacherId(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={slotRoom}
                  onChange={(e) => setSlotRoom(e.target.value)}
                  placeholder="Ruang"
                  className="w-20 px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  type="submit"
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
                >
                  Tambah Slot
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Hari &amp; Jam</th>
                  <th className="py-2.5 px-3 font-medium">Rombel</th>
                  <th className="py-2.5 px-3 font-medium">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-medium">Guru Pengampu</th>
                  <th className="py-2.5 px-3 font-medium">Ruang</th>
                  <th className="py-2.5 px-3 font-medium">Status Jadwal</th>
                  {canEdit && <th className="py-2.5 pl-3 font-medium text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSchedules.map((slot) => {
                  const conflicted = isSlotConflicted(slot);
                  return (
                    <tr
                      key={slot.id}
                      className={
                        conflicted
                          ? 'bg-rose-50/70 dark:bg-rose-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        <span className="font-semibold">{slot.day}</span> · Jam {slot.period} ({slot.timeLabel})
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {slot.className}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                        {slot.subject}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {slot.teacherName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {slot.room}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {conflicted ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Bentrok Jadwal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terjadwal Aman
                          </span>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteScheduleSlot(slot.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Hapus slot jadwal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Guru Pengganti & Notifikasi Otomatis */}
      {activeTab === 'pengganti' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Penugasan Cepat Guru Pengganti / Guru Piket ({jenjang})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Menugaskan guru pengganti akan langsung mengirimkan notifikasi otomatis ke akun guru bersangkutan.
            </p>
          </div>

          {canEdit && (
            <form
              onSubmit={handleCreateSubstituteReq}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={newAbsTeacherId}
                onChange={(e) => setNewAbsTeacherId(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    Berhalangan: {t.name}
                  </option>
                ))}
              </select>
              <select
                value={newAbsReason}
                onChange={(e) => setNewAbsReason(e.target.value as 'Izin' | 'Sakit' | 'Dinas Luar')}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Dinas Luar">Dinas Luar</option>
              </select>
              <select
                value={newAbsClass}
                onChange={(e) => setNewAbsClass(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <select
                  value={newAbsDay}
                  onChange={(e) => setNewAbsDay(e.target.value as DayOfWeek)}
                  className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={newAbsPeriod}
                  onChange={(e) => setNewAbsPeriod(Number(e.target.value))}
                  className="w-20 px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {[1, 2, 3, 4, 5, 6].map((p) => (
                    <option key={p} value={p}>
                      Jam {p}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
              >
                Catat Guru Izin
              </button>
              <input
                type="text"
                placeholder="Catatan tugas / materi kelas untuk guru pengganti..."
                value={newAbsNotes}
                onChange={(e) => setNewAbsNotes(e.target.value)}
                className="md:col-span-6 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {substitutes.map((sub) => {
              const busyTeacherIds = new Set(
                schedules
                  .filter((s) => s.day === sub.day && s.period === sub.period)
                  .map((s) => s.teacherId)
              );
              const candidateTeachers = teachers.filter(
                (t) => t.id !== sub.absentTeacherId && !busyTeacherIds.has(t.id)
              );
              const chosenId =
                selectedSubTeacher[sub.id] ||
                sub.substituteTeacherId ||
                candidateTeachers[0]?.id ||
                '';

              return (
                <div
                  key={sub.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white text-sm">
                        {sub.absentTeacherName}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        {sub.reason}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {sub.day} Jam ke-{sub.period} · Kelas {sub.className} ({sub.subject})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Instruksi: {sub.notes}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {canEdit ? (
                      <>
                        <select
                          value={chosenId}
                          onChange={(e) =>
                            setSelectedSubTeacher((prev) => ({
                              ...prev,
                              [sub.id]: e.target.value,
                            }))
                          }
                          className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                        >
                          {candidateTeachers.length === 0 ? (
                            <option value="">Tidak ada guru piket kosong</option>
                          ) : (
                            candidateTeachers.map((ct) => (
                              <option key={ct.id} value={ct.id}>
                                Piket Tersedia: {ct.name}
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          disabled={!chosenId}
                          onClick={() => {
                            const picked = teachers.find((t) => t.id === chosenId);
                            if (picked) {
                              onAssignSubstitute(sub.id, picked.id, picked.name, sub.notes);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {sub.status === 'Ditugaskan' ? 'Perbarui Pengganti' : 'Tugaskan & Notifikasi'}
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-semibold ${
                          sub.status === 'Ditugaskan'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sub.substituteTeacherName
                          ? `Digantikan oleh ${sub.substituteTeacherName}`
                          : 'Menunggu Penugasan Piket'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
