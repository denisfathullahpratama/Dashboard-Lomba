import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IdCard,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Eye,
  Trash2,
  Loader2,
  Upload,
  CheckCircle2,
  Users,
  UserPlus,
  UserMinus,
  SlidersHorizontal,
  Plus,
  X
} from 'lucide-react';
import {
  INITIAL_BIODATA_FIELDS,
  MAX_SYSTEM_FILE_SIZE_BYTES,
  TEAM_MEMBERS,
  getMemberBadgeMeta
} from '../lib/constants';
import { deleteLargeFileFromIDB, saveLargeFileToIDB } from '../lib/idb';
import {
  removeMemberProfile,
  saveMemberProfile,
  saveTeamConfig
} from '../lib/storage';
import { formatBytesToMB, generateImageThumbnail, slugifyFieldKey } from '../lib/utils';
import { TactileButton } from './TactileButton';

export function ProfilTimView({
  teamMembers = TEAM_MEMBERS,
  biodataFields = INITIAL_BIODATA_FIELDS,
  membersProfile,
  user,
  showToast,
  onOpenPreview
}) {
  const [draftProfiles, setDraftProfiles] = useState(membersProfile);
  const [savingMember, setSavingMember] = useState(null);
  const [uploadingKtmMember, setUploadingKtmMember] = useState(null);
  const [copiedAllBio, setCopiedAllBio] = useState(false);

  // Modal & Form Tambah Anggota Tim
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Anggota Tim');
  const [addingMember, setAddingMember] = useState(false);

  // Panel Kelola Kolom Biodata
  const [showFieldsManager, setShowFieldsManager] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldMono, setNewFieldMono] = useState(false);

  // Konfirmasi hapus anggota
  const [confirmRemoveMember, setConfirmRemoveMember] = useState(null);

  // Hanya timpa draft anggota yang data tersimpannya benar-benar berubah,
  // supaya ketikan yang belum disimpan di kartu lain tidak hilang saat sinkron.
  const prevSavedRef = useRef(membersProfile);
  useEffect(() => {
    const prevSaved = prevSavedRef.current;
    prevSavedRef.current = membersProfile;
    setDraftProfiles((prevDrafts) => {
      const next = {};
      for (const key of Object.keys(membersProfile)) {
        const savedChanged =
          JSON.stringify(prevSaved?.[key]) !== JSON.stringify(membersProfile[key]);
        next[key] = savedChanged || !prevDrafts[key] ? membersProfile[key] : prevDrafts[key];
      }
      return next;
    });
  }, [membersProfile]);

  const handleFieldChange = (memberKey, field, value) => {
    setDraftProfiles((prev) => ({
      ...prev,
      [memberKey]: {
        ...(prev[memberKey] || {}),
        [field]: value
      }
    }));
  };

  const handleSaveProfile = async (memberKey) => {
    if (!user) return;
    setSavingMember(memberKey);
    try {
      const dataToSave = draftProfiles[memberKey] || { id: memberKey };
      await saveMemberProfile(memberKey, dataToSave, true);
      showToast(`Biodata permanen ${memberKey} berhasil disimpan!`);
    } catch (err) {
      showToast('Gagal menyimpan profil: ' + err.message, 'error');
    } finally {
      setSavingMember(null);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = newMemberName.trim();
    if (!cleanName) return;

    const duplicate = teamMembers.some(
      (m) => m.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      showToast(`Anggota bernama "${cleanName}" sudah ada di tim.`, 'error');
      return;
    }

    setAddingMember(true);
    try {
      const newProfile = {
        id: cleanName,
        role: newMemberRole.trim() || 'Anggota Tim',
        ktmFileId: '',
        ktmFileName: '',
        ktmMimeType: '',
        ktmSizeBytes: 0,
        ktmThumbUrl: ''
      };
      biodataFields.forEach((f) => {
        newProfile[f.key] = '';
      });

      const nextOrder = [...teamMembers, cleanName];
      await saveMemberProfile(cleanName, newProfile, false);
      await saveTeamConfig({ memberOrder: nextOrder });

      setNewMemberName('');
      setNewMemberRole('Anggota Tim');
      setShowAddMemberModal(false);
      showToast(`${cleanName} berhasil ditambahkan ke skuad tim!`);
    } catch (err) {
      showToast('Gagal menambahkan anggota: ' + err.message, 'error');
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (memberKey) => {
    if (!user) return;
    if (teamMembers.length <= 1) {
      showToast('Minimal harus ada 1 anggota di dalam tim.', 'error');
      return;
    }
    try {
      const ktmId = membersProfile[memberKey]?.ktmFileId;
      if (ktmId) {
        await deleteLargeFileFromIDB(ktmId);
      }
      const nextOrder = teamMembers.filter((m) => m !== memberKey);
      await saveTeamConfig({ memberOrder: nextOrder });
      await removeMemberProfile(memberKey);
      setConfirmRemoveMember(null);
      showToast(`${memberKey} dihapus dari daftar anggota tim.`);
    } catch (err) {
      showToast('Gagal menghapus anggota: ' + err.message, 'error');
    }
  };

  const handleAddBiodataField = async (e) => {
    e.preventDefault();
    const label = newFieldLabel.trim();
    if (!label) return;
    let key = slugifyFieldKey(label);
    if (biodataFields.some((f) => f.key === key)) {
      key = `${key}_${Date.now().toString().slice(-4)}`;
    }
    const nextFields = [
      ...biodataFields,
      { key, label, type: 'text', mono: newFieldMono }
    ];
    try {
      await saveTeamConfig({ biodataFields: nextFields });
      setNewFieldLabel('');
      setNewFieldMono(false);
      showToast(`Kolom biodata "${label}" ditambahkan untuk seluruh anggota!`);
    } catch (err) {
      showToast('Gagal menambah kolom biodata: ' + err.message, 'error');
    }
  };

  const handleRemoveBiodataField = async (fieldKey) => {
    if (biodataFields.length <= 1) {
      showToast('Minimal harus ada 1 kolom biodata.', 'error');
      return;
    }
    const target = biodataFields.find((f) => f.key === fieldKey);
    const nextFields = biodataFields.filter((f) => f.key !== fieldKey);
    try {
      await saveTeamConfig({ biodataFields: nextFields });
      showToast(`Kolom "${target?.label || fieldKey}" dihapus.`);
    } catch (err) {
      showToast('Gagal menghapus kolom biodata: ' + err.message, 'error');
    }
  };

  const handleUploadVaultKtm = async (memberKey, file) => {
    if (!file || !user) return;
    if (file.size > MAX_SYSTEM_FILE_SIZE_BYTES) {
      showToast('Ukuran file KTM maksimal 50 MB.', 'error');
      return;
    }

    setUploadingKtmMember(memberKey);
    try {
      const existingFileId = membersProfile[memberKey]?.ktmFileId;
      const fileId = existingFileId || `vault_ktm_${memberKey}_${Date.now()}`;

      await saveLargeFileToIDB(fileId, file, {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream'
      });

      const thumbUrl = await generateImageThumbnail(file);

      await saveMemberProfile(
        memberKey,
        {
          ...(draftProfiles[memberKey] || {}),
          id: memberKey,
          ktmFileId: fileId,
          ktmFileName: file.name,
          ktmMimeType: file.type || 'application/octet-stream',
          ktmSizeBytes: file.size,
          ktmThumbUrl: thumbUrl
        },
        true
      );

      showToast(`Scan KTM ${memberKey} (${formatBytesToMB(file.size)}) tersimpan di Profil Tim!`);
    } catch (err) {
      showToast('Gagal mengunggah KTM: ' + err.message, 'error');
    } finally {
      setUploadingKtmMember(null);
    }
  };

  const handleDeleteVaultKtm = async (memberKey) => {
    if (!user) return;
    try {
      const existingFileId = membersProfile[memberKey]?.ktmFileId;
      if (existingFileId) {
        await deleteLargeFileFromIDB(existingFileId);
      }
      await saveMemberProfile(
        memberKey,
        {
          ktmFileId: '',
          ktmFileName: '',
          ktmMimeType: '',
          ktmSizeBytes: 0,
          ktmThumbUrl: ''
        },
        true
      );
      showToast(`File KTM ${memberKey} dihapus dari Profil Tim.`);
    } catch (err) {
      showToast('Gagal menghapus KTM: ' + err.message, 'error');
    }
  };

  const handleCopyAllMembersBiodata = () => {
    const blocks = teamMembers.map((key, idx) => {
      const p = draftProfiles[key] || {};
      const lines = biodataFields.map(
        (f) => `   - ${f.label.padEnd(14, ' ')}: ${p[f.key] || '-'}`
      );
      return `${idx + 1}. ${key} (${p.role || 'Anggota Tim'})\n${lines.join('\n')}`;
    });

    const text = `BIODATA LENGKAP TIM (${teamMembers.join(', ').toUpperCase()})\n==================================================\n\n${blocks.join(
      '\n\n'
    )}`;
    navigator.clipboard.writeText(text);
    setCopiedAllBio(true);
    showToast(`Biodata lengkap ${teamMembers.length} anggota berhasil disalin!`);
    setTimeout(() => setCopiedAllBio(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* HEADER PANEL PROFIL TIM */}
      <div className="relative overflow-hidden rounded-3xl bg-white border border-[#E4E2DA] p-6 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <img
            src="/assets/team-emblem.svg"
            alt="Emblem Tim"
            className="hidden sm:block w-14 h-14 shrink-0"
          />
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F3F1EA] border border-[#DFDDD4] mb-2.5">
              <Users className="w-3.5 h-3.5 text-lime-800" />
              <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-lime-900">
                SQUAD ROSTER ({teamMembers.length} ORG) • BIODATA DINAMIS
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111318] tracking-tight">
              Profil Tim & Brankas KTM
            </h2>
            <p className="text-sm text-[#525866] mt-1 max-w-xl">
              Tambah/kurangi anggota, sesuaikan kolom biodata kebutuhan lomba, dan simpan scan KTM permanen agar siap ditarik kapan saja.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => setShowFieldsManager(!showFieldsManager)}
          >
            <SlidersHorizontal className="w-4 h-4 text-lime-700" />
            <span>{showFieldsManager ? 'Tutup Kolom Biodata' : 'Atur Kolom Biodata'}</span>
          </TactileButton>

          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => setShowAddMemberModal(true)}
          >
            <UserPlus className="w-4 h-4 text-emerald-700" />
            <span>Tambah Anggota</span>
          </TactileButton>

          <TactileButton
            variant="primary"
            size="sm"
            onClick={handleCopyAllMembersBiodata}
          >
            {copiedAllBio ? (
              <>
                <Check className="w-4 h-4 text-[#C8F558]" />
                <span>Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#C8F558]" />
                <span>Copy Biodata ({teamMembers.length} Org)</span>
              </>
            )}
          </TactileButton>
        </div>
      </div>

      {/* PANEL KELOLA KOLOM BIODATA TIM */}
      <AnimatePresence>
        {showFieldsManager && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white border border-[#DCD9CE] rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#111318]">
                    Kelola Kolom Biodata Tiap Anggota
                  </h3>
                  <p className="text-xs text-[#525866]">
                    Tambahkan field khusus (misal: NIK, Ukuran Kaos, Angkatan, LinkedIn) atau hapus kolom yang tidak diperlukan.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F3F1EA] text-[#111318]">
                  {biodataFields.length} Kolom Aktif
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {biodataFields.map((field) => (
                  <div
                    key={field.key}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs font-semibold text-[#111318]"
                  >
                    <span>{field.label}</span>
                    {field.mono && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EFECE4] text-[#525866]">
                        MONO
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveBiodataField(field.key)}
                      title={`Hapus kolom ${field.label}`}
                      className="text-[#7C8290] hover:text-rose-600 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddBiodataField}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-[#F0EEE6]"
              >
                <input
                  type="text"
                  required
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="Nama kolom baru (misal: Angkatan, NIK, Ukuran Kaos)"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs text-[#111318] focus:border-[#111318] focus:outline-none"
                />
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs font-medium text-[#374151] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newFieldMono}
                    onChange={(e) => setNewFieldMono(e.target.checked)}
                    className="rounded accent-[#111318]"
                  />
                  <span>Font Monospace (ID/Nomor)</span>
                </label>
                <TactileButton type="submit" variant="primary" size="sm">
                  <Plus className="w-3.5 h-3.5 text-[#C8F558]" />
                  <span>Tambah Kolom</span>
                </TactileButton>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GRID KARTU ANGGOTA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {teamMembers.map((memberKey, idx) => {
          const profile = draftProfiles[memberKey] || { id: memberKey };
          const savedProfile = membersProfile[memberKey] || {};
          const hasKtm = Boolean(savedProfile.ktmFileId);
          const meta = getMemberBadgeMeta(memberKey, profile, idx);

          return (
            <motion.div
              key={memberKey}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.25 }}
              className="bg-white border border-[#E4E2DA] rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[#F0EEE6]">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center font-display font-extrabold text-base ring-1 shrink-0 ${meta.bgClass} ${meta.ringClass}`}
                  >
                    {memberKey[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-lg font-bold text-[#111318]">
                        {memberKey}
                      </h3>
                      <input
                        type="text"
                        value={profile.role ?? meta.role}
                        onChange={(e) => handleFieldChange(memberKey, 'role', e.target.value)}
                        title="Klik untuk ubah peran anggota"
                        className="font-metric text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#F3F1EA] text-[#374151] border border-[#E4E2DA] focus:border-[#111318] focus:outline-none w-40"
                      />
                    </div>
                    <p className="font-mono text-[11px] text-[#646A78] mt-1 truncate">
                      {profile.nim || 'NIM belum diisi'} • {profile.prodi || 'Prodi belum diisi'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {hasKtm ? (
                    <span className="inline-flex items-center gap-1 font-metric text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>KTM Siap</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-metric text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>KTM Kosong</span>
                    </span>
                  )}

                  {teamMembers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveMember(memberKey)}
                      title={`Keluarkan ${memberKey} dari tim`}
                      className="p-1.5 rounded-lg text-[#7C8290] hover:text-rose-600 hover:bg-rose-50 transition"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* DYNAMIC BIODATA FIELDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {biodataFields.map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                      {field.label}
                    </label>
                    <input
                      type={field.type || 'text'}
                      value={profile[field.key] || ''}
                      onChange={(e) =>
                        handleFieldChange(memberKey, field.key, e.target.value)
                      }
                      placeholder={`Isi ${field.label}...`}
                      className={`w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#111318] focus:outline-none ${
                        field.mono ? 'font-mono font-medium' : ''
                      }`}
                    />
                  </div>
                ))}
              </div>

              {/* AREA SCAN KTM PERMANEN */}
              <div className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#E4E2DA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {savedProfile.ktmThumbUrl ? (
                    <img
                      src={savedProfile.ktmThumbUrl}
                      alt={`KTM ${memberKey}`}
                      onClick={() =>
                        onOpenPreview(savedProfile.ktmFileId, `Scan KTM — ${memberKey}`)
                      }
                      className="w-12 h-12 rounded-xl object-cover border border-[#DCD9CE] cursor-pointer"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#DCD9CE] flex items-center justify-center text-[#7C8290]">
                      <IdCard className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-semibold text-[#111318]">
                      {hasKtm ? savedProfile.ktmFileName : 'Scan KTM Belum Diunggah'}
                    </p>
                    <p className="font-mono text-[11px] text-[#646A78] mt-0.5">
                      {hasKtm
                        ? `${formatBytesToMB(savedProfile.ktmSizeBytes)} • Siap ditarik ke semua lomba`
                        : 'PDF, JPG, atau PNG (Maks 50 MB)'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {hasKtm && (
                    <>
                      <TactileButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          onOpenPreview(savedProfile.ktmFileId, `Scan KTM — ${memberKey}`)
                        }
                        title="Lihat KTM"
                        className="!p-2"
                      >
                        <Eye className="w-4 h-4 text-[#111318]" />
                      </TactileButton>
                      <TactileButton
                        variant="danger"
                        size="sm"
                        onClick={() => handleDeleteVaultKtm(memberKey)}
                        title="Hapus KTM"
                        className="!p-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </TactileButton>
                    </>
                  )}

                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F3F1EA] border border-[#DCD9CE] text-xs font-semibold text-[#111318] shadow-sm transition active:scale-95">
                    {uploadingKtmMember === memberKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-lime-700" />
                    )}
                    <span>{hasKtm ? 'Ganti KTM' : 'Upload KTM'}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={uploadingKtmMember === memberKey}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleUploadVaultKtm(memberKey, e.target.files[0]);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <TactileButton
                  variant="emerald"
                  size="sm"
                  onClick={() => handleSaveProfile(memberKey)}
                  disabled={savingMember === memberKey}
                >
                  {savingMember === memberKey ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan Profil {memberKey}</span>
                </TactileButton>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* MODAL TAMBAH ANGGOTA BARU */}
      <AnimatePresence>
        {showAddMemberModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddMemberModal(false)}
            className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E4E2DA] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#EFECE4]">
                <h3 className="font-display text-lg font-bold text-[#111318] flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-emerald-700" />
                  <span>Tambah Anggota Tim Baru</span>
                </h3>
                <button
                  onClick={() => setShowAddMemberModal(false)}
                  className="text-[#646A78] hover:text-[#111318]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAddMember} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Nama Panggilan / ID Anggota
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Bima, Raka, Sinta"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Peran / Divisi di Tim
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Hustler & Pitching"
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowAddMemberModal(false)}
                  >
                    Batal
                  </TactileButton>
                  <TactileButton type="submit" variant="primary" size="sm" disabled={addingMember}>
                    {addingMember && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Tambah ke Tim</span>
                  </TactileButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL KONFIRMASI HAPUS ANGGOTA */}
      <AnimatePresence>
        {confirmRemoveMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmRemoveMember(null)}
            className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E4E2DA] rounded-3xl max-w-md w-full p-6 shadow-2xl"
            >
              <h3 className="font-display text-lg font-bold text-[#111318] flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600">
                  <UserMinus className="w-5 h-5" />
                </span>
                <span>Keluarkan {confirmRemoveMember} dari Tim?</span>
              </h3>
              <p className="text-sm text-[#525866] mt-3 leading-relaxed">
                Profil dan KTM milik <strong>{confirmRemoveMember}</strong> akan dihapus dari brankas tim.
              </p>
              <div className="flex justify-end gap-2.5 mt-6">
                <TactileButton variant="secondary" onClick={() => setConfirmRemoveMember(null)}>
                  Batal
                </TactileButton>
                <TactileButton
                  variant="danger"
                  onClick={() => handleRemoveMember(confirmRemoveMember)}
                  className="!bg-rose-600 hover:!bg-rose-700 !text-white !border-rose-700"
                >
                  Ya, Keluarkan
                </TactileButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
