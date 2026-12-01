import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy,
  Sparkles,
  Plus,
  Clock,
  FileCheck2,
  Trash2,
  UserCheck,
  Calendar,
  Users,
  ChevronRight,
  X,
  Loader2,
  Radar
} from 'lucide-react';
import {
  DEFAULT_TEAM_NAME,
  TEAM_MEMBERS,
  getFutureDateStr,
  pickDefaultPic,
  toFileSafeTeamName
} from '../lib/constants';
import {
  calculateDaysLeft,
  getDeadlineBadge,
  getEffectiveMaxMembers,
  getEffectiveParticipants,
  isBerkasComplete
} from '../lib/utils';
import { saveCompetition } from '../lib/storage';
import { TactileButton } from './TactileButton';
import { LineupSelectorPanel } from './LineupSelectorPanel';

const STATUS_TABS = [
  { key: 'ALL', label: 'Semua Lomba' },
  { key: 'ACTIVE', label: 'Belum Submit' },
  { key: 'Riset', label: 'Riset' },
  { key: 'Proses', label: 'Proses' },
  { key: 'QC', label: 'QC Akhir' },
  { key: 'Submitted', label: 'Submitted' }
];

export function RadarLombaView({
  competitions,
  teamMembers = TEAM_MEMBERS,
  membersProfile = {},
  activeCount,
  nearestDeadlineDays,
  readyBerkasCount,
  totalBerkasCount,
  onSelectCompetition,
  onGoToParser,
  onRequestDelete,
  user,
  showToast
}) {
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [showManualModal, setShowManualModal] = useState(false);
  const [savingManual, setSavingManual] = useState(false);

  const defaultMax = Math.min(3, teamMembers.length || 3);
  const defaultParticipants = teamMembers.slice(0, defaultMax);

  const [manualForm, setManualForm] = useState({
    nama_lomba: '',
    nama_tim: DEFAULT_TEAM_NAME,
    maxMembers: defaultMax,
    participants: defaultParticipants,
    pic: pickDefaultPic(defaultParticipants) || pickDefaultPic(teamMembers) || 'Denis',
    deadline: getFutureDateStr(7),
    link_guidebook: '-',
    link_submit: '-',
    ringkasan_aturan:
      '• Ketentuan Tim: Maksimal 3 orang mahasiswa aktif.\n• Format Karya: PDF A4, Font Times New Roman 12pt, Spasi 1.5.',
    karya_nama: 'Naskah Karya Utama',
    karya_format: `Karya_${toFileSafeTeamName(DEFAULT_TEAM_NAME)}.pdf`,
    karya_max_size: '15 MB',
    admin_nama: 'KTM & Bukti Follow Anggota',
    admin_format: `Admin_${toFileSafeTeamName(DEFAULT_TEAM_NAME)}.pdf`,
    admin_max_size: '5 MB'
  });

  const handleOpenManualModal = () => {
    const m = Math.min(3, teamMembers.length || 1);
    const p = teamMembers.slice(0, m);
    setManualForm((prev) => ({
      ...prev,
      maxMembers: m,
      participants: p,
      pic: pickDefaultPic(p) || pickDefaultPic(teamMembers)
    }));
    setShowManualModal(true);
  };

  const handleManualParticipantsChange = (nextList) => {
    setManualForm((prev) => ({
      ...prev,
      participants: nextList,
      pic: nextList.includes(prev.pic) ? prev.pic : pickDefaultPic(nextList) || pickDefaultPic(teamMembers)
    }));
  };

  const handleSaveManualCompetition = async (e) => {
    e.preventDefault();
    if (!user || !manualForm.nama_lomba.trim()) return;
    setSavingManual(true);
    try {
      const newId = `lomba-${Date.now()}`;
      const berkasList = [];
      const emptySubs = Object.fromEntries(teamMembers.map((m) => [m, null]));
      if (manualForm.karya_nama.trim()) {
        berkasList.push({
          id: `b-${Date.now()}-1`,
          nama_berkas: manualForm.karya_nama.trim(),
          tipe: 'Karya',
          sifat: 'Per Tim',
          format_penamaan: manualForm.karya_format.trim() || 'Karya_Tim.pdf',
          max_size: manualForm.karya_max_size.trim() || '15 MB',
          teamSubmission: null,
          submissions: { ...emptySubs }
        });
      }
      if (manualForm.admin_nama.trim()) {
        berkasList.push({
          id: `b-${Date.now()}-2`,
          nama_berkas: manualForm.admin_nama.trim(),
          tipe: 'Admin',
          sifat: 'Per Orang',
          format_penamaan: manualForm.admin_format.trim() || 'Admin_Tim.pdf',
          max_size: manualForm.admin_max_size.trim() || '5 MB',
          teamSubmission: null,
          submissions: { ...emptySubs }
        });
      }

      const payload = {
        id: newId,
        nama_lomba: manualForm.nama_lomba.trim(),
        nama_tim: manualForm.nama_tim.trim() || 'GarudaTech',
        maxMembers: manualForm.maxMembers,
        participants: manualForm.participants,
        pic: manualForm.pic,
        status: 'Riset',
        deadline: manualForm.deadline,
        link_guidebook: manualForm.link_guidebook.trim() || '-',
        link_submit: manualForm.link_submit.trim() || '-',
        ringkasan_aturan: manualForm.ringkasan_aturan,
        berkas: berkasList,
        createdAt: new Date().toISOString()
      };

      await saveCompetition(newId, payload);
      setShowManualModal(false);
      showToast('Lomba manual & lineup peserta berhasil ditambahkan!');
      onSelectCompetition(newId);
    } catch (err) {
      showToast('Gagal menambah lomba manual: ' + err.message, 'error');
    } finally {
      setSavingManual(false);
    }
  };

  const filteredList = competitions.filter((c) => {
    if (filterStatus === 'ALL') return true;
    if (filterStatus === 'ACTIVE') return c.status !== 'Submitted';
    return c.status === filterStatus;
  });

  const readinessPct =
    totalBerkasCount > 0 ? Math.round((readyBerkasCount / totalBerkasCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* EDITORIAL COMMAND HEADER (LIGHT MODE) */}
      <div className="relative overflow-hidden rounded-3xl bg-white border border-[#E4E2DA] p-6 sm:p-7 shadow-[0_2px_10px_-4px_rgba(17,19,24,0.06)]">
        <img
          src="/assets/radar-grid.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-10 -top-10 w-60 h-60 opacity-65 animate-radarSpin"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F3F1EA] border border-[#DFDDD4] mb-3">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-lime-600 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-lime-600" />
              </span>
              <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-lime-900">
                MISSION CONTROL • RADAR LOMBA
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111318] tracking-tight leading-tight">
              Radar Lomba & Pengumpulan Berkas
            </h2>
            <p className="text-sm text-[#525866] mt-2 leading-relaxed">
              Pantau tenggat waktu, kunci kuota peserta per lomba, unggah karya hingga{' '}
              <span className="font-mono text-[#111318] font-semibold bg-[#F3F1EA] px-1.5 py-0.5 rounded">
                50 MB
              </span>
              , serta gabungkan dokumen individu otomatis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <TactileButton variant="secondary" onClick={handleOpenManualModal}>
              <Plus className="w-4 h-4 text-lime-700" />
              <span>Tambah Manual</span>
            </TactileButton>
            <TactileButton variant="primary" onClick={onGoToParser}>
              <Sparkles className="w-4 h-4 text-[#C8F558]" />
              <span>Bedah Guidebook AI</span>
            </TactileButton>
          </div>
        </div>
      </div>

      {/* KARTU STATISTIK TELEMETRI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="bg-white border border-[#E4E2DA] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-sm"
        >
          <div>
            <p className="font-metric text-[11px] font-bold text-[#646A78] uppercase tracking-[0.12em]">
              Lomba Aktif
            </p>
            <p className="font-metric text-3xl font-bold text-[#111318] mt-1.5 tracking-tight">
              {activeCount}{' '}
              <span className="text-base font-medium text-[#646A78]">Lomba</span>
            </p>
            <p className="font-mono text-[11px] text-[#7C8290] mt-1">
              Total terdaftar: {competitions.length}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-lime-100 border border-lime-300 flex items-center justify-center text-lime-800 shrink-0">
            <Radar className="w-5 h-5" />
          </div>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="bg-white border border-[#E4E2DA] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-sm"
        >
          <div>
            <p className="font-metric text-[11px] font-bold text-[#646A78] uppercase tracking-[0.12em]">
              Deadline Terdekat
            </p>
            <p className="font-metric text-3xl font-bold text-[#111318] mt-1.5 tracking-tight">
              {nearestDeadlineDays === null
                ? 'Aman'
                : nearestDeadlineDays === 0
                ? 'Hari Ini!'
                : nearestDeadlineDays < 0
                ? `Lewat ${Math.abs(nearestDeadlineDays)}H`
                : `H-${nearestDeadlineDays}`}
            </p>
            <p className="font-mono text-[11px] text-rose-600 mt-1 font-medium">
              {nearestDeadlineDays !== null && nearestDeadlineDays <= 3
                ? 'Prioritas eksekusi segera'
                : 'Pantau jadwal secara berkala'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="bg-white border border-[#E4E2DA] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-sm"
        >
          <div className="min-w-0 flex-1">
            <p className="font-metric text-[11px] font-bold text-[#646A78] uppercase tracking-[0.12em]">
              Kesiapan Berkas
            </p>
            <p className="font-metric text-3xl font-bold text-[#111318] mt-1.5 tracking-tight">
              {readyBerkasCount}
              <span className="text-lg text-[#7C8290]">/{totalBerkasCount}</span>
            </p>
            <div className="w-full h-2 bg-[#EFECE4] rounded-full mt-2 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${readinessPct}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="h-full bg-emerald-600 rounded-full"
              />
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
        </motion.div>
      </div>

      {/* FILTER STATUS DENGAN ANIMATED LAYOUT PILL */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => {
          const isActive = filterStatus === tab.key;
          return (
            <motion.button
              key={tab.key}
              whileTap={{ scale: 0.96 }}
              onClick={() => setFilterStatus(tab.key)}
              className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                isActive ? 'text-white' : 'text-[#525866] hover:text-[#111318]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="radar-filter-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[#111318] shadow-sm"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </motion.button>
          );
        })}
      </div>

      {/* DAFTAR KARTU LOMBA */}
      {filteredList.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D6D3C7] rounded-3xl p-12 text-center">
          <Trophy className="w-10 h-10 text-[#9CA3AF] mx-auto mb-3" />
          <h3 className="font-display text-lg font-bold text-[#111318]">
            Belum ada lomba di kategori ini
          </h3>
          <p className="text-sm text-[#646A78] mt-1 max-w-md mx-auto">
            Gunakan panel Bedah Guidebook AI atau tombol Tambah Manual untuk mulai melacak lomba baru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredList.map((comp, idx) => {
            const daysLeft = calculateDaysLeft(comp.deadline);
            const badge = getDeadlineBadge(daysLeft);
            const roster = getEffectiveParticipants(comp, teamMembers);
            const maxMem = getEffectiveMaxMembers(comp, teamMembers);
            const berkasList = comp.berkas || [];
            const completedBerkas = berkasList.filter((b) =>
              isBerkasComplete(b, roster)
            ).length;
            const progressPercent =
              berkasList.length > 0
                ? Math.round((completedBerkas / berkasList.length) * 100)
                : 0;

            return (
              <motion.div
                key={comp.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.28 }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onSelectCompetition(comp.id)}
                className="group relative bg-white hover:bg-[#FCFBF8] border border-[#E4E2DA] hover:border-[#111318]/40 rounded-2xl p-5 cursor-pointer transition-all duration-200 flex flex-col justify-between shadow-[0_2px_10px_-4px_rgba(17,19,24,0.06)] hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg border ${badge.className}`}
                      >
                        {comp.deadline ? badge.label : 'Deadline belum ditetapkan'}
                      </span>
                      <span className="font-metric text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F3F1EA] text-[#111318] border border-[#E4E2DA]">
                        {comp.status}
                      </span>
                      <span className="text-xs text-[#646A78]">
                        PIC: <strong className="text-[#111318]">{comp.pic}</strong>
                      </span>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDelete(comp.id);
                      }}
                      title="Hapus Lomba"
                      className="p-1.5 rounded-lg text-[#7C8290] hover:text-rose-600 hover:bg-rose-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </motion.button>
                  </div>

                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#111318] mt-3.5 group-hover:text-lime-900 transition-colors line-clamp-2 leading-snug">
                    {comp.nama_lomba}
                  </h3>

                  {/* BADGE LINEUP / ROSTER PESERTA */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 font-metric text-[11px] font-bold px-2 py-0.5 rounded-md bg-lime-100 text-lime-900 border border-lime-300">
                      <UserCheck className="w-3 h-3" />
                      <span>
                        Lineup {roster.length}/{maxMem}
                      </span>
                    </span>
                    {roster.map((m) => (
                      <span
                        key={m}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F3F1EA] text-[#111318] border border-[#E4E2DA]"
                      >
                        {m}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#646A78] mt-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <Calendar className="w-3.5 h-3.5 text-[#7C8290]" />
                      {comp.deadline || 'Tanggal menyusul'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#7C8290]" />
                      Tim {comp.nama_tim || 'GarudaTech'}
                    </span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F0EEE6]">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[#525866] font-medium">
                      Kelengkapan ({completedBerkas}/{berkasList.length} Berkas)
                    </span>
                    <span className="font-mono font-bold text-emerald-700">
                      {progressPercent}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#EFECE4] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full ${
                        progressPercent === 100 ? 'bg-emerald-600' : 'bg-[#111318]'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-3 text-xs text-[#111318] font-semibold">
                    <span>Buka dossier & kelola berkas ({roster.length} peserta)</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* MODAL TAMBAH LOMBA MANUAL */}
      <AnimatePresence>
        {showManualModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowManualModal(false)}
            className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E4E2DA] rounded-3xl max-w-2xl w-full p-6 shadow-2xl my-8 space-y-5"
            >
              <div className="flex items-center justify-between pb-3.5 border-b border-[#EFECE4]">
                <h3 className="font-display text-lg font-bold text-[#111318] flex items-center gap-2.5">
                  <Trophy className="w-5 h-5 text-lime-700" />
                  <span>Tambah Lomba Manual & Lineup</span>
                </h3>
                <button
                  onClick={() => setShowManualModal(false)}
                  className="p-1.5 rounded-xl text-[#646A78] hover:text-[#111318] hover:bg-[#F3F1EA] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveManualCompetition} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      Nama Resmi Lomba
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: LIDM 2026 — Divisi Inovasi Teknologi Digital"
                      value={manualForm.nama_lomba}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, nama_lomba: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      Nama Tim
                    </label>
                    <input
                      type="text"
                      value={manualForm.nama_tim}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, nama_tim: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      Deadline Pengumpulan
                    </label>
                    <input
                      type="date"
                      required
                      value={manualForm.deadline}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, deadline: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] font-mono text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                    />
                  </div>
                </div>

                <LineupSelectorPanel
                  compact
                  layoutScope="manual-modal"
                  teamMembers={teamMembers}
                  membersProfile={membersProfile}
                  maxMembers={manualForm.maxMembers}
                  onChangeMaxMembers={(m) =>
                    setManualForm((prev) => ({ ...prev, maxMembers: m }))
                  }
                  participants={manualForm.participants}
                  onChangeParticipants={handleManualParticipantsChange}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      PIC Lomba
                    </label>
                    <select
                      value={manualForm.pic}
                      onChange={(e) => setManualForm({ ...manualForm, pic: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                    >
                      {manualForm.participants.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      Link Guidebook
                    </label>
                    <input
                      type="text"
                      value={manualForm.link_guidebook}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, link_guidebook: e.target.value })
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      Link Submit
                    </label>
                    <input
                      type="text"
                      value={manualForm.link_submit}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, link_submit: e.target.value })
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E2DA] space-y-2">
                    <span className="font-metric text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      Berkas Utama (Per Tim — 1 Slot)
                    </span>
                    <input
                      type="text"
                      placeholder="Nama Berkas Karya"
                      value={manualForm.karya_nama}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, karya_nama: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#DCD9CE] text-xs text-[#111318]"
                    />
                    <input
                      type="text"
                      placeholder="Format Nama File"
                      value={manualForm.karya_format}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, karya_format: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#DCD9CE] text-xs font-mono text-emerald-700"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E2DA] space-y-2">
                    <span className="font-metric text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      Berkas Anggota (Per Orang — {manualForm.participants.length} Slot)
                    </span>
                    <input
                      type="text"
                      placeholder="Nama Berkas Admin"
                      value={manualForm.admin_nama}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, admin_nama: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#DCD9CE] text-xs text-[#111318]"
                    />
                    <input
                      type="text"
                      placeholder="Format Nama File Gabungan"
                      value={manualForm.admin_format}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, admin_format: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#DCD9CE] text-xs font-mono text-emerald-700"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <TactileButton
                    variant="secondary"
                    onClick={() => setShowManualModal(false)}
                  >
                    Batal
                  </TactileButton>
                  <TactileButton type="submit" variant="primary" disabled={savingManual}>
                    {savingManual && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan Lomba</span>
                  </TactileButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
