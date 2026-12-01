import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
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
  TEAM_MEMBERS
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TactileButton variant="secondary" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Radar Lomba</span>
        </TactileButton>

        <div className="flex items-center gap-2">
          <select
            value={competition.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-[#DCD9CE] font-metric text-xs font-bold text-[#111318] focus:outline-none focus:border-[#111318] shadow-sm"
          >
            <option value="Riset">Status: Riset</option>
            <option value="Proses">Status: Proses</option>
            <option value="QC">Status: QC Akhir</option>
            <option value="Submitted">Status: Submitted</option>
          </select>

          <TactileButton
            variant="danger"
            onClick={() => onRequestDelete(competition.id)}
            title="Hapus Lomba"
            className="!p-2.5"
          >
            <Trash2 className="w-4 h-4" />
          </TactileButton>
        </div>
      </div>

      {/* PANEL DOSSIER LOMBA */}
      <div className="bg-white border border-[#E4E2DA] rounded-3xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span
                className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg border ${badge.className}`}
              >
                {competition.deadline ? `${badge.label} (${competition.deadline})` : 'Deadline belum ditetapkan'}
              </span>
              <span className="font-metric text-xs px-2.5 py-1 rounded-lg bg-[#F3F1EA] text-[#111318] border border-[#E4E2DA] font-semibold">
                PIC: {competition.pic}
              </span>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-[#F3F1EA] text-[#525866] border border-[#E4E2DA] font-medium">
                Tim: {competition.nama_tim || DEFAULT_TEAM_NAME}
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111318] leading-tight">
              {competition.nama_lomba}
            </h2>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-lime-100 border border-lime-300 text-xs">
                <UserCheck className="w-4 h-4 text-lime-800 shrink-0" />
                <span className="font-metric font-bold text-lime-900">
                  Lineup ({activeRoster.length}/{maxMembers}):
                </span>
                <span className="font-bold text-[#111318]">
                  {activeRoster.join(', ')}
                </span>
              </div>

              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => setShowLineupEditor(!showLineupEditor)}
              >
                <Users className="w-3.5 h-3.5 text-lime-700" />
                <span>{showLineupEditor ? 'Tutup Lineup' : 'Atur Lineup Tim'}</span>
              </TactileButton>

              <TactileButton
                variant="secondary"
                size="sm"
                onClick={handleCopyRosterBiodata}
                className={copiedRosterBio ? '!border-emerald-500 !text-emerald-700 !bg-emerald-50' : ''}
              >
                {copiedRosterBio ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Biodata Lineup Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Copy Biodata ({activeRoster.length} Org)</span>
                  </>
                )}
              </TactileButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {competition.link_guidebook && competition.link_guidebook !== '-' && (
              <a
                href={competition.link_guidebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F3F1EA] text-[#111318] text-xs font-semibold border border-[#DCD9CE] shadow-sm transition"
              >
                <FileText className="w-4 h-4 text-lime-700" />
                <span>Buka Guidebook</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#7C8290]" />
              </a>
            )}
            {competition.link_submit && competition.link_submit !== '-' && (
              <a
                href={competition.link_submit}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111318] hover:bg-[#1E222B] text-white text-xs font-bold shadow-sm transition"
              >
                <Send className="w-4 h-4 text-[#C8F558]" />
                <span>Portal Submit Lomba</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
              </a>
            )}
          </div>
        </div>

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
            <h3 className="text-sm font-bold text-[#111318]">Lampiran guidebook</h3>
            <ul className="flex flex-wrap gap-2">
              {competition.guidebookFiles.map(({ fileId, fileName }) => (
                <li key={fileId} className="min-w-0">
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenPreview(fileId, fileName)}
                    className="!whitespace-normal text-left"
                  >
                    <FileText className="w-4 h-4 shrink-0 text-lime-700" />
                    <span className="break-all">{fileName}</span>
                  </TactileButton>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#525866]">File tersedia di browser tempat lomba disimpan.</p>
          </section>
        )}

        <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#E4E2DA]">
          <div className="flex items-center gap-2 font-metric text-[11px] font-bold uppercase tracking-[0.12em] text-lime-800 mb-2">
            <Info className="w-4 h-4" />
            <span>Bedah Aturan Teknis Guidebook</span>
          </div>
          <p className="text-sm text-[#374151] whitespace-pre-line leading-relaxed">
            {competition.ringkasan_aturan}
          </p>
        </div>
        <GuidebookFindings result={competition} />
      </div>

      {/* HEADER SECTION BERKAS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#111318]">
            Rincian Berkas Wajib ({activeRoster.length} Peserta Lineup)
          </h3>
          <p className="text-xs text-[#525866] mt-0.5">
            Berkas <strong className="text-blue-700">Per Tim</strong> memakai 1 slot tunggal, sedangkan{' '}
            <strong className="text-amber-700">Per Orang</strong> otomatis menampilkan {activeRoster.length} slot khusus untuk{' '}
            <strong className="text-[#111318]">{activeRoster.join(', ')}</strong>.
          </p>
        </div>
        <TactileButton
          variant="secondary"
          size="sm"
          onClick={() => setShowAddBerkasModal(true)}
          className="shrink-0"
        >
          <Plus className="w-4 h-4 text-lime-700" />
          <span>Tambah Syarat Berkas</span>
        </TactileButton>
      </div>

      {/* MODAL TAMBAH SYARAT BERKAS */}
      <AnimatePresence>
        {showAddBerkasModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddBerkasModal(false)}
            className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E4E2DA] rounded-3xl max-w-lg w-full p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-display text-lg font-bold text-[#111318]">
                  Tambah Syarat Berkas Lomba
                </h4>
                <button
                  onClick={() => setShowAddBerkasModal(false)}
                  className="text-[#646A78] hover:text-[#111318]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAddCustomBerkas} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Nama Berkas / Syarat
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Full Paper / Pitch Deck / Surat Orisinalitas"
                    value={newBerkasForm.nama_berkas}
                    onChange={(e) =>
                      setNewBerkasForm({ ...newBerkasForm, nama_berkas: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Format Penamaan Eksak (Sesuai Guidebook)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: PitchDeck_OkChamp_UNESA.pdf"
                    value={newBerkasForm.format_penamaan}
                    onChange={(e) =>
                      setNewBerkasForm({ ...newBerkasForm, format_penamaan: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm font-mono text-emerald-700 focus:border-[#111318] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">Tipe</label>
                    <select
                      value={newBerkasForm.tipe}
                      onChange={(e) => setNewBerkasForm({ ...newBerkasForm, tipe: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318]"
                    >
                      <option value="Karya">Karya</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">Sifat</label>
                    <select
                      value={newBerkasForm.sifat}
                      onChange={(e) => setNewBerkasForm({ ...newBerkasForm, sifat: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318]"
                    >
                      <option value="Per Tim">Per Tim (1 Slot)</option>
                      <option value="Per Orang">Per Orang ({activeRoster.length} Slot)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      Max Size
                    </label>
                    <input
                      type="text"
                      value={newBerkasForm.max_size}
                      onChange={(e) =>
                        setNewBerkasForm({ ...newBerkasForm, max_size: e.target.value })
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] font-mono text-sm text-[#111318]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowAddBerkasModal(false)}
                  >
                    Batal
                  </TactileButton>
                  <TactileButton type="submit" variant="primary" size="sm">
                    Simpan Syarat
                  </TactileButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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

          return (
            <div
              key={berkas.id || berkasIdx}
              className={`bg-white border rounded-2xl p-5 transition shadow-sm ${
                isComplete ? 'border-emerald-300' : 'border-[#E4E2DA]'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#F0EEE6]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-metric text-[11px] font-bold uppercase px-2 py-0.5 rounded-md border ${
                        berkas.tipe === 'Karya'
                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                          : 'bg-[#F3F1EA] text-[#374151] border-[#E4E2DA]'
                      }`}
                    >
                      {berkas.tipe}
                    </span>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleToggleSifatBerkas(berkasIdx)}
                      title="Klik untuk mengganti mode upload antara Per Tim (1 file) dan Per Orang"
                      className={`inline-flex items-center gap-1.5 font-metric text-xs font-semibold px-2.5 py-0.5 rounded-md border transition ${
                        isPerTim
                          ? 'bg-lime-100 text-lime-900 border-lime-300 hover:bg-lime-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>{berkas.sifat}</span>
                    </motion.button>

                    {berkas.max_size && (
                      <span className="font-mono text-xs text-[#646A78]">
                        Maks: <strong className="text-[#111318]">{berkas.max_size}</strong>
                      </span>
                    )}

                    {isComplete ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isPerTim
                          ? 'File Tim Siap'
                          : `Lengkap (${uploadedMembers.length}/${activeRoster.length})`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {isPerTim
                          ? 'Menunggu Upload Tim'
                          : `Terkumpul ${uploadedMembers.length}/${activeRoster.length}`}
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-base font-bold text-[#111318] mt-2">
                    {berkas.nama_berkas}
                  </h4>
                </div>

                {/* KOTAK FORMAT PENAMAAN EKSAK + COPY */}
                <div className="flex flex-wrap items-center gap-2 bg-[#FAF9F6] border border-[#E4E2DA] px-3.5 py-2.5 rounded-xl">
                  <div className="text-xs">
                    <span className="font-metric text-[#7C8290] block text-[10px] uppercase font-semibold tracking-wider">
                      Format Penamaan
                    </span>
                    <code className="text-emerald-800 font-mono font-semibold text-xs">
                      {berkas.format_penamaan || 'Belum ditetapkan'}
                    </code>
                  </div>
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopyFilename(berkas.id, berkas.format_penamaan)}
                    disabled={!berkas.format_penamaan}
                    className="ml-2"
                  >
                    {copiedId === berkas.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#525866]" />
                        <span>Copy Nama</span>
                      </>
                    )}
                  </TactileButton>
                </div>
              </div>

              <GuidebookRequirementSource item={berkas} />
              {isPerTim ? (
                <div className="mt-4">
                  {hasFileEntry(teamSub) ? (
                    <div
                      className={`p-4 rounded-xl border ${
                        isOverGuidebookSize
                          ? 'bg-rose-50/70 border-rose-200'
                          : 'bg-emerald-50/60 border-emerald-200'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-white border border-[#DCD9CE] flex items-center justify-center shrink-0">
                            <FileText className="w-6 h-6 text-emerald-700" />
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#111318] break-all">
                                {teamSub.fileName}
                              </span>
                              <span
                                className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                  isOverGuidebookSize
                                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                }`}
                              >
                                {formatBytesToMB(teamSub.sizeBytes)}{' '}
                                {guidebookLimitBytes && (isOverGuidebookSize
                                  ? `(Melebihi ${berkas.max_size}!)`
                                  : `(≤ ${berkas.max_size})`)}
                              </span>
                            </div>

                            <p className="text-xs text-[#525866]">
                              Diunggah oleh{' '}
                              <strong className="text-[#111318]">
                                {teamSub.uploadedBy || competition.pic}
                              </strong>{' '}
                              •{' '}
                              <span className="font-mono">
                                {teamSub.uploadedAt
                                  ? new Date(teamSub.uploadedAt).toLocaleString('id-ID', {
                                      day: '2-digit',
                                      month: 'short',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })
                                  : 'Baru saja'}
                              </span>
                            </p>

                            <p className="text-[11px] text-emerald-800 font-mono">
                              Output Auto-Rename: {berkas.format_penamaan}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <TactileButton
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              onOpenPreview(teamSub.fileId, `${berkas.nama_berkas} (File Tim)`)
                            }
                          >
                            <Eye className="w-3.5 h-3.5 text-[#111318]" />
                            <span>Preview</span>
                          </TactileButton>

                          <TactileButton
                            variant="emerald"
                            size="sm"
                            onClick={() => handleDownloadTeamFileAutoRename(berkas)}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download (Auto-Rename)</span>
                          </TactileButton>

                          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F3F1EA] text-xs font-semibold text-[#111318] border border-[#DCD9CE] shadow-sm transition active:scale-95">
                            {uploadingKey === `team-${berkasIdx}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5 text-amber-600" />
                            )}
                            <span>Ganti File</span>
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.zip,.rar,.ppt,.pptx,image/*"
                              className="hidden"
                              onChange={(e) => {
                                if (e.target.files?.[0]) {
                                  handleTeamFileUpload(berkasIdx, e.target.files[0]);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>

                          <TactileButton
                            variant="danger"
                            size="sm"
                            onClick={() => handleRemoveTeamFile(berkasIdx)}
                            title="Hapus Berkas Tim"
                            className="!p-2"
                          >
                            <Trash2 className="w-4 h-4" />
                          </TactileButton>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border-2 border-dashed border-[#DCD9CE] hover:border-[#111318]/45 bg-[#FAF9F6] p-6 transition">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-lime-100 border border-lime-300 flex items-center justify-center text-lime-800 shrink-0">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div>
                            <h5 className="font-display text-sm font-bold text-[#111318]">
                              Slot Upload Tunggal Tim (1 File Mewakili Seluruh Tim)
                            </h5>
                            <p className="text-xs text-[#525866] mt-0.5">
                              Mendukung PDF, DOCX, ZIP, PPTX, PNG, JPG •{' '}
                              <span className="font-mono text-emerald-800 font-semibold">
                                Maks 50 MB / file
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <div className="flex items-center gap-1.5 text-xs text-[#525866] bg-white border border-[#DCD9CE] px-2.5 py-2 rounded-xl">
                            <span>Pengunggah:</span>
                            <select
                              value={teamUploaderActor}
                              onChange={(e) => setTeamUploaderActor(e.target.value)}
                              className="bg-transparent text-[#111318] font-semibold focus:outline-none"
                            >
                              {activeRoster.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>

                          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111318] hover:bg-[#1E222B] text-white text-xs font-bold shadow-sm transition active:scale-95">
                            {uploadingKey === `team-${berkasIdx}` ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Menyimpan File...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4 text-[#C8F558]" />
                                <span>Pilih & Upload Berkas Tim</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.zip,.rar,.ppt,.pptx,image/*"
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
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div
                    className={`grid grid-cols-1 sm:grid-cols-2 ${
                      activeRoster.length === 3
                        ? 'lg:grid-cols-3'
                        : activeRoster.length >= 4
                        ? 'lg:grid-cols-4'
                        : 'lg:grid-cols-2'
                    } gap-3 mt-4`}
                  >
                    {activeRoster.map((memberName) => {
                      const sub = submissions[memberName];
                      const isUploadingThis = uploadingKey === `${berkasIdx}-${memberName}`;
                      const vaultHasKtm = Boolean(membersProfile[memberName]?.ktmFileId);

                      return (
                        <div
                          key={memberName}
                          className={`p-3.5 rounded-xl border transition flex flex-col justify-between ${
                            hasFileEntry(sub)
                              ? 'bg-emerald-50/60 border-emerald-200'
                              : 'bg-[#FAF9F6] border-[#E4E2DA]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-display text-sm font-bold text-[#111318]">
                                {memberName}
                              </span>
                              {hasFileEntry(sub) ? (
                                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                  {formatBytesToMB(sub.sizeBytes)}
                                </span>
                              ) : (
                                <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EFECE4] text-[#646A78]">
                                  KOSONG
                                </span>
                              )}
                            </div>

                            {hasFileEntry(sub) ? (
                              <div className="space-y-2">
                                {sub.thumbUrl ? (
                                  <img
                                    src={sub.thumbUrl}
                                    alt={`Bukti ${memberName}`}
                                    onClick={() =>
                                      onOpenPreview(
                                        sub.fileId,
                                        `${berkas.nama_berkas} — ${memberName}`
                                      )
                                    }
                                    className="w-full h-24 object-cover rounded-lg border border-[#DCD9CE] cursor-pointer hover:opacity-90"
                                  />
                                ) : (
                                  <div
                                    onClick={() =>
                                      onOpenPreview(
                                        sub.fileId,
                                        `${berkas.nama_berkas} — ${memberName}`
                                      )
                                    }
                                    className="w-full h-24 rounded-lg bg-white border border-[#DCD9CE] flex flex-col items-center justify-center p-2 text-center cursor-pointer hover:border-[#111318]/40"
                                  >
                                    <FileText className="w-6 h-6 text-rose-600 mb-1" />
                                    <span className="text-[11px] text-[#374151] line-clamp-2">
                                      {sub.fileName}
                                    </span>
                                  </div>
                                )}
                                <div className="flex items-center justify-between text-[11px] text-[#525866]">
                                  <span className="truncate max-w-[115px] font-mono">
                                    {sub.fileName}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenPreview(
                                          sub.fileId,
                                          `${berkas.nama_berkas} — ${memberName}`
                                        )
                                      }
                                      className="text-[#111318] hover:underline font-semibold"
                                    >
                                      Lihat
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveMemberSubmission(berkasIdx, memberName)
                                      }
                                      className="text-rose-600 hover:underline font-semibold"
                                    >
                                      Hapus
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-[#7C8290] py-5 text-center">
                                Belum ada file diunggah (Maks 50 MB)
                              </p>
                            )}
                          </div>

                          <div className="mt-3 space-y-1.5">
                            <label className="w-full cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#F3F1EA] border border-[#DCD9CE] text-xs font-semibold text-[#111318] transition active:scale-95">
                              {isUploadingThis ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5 text-lime-700" />
                              )}
                              <span>{hasFileEntry(sub) ? 'Ganti File' : 'Upload File'}</span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                className="hidden"
                                disabled={isUploadingThis}
                                onChange={(e) => {
                                  if (e.target.files?.[0]) {
                                    handleMemberFileUpload(
                                      berkasIdx,
                                      memberName,
                                      e.target.files[0]
                                    );
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>

                            {isKtmRelated && (
                              <button
                                type="button"
                                onClick={() => handlePullKtmFromVault(berkasIdx, memberName)}
                                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition active:scale-95 ${
                                  vaultHasKtm
                                    ? 'bg-lime-100 hover:bg-lime-200 text-lime-900 border-lime-300'
                                    : 'bg-[#F3F1EA] text-[#9CA3AF] border-[#E4E2DA] cursor-not-allowed'
                                }`}
                              >
                                <FolderArchive className="w-3.5 h-3.5" />
                                <span>Tarik KTM dari Profil</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#F0EEE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[#525866]">
                      Otomatis menyusun halaman untuk{' '}
                      <strong className="text-[#111318]">{activeRoster.join(', ')}</strong> lengkap dengan header Nama, NIM, Prodi & mengunduhnya sebagai{' '}
                      <span className="text-emerald-800 font-mono font-semibold">
                        {berkas.format_penamaan}
                      </span>
                    </p>

                    <TactileButton
                      variant="emerald"
                      size="sm"
                      onClick={() => handleMergeAndDownload(berkas)}
                      disabled={uploadedMembers.length === 0 || mergingId === berkas.id}
                      className="shrink-0"
                    >
                      {mergingId === berkas.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Menggabungkan PDF Tim...</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          <span>
                            Gabungkan & Download ({uploadedMembers.length}/{activeRoster.length})
                          </span>
                        </>
                      )}
                    </TactileButton>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
