import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Layers,
  Paperclip,
  Plus,
  Save,
  Tag,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import {
  Jenjang,
  KokurikulerProject,
  ProjectDocType,
  ProjectLogbook,
  ProjectModuleDoc,
  TeacherAllocation,
  UserRole,
} from '../../types/kurismart';
import { JENJANG_META } from '../../constants/curriculumMeta';

interface KokurikulerModuleProps {
  jenjang: Jenjang;
  role: UserRole;
  teachers: TeacherAllocation[];
  projects: KokurikulerProject[];
  projectDocs: ProjectModuleDoc[];
  logs: ProjectLogbook[];
  projectTypes: string[];
  driveTargetFolderName?: string;
  driveTargetFolderId?: string;
  onAddProjectType: (newType: string) => void;
  onAddProject: (prj: Omit<KokurikulerProject, 'id'>) => void;
  onUpdateProject: (id: string, prj: Omit<KokurikulerProject, 'id'>) => void;
  onDeleteProject: (prj: KokurikulerProject) => void;
  onAddProjectDoc: (
    docItem: Omit<ProjectModuleDoc, 'id'>,
    file?: File | null
  ) => Promise<void> | void;
  onUpdateProjectDoc: (
    id: string,
    docItem: Omit<ProjectModuleDoc, 'id'>,
    file?: File | null
  ) => Promise<void> | void;
  onDeleteProjectDoc: (docItem: ProjectModuleDoc) => void;
  onUploadProjectDocToDrive: (
    docItem: ProjectModuleDoc,
    file?: File | null
  ) => Promise<void>;
  onAddProjectLog: (log: Omit<ProjectLogbook, 'id'>) => void;
  onUpdateProjectLog: (id: string, log: Omit<ProjectLogbook, 'id'>) => void;
  onDeleteProjectLog: (log: ProjectLogbook) => void;
}

export const KokurikulerModule: React.FC<KokurikulerModuleProps> = ({
  jenjang,
  role,
  teachers,
  projects,
  projectDocs,
  logs,
  projectTypes,
  driveTargetFolderName,
  driveTargetFolderId,
  onAddProjectType,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onAddProjectDoc,
  onUpdateProjectDoc,
  onDeleteProjectDoc,
  onUploadProjectDocToDrive,
  onAddProjectLog,
  onUpdateProjectLog,
  onDeleteProjectLog,
}) => {
  const meta = JENJANG_META[jenjang];
  const canCreateProject = role === 'wakasek' || role === 'staff_kurikulum';
  const canLog = role === 'wakasek' || role === 'staff_kurikulum' || role === 'guru';

  // Filter & Add New Project Type
  const [filterCategory, setFilterCategory] = useState<string>('Semua');
  const [newTypeName, setNewTypeName] = useState('');

  // Project Form (Create & Edit)
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [cat, setCat] = useState<string>(projectTypes[0] || 'STEAM');
  const [theme, setTheme] = useState('Rekayasa dan Teknologi');
  const [title, setTitle] = useState('');
  const [grade, setGrade] = useState(meta.gradeLevels[0] || '');
  const [coordinator, setCoordinator] = useState(teachers[0]?.name || '');
  const [jpAlloc, setJpAlloc] = useState(36);
  const [projProgressPct, setProjProgressPct] = useState(15);

  // Perangkat Projek Form (Create & Edit + Google Drive Upload)
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docProjectId, setDocProjectId] = useState(projects[0]?.id || '');
  const [docType, setDocType] = useState<ProjectDocType>('Modul Projek');
  const [docTitle, setDocTitle] = useState('');
  const [docTeacher, setDocTeacher] = useState(teachers[0]?.name || '');
  const [docNotes, setDocNotes] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [submittingDoc, setSubmittingDoc] = useState(false);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);

  // Logbook Form (Create & Edit)
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [selectedProjId, setSelectedProjId] = useState(projects[0]?.id || '');
  const [stage, setStage] = useState<ProjectLogbook['stage']>('Aksi');
  const [summary, setSummary] = useState('');
  const [pct, setPct] = useState(80);

  useEffect(() => {
    setEditingProjectId(null);
    setEditingDocId(null);
    setEditingLogId(null);
    setDocFile(null);
    setGrade(meta.gradeLevels[0] || '');
    setCoordinator(teachers[0]?.name || '');
    setDocTeacher(teachers[0]?.name || '');
    setDocProjectId(projects[0]?.id || '');
    setSelectedProjId(projects[0]?.id || '');
  }, [jenjang]);

  const handleCreateType = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    onAddProjectType(trimmed);
    setCat(trimmed);
    setNewTypeName('');
  };

  const resetProjectForm = () => {
    setEditingProjectId(null);
    setCat(projectTypes[0] || 'STEAM');
    setTheme('Rekayasa dan Teknologi');
    setTitle('');
    setGrade(meta.gradeLevels[0] || '');
    setCoordinator(teachers[0]?.name || '');
    setJpAlloc(36);
    setProjProgressPct(15);
  };

  const handleSubmitProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const existing = editingProjectId
      ? projects.find((p) => p.id === editingProjectId)
      : undefined;
    const payload: Omit<KokurikulerProject, 'id'> = {
      jenjang,
      category: cat || projectTypes[0] || 'Projek',
      theme: theme.trim() || 'Kokurikuler Tematik',
      title: title.trim(),
      gradeLevel: grade,
      coordinator: coordinator || teachers[0]?.name || 'Koordinator Projek',
      facilitators:
        existing?.facilitators && existing.facilitators.length > 0
          ? existing.facilitators
          : teachers.slice(1, 3).map((t) => t.name),
      jpAllocation: Number(jpAlloc) || 24,
      progressPct: Math.min(100, Math.max(0, Number(projProgressPct) || 0)),
    };
    if (editingProjectId) {
      onUpdateProject(editingProjectId, payload);
    } else {
      onAddProject(payload);
    }
    resetProjectForm();
  };

  const handleStartEditProject = (prj: KokurikulerProject) => {
    setEditingProjectId(prj.id);
    if (!projectTypes.includes(prj.category)) {
      onAddProjectType(prj.category);
    }
    setCat(prj.category);
    setTheme(prj.theme);
    setTitle(prj.title);
    setGrade(prj.gradeLevel);
    setCoordinator(prj.coordinator);
    setJpAlloc(prj.jpAllocation);
    setProjProgressPct(prj.progressPct);
  };

  const resetDocForm = () => {
    setEditingDocId(null);
    setDocProjectId(projects[0]?.id || '');
    setDocType('Modul Projek');
    setDocTitle('');
    setDocTeacher(teachers[0]?.name || '');
    setDocNotes('');
    setDocFile(null);
    if (docFileInputRef.current) docFileInputRef.current.value = '';
  };

  const handleStartEditDoc = (docItem: ProjectModuleDoc) => {
    setEditingDocId(docItem.id);
    setDocProjectId(docItem.projectId);
    setDocType(docItem.docType);
    setDocTitle(docItem.title);
    setDocTeacher(docItem.teacherName);
    setDocNotes(docItem.notes || '');
    setDocFile(null);
    if (docFileInputRef.current) docFileInputRef.current.value = '';
  };

  const handleSubmitDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    const targetProj = projects.find((p) => p.id === docProjectId) || projects[0];
    const existing = editingDocId
      ? projectDocs.find((d) => d.id === editingDocId)
      : undefined;
    setSubmittingDoc(true);
    try {
      const payload: Omit<ProjectModuleDoc, 'id'> = {
        jenjang,
        projectId: targetProj?.id || 'proj-umum',
        projectTitle: targetProj?.title || 'Projek Kokurikuler',
        docType,
        title: docTitle.trim(),
        teacherName: docTeacher || teachers[0]?.name || 'Guru / Fasilitator',
        updatedAt: new Date().toISOString().slice(0, 10),
        fileName: docFile?.name || existing?.fileName,
        notes: docNotes.trim(),
        driveUrl: existing?.driveUrl,
        driveFileId: existing?.driveFileId,
      };
      if (editingDocId) {
        await onUpdateProjectDoc(editingDocId, payload, docFile);
      } else {
        await onAddProjectDoc(payload, docFile);
      }
      resetDocForm();
    } finally {
      setSubmittingDoc(false);
    }
  };

  const handleUploadDocToDrive = async (docItem: ProjectModuleDoc) => {
    setUploadingDocId(docItem.id);
    try {
      await onUploadProjectDocToDrive(docItem);
    } finally {
      setUploadingDocId(null);
    }
  };

  const resetLogForm = () => {
    setEditingLogId(null);
    setSelectedProjId(projects[0]?.id || '');
    setStage('Aksi');
    setSummary('');
    setPct(80);
  };

  const handleSubmitLog = (e: React.FormEvent) => {
    e.preventDefault();
    const proj = projects.find((p) => p.id === selectedProjId) || projects[0];
    if (!proj || !summary.trim()) return;
    const existingLog = editingLogId
      ? logs.find((l) => l.id === editingLogId)
      : undefined;
    const payload: Omit<ProjectLogbook, 'id'> = {
      jenjang,
      projectId: proj.id,
      projectTitle: proj.title,
      date: existingLog?.date || new Date().toISOString().slice(0, 10),
      stage,
      authorName:
        existingLog?.authorName ||
        (role === 'wakasek' ? 'Wakasek Kurikulum' : proj.coordinator),
      summary: summary.trim(),
      completionPct: Math.min(100, Math.max(0, Number(pct) || 0)),
    };
    if (editingLogId) {
      onUpdateProjectLog(editingLogId, payload);
    } else {
      onAddProjectLog(payload);
    }
    resetLogForm();
  };

  const handleStartEditLog = (log: ProjectLogbook) => {
    setEditingLogId(log.id);
    setSelectedProjId(log.projectId);
    setStage(log.stage);
    setSummary(log.summary);
    setPct(log.completionPct);
  };

  const visibleProjects = projects.filter(
    (p) => filterCategory === 'Semua' || p.category === filterCategory
  );

  return (
    <div className="space-y-6">
      {/* Tema Projek & Koordinator */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#0F294A] dark:text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Manajemen Kokurikuler — STEAM, Mapel Terintegrasi &amp; Projek ({jenjang})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pengaturan tema projek per tingkat kelas, jenis projek, koordinator/fasilitator, serta alokasi JP kokurikuler.
              </p>
            </div>
          </div>

          {canCreateProject && (
            <form onSubmit={handleCreateType} className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder="Tambah jenis projek baru..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#0F294A]/20 dark:border-sky-500/30 text-[#0F294A] dark:text-sky-300 bg-[#0F294A]/5 dark:bg-sky-500/10 hover:bg-[#0F294A]/10 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Jenis Projek
              </button>
            </form>
          )}
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setFilterCategory('Semua')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterCategory === 'Semua'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Semua ({projects.length})
          </button>
          {projectTypes.map((typeOpt) => (
            <button
              key={typeOpt}
              type="button"
              onClick={() => setFilterCategory(typeOpt)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterCategory === typeOpt
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {typeOpt}
            </button>
          ))}
        </div>

        {canCreateProject && (
          <form
            onSubmit={handleSubmitProject}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
          >
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {projectTypes.map((typeOpt) => (
                <option key={typeOpt} value={typeOpt}>
                  {typeOpt}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Tema projek..."
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              type="text"
              placeholder="Judul projek kokurikuler..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              required
            />
            <select
              value={coordinator}
              onChange={(e) => setCoordinator(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {teachers.length === 0 ? (
                <option value="Koordinator Projek">Koordinator Projek</option>
              ) : (
                teachers.map((t) => (
                  <option key={t.id} value={t.name}>
                    Koord: {t.name}
                  </option>
                ))
              )}
            </select>
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
              >
                {editingProjectId ? (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    Simpan
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Projek
                  </>
                )}
              </button>
              {editingProjectId && (
                <button
                  type="button"
                  onClick={resetProjectForm}
                  title="Batal edit projek"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="md:col-span-6 flex flex-wrap items-center gap-3 text-xs">
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {meta.gradeLevels.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Alokasi:</span>
                <input
                  type="number"
                  min={8}
                  max={120}
                  value={jpAlloc}
                  onChange={(e) => setJpAlloc(Number(e.target.value))}
                  className="w-16 px-2 py-1 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <span className="text-slate-500">JP</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Progres:</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={projProgressPct}
                  onChange={(e) => setProjProgressPct(Number(e.target.value))}
                  className="w-16 px-2 py-1 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <span className="text-slate-500">%</span>
              </div>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleProjects.length === 0 ? (
            <div className="lg:col-span-2 py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Belum ada projek kokurikuler pada kategori ini.
            </div>
          ) : (
            visibleProjects.map((prj) => (
              <div
                key={prj.id}
                className={`p-4 rounded-xl border space-y-3 transition-colors ${
                  editingProjectId === prj.id
                    ? 'border-[#0F294A] dark:border-sky-500 bg-sky-50/40 dark:bg-sky-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-semibold text-[#0F294A] dark:text-sky-400">
                      {prj.category} · {prj.theme} · {prj.gradeLevel}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {prj.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums mr-1">
                      {prj.jpAllocation} JP
                    </span>
                    {canCreateProject && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEditProject(prj)}
                          title="Edit Projek"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#0F294A] dark:hover:text-sky-400 bg-white dark:bg-slate-900"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingProjectId === prj.id) resetProjectForm();
                            onDeleteProject(prj);
                          }}
                          title="Hapus Projek"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 bg-white dark:bg-slate-900"
                        >
                          <Trash2 className="w-3 h-3" />
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Users className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                  <div>
                    <div>
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        Koordinator:
                      </span>{' '}
                      {prj.coordinator}
                    </div>
                    <div>
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        Fasilitator:
                      </span>{' '}
                      {prj.facilitators.join(', ') || '-'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Progres Pelaksanaan</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {prj.progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full"
                      style={{ width: `${prj.progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Unggah & Kelola Perangkat Projek (Google Drive Superadmin) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#0F294A] dark:text-sky-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Perangkat Projek Kokurikuler ({jenjang})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Guru dan koordinator dapat mengunggah Modul Projek, LKPD, atau Rubrik Penilaian langsung ke Google Drive sekolah.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 self-start">
            <FolderOpen className="w-3.5 h-3.5 text-[#0F294A] dark:text-sky-400 shrink-0" />
            <span>
              Folder Drive Superadmin:{' '}
              <strong className="text-slate-900 dark:text-white">
                {driveTargetFolderName || 'Projek Kokurikuler KuriSmart'}
              </strong>
              {driveTargetFolderId ? ' (Siap)' : ' (Otomatis)'}
            </span>
          </div>
        </div>

        {canLog && (
          <form
            onSubmit={handleSubmitDoc}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
          >
            <select
              value={docProjectId || projects[0]?.id || ''}
              onChange={(e) => setDocProjectId(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {projects.length === 0 ? (
                <option value="proj-umum">Projek Kokurikuler Umum</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))
              )}
            </select>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as ProjectDocType)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Modul Projek">Modul Projek</option>
              <option value="LKPD">LKPD</option>
              <option value="Rubrik Penilaian">Rubrik Penilaian</option>
              <option value="Asesmen Projek">Asesmen Projek</option>
            </select>
            <input
              type="text"
              placeholder="Judul perangkat projek..."
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              required
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={submittingDoc}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
              >
                {editingDocId ? (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    {submittingDoc ? 'Menyimpan...' : 'Simpan'}
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    {submittingDoc ? 'Mengunggah...' : 'Unggah Perangkat'}
                  </>
                )}
              </button>
              {editingDocId && (
                <button
                  type="button"
                  onClick={resetDocForm}
                  title="Batal edit perangkat projek"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <select
                value={docTeacher}
                onChange={(e) => setDocTeacher(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {teachers.length === 0 ? (
                  <option value="Guru / Fasilitator">Guru / Fasilitator</option>
                ) : (
                  teachers.map((t) => (
                    <option key={t.id} value={t.name}>
                      Pengunggah: {t.name}
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                placeholder="Catatan singkat perangkat (opsional)..."
                value={docNotes}
                onChange={(e) => setDocNotes(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex items-center gap-2">
                <input
                  ref={docFileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => docFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 truncate max-w-full"
                >
                  <Paperclip className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {docFile ? docFile.name : 'Pilih File Perangkat Projek'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {projectDocs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Belum ada perangkat projek kokurikuler yang diunggah.
            </div>
          ) : (
            projectDocs.map((docItem) => (
              <div
                key={docItem.id}
                className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  editingDocId === docItem.id
                    ? 'bg-sky-50/50 dark:bg-sky-950/20 px-2 rounded-lg'
                    : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                    <span>{docItem.title}</span>
                    {docItem.fileName && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-normal px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        <Paperclip className="w-3 h-3" />
                        {docItem.fileName}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#0F294A] dark:text-sky-400">
                      {docItem.docType}
                    </span>
                    <span>·</span>
                    <span>{docItem.projectTitle}</span>
                    <span>·</span>
                    <span>{docItem.teacherName}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{docItem.updatedAt}</span>
                  </div>
                  {docItem.notes && (
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Catatan: {docItem.notes}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {docItem.driveUrl ? (
                    <a
                      href={docItem.driveUrl}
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
                      disabled={uploadingDocId === docItem.id}
                      onClick={() => handleUploadDocToDrive(docItem)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      {uploadingDocId === docItem.id ? 'Mengunggah...' : 'Simpan Drive'}
                    </button>
                  )}

                  {canLog && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEditDoc(docItem)}
                        title="Edit Perangkat Projek"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingDocId === docItem.id) resetDocForm();
                          onDeleteProjectDoc(docItem);
                        }}
                        title="Hapus Perangkat Projek"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Logbook Progres Kegiatan */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-[#0F294A] dark:text-sky-400" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Logbook Progres Kegiatan Kokurikuler ({jenjang})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catatan berkala tahapan Pengenalan, Kontekstualisasi, Aksi, hingga Refleksi &amp; Tindak Lanjut.
            </p>
          </div>
        </div>

        {canLog && projects.length > 0 && (
          <form
            onSubmit={handleSubmitLog}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800"
          >
            <select
              value={selectedProjId || projects[0]?.id}
              onChange={(e) => setSelectedProjId(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as ProjectLogbook['stage'])}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Pengenalan">Pengenalan</option>
              <option value="Kontekstualisasi">Kontekstualisasi</option>
              <option value="Aksi">Aksi</option>
              <option value="Refleksi & Tindak Lanjut">Refleksi &amp; Tindak Lanjut</option>
            </select>
            <input
              type="text"
              placeholder="Ringkasan capaian aktivitas..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              required
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0}
                max={100}
                value={pct}
                onChange={(e) => setPct(Number(e.target.value))}
                className="w-14 px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                title="Persentase Capaian"
              />
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173B69] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
              >
                {editingLogId ? (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    Simpan
                  </>
                ) : (
                  'Catat Log'
                )}
              </button>
              {editingLogId && (
                <button
                  type="button"
                  onClick={resetLogForm}
                  title="Batal edit logbook"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {logs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Belum ada catatan logbook kegiatan kokurikuler.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  editingLogId === log.id ? 'bg-sky-50/50 dark:bg-sky-950/20 px-2 rounded-lg' : ''
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {log.date}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-[#0F294A] dark:text-sky-400">
                      Tahap {log.stage}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {log.projectTitle}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {log.summary} — <span className="text-slate-500">oleh {log.authorName}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mr-1">
                    Capaian {log.completionPct}%
                  </div>
                  {canLog && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEditLog(log)}
                        title="Edit Catatan Logbook"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingLogId === log.id) resetLogForm();
                          onDeleteProjectLog(log);
                        }}
                        title="Hapus Catatan Logbook"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
