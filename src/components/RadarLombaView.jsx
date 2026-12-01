import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy,
  Sparkles,
  Plus,
  Trash2,
  ChevronRight,
  X,
  Loader2
} from 'lucide-react';
import {
  DEFAULT_TEAM_NAME,
  TEAM_MEMBERS,
  getMemberBadgeMeta,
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
import { Dialog, FieldRow, PageHeader, Panel, fieldInputClass } from './ui';
import { LineupSelectorPanel } from './LineupSelectorPanel';

const STATUS_STYLE = {
  Riset: { label: 'Riset', bar: 'bg-amber-400', text: 'text-amber-700' },
  Proses: { label: 'Proses', bar: 'bg-accent-400', text: 'text-accent-700' },
  QC: { label: 'QC Akhir', bar: 'bg-teal-400', text: 'text-teal-700' },
  Submitted: { label: 'Submitted', bar: 'bg-emerald-400', text: 'text-emerald-700' }
};

const LONG_DATE = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const SHORT_DATE = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
const formatDate = (str, fmt) => {
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? str : fmt.format(d);
};

function countdownLabel(days) {
  if (days < 0) return { big: String(Math.abs(days)), small: 'hari lewat deadline' };
  if (days === 0) return { big: 'Hari ini', small: 'deadline' };
  return { big: String(days), small: 'hari lagi' };
}

function AvatarStack({ names, teamMembers, membersProfile, size = 'w-8 h-8 text-xs' }) {
  return (
    <div className="flex -space-x-2">
      {names.map((m) => {
        const meta = getMemberBadgeMeta(m, membersProfile[m], Math.max(0, teamMembers.indexOf(m)));
        return (
          <span
            key={m}
            title={m}
            className={`${size} rounded-full border-2 border-canvas flex items-center justify-center font-semibold ${meta.bgClass}`}
          >
            {m[0]?.toUpperCase()}
          </span>
        );
      })}
    </div>
  );
}

function ProgressRing({ pct }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="w-24 h-24 -rotate-90" aria-hidden="true">
      <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-surface-strong" />
      <motion.circle
        cx="40"
        cy="40"
        r={r}
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        className={pct === 100 ? 'stroke-emerald-400' : 'stroke-accent-400'}
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c - (c * pct) / 100 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

const STATUS_TABS = [
  { key: 'ALL', label: 'Semua Lomba' },
  { key: 'ACTIVE', label: 'Belum Submit' },
  { key: 'Riset', label: 'Riset' },
  { key: 'Proses', label: 'Proses' },
  { key: 'QC', label: 'QC Akhir' },
  { key: 'Submitted', label: 'Submitted' }
];

export function RadarLombaView({
  upcomingCompetitions = [],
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

  const spotlight = (() => {
    const next = upcomingCompetitions[0];
    if (!next) return null;
    const roster = getEffectiveParticipants(next.comp, teamMembers);
    const berkas = next.comp.berkas || [];
    const done = berkas.filter((b) => isBerkasComplete(b, roster)).length;
    return {
      ...next,
      roster,
      done,
      total: berkas.length,
      pct: berkas.length ? Math.round((done / berkas.length) * 100) : 0,
      missing: berkas.filter((b) => !isBerkasComplete(b, roster)).map((b) => b.nama_berkas).slice(0, 3)
    };
  })();

  const statusCounts = Object.keys(STATUS_STYLE).map((key) => ({
    key,
    count: competitions.filter((c) => c.status === key).length
  }));

  const readinessPct =
    totalBerkasCount > 0 ? Math.round((readyBerkasCount / totalBerkasCount) * 100) : 0;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={LONG_DATE.format(new Date())}
        title="Radar Lomba"
        subtitle="Semua tenggat, lineup, dan berkas tim di satu tempat."
        actions={
          <>
            <TactileButton variant="secondary" onClick={handleOpenManualModal}>
              <Plus className="w-4 h-4" />
              <span>Tambah manual</span>
            </TactileButton>
            <TactileButton variant="primary" onClick={onGoToParser}>
              <Sparkles className="w-4 h-4 text-on-accent" />
              <span>Bedah guidebook</span>
            </TactileButton>
          </>
        }
      />

      {/* BENTO: sorotan deadline berikutnya + ringkasan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {spotlight ? (
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-2 lg:row-span-2 bg-canvas rounded-2xl p-6 sm:p-8 flex flex-col"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-subtle">Deadline berikutnya</span>
              {spotlight.days <= 3 && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-400 text-on-accent">Mendesak</span>
              )}
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full bg-surface ${
                  STATUS_STYLE[spotlight.comp.status]?.text || 'text-subtle'
                }`}
              >
                {STATUS_STYLE[spotlight.comp.status]?.label || spotlight.comp.status}
              </span>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-end gap-6 sm:gap-10">
              <div className="shrink-0">
                <p
                  className={`font-display font-semibold leading-none tabular-nums ${
                    spotlight.days <= 3 ? 'text-rose-700' : 'text-ink'
                  } ${spotlight.days === 0 ? 'text-5xl sm:text-6xl' : 'text-7xl sm:text-8xl'}`}
                >
                  {countdownLabel(spotlight.days).big}
                </p>
                <p className="mt-2 text-sm text-subtle">{countdownLabel(spotlight.days).small}</p>
              </div>
              <div className="min-w-0 flex-1 pb-1">
                <h2 className="font-display text-2xl sm:text-[28px] font-semibold text-ink leading-tight">
                  {spotlight.comp.nama_lomba}
                </h2>
                <p className="mt-2 text-sm text-subtle">
                  {formatDate(spotlight.comp.deadline, LONG_DATE)} · PIC{' '}
                  <span className="text-ink font-semibold">{spotlight.comp.pic}</span>
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-line grid grid-cols-1 sm:grid-cols-2 gap-6 flex-1">
              <div>
                <p className="text-xs font-semibold text-faint">Lineup {spotlight.roster.length} orang</p>
                <div className="mt-3 flex items-center gap-3 min-w-0">
                  <AvatarStack
                    names={spotlight.roster}
                    teamMembers={teamMembers}
                    membersProfile={membersProfile}
                    size="w-10 h-10 text-sm"
                  />
                  <span className="text-sm text-subtle truncate">{spotlight.roster.join(', ')}</span>
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-xs font-semibold text-faint">Berkas siap</p>
                  <p className="text-sm tabular-nums text-ink font-semibold">
                    {spotlight.done}/{spotlight.total}
                  </p>
                </div>
                <div className="mt-3 h-2 bg-surface-strong rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${spotlight.pct}%` }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    className={`h-full rounded-full ${spotlight.pct === 100 ? 'bg-emerald-400' : 'bg-accent-400'}`}
                  />
                </div>
                {spotlight.missing.length > 0 && (
                  <p className="mt-3 text-sm text-subtle line-clamp-2">Kurang: {spotlight.missing.join(', ')}</p>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-2.5">
              <TactileButton variant="primary" onClick={() => onSelectCompetition(spotlight.comp.id)}>
                <span>Buka dossier lomba</span>
                <ChevronRight className="w-4 h-4" />
              </TactileButton>
            </div>
          </motion.article>
        ) : (
          <div className="lg:col-span-2 lg:row-span-2 bg-canvas rounded-2xl p-8 flex flex-col items-start justify-center">
            <Trophy className="w-10 h-10 text-faint" />
            <h2 className="mt-4 font-display text-2xl font-semibold text-ink">Belum ada deadline aktif</h2>
            <p className="mt-2 text-sm text-subtle max-w-md">
              Tambahkan lomba lewat Bedah Guidebook AI atau Tambah Manual, lalu deadline terdekat muncul di sini.
            </p>
          </div>
        )}

        {/* Komposisi status */}
        <div className="bg-canvas rounded-2xl p-6">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-subtle">Lomba aktif</p>
            <p className="text-xs text-faint tabular-nums">{competitions.length} terdaftar</p>
          </div>
          <p className="mt-3 font-display text-5xl font-semibold text-ink tabular-nums leading-none">{activeCount}</p>
          <div className="mt-5 flex h-2 rounded-full overflow-hidden bg-surface-strong" aria-hidden="true">
            {statusCounts.map(({ key, count }) =>
              count > 0 ? (
                <span
                  key={key}
                  className={STATUS_STYLE[key].bar}
                  style={{ width: `${(count / Math.max(1, competitions.length)) * 100}%` }}
                />
              ) : null
            )}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
            {statusCounts.map(({ key, count }) => (
              <li key={key} className="flex items-center gap-2 text-sm">
                <span aria-hidden="true" className={`w-2 h-2 rounded-full ${STATUS_STYLE[key].bar}`} />
                <span className="text-subtle flex-1">{STATUS_STYLE[key].label}</span>
                <span className="text-ink tabular-nums font-semibold">{count}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Kesiapan berkas */}
        <div className="bg-canvas rounded-2xl p-6 flex items-center gap-5">
          <div className="relative shrink-0">
            <ProgressRing pct={readinessPct} />
            <span className="absolute inset-0 flex items-center justify-center font-display text-xl font-semibold text-ink tabular-nums">
              {readinessPct}%
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-subtle">Kesiapan berkas</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">
              {readyBerkasCount}
              <span className="text-faint text-lg">/{totalBerkasCount}</span>
            </p>
            <p className="mt-1 text-xs text-faint">berkas lengkap dari semua lomba aktif</p>
          </div>
        </div>
      </div>

      {/* DAFTAR LOMBA: list ala Apple */}
      <section aria-labelledby="daftar-lomba" className="space-y-4 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 id="daftar-lomba" className="font-display text-2xl font-semibold text-ink">
            Semua lomba
          </h2>
          <div
            role="tablist"
            aria-label="Filter status lomba"
            className="flex flex-wrap sm:inline-flex sm:flex-nowrap items-center gap-1 rounded-2xl sm:rounded-full bg-surface p-1 self-start lg:self-auto"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = filterStatus === tab.key;
              return (
                <motion.button
                  key={tab.key}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setFilterStatus(tab.key)}
                  role="tab"
                  aria-selected={isActive}
                  className={`relative min-h-[44px] sm:min-h-[36px] px-4 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive ? 'text-ink' : 'text-faint hover:text-ink'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="radar-filter-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-surface-strong"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="bg-canvas rounded-2xl p-12 text-center">
            <Trophy className="w-10 h-10 text-faint mx-auto mb-3" />
            <h3 className="font-display text-lg font-semibold text-ink">Belum ada lomba di kategori ini</h3>
            <p className="text-sm text-faint mt-1 max-w-md mx-auto">
              Gunakan Bedah Guidebook AI atau Tambah Manual untuk mulai melacak lomba baru.
            </p>
          </div>
        ) : (
          <ul className="bg-canvas rounded-2xl divide-y divide-line/70 overflow-hidden">
            {filteredList.map((comp) => {
              const daysLeft = calculateDaysLeft(comp.deadline);
              const badge = getDeadlineBadge(daysLeft);
              const roster = getEffectiveParticipants(comp, teamMembers);
              const berkasList = comp.berkas || [];
              const completedBerkas = berkasList.filter((b) => isBerkasComplete(b, roster)).length;
              const progressPercent =
                berkasList.length > 0 ? Math.round((completedBerkas / berkasList.length) * 100) : 0;
              const st = STATUS_STYLE[comp.status];
              return (
                <li key={comp.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelectCompetition(comp.id)}
                    className="w-full text-left grid grid-cols-[auto_1fr] md:grid-cols-[88px_minmax(0,1fr)_auto_180px_16px] items-center gap-x-4 gap-y-3 pl-5 pr-14 md:pr-16 py-4 hover:bg-surface-soft transition-colors"
                  >
                    <span
                      className={`justify-self-start text-xs font-semibold px-2.5 py-1 rounded-full border tabular-nums ${badge.className}`}
                    >
                      {comp.deadline ? badge.label : 'Tanpa tanggal'}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink truncate group-hover:text-accent-900 transition-colors">
                        {comp.nama_lomba}
                      </span>
                      <span className="mt-0.5 block text-sm text-faint truncate">
                        <span className={st?.text || 'text-subtle'}>{st?.label || comp.status}</span>
                        {' · '}
                        {comp.deadline ? formatDate(comp.deadline, SHORT_DATE) : 'Tanggal menyusul'}
                        {' · PIC '}
                        {comp.pic}
                      </span>
                    </span>
                    <span className="hidden md:block">
                      <AvatarStack names={roster} teamMembers={teamMembers} membersProfile={membersProfile} />
                    </span>
                    <span className="col-span-2 md:col-span-1 flex items-center gap-3">
                      <span className="flex-1 h-1.5 bg-surface-strong rounded-full overflow-hidden">
                        <span
                          className={`block h-full rounded-full ${
                            progressPercent === 100 ? 'bg-emerald-400' : 'bg-accent-400'
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </span>
                      <span className="text-xs text-subtle tabular-nums w-10 text-right">
                        {completedBerkas}/{berkasList.length}
                      </span>
                    </span>
                    <ChevronRight className="hidden md:block w-4 h-4 text-faint group-hover:translate-x-0.5 transition-transform" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(comp.id)}
                    title="Hapus lomba"
                    aria-label={`Hapus ${comp.nama_lomba}`}
                    className="absolute right-2 md:right-3 top-2.5 md:top-1/2 md:-translate-y-1/2 inline-flex items-center justify-center w-11 h-11 rounded-full text-faint md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 hover:text-rose-700 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* DIALOG TAMBAH LOMBA MANUAL */}
      <Dialog
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        size="lg"
        as="form"
        onSubmit={handleSaveManualCompetition}
        title="Tambah lomba"
        description="Isi data dasar dan berkas yang diminta. Detail lain bisa dilengkapi nanti."
        footer={
          <>
            <TactileButton variant="ghost" onClick={() => setShowManualModal(false)}>
              Batal
            </TactileButton>
            <TactileButton type="submit" variant="primary" disabled={savingManual}>
              {savingManual && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Simpan lomba</span>
            </TactileButton>
          </>
        }
      >
        <div className="space-y-6">
          <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
            <FieldRow label="Nama lomba" htmlFor="m-nama">
              <input
                id="m-nama"
                type="text"
                required
                placeholder="LIDM 2026, Divisi Inovasi Teknologi Digital"
                value={manualForm.nama_lomba}
                onChange={(e) => setManualForm({ ...manualForm, nama_lomba: e.target.value })}
                className={fieldInputClass}
              />
            </FieldRow>
            <FieldRow label="Nama tim" htmlFor="m-tim">
              <input
                id="m-tim"
                type="text"
                value={manualForm.nama_tim}
                onChange={(e) => setManualForm({ ...manualForm, nama_tim: e.target.value })}
                className={fieldInputClass}
              />
            </FieldRow>
            <FieldRow label="Deadline" htmlFor="m-deadline">
              <input
                id="m-deadline"
                type="date"
                required
                value={manualForm.deadline}
                onChange={(e) => setManualForm({ ...manualForm, deadline: e.target.value })}
                className={`${fieldInputClass} tabular-nums`}
              />
            </FieldRow>
            <FieldRow label="PIC" htmlFor="m-pic">
              <select
                id="m-pic"
                value={manualForm.pic}
                onChange={(e) => setManualForm({ ...manualForm, pic: e.target.value })}
                className={`${fieldInputClass} cursor-pointer`}
              >
                {manualForm.participants.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FieldRow>
          </Panel>

          <LineupSelectorPanel
            compact
            layoutScope="manual-modal"
            teamMembers={teamMembers}
            membersProfile={membersProfile}
            maxMembers={manualForm.maxMembers}
            onChangeMaxMembers={(m) => setManualForm((prev) => ({ ...prev, maxMembers: m }))}
            participants={manualForm.participants}
            onChangeParticipants={handleManualParticipantsChange}
          />

          <div className="space-y-2">
            <p className="px-1 text-sm font-semibold text-subtle">Tautan</p>
            <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
              <FieldRow label="Guidebook" htmlFor="m-gb">
                <input
                  id="m-gb"
                  type="text"
                  placeholder="https://"
                  value={manualForm.link_guidebook}
                  onChange={(e) => setManualForm({ ...manualForm, link_guidebook: e.target.value })}
                  className={fieldInputClass}
                />
              </FieldRow>
              <FieldRow label="Portal submit" htmlFor="m-submit">
                <input
                  id="m-submit"
                  type="text"
                  placeholder="https://"
                  value={manualForm.link_submit}
                  onChange={(e) => setManualForm({ ...manualForm, link_submit: e.target.value })}
                  className={fieldInputClass}
                />
              </FieldRow>
            </Panel>
          </div>

          <div className="space-y-2">
            <p className="px-1 text-sm font-semibold text-subtle">Karya · satu file untuk tim</p>
            <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
              <FieldRow label="Nama berkas" htmlFor="m-karya">
                <input
                  id="m-karya"
                  type="text"
                  placeholder="Naskah karya utama"
                  value={manualForm.karya_nama}
                  onChange={(e) => setManualForm({ ...manualForm, karya_nama: e.target.value })}
                  className={fieldInputClass}
                />
              </FieldRow>
              <FieldRow label="Nama file" htmlFor="m-karya-f">
                <input
                  id="m-karya-f"
                  type="text"
                  placeholder="Karya_NamaTim.pdf"
                  value={manualForm.karya_format}
                  onChange={(e) => setManualForm({ ...manualForm, karya_format: e.target.value })}
                  className={`${fieldInputClass} font-code text-[14px]`}
                />
              </FieldRow>
            </Panel>
          </div>

          <div className="space-y-2">
            <p className="px-1 text-sm font-semibold text-subtle">
              Administrasi · satu file per anggota ({manualForm.participants.length} orang)
            </p>
            <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
              <FieldRow label="Nama berkas" htmlFor="m-admin">
                <input
                  id="m-admin"
                  type="text"
                  placeholder="KTM dan bukti follow"
                  value={manualForm.admin_nama}
                  onChange={(e) => setManualForm({ ...manualForm, admin_nama: e.target.value })}
                  className={fieldInputClass}
                />
              </FieldRow>
              <FieldRow label="Nama file gabungan" htmlFor="m-admin-f">
                <input
                  id="m-admin-f"
                  type="text"
                  placeholder="Admin_NamaTim.pdf"
                  value={manualForm.admin_format}
                  onChange={(e) => setManualForm({ ...manualForm, admin_format: e.target.value })}
                  className={`${fieldInputClass} font-code text-[14px]`}
                />
              </FieldRow>
            </Panel>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
