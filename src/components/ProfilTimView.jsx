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
import { AlertDialog, Avatar, Dialog, FieldRow, PageHeader, Panel, Section, StatusDot, boxInputClass, fieldInputClass } from './ui';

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

  // Anggota yang sedang dibuka di panel detail
  const [selectedMember, setSelectedMember] = useState(teamMembers[0]);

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
      setSelectedMember(cleanName);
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

  const currentKey = teamMembers.includes(selectedMember) ? selectedMember : teamMembers[0];
  const currentIdx = Math.max(0, teamMembers.indexOf(currentKey));
  const current = draftProfiles[currentKey] || { id: currentKey };
  const currentSaved = membersProfile[currentKey] || {};
  const currentMeta = getMemberBadgeMeta(currentKey, current, currentIdx);
  const currentHasKtm = Boolean(currentSaved.ktmFileId);
  const isDirty = JSON.stringify(current) !== JSON.stringify(currentSaved);
  const ktmReadyCount = teamMembers.filter((m) => membersProfile[m]?.ktmFileId).length;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={`${teamMembers.length} anggota · ${ktmReadyCount} KTM siap`}
        title="Tim"
        subtitle="Biodata dan KTM tiap anggota, siap disalin ke formulir pendaftaran lomba."
        actions={
          <>
            <TactileButton variant="secondary" onClick={handleCopyAllMembersBiodata}>
              {copiedAllBio ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedAllBio ? 'Tersalin' : 'Salin biodata tim'}</span>
            </TactileButton>
            <TactileButton variant="primary" onClick={() => setShowAddMemberModal(true)}>
              <UserPlus className="w-4 h-4 text-on-accent" />
              <span>Tambah anggota</span>
            </TactileButton>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        {/* DAFTAR ANGGOTA */}
        <div className="space-y-3 lg:sticky lg:top-20">
          <Panel as="ul" className="overflow-hidden divide-y divide-line/70">
            {teamMembers.map((memberKey, idx) => {
              const p = draftProfiles[memberKey] || {};
              const meta = getMemberBadgeMeta(memberKey, p, idx);
              const ready = Boolean(membersProfile[memberKey]?.ktmFileId);
              const active = memberKey === currentKey;
              return (
                <li key={memberKey}>
                  <button
                    type="button"
                    onClick={() => setSelectedMember(memberKey)}
                    aria-current={active ? 'true' : undefined}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                      active ? 'bg-surface-strong' : 'hover:bg-surface-soft'
                    }`}
                  >
                    <Avatar name={memberKey} className={meta.bgClass} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink truncate">{memberKey}</span>
                      <span className="block text-sm text-faint truncate">{meta.role}</span>
                    </span>
                    <StatusDot tone={ready ? 'ok' : 'warn'} />
                    <span className="sr-only">{ready ? 'KTM siap' : 'KTM kosong'}</span>
                  </button>
                </li>
              );
            })}
          </Panel>
          <button
            type="button"
            onClick={() => setShowFieldsManager(!showFieldsManager)}
            className="w-full flex items-center justify-between gap-3 px-4 min-h-[48px] rounded-2xl bg-canvas text-sm text-subtle hover:text-ink transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4" />
              Kolom biodata
            </span>
            <span className="text-faint tabular-nums">{biodataFields.length} kolom</span>
          </button>
        </div>

        {/* DETAIL ANGGOTA */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-8 min-w-0"
          >
            <div className="flex items-center gap-5">
              <Avatar name={currentKey} className={currentMeta.bgClass} size="w-20 h-20 text-3xl" />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[28px] sm:text-[34px] font-semibold text-ink leading-tight truncate">
                  {current.namaLengkap || currentKey}
                </h2>
                <input
                  type="text"
                  aria-label={`Peran ${currentKey}`}
                  value={current.role ?? currentMeta.role}
                  onChange={(e) => handleFieldChange(currentKey, 'role', e.target.value)}
                  placeholder="Peran di tim"
                  className="mt-1 w-full bg-transparent text-[17px] text-subtle placeholder:text-ghost outline-none focus:text-ink"
                />
              </div>
            </div>

            <Section title="Biodata" id="biodata-title">
              <Panel className="divide-y divide-line/70 overflow-hidden">
                {biodataFields.map((field) => (
                  <FieldRow key={field.key} label={field.label} htmlFor={`f-${currentKey}-${field.key}`}>
                    <input
                      id={`f-${currentKey}-${field.key}`}
                      type={field.type || 'text'}
                      value={current[field.key] || ''}
                      onChange={(e) => handleFieldChange(currentKey, field.key, e.target.value)}
                      placeholder={`Isi ${field.label.toLowerCase()}`}
                      className={`${fieldInputClass} ${field.mono ? 'tabular-nums' : ''}`}
                    />
                  </FieldRow>
                ))}
              </Panel>
            </Section>

            <Section title="Kartu tanda mahasiswa" id="ktm-title">
              <Panel className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                {currentSaved.ktmThumbUrl ? (
                  <button
                    type="button"
                    onClick={() => onOpenPreview(currentSaved.ktmFileId, `Scan KTM — ${currentKey}`)}
                    className="shrink-0"
                    aria-label={`Lihat KTM ${currentKey}`}
                  >
                    <img
                      src={currentSaved.ktmThumbUrl}
                      alt=""
                      className="w-24 h-16 rounded-lg object-cover"
                    />
                  </button>
                ) : (
                  <span className="w-24 h-16 rounded-lg bg-surface flex items-center justify-center text-faint shrink-0">
                    <IdCard className="w-6 h-6" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-ink truncate">
                    {currentHasKtm ? currentSaved.ktmFileName : 'Belum ada scan KTM'}
                  </p>
                  <p className="mt-0.5 text-sm text-faint">
                    {currentHasKtm
                      ? `${formatBytesToMB(currentSaved.ktmSizeBytes)} · otomatis dipakai di semua lomba`
                      : 'PDF, JPG, atau PNG, maksimal 50 MB'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {currentHasKtm && (
                    <>
                      <TactileButton
                        variant="ghost"
                        size="sm"
                        onClick={() => onOpenPreview(currentSaved.ktmFileId, `Scan KTM — ${currentKey}`)}
                      >
                        <Eye className="w-4 h-4" />
                        <span>Lihat</span>
                      </TactileButton>
                      <TactileButton variant="ghost" size="sm" onClick={() => handleDeleteVaultKtm(currentKey)}>
                        <Trash2 className="w-4 h-4 text-rose-700" />
                        <span className="text-rose-700">Hapus</span>
                      </TactileButton>
                    </>
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[32px] px-3.5 rounded-full border border-accent-600/70 text-xs text-accent-700 hover:bg-surface transition active:scale-95">
                    {uploadingKtmMember === currentKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{currentHasKtm ? 'Ganti' : 'Unggah KTM'}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={uploadingKtmMember === currentKey}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleUploadVaultKtm(currentKey, e.target.files[0]);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </Panel>
            </Section>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
              {teamMembers.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveMember(currentKey)}
                  className="inline-flex items-center gap-2 min-h-[44px] text-sm text-rose-700 hover:text-rose-800"
                >
                  <UserMinus className="w-4 h-4" />
                  Keluarkan {currentKey} dari tim
                </button>
              ) : (
                <span />
              )}
              <TactileButton
                variant="primary"
                onClick={() => handleSaveProfile(currentKey)}
                disabled={savingMember === currentKey || !isDirty}
              >
                {savingMember === currentKey ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-on-accent" />
                )}
                <span>{isDirty ? 'Simpan perubahan' : 'Tersimpan'}</span>
              </TactileButton>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* KOLOM BIODATA */}
      <AnimatePresence>
        {showFieldsManager && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <Section
              title="Kolom biodata"
              description="Kolom yang sama berlaku untuk semua anggota. Tambahkan misalnya NIK, angkatan, atau ukuran kaos."
              id="kolom-title"
              action={
                <TactileButton variant="ghost" size="sm" onClick={() => setShowFieldsManager(false)}>
                  <X className="w-4 h-4" />
                  <span>Tutup</span>
                </TactileButton>
              }
            >
              <Panel className="divide-y divide-line/70 overflow-hidden">
                {biodataFields.map((field) => (
                  <div key={field.key} className="flex items-center justify-between gap-3 px-4 min-h-[48px]">
                    <span className="text-[15px] text-ink">{field.label}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBiodataField(field.key)}
                      aria-label={`Hapus kolom ${field.label}`}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full text-faint hover:text-rose-700 hover:bg-surface transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <form onSubmit={handleAddBiodataField} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
                  <input
                    type="text"
                    required
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                    placeholder="Nama kolom baru"
                    aria-label="Nama kolom baru"
                    className={boxInputClass}
                  />
                  <label className="inline-flex items-center gap-2 text-sm text-subtle shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newFieldMono}
                      onChange={(e) => setNewFieldMono(e.target.checked)}
                      className="accent-accent-600 w-4 h-4"
                    />
                    Berisi angka/ID
                  </label>
                  <TactileButton type="submit" variant="primary">
                    <Plus className="w-4 h-4 text-on-accent" />
                    <span>Tambah kolom</span>
                  </TactileButton>
                </form>
              </Panel>
            </Section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DIALOG TAMBAH ANGGOTA */}
      <Dialog
        open={showAddMemberModal}
        onClose={() => setShowAddMemberModal(false)}
        size="sm"
        as="form"
        onSubmit={handleAddMember}
        title="Tambah anggota"
        description="Biodata dan KTM bisa dilengkapi setelah anggota ditambahkan."
        footer={
          <>
            <TactileButton variant="ghost" onClick={() => setShowAddMemberModal(false)}>
              Batal
            </TactileButton>
            <TactileButton type="submit" variant="primary" disabled={addingMember}>
              {addingMember && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Tambah ke tim</span>
            </TactileButton>
          </>
        }
      >
        <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
          <FieldRow label="Nama panggilan" htmlFor="new-member-name">
            <input
              id="new-member-name"
              type="text"
              required
              autoFocus
              placeholder="Bima"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              className={fieldInputClass}
            />
          </FieldRow>
          <FieldRow label="Peran" htmlFor="new-member-role">
            <input
              id="new-member-role"
              type="text"
              placeholder="Hustler & pitching"
              value={newMemberRole}
              onChange={(e) => setNewMemberRole(e.target.value)}
              className={fieldInputClass}
            />
          </FieldRow>
        </Panel>
      </Dialog>

      {/* KONFIRMASI KELUARKAN ANGGOTA */}
      <AlertDialog
        open={Boolean(confirmRemoveMember)}
        onCancel={() => setConfirmRemoveMember(null)}
        onConfirm={() => handleRemoveMember(confirmRemoveMember)}
        title={`Keluarkan ${confirmRemoveMember || ''}?`}
        message="Biodata dan KTM anggota ini ikut terhapus dari tim."
        confirmLabel="Keluarkan"
      />
    </div>
  );
}
