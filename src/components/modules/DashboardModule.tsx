import React, { useState } from 'react';
import {
  Users,
  FileCheck2,
  ClipboardCheck,
  UserMinus,
  ArrowRight,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import {
  ClassRoomMaster,
  Jenjang,
  ModuleId,
  ScheduleSlot,
  SchoolSettings,
  StudentGradeRecord,
  SubjectMaster,
  SubstituteAssignment,
  SupervisionRecord,
  TeacherAllocation,
  TeachingModule,
  UserRole,
} from '../../types/kurismart';
import { JENJANG_META } from '../../constants/curriculumMeta';

interface DashboardModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  schoolSettings: SchoolSettings;
  subjects: SubjectMaster[];
  teachers: TeacherAllocation[];
  classrooms: ClassRoomMaster[];
  modules: TeachingModule[];
  studentGrades: StudentGradeRecord[];
  supervisions: SupervisionRecord[];
  substitutes: SubstituteAssignment[];
  schedules: ScheduleSlot[];
  onNavigate: (mod: ModuleId) => void;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  jenjang,
  role,
  schoolSettings,
  subjects,
  teachers,
  classrooms,
  modules,
  studentGrades,
  supervisions,
  substitutes,
  schedules,
  onNavigate,
}) => {
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  const meta = JENJANG_META[jenjang];
  const totalRombelCount = classrooms.length > 0 ? classrooms.length : meta.totalRombel;
  const approvedModules = modules.filter((m) => m.status === 'Disetujui').length;
  const modulePct = modules.length
    ? Math.round((approvedModules / modules.length) * 100)
    : 0;

  const passedGradesCount = studentGrades.filter((g) => g.finalScore >= g.kktp).length;
  const ketuntasanPct = studentGrades.length
    ? Math.round((passedGradesCount / studentGrades.length) * 100)
    : 0;
  const avgStudentScore = studentGrades.length
    ? Number(
        (
          studentGrades.reduce((sum, g) => sum + g.finalScore, 0) / studentGrades.length
        ).toFixed(1)
      )
    : 0;

  // Group student grades by subject + className for dashboard recap
  const gradeGroupMap = new Map<
    string,
    { subject: string; className: string; scores: number[]; kktps: number[]; passed: number }
  >();
  studentGrades.forEach((g) => {
    const key = `${g.subject}__${g.className}`;
    const cur = gradeGroupMap.get(key) || {
      subject: g.subject,
      className: g.className,
      scores: [],
      kktps: [],
      passed: 0,
    };
    cur.scores.push(g.finalScore);
    cur.kktps.push(g.kktp);
    if (g.finalScore >= g.kktp) cur.passed += 1;
    gradeGroupMap.set(key, cur);
  });
  const gradeSummaryList = Array.from(gradeGroupMap.values()).slice(0, 6);

  const absentTeachers = teachers.filter((t) => t.statusHadir !== 'Hadir');
  const pendingSubs = substitutes.filter((s) => s.status === 'Menunggu').length;

  // Detect schedule conflicts count for active jenjang
  const slotMap = new Map<string, number>();
  schedules.forEach((s) => {
    const key = `${s.day}-${s.period}-${s.teacherId}`;
    slotMap.set(key, (slotMap.get(key) || 0) + 1);
  });
  const conflictCount = Array.from(slotMap.values()).filter((c) => c > 1).length;

  // Active-jenjang Supervision & KKTP metrics for Chart 1
  const finishedSupervisionsList = supervisions.filter((s) => s.status === 'Selesai');
  const finishedSupervisions = finishedSupervisionsList.length;
  const scheduledSupervisions = supervisions.filter((s) => s.status === 'Terjadwal').length;
  const supervisionPct = supervisions.length
    ? Math.round((finishedSupervisions / supervisions.length) * 100)
    : 0;
  const avgSupervisionScore = finishedSupervisions
    ? Math.round(
        finishedSupervisionsList.reduce((sum, s) => sum + s.totalScore, 0) /
          finishedSupervisions
      )
    : 0;
  const avgKktp = studentGrades.length
    ? Number(
        (
          studentGrades.reduce((sum, g) => sum + g.kktp, 0) / studentGrades.length
        ).toFixed(1)
      )
    : 0;

  const activeJenjangMetrics = [
    {
      id: 'keterlaksanaan',
      label: 'Supervisi Selesai',
      shortLabel: 'Supervisi (%)',
      value: supervisionPct,
      detail: `${finishedSupervisions}/${supervisions.length} Selesai`,
      colorClass: 'fill-[#0F294A] dark:fill-sky-500',
    },
    {
      id: 'skor',
      label: 'Rata-rata Skor',
      shortLabel: 'Skor Supervisi',
      value: avgSupervisionScore,
      detail: `Skor ${avgSupervisionScore}/100`,
      colorClass: 'fill-indigo-600 dark:fill-indigo-400',
    },
    {
      id: 'kktp',
      label: 'Ketuntasan KKTP',
      shortLabel: 'Avg KKTP',
      value: Math.round(avgKktp),
      detail: `KKTP ${avgKktp}`,
      colorClass: 'fill-emerald-600 dark:fill-emerald-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Contextual Header Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ringkasan Eksekutif · TA {schoolSettings.academicYear} ({schoolSettings.semester}) · NPSN {schoolSettings.npsn || meta.npsn}
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {schoolSettings.jenjang === jenjang ? schoolSettings.schoolName : meta.schoolName}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Kepala Sekolah: {schoolSettings.principalName} · Fokus: {meta.curriculumFocus}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {conflictCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('jadwal')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {conflictCount} Bentrok Jadwal Terdeteksi
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate(role === 'guru' ? 'perangkat' : 'jadwal')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
          >
            {role === 'guru' ? 'Unggah Perangkat Ajar' : 'Kelola Penjadwalan'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Guru &amp; Rombel
            </span>
            <Users className="w-4 h-4 text-[#0F294A] dark:text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {teachers.length} Guru
            </span>
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              / {totalRombelCount} Rombel
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {teachers.filter((t) => t.teachingHours + t.additionalHours >= 24).length} guru memenuhi ≥ 24 JP
          </div>
        </div>

        {/* KPI 2 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Kelengkapan Perangkat Ajar
            </span>
            <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {modulePct}%
            </span>
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
              {approvedModules} dari {modules.length} Disetujui
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${modulePct}%` }}
            />
          </div>
        </div>

        {/* KPI 3 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Ketuntasan Nilai Semester
            </span>
            <ClipboardCheck className="w-4 h-4 text-[#0F294A] dark:text-sky-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {ketuntasanPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Rata-rata: {avgStudentScore}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#0F294A] dark:bg-sky-500 rounded-full transition-all duration-300"
              style={{ width: `${ketuntasanPct}%` }}
            />
          </div>
        </div>

        {/* KPI 4 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Status Guru Izin Hari Ini
            </span>
            <UserMinus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {absentTeachers.length} Guru
            </span>
            <span
              className={`text-xs font-medium ${
                pendingSubs > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {pendingSubs > 0
                ? `${pendingSubs} kelas butuh pengganti`
                : 'Semua teratasi'}
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {absentTeachers.length > 0
              ? absentTeachers.map((t) => t.name.split(',')[0]).join(', ')
              : 'Seluruh pendidik hadir mengajar'}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Progres Supervisi Akademik Jenjang Aktif */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Progres Supervisi Akademik ({jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Capaian supervisi kelas, rata-rata skor instrumen, dan ketuntasan belajar (KKTP) jenjang {jenjang}
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-[#0F294A] dark:text-sky-400 tabular-nums shrink-0">
              {finishedSupervisions}/{supervisions.length} Selesai ({supervisionPct}%)
            </span>
          </div>

          <div className="pt-2">
            <svg
              viewBox="0 0 460 210"
              className="w-full h-52 overflow-visible"
              role="img"
              aria-label={`Grafik Progres Supervisi Akademik Jenjang ${jenjang}`}
            >
              {/* Grid lines */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = 170 - (val / 100) * 140;
                return (
                  <g key={val}>
                    <line
                      x1="40"
                      y1={y}
                      x2="440"
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="32"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {activeJenjangMetrics.map((metric, idx) => {
                const barX = 90 + idx * 120;
                const barHeight = (Math.min(100, Math.max(0, metric.value)) / 100) * 140;

                return (
                  <g
                    key={metric.id}
                    onMouseEnter={() => setHoveredBar(metric.id)}
                    onMouseLeave={() => setHoveredBar(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={barX}
                      y={170 - barHeight}
                      width="48"
                      height={Math.max(barHeight, 4)}
                      rx="6"
                      className={`${metric.colorClass} transition-opacity hover:opacity-90`}
                    />
                    <text
                      x={barX + 24}
                      y={Math.max(24, 170 - barHeight - 8)}
                      textAnchor="middle"
                      className="fill-slate-800 dark:fill-slate-100 text-[11px] font-mono font-bold"
                    >
                      {metric.id === 'kktp' ? avgKktp : `${metric.value}${metric.id === 'keterlaksanaan' ? '%' : ''}`}
                    </text>
                    <text
                      x={barX + 24}
                      y="192"
                      textAnchor="middle"
                      className="fill-slate-600 dark:fill-slate-300 text-[11px] font-semibold"
                    >
                      {metric.shortLabel}
                    </text>

                    {hoveredBar === metric.id && (
                      <g transform={`translate(${Math.max(44, barX - 36)}, 4)`}>
                        <rect
                          width="120"
                          height="28"
                          rx="6"
                          className="fill-slate-900 dark:fill-slate-800"
                        />
                        <text
                          x="60"
                          y="18"
                          textAnchor="middle"
                          className="fill-white text-[10px] font-mono"
                        >
                          {metric.detail}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0F294A] dark:bg-sky-500" />
                Selesai: {finishedSupervisions} · Terjadwal: {scheduledSupervisions}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 dark:bg-emerald-500" />
                Avg KKTP {jenjang}: {avgKktp}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('perangkat')}
              className="font-medium text-[#0F294A] dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Lihat Laporan Supervisi
            </button>
          </div>
        </div>

        {/* Chart 2: Rekap & Ketuntasan Nilai Siswa Jenjang Aktif */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Rekap &amp; Ketuntasan Nilai Siswa ({jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Analisis otomatis rata-rata nilai dan persentase ketuntasan KKTP per mapel &amp; rombel
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('asesmen')}
              className="text-xs font-medium text-[#0F294A] dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Detail Analisis
            </button>
          </div>

          <div className="space-y-3.5 pt-1">
            {gradeSummaryList.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada data nilai siswa semester untuk dianalisis. Unggah Excel nilai pada menu Asesmen &amp; Nilai Siswa.
              </div>
            ) : (
              gradeSummaryList.map((item) => {
                const avgVal = (
                  item.scores.reduce((a, b) => a + b, 0) / item.scores.length
                ).toFixed(1);
                const passPct = Math.round((item.passed / item.scores.length) * 100);
                return (
                  <div key={`${item.subject}-${item.className}`} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="font-medium text-slate-800 dark:text-slate-100 truncate pr-2">
                        {item.subject} · {item.className}
                        <span className="text-slate-400 font-normal">
                          {' '}
                          ({item.scores.length} siswa)
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        <span className="text-slate-500 dark:text-slate-400">
                          Avg {avgVal}
                        </span>
                        <span
                          className={`font-semibold ${
                            passPct >= 85
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : passPct >= 65
                              ? 'text-[#0F294A] dark:text-sky-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {passPct}% Tuntas
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          passPct >= 85
                            ? 'bg-emerald-600 dark:bg-emerald-500'
                            : passPct >= 65
                            ? 'bg-[#0F294A] dark:bg-sky-500'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${passPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Strip: Guru Izin & Struktur Mapel Jenjang */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Pantauan Guru Izin &amp; Guru Pengganti Hari Ini
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jadwal')}
              className="text-xs font-medium text-[#0F294A] dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Atur Guru Pengganti
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Guru Berhalangan</th>
                  <th className="py-2 px-3 font-medium">Alasan</th>
                  <th className="py-2 px-3 font-medium">Kelas &amp; Jam</th>
                  <th className="py-2 px-3 font-medium">Guru Pengganti</th>
                  <th className="py-2 pl-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {substitutes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Tidak ada guru izin pada jenjang {jenjang} hari ini.
                    </td>
                  </tr>
                ) : (
                  substitutes.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">
                        {sub.absentTeacherName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {sub.reason}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {sub.className} · {sub.day} Jam {sub.period}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                        {sub.substituteTeacherName || (
                          <span className="text-amber-600 dark:text-amber-400 italic">
                            Belum ditugaskan
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-2.5 pl-3 text-right font-semibold ${
                          sub.status === 'Ditugaskan' || sub.status === 'Selesai'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sub.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0F294A] dark:text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Struktur Kurikulum {jenjang}
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {jenjang === 'SD' &&
              'Menggunakan model Guru Kelas untuk muatan tematik/intrakurikuler Fase A–C serta Guru Mapel khusus untuk PJOK dan PAI.'}
            {jenjang === 'SMP' &&
              'Menggunakan model Guru Mata Pelajaran penuh pada Fase D (Kelas VII–IX) termasuk penguatan Informatika dan projek kokurikuler.'}
            {jenjang === 'SMA' &&
              'Menggabungkan Guru Mapel Umum di Fase E (Kelas X) dengan Mata Pelajaran Pilihan di Fase F (Kelas XI–XII) serta pemetaan SNBP.'}
          </p>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Tingkat Kelas</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {meta.gradeLevels.join(', ')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Mapel Inti Terdaftar</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                {subjects.filter((s) => s.category !== 'Mapel Pilihan Fase F').length || meta.subjects.length} Mapel
              </span>
            </div>
            {jenjang === 'SMA' && (
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Mapel Pilihan Fase F</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {subjects.filter((s) => s.category === 'Mapel Pilihan Fase F').length || meta.electiveSubjects.length} Pilihan
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
