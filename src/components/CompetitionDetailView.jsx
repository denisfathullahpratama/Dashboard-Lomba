import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  Trash2,
  UserCheck,
  Users,
  Check,
  Copy,
  FileText,
  ExternalLink,
  Send,
  Loader2,
  CheckCircle2,
  Info,
  Plus,
  X,
  ArrowLeftRight,
  AlertTriangle,
  Eye,
  Download,
  Upload,
  FolderArchive
} from 'lucide-react';
import {
  DEFAULT_TEAM_NAME,
  INITIAL_BIODATA_FIELDS,
  MAX_SYSTEM_FILE_SIZE_BYTES,
  TEAM_MEMBERS,
  getMemberBadgeMeta
} from '../lib/constants';
import {
  deleteLargeFileFromIDB,
  getLargeFileFromIDB,
  saveLargeFileToIDB
} from '../lib/idb';
import { updateCompetition } from '../lib/storage';
import {
  calculateDaysLeft,
  formatBytesToMB,
  generateImageThumbnail,
  getDeadlineBadge,
  getEffectiveMaxMembers,
  getEffectiveParticipants,
  hasFileEntry,
  isBerkasComplete,
  mergeMemberFilesToPdf,
  parseGuidebookMaxSizeToBytes
} from '../lib/utils';
import { LineupSelectorPanel } from './LineupSelectorPanel';
import { TactileButton } from './TactileButton';
import { Dialog, FieldRow, Panel, fieldInputClass } from './ui';
import { GuidebookFindings, GuidebookRequirementSource } from './GuidebookFindings';

export function CompetitionDetailView({
  competition,
  teamMembers = TEAM_MEMBERS,
  biodataFields = INITIAL_BIODATA_FIELDS,
  membersProfile,
  user,
  onBack,
  showToast,
  onRequestDelete,
  onOpenPreview
}) {
  const activeRoster = getEffectiveParticipants(competition, teamMembers);
  const maxMembers = getEffectiveMaxMembers(competition, teamMembers);

  const [copiedId, setCopiedId] = useState(null);
  const [copiedRosterBio, setCopiedRosterBio] = useState(false);
  const [mergingId, setMergingId] = useState(null);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [teamUploaderActor, setTeamUploaderActor] = useState(
    activeRoster.includes(competition.pic) ? competition.pic : activeRoster[0] || teamMembers[0]
  );
  const [showAddBerkasModal, setShowAddBerkasModal] = useState(false);

  const [showLineupEditor, setShowLineupEditor] = useState(false);
  const [draftMaxMembers, setDraftMaxMembers] = useState(maxMembers);
  const [draftParticipants, setDraftParticipants] = useState(activeRoster);
  const [savingLineup, setSavingLineup] = useState(false);

  useEffect(() => {
    const currentRoster = getEffectiveParticipants(competition, teamMembers);
    setDraftMaxMembers(getEffectiveMaxMembers(competition, teamMembers));
    setDraftParticipants(currentRoster);
    if (!currentRoster.includes(teamUploaderActor)) {
      setTeamUploaderActor(currentRoster[0] || teamMembers[0]);
    }
  }, [competition, teamMembers]);

  const [newBerkasForm, setNewBerkasForm] = useState({
    nama_berkas: '',
    tipe: 'Karya',
    format_penamaan: '',
    max_size: '15 MB',
    sifat: 'Per Tim'
  });

  const daysLeft = calculateDaysLeft(competition.deadline);
  const badge = getDeadlineBadge(daysLeft);

  const handleSaveLineupUpdate = async () => {
    if (!user || draftParticipants.length === 0) return;
    setSavingLineup(true);
    try {
      const nextPic = draftParticipants.includes(competition.pic)
        ? competition.pic
        : draftParticipants[0];

      await updateCompetition(competition.id, {
        maxMembers: draftMaxMembers,
        participants: draftParticipants,
        pic: nextPic
      });
      setShowLineupEditor(false);
      showToast(
        `Lineup diperbarui (${draftParticipants.length}/${draftMaxMembers}): ${draftParticipants.join(
          ', '
        )}`
      );
    } catch (err) {
      showToast('Gagal memperbarui lineup tim: ' + err.message, 'error');
    } finally {
      setSavingLineup(false);
    }
  };

  const handleCopyRosterBiodata = () => {
    const lines = activeRoster.map((key, index) => {
      const p = membersProfile[key] || {};
      const roleLabel = index === 0 ? 'Ketua Tim' : `Anggota ${index}`;
      const fieldLines = biodataFields.map(
        (f) => `   - ${f.label.padEnd(14, ' ')}: ${p[f.key] || '-'}`
      );
      return `${index + 1}. ${roleLabel} (${key})\n${fieldLines.join('\n')}`;
    });

    const formatted = `BIODATA LINEUP TIM — ${competition.nama_lomba.toUpperCase()}
Tim: ${competition.nama_tim || DEFAULT_TEAM_NAME} (${activeRoster.length}/${maxMembers} Peserta)
==================================================

${lines.join('\n\n')}`;

    navigator.clipboard.writeText(formatted);
    setCopiedRosterBio(true);
    showToast(`Biodata ${activeRoster.length} anggota lineup berhasil disalin!`);
    setTimeout(() => setCopiedRosterBio(false), 2500);
  };

  const handleCopyFilename = (berkasId, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(berkasId);
    showToast(`Format nama "${text}" disalin ke clipboard!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleStatusChange = async (newStatus) => {
    if (!user) return;
    try {
      await updateCompetition(competition.id, { status: newStatus });
      showToast(`Status lomba diperbarui ke "${newStatus}".`);
    } catch (err) {
      showToast('Gagal mengubah status: ' + err.message, 'error');
    }
  };

  const handleToggleSifatBerkas = async (berkasIndex) => {
    if (!user) return;
    try {
      const updatedBerkas = [...(competition.berkas || [])];
      const currentItem = { ...updatedBerkas[berkasIndex] };
      const nextSifat = currentItem.sifat === 'Per Tim' ? 'Per Orang' : 'Per Tim';
      currentItem.sifat = nextSifat;
      updatedBerkas[berkasIndex] = currentItem;

      await updateCompetition(competition.id, { berkas: updatedBerkas });
      showToast(`Sifat berkas "${currentItem.nama_berkas}" diubah ke mode "${nextSifat}".`);
    } catch (err) {
      showToast('Gagal mengubah sifat berkas: ' + err.message, 'error');
    }
  };

  const handleTeamFileUpload = async (berkasIndex, file) => {
    if (!file || !user) return;
    if (file.size > MAX_SYSTEM_FILE_SIZE_BYTES) {
      showToast(
        `Ukuran file (${formatBytesToMB(file.size)}) melebihi kapasitas maksimal sistem 50 MB.`,
        'error'
      );
      return;
    }

    const key = `team-${berkasIndex}`;
    setUploadingKey(key);
    try {
      const targetItem = competition.berkas[berkasIndex];
      const fileId =
        targetItem.teamSubmission?.fileId ||
        `team_${competition.id}_${targetItem.id}_${Date.now()}`;

      await saveLargeFileToIDB(fileId, file, {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream'
      });

      const thumbUrl = await generateImageThumbnail(file);

      const updatedBerkas = [...(competition.berkas || [])];
      updatedBerkas[berkasIndex] = {
        ...targetItem,
        teamSubmission: {
          fileId,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          uploadedBy: teamUploaderActor,
          uploadedAt: new Date().toISOString(),
          thumbUrl
        }
      };

      await updateCompetition(competition.id, { berkas: updatedBerkas });
      showToast(
        `Berkas tim "${file.name}" (${formatBytesToMB(file.size)}) berhasil diunggah!`
      );
    } catch (err) {
      showToast('Gagal mengunggah berkas tim: ' + err.message, 'error');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleRemoveTeamFile = async (berkasIndex) => {
    if (!user) return;
    try {
      const updatedBerkas = [...(competition.berkas || [])];
      const targetItem = { ...updatedBerkas[berkasIndex] };
      if (targetItem.teamSubmission?.fileId) {
        await deleteLargeFileFromIDB(targetItem.teamSubmission.fileId);
      }
      targetItem.teamSubmission = null;
      updatedBerkas[berkasIndex] = targetItem;

      await updateCompetition(competition.id, { berkas: updatedBerkas });
      showToast('Berkas tim berhasil dihapus.');
    } catch (err) {
      showToast('Gagal menghapus berkas tim: ' + err.message, 'error');
    }
  };

  const handleDownloadTeamFileAutoRename = async (berkasItem) => {
    const sub = berkasItem.teamSubmission;
    if (!sub?.fileId) return;
    try {
      const record = await getLargeFileFromIDB(sub.fileId);
      if (!record || !record.blob) {
        showToast(
          'File biner tidak ditemukan di IndexedDB browser ini. Silakan upload ulang pada perangkat ini.',
          'error'
        );
        return;
      }

      const origExtMatch = sub.fileName.match(/(\.[^.]+)$/);
      const origExt = origExtMatch ? origExtMatch[1] : '';
      let targetFilename = (berkasItem.format_penamaan || sub.fileName).trim();
      if (origExt && !targetFilename.match(/\.[a-zA-Z0-9]{2,5}$/)) {
        targetFilename += origExt;
      }

      const url = URL.createObjectURL(record.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = targetFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`Mengunduh sebagai "${targetFilename}"`);
    } catch (err) {
      showToast('Gagal mengunduh file tim: ' + err.message, 'error');
    }
  };

  const handleMemberFileUpload = async (berkasIndex, memberName, file) => {
    if (!file || !user) return;
    if (file.size > MAX_SYSTEM_FILE_SIZE_BYTES) {
      showToast(
        `Ukuran file (${formatBytesToMB(file.size)}) melebihi batas maksimal 50 MB.`,
        'error'
      );
      return;
    }

    const key = `${berkasIndex}-${memberName}`;
    setUploadingKey(key);
    try {
      const targetItem = competition.berkas[berkasIndex];
      const existingSub = targetItem.submissions?.[memberName];
      const fileId =
        existingSub?.fileId ||
        `member_${competition.id}_${targetItem.id}_${memberName}_${Date.now()}`;

      await saveLargeFileToIDB(fileId, file, {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream'
      });

      const thumbUrl = await generateImageThumbnail(file);

      const updatedBerkas = [...(competition.berkas || [])];
      updatedBerkas[berkasIndex] = {
        ...targetItem,
        submissions: {
          ...(targetItem.submissions || {}),
          [memberName]: {
            fileId,
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
            thumbUrl
          }
        }
      };

      await updateCompetition(competition.id, { berkas: updatedBerkas });
      showToast(
        `Berkas ${memberName} (${formatBytesToMB(file.size)}) berhasil diunggah!`
      );
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah berkas anggota.', 'error');
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePullKtmFromVault = async (berkasIndex, memberName) => {
    if (!user) return;
    const profile = membersProfile[memberName];
    if (!profile || !profile.ktmFileId) {
      showToast(
        `KTM ${memberName} belum ada di Profil Tim. Unggah dulu di menu Profil Tim.`,
        'error'
      );
      return;
    }

    try {
      const ktmRecord = await getLargeFileFromIDB(profile.ktmFileId);
      if (!ktmRecord || !ktmRecord.blob) {
        showToast(
          `File KTM ${memberName} tersimpan di perangkat lain. Silakan unggah ulang di Profil Tim.`,
          'error'
        );
        return;
      }

      const targetItem = competition.berkas[berkasIndex];
      const fileId = `ktm_copy_${competition.id}_${targetItem.id}_${memberName}_${Date.now()}`;
      await saveLargeFileToIDB(fileId, ktmRecord.blob, {
        fileName: profile.ktmFileName || `KTM_${memberName}.jpg`,
        mimeType: profile.ktmMimeType || ktmRecord.mimeType
      });

      const updatedBerkas = [...(competition.berkas || [])];
      updatedBerkas[berkasIndex] = {
        ...targetItem,
        submissions: {
          ...(targetItem.submissions || {}),
          [memberName]: {
            fileId,
            fileName: profile.ktmFileName || `KTM_${memberName}.jpg`,
            mimeType: profile.ktmMimeType || ktmRecord.mimeType,
            sizeBytes: profile.ktmSizeBytes || ktmRecord.sizeBytes,
            uploadedAt: new Date().toISOString(),
            thumbUrl: profile.ktmThumbUrl || '',
            fromVault: true
          }
        }
      };

      await updateCompetition(competition.id, { berkas: updatedBerkas });
      showToast(`KTM ${memberName} berhasil ditarik dari Profil Tim!`);
    } catch (err) {
      showToast('Gagal menarik KTM: ' + err.message, 'error');
    }
  };

  const handleRemoveMemberSubmission = async (berkasIndex, memberName) => {
    if (!user) return;
    try {
      const updatedBerkas = [...(competition.berkas || [])];
      const targetItem = { ...updatedBerkas[berkasIndex] };
      const existingSub = targetItem.submissions?.[memberName];
      if (existingSub?.fileId) {
        await deleteLargeFileFromIDB(existingSub.fileId);
      }
      targetItem.submissions = {
        ...(targetItem.submissions || {}),
        [memberName]: null
      };
      updatedBerkas[berkasIndex] = targetItem;

      await updateCompetition(competition.id, { berkas: updatedBerkas });
      showToast(`File ${memberName} dihapus dari slot ini.`);
    } catch (err) {
      showToast('Gagal menghapus file: ' + err.message, 'error');
    }
  };

  const handleMergeAndDownload = async (berkasItem) => {
    setMergingId(berkasItem.id);
    try {
      await mergeMemberFilesToPdf(
        berkasItem,
        membersProfile,
        berkasItem.format_penamaan || `${berkasItem.nama_berkas}.pdf`,
        activeRoster
      );
      showToast(
        `File gabungan (${activeRoster.length} anggota) "${berkasItem.format_penamaan}" berhasil diunduh!`
      );
    } catch (err) {
      showToast(err.message || 'Gagal menggabungkan file PDF.', 'error');
    } finally {
      setMergingId(null);
    }
  };

  const handleAddCustomBerkas = async (e) => {
    e.preventDefault();
    if (!newBerkasForm.nama_berkas || !newBerkasForm.format_penamaan) return;
    try {
      const emptySubs = Object.fromEntries(teamMembers.map((m) => [m, null]));
      const updatedBerkas = [
        ...(competition.berkas || []),
        {
          id: `b-${Date.now()}`,
          ...newBerkasForm,
          teamSubmission: null,
          submissions: emptySubs
        }
      ];
      await updateCompetition(competition.id, { berkas: updatedBerkas });
      setNewBerkasForm({
        nama_berkas: '',
        tipe: 'Karya',
        format_penamaan: '',
        max_size: '15 MB',
        sifat: 'Per Tim'
      });
      setShowAddBerkasModal(false);
      showToast('Syarat berkas baru berhasil ditambahkan!');
    } catch (err) {
      showToast('Gagal menambah berkas: ' + err.message, 'error');
    }
  };

  const detailDays = calculateDaysLeft(competition.deadline);
  const deadlineDate = (() => {
    const d = new Date(competition.deadline);
    return Number.isNaN(d.getTime())
      ? competition.deadline
      : new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  })();
  const hasGuidebookLink = competition.link_guidebook && competition.link_guidebook !== '-';
  const hasSubmitLink = competition.link_submit && competition.link_submit !== '-';

  return (
    <div className="space-y-10">
      {/* BAR ATAS: kembali, status, hapus */}
      <div className="flex flex-wrap items-center justify-between gap-3 -mt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 min-h-[44px] -ml-1 text-[15px] text-accent-700 hover:text-accent-800"
        >
          <ChevronLeft className="w-5 h-5" />
          Radar
        </button>
        <div className="flex items-center gap-2">
          <label htmlFor="detail-status" className="sr-only">
            Status lomba
          </label>
          <select
            id="detail-status"
            value={competition.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="min-h-[40px] pl-4 pr-9 rounded-full bg-surface text-sm text-ink border-0 outline-none focus:ring-2 focus:ring-accent-200 cursor-pointer"
          >
            <option value="Riset">Riset</option>
            <option value="Proses">Proses</option>
            <option value="QC">QC akhir</option>
            <option value="Submitted">Submitted</option>
          </select>
          <button
            type="button"
            onClick={() => onRequestDelete(competition.id)}
            aria-label="Hapus lomba"
            title="Hapus lomba"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface text-rose-700 hover:bg-surface-strong transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* JUDUL */}
      <header className="space-y-4">
        <p className={`text-sm font-semibold ${detailDays <= 3 ? 'text-rose-700' : 'text-accent-700'}`}>
          {competition.deadline ? `${badge.label} · ${deadlineDate}` : 'Deadline belum ditetapkan'}
        </p>
        <h1 className="font-display text-[34px] sm:text-[48px] font-semibold text-ink leading-[1.05] max-w-4xl">
          {competition.nama_lomba}
        </h1>
        <p className="text-[17px] text-subtle">
          PIC <span className="text-ink">{competition.pic}</span> · Tim{' '}
          <span className="text-ink">{competition.nama_tim || DEFAULT_TEAM_NAME}</span>
        </p>
        {(hasSubmitLink || hasGuidebookLink) && (
          <div className="flex flex-wrap gap-2.5 pt-2">
            {hasSubmitLink && (
              <a
                href={competition.link_submit}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-5 rounded-full bg-accent-600 hover:bg-accent-500 text-on-accent text-sm transition active:scale-95"
              >
                <Send className="w-4 h-4" />
                Buka portal submit
              </a>
            )}
            {hasGuidebookLink && (
              <a
                href={competition.link_guidebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-5 rounded-full border border-accent-600/70 text-accent-700 text-sm hover:bg-surface transition active:scale-95"
              >
                <FileText className="w-4 h-4" />
                Guidebook
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </header>

      <div className="space-y-6">
        {/* LINEUP */}
        <Panel className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex -space-x-2 shrink-0">
            {activeRoster.map((m) => {
              const meta = getMemberBadgeMeta(m, membersProfile[m], Math.max(0, teamMembers.indexOf(m)));
              return (
                <span
                  key={m}
                  title={m}
                  className={`w-10 h-10 rounded-full border-2 border-canvas flex items-center justify-center text-sm font-semibold ${meta.bgClass}`}
                >
                  {m[0]?.toUpperCase()}
                </span>
              );
            })}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-ink">
              Lineup {activeRoster.length} dari {maxMembers} orang
            </p>
            <p className="text-sm text-faint truncate">{activeRoster.join(', ')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <TactileButton variant="ghost" size="sm" onClick={handleCopyRosterBiodata}>
              {copiedRosterBio ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedRosterBio ? 'Tersalin' : 'Salin biodata'}</span>
            </TactileButton>
            <TactileButton variant="secondary" size="sm" onClick={() => setShowLineupEditor(!showLineupEditor)}>
              <Users className="w-4 h-4" />
              <span>{showLineupEditor ? 'Tutup' : 'Atur lineup'}</span>
            </TactileButton>
          </div>
        </Panel>

        <AnimatePresence>
          {showLineupEditor && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden pt-2 space-y-3"
            >
              <LineupSelectorPanel
                compact
                layoutScope="detail-editor"
                teamMembers={teamMembers}
                membersProfile={membersProfile}
                maxMembers={draftMaxMembers}
                onChangeMaxMembers={setDraftMaxMembers}
                participants={draftParticipants}
                onChangeParticipants={setDraftParticipants}
              />
              <div className="flex justify-end gap-2">
                <TactileButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDraftMaxMembers(maxMembers);
                    setDraftParticipants(activeRoster);
                    setShowLineupEditor(false);
                  }}
                >
                  Batal
                </TactileButton>
                <TactileButton
                  variant="emerald"
                  size="sm"
                  onClick={handleSaveLineupUpdate}
                  disabled={savingLineup}
                >
                  {savingLineup ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan Lineup</span>
                </TactileButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {competition.guidebookFiles?.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-ink">Lampiran guidebook</h3>
            <ul className="flex flex-wrap gap-2">
              {competition.guidebookFiles.map(({ fileId, fileName }) => (
                <li key={fileId} className="min-w-0">
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenPreview(fileId, fileName)}
                    className="!whitespace-normal text-left"
                  >
                    <FileText className="w-4 h-4 shrink-0 text-accent-700" />
                    <span className="break-all">{fileName}</span>
                  </TactileButton>
                </li>
              ))}
            </ul>
            <p className="text-xs text-subtle">File tersedia di browser tempat lomba disimpan.</p>
          </section>
        )}

        <div className="p-5 sm:p-6 rounded-2xl bg-canvas">
          <h2 className="font-display text-xl font-semibold text-ink mb-3">Aturan teknis</h2>
          <p className="text-[15px] text-body whitespace-pre-line leading-[1.6]">
            {competition.ringkasan_aturan}
          </p>
        </div>
        <GuidebookFindings result={competition} />
      </div>

      {/* HEADER SECTION BERKAS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">
            Berkas wajib
          </h2>
          <p className="text-sm text-faint mt-1">
            Berkas <strong className="text-accent-700">Per Tim</strong> memakai 1 slot tunggal, sedangkan{' '}
            <strong className="text-amber-700">Per Orang</strong> otomatis menampilkan {activeRoster.length} slot khusus untuk{' '}
            <strong className="text-ink">{activeRoster.join(', ')}</strong>.
          </p>
        </div>
        <TactileButton
          variant="secondary"
          size="sm"
          onClick={() => setShowAddBerkasModal(true)}
          className="shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah berkas</span>
        </TactileButton>
      </div>

      {/* DIALOG TAMBAH BERKAS */}
      <Dialog
        open={showAddBerkasModal}
        onClose={() => setShowAddBerkasModal(false)}
        as="form"
        onSubmit={handleAddCustomBerkas}
        title="Tambah berkas"
        description="Salin nama file persis seperti yang diminta guidebook."
        footer={
          <>
            <TactileButton variant="ghost" onClick={() => setShowAddBerkasModal(false)}>
              Batal
            </TactileButton>
            <TactileButton type="submit" variant="primary">
              Simpan berkas
            </TactileButton>
          </>
        }
      >
        <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
          <FieldRow label="Nama berkas" htmlFor="nb-nama">
            <input
              id="nb-nama"
              type="text"
              required
              autoFocus
              placeholder="Full paper, pitch deck…"
              value={newBerkasForm.nama_berkas}
              onChange={(e) => setNewBerkasForm({ ...newBerkasForm, nama_berkas: e.target.value })}
              className={fieldInputClass}
            />
          </FieldRow>
          <FieldRow label="Nama file" htmlFor="nb-format">
            <input
              id="nb-format"
              type="text"
              required
              placeholder="PitchDeck_OkChamp_UNESA.pdf"
              value={newBerkasForm.format_penamaan}
              onChange={(e) => setNewBerkasForm({ ...newBerkasForm, format_penamaan: e.target.value })}
              className={`${fieldInputClass} font-code text-[14px]`}
            />
          </FieldRow>
          <FieldRow label="Jenis" htmlFor="nb-tipe">
            <select
              id="nb-tipe"
              value={newBerkasForm.tipe}
              onChange={(e) => setNewBerkasForm({ ...newBerkasForm, tipe: e.target.value })}
              className={`${fieldInputClass} cursor-pointer`}
            >
              <option value="Karya">Karya</option>
              <option value="Admin">Administrasi</option>
            </select>
          </FieldRow>
          <FieldRow label="Pengumpulan" htmlFor="nb-sifat">
            <select
              id="nb-sifat"
              value={newBerkasForm.sifat}
              onChange={(e) => setNewBerkasForm({ ...newBerkasForm, sifat: e.target.value })}
              className={`${fieldInputClass} cursor-pointer`}
            >
              <option value="Per Tim">Satu file untuk tim</option>
              <option value="Per Orang">Satu file per anggota ({activeRoster.length})</option>
            </select>
          </FieldRow>
          <FieldRow label="Ukuran maks." htmlFor="nb-size">
            <input
              id="nb-size"
              type="text"
              placeholder="5 MB"
              value={newBerkasForm.max_size}
              onChange={(e) => setNewBerkasForm({ ...newBerkasForm, max_size: e.target.value })}
              className={`${fieldInputClass} tabular-nums`}
            />
          </FieldRow>
        </Panel>
      </Dialog>

      {/* DAFTAR KARTU BERKAS */}
      <div className="space-y-5">
        {(competition.berkas || []).map((berkas, berkasIdx) => {
          const isPerTim = berkas.sifat === 'Per Tim';
          const isComplete = isBerkasComplete(berkas, activeRoster);
          const submissions = berkas.submissions || {};
          const uploadedMembers = activeRoster.filter((m) => hasFileEntry(submissions[m]));

          const isKtmRelated =
            berkas.nama_berkas.toLowerCase().includes('ktm') ||
            berkas.nama_berkas.toLowerCase().includes('kartu tanda mahasiswa');

          const teamSub = berkas.teamSubmission;
          const guidebookLimitBytes = parseGuidebookMaxSizeToBytes(berkas.max_size);
          const isOverGuidebookSize =
            teamSub && guidebookLimitBytes && teamSub.sizeBytes > guidebookLimitBytes;

          const uploadedAtLabel = (iso) =>
            iso
              ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
              : 'baru saja';
          const fileAccept = '.pdf,.doc,.docx,.zip,.rar,.ppt,.pptx,image/*';
          const ghostBtn =
            'inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[32px] px-3 rounded-full text-xs text-subtle hover:text-ink hover:bg-surface-strong transition active:scale-95';
          const pillBtn =
            'cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[32px] px-3.5 rounded-full text-xs transition active:scale-95';

          return (
            <article
              key={berkas.id || berkasIdx}
              className={`bg-canvas rounded-2xl overflow-hidden ${isComplete ? 'ring-1 ring-emerald-400/40' : ''}`}
            >
              {/* KEPALA KARTU */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-faint">
                      <span>{berkas.tipe}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => handleToggleSifatBerkas(berkasIdx)}
                        title="Ganti mode: satu file tim atau satu file per orang"
                        className="inline-flex items-center gap-1 text-accent-700 hover:underline"
                      >
                        {berkas.sifat}
                        <ArrowLeftRight className="w-3 h-3" />
                      </button>
                      {berkas.max_size && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>maks. {berkas.max_size}</span>
                        </>
                      )}
                    </p>
                    <h3 className="text-[17px] font-semibold text-ink leading-snug">{berkas.nama_berkas}</h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs shrink-0 ${
                      isComplete ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isComplete ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                    {isPerTim
                      ? isComplete
                        ? 'File tim siap'
                        : 'Belum diunggah'
                      : `${uploadedMembers.length} dari ${activeRoster.length} terkumpul`}
                  </span>
                </div>

                {/* NAMA FILE */}
                <div className="flex items-center gap-2 rounded-xl bg-surface pl-4 pr-1.5 min-h-[44px]">
                  <span className="text-xs text-faint shrink-0">Nama file</span>
                  <code className="flex-1 min-w-0 truncate font-code text-[13px] text-body">
                    {berkas.format_penamaan || 'Belum ditetapkan'}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyFilename(berkas.id, berkas.format_penamaan)}
                    disabled={!berkas.format_penamaan}
                    className={`${ghostBtn} shrink-0 disabled:opacity-40`}
                  >
                    {copiedId === berkas.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === berkas.id ? 'Tersalin' : 'Salin'}
                  </button>
                </div>

                <GuidebookRequirementSource item={berkas} />
              </div>

              {isPerTim ? (
                /* SATU FILE UNTUK SELURUH TIM */
                <div className="border-t border-line/70 px-5 sm:px-6 py-4">
                  {hasFileEntry(teamSub) ? (
                    <div className="flex flex-col md:flex-row md:items-center gap-4">
                      <span
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isOverGuidebookSize ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        <FileText className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] text-ink truncate">{teamSub.fileName}</p>
                        <p className="text-xs text-faint mt-0.5">
                          <span className={isOverGuidebookSize ? 'text-rose-700' : ''}>
                            {formatBytesToMB(teamSub.sizeBytes)}
                            {guidebookLimitBytes && isOverGuidebookSize ? ` · melebihi ${berkas.max_size}` : ''}
                          </span>
                          {' · '}
                          {teamSub.uploadedBy || competition.pic}, {uploadedAtLabel(teamSub.uploadedAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenPreview(teamSub.fileId, `${berkas.nama_berkas} (File Tim)`)}
                          className={ghostBtn}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Lihat
                        </button>
                        <label className={`${ghostBtn} cursor-pointer`}>
                          {uploadingKey === `team-${berkasIdx}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          Ganti
                          <input
                            type="file"
                            accept={fileAccept}
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                handleTeamFileUpload(berkasIdx, e.target.files[0]);
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveTeamFile(berkasIdx)}
                          aria-label="Hapus file tim"
                          className={`${ghostBtn} hover:!text-rose-700`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadTeamFileAutoRename(berkas)}
                          className={`${pillBtn} bg-accent-600 hover:bg-accent-500 text-on-accent ml-1`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          Unduh dengan nama benar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <p className="flex-1 text-sm text-subtle">
                        Satu file untuk seluruh tim. PDF, DOCX, ZIP, PPTX, atau gambar, maks. 50 MB.
                      </p>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[32px] pl-3.5 pr-2 rounded-full bg-surface text-xs text-subtle">
                          Oleh
                          <select
                            value={teamUploaderActor}
                            onChange={(e) => setTeamUploaderActor(e.target.value)}
                            aria-label="Pengunggah"
                            className="bg-transparent text-ink outline-none cursor-pointer"
                          >
                            {activeRoster.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className={`${pillBtn} bg-accent-600 hover:bg-accent-500 text-on-accent`}>
                          {uploadingKey === `team-${berkasIdx}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          {uploadingKey === `team-${berkasIdx}` ? 'Menyimpan…' : 'Unggah file tim'}
                          <input
                            type="file"
                            accept={fileAccept}
                            className="hidden"
                            disabled={uploadingKey === `team-${berkasIdx}`}
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                handleTeamFileUpload(berkasIdx, e.target.files[0]);
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* SATU FILE PER ANGGOTA: list ala Apple */
                <>
                  <ul className="border-t border-line/70 divide-y divide-line/70">
                    {activeRoster.map((memberName) => {
                      const sub = submissions[memberName];
                      const has = hasFileEntry(sub);
                      const isUploadingThis = uploadingKey === `${berkasIdx}-${memberName}`;
                      const vaultHasKtm = Boolean(membersProfile[memberName]?.ktmFileId);
                      const meta = getMemberBadgeMeta(
                        memberName,
                        membersProfile[memberName],
                        Math.max(0, teamMembers.indexOf(memberName))
                      );
                      const previewTitle = `${berkas.nama_berkas} — ${memberName}`;
                      return (
                        <li key={memberName} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 sm:px-6 py-3.5">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {has && sub.thumbUrl ? (
                              <button
                                type="button"
                                onClick={() => onOpenPreview(sub.fileId, previewTitle)}
                                aria-label={`Lihat file ${memberName}`}
                                className="shrink-0"
                              >
                                <img src={sub.thumbUrl} alt="" className="w-10 h-10 rounded-lg object-cover" />
                              </button>
                            ) : (
                              <span
                                aria-hidden="true"
                                className={`w-10 h-10 rounded-full border flex items-center justify-center text-sm font-semibold shrink-0 ${meta.bgClass}`}
                              >
                                {memberName[0]?.toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-[15px] text-ink">{memberName}</p>
                              <p className={`text-xs truncate ${has ? 'text-emerald-700' : 'text-faint'}`}>
                                {has ? `${sub.fileName} · ${formatBytesToMB(sub.sizeBytes)}` : 'Belum ada file'}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                            {has && (
                              <>
                                <button type="button" onClick={() => onOpenPreview(sub.fileId, previewTitle)} className={ghostBtn}>
                                  <Eye className="w-3.5 h-3.5" />
                                  Lihat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMemberSubmission(berkasIdx, memberName)}
                                  aria-label={`Hapus file ${memberName}`}
                                  className={`${ghostBtn} hover:!text-rose-700`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {isKtmRelated && !has && (
                              <button
                                type="button"
                                onClick={() => handlePullKtmFromVault(berkasIdx, memberName)}
                                disabled={!vaultHasKtm}
                                title={vaultHasKtm ? 'Pakai KTM yang tersimpan di halaman Tim' : 'KTM belum diunggah di halaman Tim'}
                                className={`${ghostBtn} disabled:opacity-40 disabled:cursor-not-allowed`}
                              >
                                <FolderArchive className="w-3.5 h-3.5" />
                                Pakai KTM dari Tim
                              </button>
                            )}
                            <label
                              className={`${pillBtn} ${
                                has
                                  ? 'text-subtle hover:text-ink hover:bg-surface-strong'
                                  : 'border border-accent-600/70 text-accent-700 hover:bg-surface'
                              }`}
                            >
                              {isUploadingThis ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
                              )}
                              {has ? 'Ganti' : 'Unggah'}
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                className="hidden"
                                disabled={isUploadingThis}
                                onChange={(e) => {
                                  if (e.target.files?.[0]) {
                                    handleMemberFileUpload(berkasIdx, memberName, e.target.files[0]);
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="border-t border-line/70 bg-surface-soft px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm text-subtle">
                      Gabungkan file semua anggota jadi satu PDF bernama{' '}
                      <span className="text-ink">{berkas.format_penamaan || 'berkas tim'}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleMergeAndDownload(berkas)}
                      disabled={uploadedMembers.length === 0 || mergingId === berkas.id}
                      className={`${pillBtn} bg-accent-600 hover:bg-accent-500 text-on-accent disabled:opacity-40 disabled:cursor-not-allowed shrink-0`}
                    >
                      {mergingId === berkas.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {mergingId === berkas.id
                        ? 'Menggabungkan…'
                        : `Gabungkan & unduh (${uploadedMembers.length}/${activeRoster.length})`}
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
