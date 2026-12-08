import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  FilePlus2,
  FolderOpen,
  Paperclip,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  ClassRoomMaster,
  Jenjang,
  ModuleDocType,
  ModuleReviewStatus,
  SubjectMaster,
  SupervisionRecord,
  SupervisionScores,
  TeacherAllocation,
  TeachingModule,
  UserRole,
} from '../../types/kurismart';
import { JENJANG_META } from '../../constants/curriculumMeta';

interface PerangkatSupervisiModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  principalName: string;
  teachers: TeacherAllocation[];
  subjects: SubjectMaster[];
  classrooms: ClassRoomMaster[];
  modules: TeachingModule[];
  supervisions: SupervisionRecord[];
  driveTargetFolderName?: string;
  driveTargetFolderId?: string;
  onAddModule: (mod: Omit<TeachingModule, 'id'>, file?: File | null) => Promise<void> | void;
  onUpdateModule: (
    id: string,
    mod: Omit<TeachingModule, 'id'>,
    file?: File | null
  ) => Promise<void> | void;
  onDeleteModule: (mod: TeachingModule) => void;
  onUpdateModuleStatus: (
    id: string,
    status: ModuleReviewStatus,
    reviewNote: string
  ) => void;
  onAddSupervision: (sup: Omit<SupervisionRecord, 'id'>) => void;
  onUpdateSupervision: (
    id: string,
    patch: Pick<
      SupervisionRecord,
      'teacherName' | 'supervisorName' | 'subject' | 'className' | 'date'
    >
  ) => void;
  onDeleteSupervision: (sup: SupervisionRecord) => void;
  onSaveSupervisionScores: (
    id: string,
    scores: SupervisionScores,
    notes: string
  ) => void;
  onUploadModuleToDrive: (mod: TeachingModule, file?: File | null) => Promise<void>;
}

export const PerangkatSupervisiModule: React.FC<PerangkatSupervisiModuleProps> = ({
  jenjang,
  role,
  principalName,
  teachers,
  subjects,
  classrooms,
  modules,
  supervisions,
  driveTargetFolderName,
  driveTargetFolderId,
  onAddModule,
  onUpdateModule,
  onDeleteModule,
  onUpdateModuleStatus,
  onAddSupervision,
  onUpdateSupervision,
  onDeleteSupervision,
  onSaveSupervisionScores,
  onUploadModuleToDrive,
}) => {
  const [activeTab, setActiveTab] = useState<'perangkat' | 'supervisi'>('perangkat');
  const [statusFilter, setStatusFilter] = useState<'Semua' | ModuleReviewStatus>('Semua');

  const meta = JENJANG_META[jenjang];
  const allSubjects =
    subjects.length > 0
      ? subjects.map((s) => s.name)
      : [...meta.subjects, ...meta.electiveSubjects];
  const availableClasses =
    classrooms.length > 0 ? classrooms.map((c) => c.name) : meta.classes;

  // Upload / Edit Module Form
  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [modTeacher, setModTeacher] = useState(teachers[0]?.name || '');
  const [modSubject, setModSubject] = useState(allSubjects[0] || '');
  const [modGrade, setModGrade] = useState(meta.gradeLevels[0] || '');
  const [modType, setModType] = useState<ModuleDocType>('Modul Ajar');
  const [modTitle, setModTitle] = useState('');
  const [modFile, setModFile] = useState<File | null>(null);
  const [submittingMod, setSubmittingMod] = useState(false);
  const modFileInputRef = useRef<HTMLInputElement>(null);
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});
  const [uploadingModId, setUploadingModId] = useState<string | null>(null);
  const [hoveredDocType, setHoveredDocType] = useState<ModuleDocType | null>(null);

  // Supervision Schedule Form (Create & Edit)
  const [editingSupScheduleId, setEditingSupScheduleId] = useState<string | null>(null);
  const [supTeacher, setSupTeacher] = useState(teachers[0]?.name || '');
  const [supSupervisor, setSupSupervisor] = useState(
    role === 'kepsek'
      ? principalName || 'Kepala Sekolah'
      : role === 'staff_kurikulum'
      ? 'Staff Kurikulum'
      : 'Wakasek Kurikulum'
  );
  const [supSubject, setSupSubject] = useState(allSubjects[0] || '');
  const [supClass, setSupClass] = useState(availableClasses[0] || '');
  const [supDate, setSupDate] = useState('2026-12-08');

  useEffect(() => {
    setEditingModId(null);
    setModFile(null);
    setModTeacher(teachers[0]?.name || '');
    setModSubject(allSubjects[0] || '');
    setModGrade(meta.gradeLevels[0] || '');
    setEditingSupScheduleId(null);
    setSupTeacher(teachers[0]?.name || '');
    setSupSubject(allSubjects[0] || '');
    setSupClass(availableClasses[0] || '');
  }, [jenjang]);

  // Active Digital Rubric Modal
  const [editingSup, setEditingSup] = useState<SupervisionRecord | null>(null);
  const [rubricScores, setRubricScores] = useState<SupervisionScores>({
    perencanaan: 4,
    pembukaan: 3,
    intiDiferensiasi: 4,
    asesmenPenutup: 3,
  });
  const [rubricNotes, setRubricNotes] = useState('');

  const canUpload = role === 'guru' || role === 'wakasek' || role === 'staff_kurikulum';
  const canReview = role === 'wakasek' || role === 'staff_kurikulum';
  const canSupervise = role === 'wakasek' || role === 'staff_kurikulum' || role === 'kepsek';

  const filteredModules = modules.filter(
    (m) => statusFilter === 'Semua' || m.status === statusFilter
  );

  const resetModuleForm = () => {
    setEditingModId(null);
    setModType('Modul Ajar');
    setModTitle('');
    setModTeacher(teachers[0]?.name || '');
    setModSubject(allSubjects[0] || '');
    setModGrade(meta.gradeLevels[0] || '');
    setModFile(null);
    if (modFileInputRef.current) modFileInputRef.current.value = '';
  };

  const handleStartEditModule = (mod: TeachingModule) => {
    setEditingModId(mod.id);
    setModType(mod.docType);
    setModTitle(mod.title);
    setModSubject(mod.subject);
    setModTeacher(mod.teacherName);
    setModGrade(mod.gradeLevel);
    setModFile(null);
    if (modFileInputRef.current) modFileInputRef.current.value = '';
  };

  const handleSubmitModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim()) return;
    setSubmittingMod(true);
    try {
      const existing = editingModId
        ? modules.find((m) => m.id === editingModId)
        : undefined;
      const payload: Omit<TeachingModule, 'id'> = {
        jenjang,
        teacherName: modTeacher || teachers[0]?.name || 'Guru Pengampu',
        subject: modSubject,
        gradeLevel: modGrade,
        docType: modType,
        title: modTitle.trim(),
        updatedAt: new Date().toISOString().slice(0, 10),
        status: existing?.status || (role === 'guru' ? 'Menunggu Review' : 'Draft'),
        reviewNote: existing?.reviewNote || '',
        fileName: modFile?.name || existing?.fileName,
        driveUrl: existing?.driveUrl,
        driveFileId: existing?.driveFileId,
      };
      if (editingModId) {
        await onUpdateModule(editingModId, payload, modFile);
      } else {
        await onAddModule(payload, modFile);
      }
      resetModuleForm();
    } finally {
      setSubmittingMod(false);
    }
  };

  const resetSupervisionForm = () => {
    setEditingSupScheduleId(null);
    setSupTeacher(teachers[0]?.name || '');
    setSupSupervisor(
      role === 'kepsek'
        ? principalName || 'Kepala Sekolah'
        : role === 'staff_kurikulum'
        ? 'Staff Kurikulum'
        : 'Wakasek Kurikulum'
    );
    setSupSubject(allSubjects[0] || '');
    setSupClass(availableClasses[0] || '');
    setSupDate('2026-12-08');
  };

  const handleStartEditSupervision = (sup: SupervisionRecord) => {
    setEditingSupScheduleId(sup.id);
    setSupTeacher(sup.teacherName);
    setSupSupervisor(sup.supervisorName);
    setSupSubject(sup.subject);
    setSupClass(sup.className);
    setSupDate(sup.date);
  };

  const handleSubmitSupervision = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTeacher = supTeacher || teachers[0]?.name || 'Guru';
    const resolvedSupervisor =
      supSupervisor.trim() ||
      (role === 'kepsek'
        ? principalName || 'Kepala Sekolah'
        : role === 'staff_kurikulum'
        ? 'Staff Kurikulum'
        : 'Wakasek Kurikulum');

    if (editingSupScheduleId) {
      onUpdateSupervision(editingSupScheduleId, {
        teacherName: resolvedTeacher,
        supervisorName: resolvedSupervisor,
        subject: supSubject,
        className: supClass,
        date: supDate,
      });
      resetSupervisionForm();
      return;
    }

    onAddSupervision({
      jenjang,
      teacherName: resolvedTeacher,
      supervisorName: resolvedSupervisor,
      subject: supSubject,
      className: supClass,
      date: supDate,
      status: 'Terjadwal',
      scores: {
        perencanaan: 0,
        pembukaan: 0,
        intiDiferensiasi: 0,
        asesmenPenutup: 0,
      },
      totalScore: 0,
      predicate: 'Belum Dinilai',
      notes: 'Observasi pembelajaran terstruktur.',
    });
  };

  const openRubric = (sup: SupervisionRecord) => {
    setEditingSup(sup);
    setRubricScores(
      sup.status === 'Selesai'
        ? sup.scores
        : { perencanaan: 4, pembukaan: 3, intiDiferensiasi: 4, asesmenPenutup: 3 }
    );
    setRubricNotes(sup.notes);
  };

  const previewScore = Math.round(
    ((rubricScores.perencanaan +
      rubricScores.pembukaan +
      rubricScores.intiDiferensiasi +
      rubricScores.asesmenPenutup) /
      16) *
      100
  );

  const handleDriveUpload = async (mod: TeachingModule) => {
    setUploadingModId(mod.id);
    try {
      await onUploadModuleToDrive(mod);
    } finally {
      setUploadingModId(null);
    }
  };

  // Automatic Monitoring Progress, Recap & Visual Analytics for ATP, Modul Ajar, Prota, Prosem
  const REQUIRED_DOC_ITEMS: Array<{
    docType: ModuleDocType;
    label: string;
    shortLabel: string;
  }> = [
    { docType: 'ATP', label: 'Alur Tujuan Pembelajaran (ATP)', shortLabel: 'ATP' },
    { docType: 'Modul Ajar', label: 'Modul Ajar', shortLabel: 'Modul Ajar' },
    { docType: 'Prota', label: 'Program Tahunan (Prota)', shortLabel: 'Prota' },
    { docType: 'Promes', label: 'Program Semester (Prosem)', shortLabel: 'Prosem' },
  ];
  const REQUIRED_DOC_TYPES: ModuleDocType[] = REQUIRED_DOC_ITEMS.map((i) => i.docType);
  const docDisplayLabel = (dt: ModuleDocType): string =>
    dt === 'Promes' ? 'Prosem' : dt;

  const teacherNamesPool = Array.from(
    new Set([
      ...teachers.map((t) => t.name),
      ...modules.map((m) => m.teacherName).filter(Boolean),
    ])
  );

  const teacherMonitoringRows = teacherNamesPool.map((tName) => {
    const tDocs = modules.filter((m) => m.teacherName === tName);
    const byType = REQUIRED_DOC_TYPES.reduce((acc, docType) => {
      const matched = tDocs.filter((d) => d.docType === docType);
      const best =
        matched.find((d) => d.status === 'Disetujui') ||
        matched.find((d) => d.status === 'Menunggu Review') ||
        matched.find((d) => d.status === 'Perlu Revisi') ||
        matched[0];
      acc[docType] = best ? best.status : null;
      return acc;
    }, {} as Record<ModuleDocType, ModuleReviewStatus | null>);

    const uploadedCount = REQUIRED_DOC_TYPES.filter((dt) => byType[dt] !== null).length;
    const approvedCount = REQUIRED_DOC_TYPES.filter((dt) => byType[dt] === 'Disetujui').length;
    const revisionCount = REQUIRED_DOC_TYPES.filter((dt) => byType[dt] === 'Perlu Revisi').length;
    const completenessPct = Math.round((uploadedCount / REQUIRED_DOC_TYPES.length) * 100);
    const missingTypes = REQUIRED_DOC_TYPES.filter((dt) => byType[dt] === null).map(docDisplayLabel);
    const driveArchivedCount = tDocs.filter((d) => Boolean(d.driveUrl)).length;

    let analysisLabel = 'Belum Mengumpulkan';
    if (uploadedCount === REQUIRED_DOC_TYPES.length && approvedCount === REQUIRED_DOC_TYPES.length) {
      analysisLabel = 'Lengkap & Disetujui';
    } else if (revisionCount > 0) {
      analysisLabel = `Perlu Revisi (${revisionCount} dok)`;
    } else if (uploadedCount === REQUIRED_DOC_TYPES.length) {
      analysisLabel = 'Lengkap — Menunggu Review';
    } else if (uploadedCount > 0) {
      analysisLabel = `Kurang: ${missingTypes.join(', ')}`;
    }

    return {
      teacherName: tName,
      byType,
      uploadedCount,
      approvedCount,
      completenessPct,
      driveArchivedCount,
      totalDocs: tDocs.length,
      analysisLabel,
    };
  });

  const sortedTeacherMonitoringRows = [...teacherMonitoringRows].sort(
    (a, b) => b.completenessPct - a.completenessPct || b.approvedCount - a.approvedCount
  );

  const totalTeachersCount = teacherMonitoringRows.length;
  const docTypeStats = REQUIRED_DOC_ITEMS.map((item) => {
    const dt = item.docType;
    const approvedTeachers = teacherMonitoringRows.filter((r) => r.byType[dt] === 'Disetujui').length;
    const reviewTeachers = teacherMonitoringRows.filter((r) => r.byType[dt] === 'Menunggu Review').length;
    const revisionTeachers = teacherMonitoringRows.filter((r) => r.byType[dt] === 'Perlu Revisi').length;
    const draftTeachers = teacherMonitoringRows.filter((r) => r.byType[dt] === 'Draft').length;
    const uploadedTeachers =
      approvedTeachers + reviewTeachers + revisionTeachers + draftTeachers;
    const missingTeachers = Math.max(0, totalTeachersCount - uploadedTeachers);
    const docsOfType = modules.filter((m) => m.docType === dt);
    const driveCount = docsOfType.filter((d) => Boolean(d.driveUrl)).length;
    const denom = Math.max(1, totalTeachersCount);
    return {
      docType: dt,
      label: item.label,
      shortLabel: item.shortLabel,
      uploadedTeachers,
      approvedTeachers,
      reviewTeachers,
      revisionTeachers,
      draftTeachers,
      missingTeachers,
      totalDocsCount: docsOfType.length,
      driveCount,
      pct: totalTeachersCount > 0 ? Math.round((uploadedTeachers / denom) * 100) : 0,
      approvedPct: totalTeachersCount > 0 ? Math.round((approvedTeachers / denom) * 100) : 0,
    };
  });

  const highestDocStat = [...docTypeStats].sort((a, b) => b.pct - a.pct)[0];
  const lowestDocStat = [...docTypeStats].sort((a, b) => a.pct - b.pct)[0];
  const teachersWithAllDocs = teacherMonitoringRows.filter(
    (r) => r.uploadedCount === REQUIRED_DOC_TYPES.length
  ).length;
  const totalApprovedDocs = modules.filter((m) => m.status === 'Disetujui').length;
  const totalPendingDocs = modules.filter((m) => m.status === 'Menunggu Review').length;
  const totalRevisionDocs = modules.filter((m) => m.status === 'Perlu Revisi').length;

  const totalRequiredSlots = totalTeachersCount * REQUIRED_DOC_TYPES.length;
  const slotApprovedCount = docTypeStats.reduce((s, d) => s + d.approvedTeachers, 0);
  const slotReviewCount = docTypeStats.reduce((s, d) => s + d.reviewTeachers, 0);
  const slotRevisionCount = docTypeStats.reduce((s, d) => s + d.revisionTeachers, 0);
  const slotDraftCount = docTypeStats.reduce((s, d) => s + d.draftTeachers, 0);
  const slotMissingCount = docTypeStats.reduce((s, d) => s + d.missingTeachers, 0);

  const overallCompletenessPct =
    totalTeachersCount > 0
      ? Math.round(
          teacherMonitoringRows.reduce((s, r) => s + r.completenessPct, 0) /
            totalTeachersCount
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('perangkat')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'perangkat'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Perangkat Ajar ({modules.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('supervisi')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'supervisi'
                ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Supervisi Digital ({supervisions.length})
          </button>
        </div>

        {activeTab === 'perangkat' && (
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
            {(['Semua', 'Draft', 'Menunggu Review', 'Disetujui', 'Perlu Revisi'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* TAB 1: Perangkat Ajar */}
      {activeTab === 'perangkat' && (
        <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Administrasi Perangkat Ajar Guru ({jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Unggahan ATP, Modul Ajar, Program Tahunan (Prota), dan Program Semester (Promes) tersimpan ke Google Drive sekolah.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 self-start">
              <FolderOpen className="w-3.5 h-3.5 text-[#0F294A] dark:text-sky-400 shrink-0" />
              <span>
                Folder Drive Superadmin:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {driveTargetFolderName || 'Perangkat Ajar KuriSmart'}
                </strong>
                {driveTargetFolderId ? ' (Siap)' : ' (Otomatis)'}
              </span>
            </div>
          </div>

          {canUpload && (
            <form
              onSubmit={handleSubmitModule}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={modType}
                onChange={(e) => setModType(e.target.value as ModuleDocType)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="ATP">ATP</option>
                <option value="Modul Ajar">Modul Ajar</option>
                <option value="Prota">Prota</option>
                <option value="Promes">Prosem</option>
              </select>
              <input
                type="text"
                placeholder="Judul perangkat ajar..."
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                required
              />
              <select
                value={modSubject}
                onChange={(e) => setModSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={modTeacher}
                onChange={(e) => setModTeacher(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.length === 0 ? (
                  <option value="Guru Pengampu">Guru Pengampu</option>
                ) : (
                  teachers.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))
                )}
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  disabled={submittingMod}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {editingModId ? (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      {submittingMod ? 'Menyimpan...' : 'Simpan'}
                    </>
                  ) : (
                    <>
                      <FilePlus2 className="w-3.5 h-3.5" />
                      {submittingMod ? 'Mengunggah...' : 'Unggah Perangkat'}
                    </>
                  )}
                </button>
                {editingModId && (
                  <button
                    type="button"
                    onClick={resetModuleForm}
                    title="Batal edit perangkat"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="md:col-span-6 flex flex-wrap items-center gap-3 text-xs pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Tingkat:</span>
                  <select
                    value={modGrade}
                    onChange={(e) => setModGrade(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {meta.gradeLevels.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <input
                    ref={modFileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                    onChange={(e) => setModFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => modFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    {modFile ? `Berkas: ${modFile.name}` : 'Pilih File Perangkat (PDF/Word/PPT)'}
                  </button>
                  {modFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setModFile(null);
                        if (modFileInputRef.current) modFileInputRef.current.value = '';
                      }}
                      className="text-[11px] text-rose-600 hover:underline"
                    >
                      Hapus File
                    </button>
                  )}
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Jika file dipilih, perangkat langsung ditawarkan untuk disimpan ke Folder Drive Superadmin.
                  </span>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredModules.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Belum ada perangkat ajar yang diunggah pada jenjang {jenjang}.
              </div>
            ) : (
              filteredModules.map((mod) => (
                <div
                  key={mod.id}
                  className={`py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    editingModId === mod.id ? 'bg-sky-50/50 dark:bg-sky-950/20 px-3 rounded-lg' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                      <span>{mod.title}</span>
                      {mod.fileName && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-normal px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          <Paperclip className="w-3 h-3" />
                          {mod.fileName}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#0F294A] dark:text-sky-400">
                        {mod.docType}
                      </span>
                      <span>·</span>
                      <span>{mod.subject}</span>
                      <span>·</span>
                      <span>{mod.gradeLevel}</span>
                      <span>·</span>
                      <span>{mod.teacherName}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{mod.updatedAt}</span>
                    </div>
                    {mod.reviewNote && (
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Catatan Reviewer: {mod.reviewNote}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        mod.status === 'Disetujui'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : mod.status === 'Menunggu Review'
                          ? 'text-amber-600 dark:text-amber-400'
                          : mod.status === 'Perlu Revisi'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {mod.status}
                    </span>

                    {canReview && mod.status !== 'Disetujui' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Catatan review..."
                          value={reviewNotesMap[mod.id] ?? ''}
                          onChange={(e) =>
                            setReviewNotesMap((prev) => ({
                              ...prev,
                              [mod.id]: e.target.value,
                            }))
                          }
                          className="w-36 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateModuleStatus(
                              mod.id,
                              'Disetujui',
                              reviewNotesMap[mod.id] || 'Disetujui sesuai standar kurikulum.'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateModuleStatus(
                              mod.id,
                              'Perlu Revisi',
                              reviewNotesMap[mod.id] || 'Mohon lengkapi rubrik asesmen.'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Revisi
                        </button>
                      </div>
                    )}

                    {mod.driveUrl ? (
                      <a
                        href={mod.driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Buka Drive
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={uploadingModId === mod.id}
                        onClick={() => handleDriveUpload(mod)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        {uploadingModId === mod.id ? 'Mengunggah...' : 'Simpan Drive'}
                      </button>
                    )}

                    {canUpload && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEditModule(mod)}
                          title="Edit Perangkat Ajar"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingModId === mod.id) resetModuleForm();
                            onDeleteModule(mod);
                          }}
                          title="Hapus Perangkat Ajar"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Rekapitulasi & Analisis Pengumpulan Administrasi Perangkat Ajar Guru (Grafik Visual) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <BarChart3 className="w-5 h-5 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Rekapitulasi &amp; Analisis Pengumpulan Administrasi Perangkat Ajar Guru ({jenjang})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Visualisasi grafik pengumpulan administrasi wajib (ATP, Modul Ajar, Prota, dan Prosem), status validasi, serta kelengkapan per guru secara otomatis.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 self-start whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5" />
              Kelengkapan Rata-rata: {overallCompletenessPct}%
            </span>
          </div>

          {totalTeachersCount === 0 ? (
            <div className="p-6 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada data guru atau perangkat ajar pada jenjang {jenjang}. Tambahkan guru di Master Guru &amp; Mapel atau unggah perangkat ajar di atas untuk melihat grafik rekapitulasi.
            </div>
          ) : (
            <>
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Guru Lengkap 4 Perangkat
                  </div>
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {teachersWithAllDocs} / {totalTeachersCount} Guru
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Dokumen Disetujui
                  </div>
                  <div className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                    {totalApprovedDocs} / {modules.length} Dokumen
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                  <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                    Menunggu Review
                  </div>
                  <div className="text-lg font-bold font-mono text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                    {totalPendingDocs} Dokumen
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                  <div className="text-[11px] text-rose-700 dark:text-rose-400 font-medium">
                    Perlu Revisi
                  </div>
                  <div className="text-lg font-bold font-mono text-rose-700 dark:text-rose-300 mt-0.5 tabular-nums">
                    {totalRevisionDocs} Dokumen
                  </div>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {/* Chart 1: Grouped/Stacked Bar Chart for ATP, Modul Ajar, Prota, Prosem */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                        Grafik Pengumpulan per Komponen Perangkat
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Perbandingan jumlah guru yang mengumpulkan ATP, Modul Ajar, Prota, dan Prosem
                      </p>
                    </div>
                  </div>

                  {/* Interactive SVG Stacked Bar Chart */}
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox="0 0 520 230"
                      className="w-full h-auto min-w-[380px]"
                      role="img"
                      aria-label="Grafik pengumpulan ATP, Modul Ajar, Prota, dan Prosem"
                    >
                      {/* Y-axis Gridlines */}
                      {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                        const y = 180 - ratio * 140;
                        const labelVal = Math.round(ratio * totalTeachersCount);
                        return (
                          <g key={idx}>
                            <line
                              x1={44}
                              y1={y}
                              x2={500}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-slate-700"
                              strokeDasharray={ratio === 0 ? undefined : '3 3'}
                              strokeWidth={1}
                            />
                            <text
                              x={36}
                              y={y + 4}
                              textAnchor="end"
                              className="fill-slate-400 text-[10px] font-mono"
                            >
                              {labelVal}
                            </text>
                          </g>
                        );
                      })}

                      {/* Bars */}
                      {docTypeStats.map((stat, idx) => {
                        const slotW = 114;
                        const barW = 54;
                        const x = 62 + idx * slotW;
                        const chartH = 140;
                        const baseY = 180;
                        const denom = Math.max(1, totalTeachersCount);

                        const hApproved = (stat.approvedTeachers / denom) * chartH;
                        const hReview = (stat.reviewTeachers / denom) * chartH;
                        const hRevision = (stat.revisionTeachers / denom) * chartH;
                        const hDraft = (stat.draftTeachers / denom) * chartH;

                        const yApproved = baseY - hApproved;
                        const yReview = yApproved - hReview;
                        const yRevision = yReview - hRevision;
                        const yDraft = yRevision - hDraft;

                        const isHovered = hoveredDocType === stat.docType;

                        return (
                          <g
                            key={stat.docType}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredDocType(stat.docType)}
                            onMouseLeave={() => setHoveredDocType(null)}
                          >
                            {/* Full Target Track (Belum Mengumpulkan) */}
                            <rect
                              x={x}
                              y={baseY - chartH}
                              width={barW}
                              height={chartH}
                              rx={6}
                              className="fill-slate-200/70 dark:fill-slate-700/50"
                            />
                            {/* Draft */}
                            {hDraft > 0 && (
                              <rect
                                x={x}
                                y={yDraft}
                                width={barW}
                                height={hDraft}
                                className="fill-slate-500"
                              />
                            )}
                            {/* Perlu Revisi */}
                            {hRevision > 0 && (
                              <rect
                                x={x}
                                y={yRevision}
                                width={barW}
                                height={hRevision}
                                className="fill-rose-600"
                              />
                            )}
                            {/* Menunggu Review */}
                            {hReview > 0 && (
                              <rect
                                x={x}
                                y={yReview}
                                width={barW}
                                height={hReview}
                                className="fill-amber-500"
                              />
                            )}
                            {/* Disetujui */}
                            {hApproved > 0 && (
                              <rect
                                x={x}
                                y={yApproved}
                                width={barW}
                                height={hApproved}
                                className="fill-emerald-600"
                              />
                            )}
                            {/* Hover Highlight Outline */}
                            {isHovered && (
                              <rect
                                x={x - 2}
                                y={baseY - chartH - 2}
                                width={barW + 4}
                                height={chartH + 4}
                                rx={8}
                                fill="none"
                                stroke="#0F294A"
                                strokeWidth={2}
                              />
                            )}
                            {/* Top Percentage Label */}
                            <text
                              x={x + barW / 2}
                              y={baseY - chartH - 10}
                              textAnchor="middle"
                              className="fill-slate-900 dark:fill-white text-[11px] font-bold font-mono"
                            >
                              {stat.pct}%
                            </text>
                            {/* Bottom Category Label */}
                            <text
                              x={x + barW / 2}
                              y={baseY + 18}
                              textAnchor="middle"
                              className="fill-slate-700 dark:fill-slate-200 text-[11px] font-semibold"
                            >
                              {stat.shortLabel}
                            </text>
                            <text
                              x={x + barW / 2}
                              y={baseY + 33}
                              textAnchor="middle"
                              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                            >
                              {stat.uploadedTeachers}/{totalTeachersCount} guru
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Legend & Hover Inspector */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                        Disetujui
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                        Review
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-rose-600" />
                        Revisi
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
                        Draft
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" />
                        Belum Kumpul
                      </span>
                    </div>
                  </div>

                  {hoveredDocType && (() => {
                    const detail = docTypeStats.find((s) => s.docType === hoveredDocType);
                    if (!detail) return null;
                    return (
                      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <strong>{detail.label}</strong>
                        <span className="font-mono">
                          Disetujui: {detail.approvedTeachers} · Review: {detail.reviewTeachers} · Revisi: {detail.revisionTeachers} · Draft: {detail.draftTeachers} · Belum: {detail.missingTeachers}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                {/* Chart 2: Donut Chart Status Validasi + Bar Chart Progres Per Guru */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Distribusi Status &amp; Grafik Progres per Guru
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Proporsi seluruh slot administrasi ({totalRequiredSlots} wajib) serta capaian per guru
                    </p>
                  </div>

                  {/* Donut Ring + Legend */}
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    {(() => {
                      const radius = 44;
                      const circumference = 2 * Math.PI * radius;
                      const total = Math.max(1, totalRequiredSlots);
                      const segments = [
                        { label: 'Disetujui', count: slotApprovedCount, color: '#059669' },
                        { label: 'Menunggu Review', count: slotReviewCount, color: '#f59e0b' },
                        { label: 'Perlu Revisi', count: slotRevisionCount, color: '#e11d48' },
                        { label: 'Draft', count: slotDraftCount, color: '#64748b' },
                        { label: 'Belum Mengumpulkan', count: slotMissingCount, color: '#cbd5e1' },
                      ];
                      let cumulativeOffset = 0;
                      return (
                        <>
                          <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
                            {segments.map((seg) => {
                              const dash = (seg.count / total) * circumference;
                              const dashOffset = -cumulativeOffset;
                              cumulativeOffset += dash;
                              if (seg.count <= 0) return null;
                              return (
                                <circle
                                  key={seg.label}
                                  cx={60}
                                  cy={60}
                                  r={radius}
                                  fill="none"
                                  stroke={seg.color}
                                  strokeWidth={14}
                                  strokeDasharray={`${dash} ${circumference}`}
                                  strokeDashoffset={dashOffset}
                                  transform="rotate(-90 60 60)"
                                />
                              );
                            })}
                            <text
                              x={60}
                              y={57}
                              textAnchor="middle"
                              className="fill-slate-900 dark:fill-white text-sm font-bold font-mono"
                            >
                              {overallCompletenessPct}%
                            </text>
                            <text
                              x={60}
                              y={72}
                              textAnchor="middle"
                              className="fill-slate-500 dark:fill-slate-400 text-[9px]"
                            >
                              Terkumpul
                            </text>
                          </svg>

                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 flex-1 w-full text-[11px]">
                            {segments.map((seg) => (
                              <div
                                key={seg.label}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 truncate">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: seg.color }}
                                  />
                                  {seg.label}
                                </span>
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                  {seg.count}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Per-Teacher Horizontal Progress Chart */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Grafik Progres Pengumpulan per Guru ({sortedTeacherMonitoringRows.length} Guru)
                    </div>
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {sortedTeacherMonitoringRows.map((row) => (
                        <div key={row.teacherName} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-slate-800 dark:text-slate-200 truncate pr-2">
                              {row.teacherName}
                            </span>
                            <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                              {row.uploadedCount}/4 ({row.completenessPct}%)
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1 h-2">
                            {REQUIRED_DOC_ITEMS.map((item) => {
                              const st = row.byType[item.docType];
                              const colorCls =
                                st === 'Disetujui'
                                  ? 'bg-emerald-600'
                                  : st === 'Menunggu Review'
                                  ? 'bg-amber-500'
                                  : st === 'Perlu Revisi'
                                  ? 'bg-rose-600'
                                  : st === 'Draft'
                                  ? 'bg-slate-500'
                                  : 'bg-slate-200 dark:bg-slate-700';
                              return (
                                <div
                                  key={item.docType}
                                  title={`${item.shortLabel}: ${st || 'Belum Mengumpulkan'}`}
                                  className={`rounded-sm ${colorCls}`}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Recap Table per Document Type (ATP, Modul Ajar, Prota, Prosem) */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Tabel Rekapitulasi Pengumpulan per Jenis Perangkat (ATP, Modul Ajar, Prota, Prosem)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-3 font-medium">Jenis Perangkat</th>
                        <th className="py-2 px-3 font-medium text-right">Target Guru</th>
                        <th className="py-2 px-3 font-medium text-right">Sudah Kumpul</th>
                        <th className="py-2 px-3 font-medium text-right">% Kumpul</th>
                        <th className="py-2 px-3 font-medium text-right">Disetujui</th>
                        <th className="py-2 px-3 font-medium text-right">Review</th>
                        <th className="py-2 px-3 font-medium text-right">Revisi</th>
                        <th className="py-2 px-3 font-medium text-right">Belum</th>
                        <th className="py-2 pl-3 font-medium text-right">Arsip Drive</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {docTypeStats.map((stat) => (
                        <tr key={stat.docType} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">
                            {stat.label}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{totalTeachersCount}</td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-[#0F294A] dark:text-sky-400">
                            {stat.uploadedTeachers}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold">
                            {stat.pct}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                            {stat.approvedTeachers}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-amber-600 dark:text-amber-400">
                            {stat.reviewTeachers}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                            {stat.revisionTeachers}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500">
                            {stat.missingTeachers}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono text-slate-600 dark:text-slate-300">
                            {stat.driveCount}/{stat.totalDocsCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Automatic Analytical Summary */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                <AlertCircle className="w-4 h-4 text-[#0F294A] dark:text-sky-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong>Kesimpulan Analisis Otomatis:</strong> Dari{' '}
                  {totalTeachersCount} guru terdata, tingkat kelengkapan administrasi keseluruhan mencapai{' '}
                  <strong>{overallCompletenessPct}%</strong> dengan{' '}
                  <strong>{teachersWithAllDocs} guru</strong> telah melengkapi 4 komponen wajib (ATP, Modul Ajar, Prota, Prosem).{' '}
                  {highestDocStat && lowestDocStat && highestDocStat.docType !== lowestDocStat.docType
                    ? `Komponen dengan pengumpulan tertinggi adalah ${highestDocStat.shortLabel} (${highestDocStat.pct}%), sedangkan komponen terendah adalah ${lowestDocStat.shortLabel} (${lowestDocStat.pct}%). `
                    : lowestDocStat && lowestDocStat.pct < 100
                    ? `Komponen ${lowestDocStat.shortLabel} masih perlu dilengkapi (${lowestDocStat.pct}%). `
                    : 'Seluruh komponen administrasi telah terunggah merata. '}
                  {totalRevisionDocs > 0
                    ? `Terdapat ${totalRevisionDocs} dokumen berstatus Perlu Revisi yang perlu segera diperbaiki guru.`
                    : totalPendingDocs > 0
                    ? `Terdapat ${totalPendingDocs} dokumen menunggu verifikasi Kepala Sekolah / Kurikulum.`
                    : modules.length > 0
                    ? 'Seluruh dokumen yang diunggah telah terverifikasi.'
                    : 'Belum ada dokumen yang diunggah.'}
                </div>
              </div>

              {/* Per-Teacher Completeness Matrix */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Nama Guru</th>
                      {REQUIRED_DOC_ITEMS.map((item) => (
                        <th key={item.docType} className="py-2 px-2 font-medium text-center">
                          {item.shortLabel}
                        </th>
                      ))}
                      <th className="py-2 px-3 font-medium text-right">Progres</th>
                      <th className="py-2 px-3 font-medium text-center">Drive</th>
                      <th className="py-2 pl-3 font-medium">Analisis Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sortedTeacherMonitoringRows.map((row) => (
                      <tr key={row.teacherName} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                          {row.teacherName}
                        </td>
                        {REQUIRED_DOC_TYPES.map((dt) => {
                          const st = row.byType[dt];
                          return (
                            <td key={dt} className="py-2.5 px-2 text-center">
                              {st === 'Disetujui' ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                                  Disetujui
                                </span>
                              ) : st === 'Menunggu Review' ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[11px] font-medium">
                                  Review
                                </span>
                              ) : st === 'Perlu Revisi' ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-medium">
                                  Revisi
                                </span>
                              ) : st === 'Draft' ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px]">
                                  Draft
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Belum</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {row.completenessPct}%
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300">
                          {row.driveArchivedCount}/{row.totalDocs}
                        </td>
                        <td className="py-2.5 pl-3">
                          <span
                            className={`text-[11px] font-semibold ${
                              row.analysisLabel === 'Lengkap & Disetujui'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : row.analysisLabel.startsWith('Perlu Revisi')
                                ? 'text-rose-600 dark:text-rose-400'
                                : row.uploadedCount === REQUIRED_DOC_TYPES.length
                                ? 'text-[#0F294A] dark:text-sky-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {row.analysisLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* TAB 2: Jadwal & Rubrik Supervisi Digital */}
      {activeTab === 'supervisi' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Jadwal &amp; Rubrik Penilaian Supervisi Kelas Digital ({jenjang})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kepala Sekolah dan Wakasek Kurikulum dapat menjadwalkan observasi, mengedit atau menghapus jadwal, serta mengisi rubrik penilaian 4 aspek secara digital.
            </p>
          </div>

          {canSupervise && (
            <form
              onSubmit={handleSubmitSupervision}
              className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
            >
              <select
                value={supTeacher}
                onChange={(e) => setSupTeacher(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.length === 0 ? (
                  <option value="Guru">Guru</option>
                ) : (
                  teachers.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))
                )}
              </select>
              <select
                value={supSubject}
                onChange={(e) => setSupSubject(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {allSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={supClass}
                onChange={(e) => setSupClass(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {availableClasses.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={supSupervisor}
                onChange={(e) => setSupSupervisor(e.target.value)}
                placeholder="Nama Supervisor..."
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="date"
                value={supDate}
                onChange={(e) => setSupDate(e.target.value)}
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
                >
                  {editingSupScheduleId ? (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Simpan
                    </>
                  ) : (
                    'Jadwalkan'
                  )}
                </button>
                {editingSupScheduleId && (
                  <button
                    type="button"
                    onClick={resetSupervisionForm}
                    title="Batal edit jadwal supervisi"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Tanggal</th>
                  <th className="py-2.5 px-3 font-medium">Guru Dinilai</th>
                  <th className="py-2.5 px-3 font-medium">Mapel &amp; Kelas</th>
                  <th className="py-2.5 px-3 font-medium">Supervisor</th>
                  <th className="py-2.5 px-3 font-medium text-right">Skor Akhir</th>
                  <th className="py-2.5 px-3 font-medium">Predikat</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Rubrik &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {supervisions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Belum ada jadwal supervisi kelas digital pada jenjang {jenjang}.
                    </td>
                  </tr>
                ) : (
                  supervisions.map((sup) => (
                    <tr
                      key={sup.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        editingSupScheduleId === sup.id
                          ? 'bg-sky-50/60 dark:bg-sky-950/30'
                          : ''
                      }`}
                    >
                      <td className="py-3 pr-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {sup.date}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                        {sup.teacherName}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                        {sup.subject} · {sup.className}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {sup.supervisorName}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {sup.status === 'Selesai' ? `${sup.totalScore}/100` : '-'}
                      </td>
                      <td
                        className={`py-3 px-3 font-semibold whitespace-nowrap ${
                          sup.predicate === 'Amat Baik'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : sup.predicate === 'Baik'
                            ? 'text-[#0F294A] dark:text-sky-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sup.predicate}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        {canSupervise ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRubric(sup)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              <ClipboardList className="w-3.5 h-3.5" />
                              {sup.status === 'Selesai' ? 'Nilai Rubrik' : 'Isi Rubrik'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditSupervision(sup)}
                              title="Edit Jadwal Supervisi"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingSupScheduleId === sup.id) resetSupervisionForm();
                                onDeleteSupervision(sup);
                              }}
                              title="Hapus Jadwal Supervisi"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">{sup.status}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Interactive Digital Supervision Rubric Modal */}
      {editingSup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 shadow-xl">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Instrumen Supervisi Akademik · {editingSup.date}
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {editingSup.teacherName} — {editingSup.subject} ({editingSup.className})
              </h4>
            </div>

            <div className="space-y-3.5">
              {(
                [
                  { key: 'perencanaan', label: '1. Kelengkapan Perencanaan & Modul Ajar' },
                  { key: 'pembukaan', label: '2. Apersepsi, Motivasi & Tujuan Pembelajaran' },
                  { key: 'intiDiferensiasi', label: '3. Kegiatan Inti, Media & Diferensiasi' },
                  { key: 'asesmenPenutup', label: '4. Asesmen Formatif, Refleksi & Penutup' },
                ] as const
              ).map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {item.label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {[1, 2, 3, 4].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setRubricScores((prev) => ({ ...prev, [item.key]: val }))
                        }
                        className={`w-8 h-8 rounded-md text-xs font-mono font-semibold transition-colors ${
                          rubricScores[item.key] === val
                            ? 'bg-[#0F294A] text-white dark:bg-sky-600'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Kalkulasi Skor Akhir Otomatis
              </span>
              <span className="font-mono font-bold text-base text-emerald-600 dark:text-emerald-400 tabular-nums">
                {previewScore}/100 ({previewScore >= 90 ? 'Amat Baik' : previewScore >= 75 ? 'Baik' : 'Cukup'})
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Catatan &amp; Rekomendasi Tindak Lanjut
              </label>
              <textarea
                rows={3}
                value={rubricNotes}
                onChange={(e) => setRubricNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingSup(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSupervisionScores(editingSup.id, rubricScores, rubricNotes);
                  setEditingSup(null);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Simpan Hasil Supervisi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
