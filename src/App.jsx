import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy,
  Sparkles,
  Users,
  MessageSquare,
  Loader2,
  LogOut
} from 'lucide-react';
import {
  DEFAULT_FONNTE_CONFIG,
  INITIAL_BIODATA_FIELDS,
  INITIAL_MEMBERS_DATA,
  TEAM_MEMBERS,
  getMemberBadgeMeta
} from './lib/constants';
import { deleteLargeFileFromIDB, getLargeFileFromIDB } from './lib/idb';
import {
  deleteCompetitionById,
  isCloudMode,
  signOutTeam,
  subscribeAuth,
  subscribeMarkasData
} from './lib/storage';
import {
  calculateDaysLeft,
  getEffectiveParticipants,
  isBerkasComplete
} from './lib/utils';
import { RadarLombaView } from './components/RadarLombaView';
import { CompetitionDetailView } from './components/CompetitionDetailView';
import { GuidebookParserView } from './components/GuidebookParserView';
import { ProfilTimView } from './components/ProfilTimView';
import { WhatsappBotView } from './components/WhatsappBotView';
import { LoginView } from './components/LoginView';
import { ThemeToggle } from './components/ui';
import {
  DeleteConfirmModal,
  FilePreviewModal,
  ToastNotification
} from './components/Modals';

const NAV_ITEMS = [
  { id: 'radar', label: 'Radar', short: 'Radar', icon: Trophy },
  { id: 'parser', label: 'Guidebook AI', short: 'Guidebook', icon: Sparkles },
  { id: 'vault', label: 'Tim', short: 'Tim', icon: Users },
  { id: 'whatsapp', label: 'Pengingat WA', short: 'Pengingat', icon: MessageSquare }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState('radar');
  const [competitions, setCompetitions] = useState([]);
  const [membersProfile, setMembersProfile] = useState(INITIAL_MEMBERS_DATA);
  const [teamConfig, setTeamConfig] = useState({
    memberOrder: [...TEAM_MEMBERS],
    biodataFields: [...INITIAL_BIODATA_FIELDS]
  });
  const [fonnteConfig, setFonnteConfig] = useState(DEFAULT_FONNTE_CONFIG);
  const [selectedCompetitionId, setSelectedCompetitionId] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [toast, setToast] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [previewModal, setPreviewModal] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  const openFilePreview = async (fileId, titleLabel) => {
    try {
      const record = await getLargeFileFromIDB(fileId);
      if (!record || !record.blob) {
        showToast(
          'File biner tersimpan di IndexedDB perangkat pengunggah dan tidak ditemukan di browser ini.',
          'error'
        );
        return;
      }
      const objectUrl = URL.createObjectURL(record.blob);
      setPreviewModal({
        title: titleLabel || record.fileName,
        url: objectUrl,
        mimeType: record.mimeType,
        fileName: record.fileName
      });
    } catch (err) {
      showToast('Gagal membuka pratinjau file: ' + err.message, 'error');
    }
  };

  const closeFilePreview = () => {
    if (previewModal?.url) {
      URL.revokeObjectURL(previewModal.url);
    }
    setPreviewModal(null);
  };

  useEffect(() => {
    const unsub = subscribeAuth((currentUser) => {
      setUser(currentUser);
      setAuthChecked(true);
      if (!currentUser) setLoadingData(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeMarkasData(user, {
      onCompetitions: (list) => {
        setCompetitions(list);
        setLoadingData(false);
      },
      onMembers: (members) => {
        setMembersProfile(members);
      },
      onTeamConfig: (cfg) => {
        setTeamConfig(cfg);
      },
      onFonnteConfig: (cfg) => {
        setFonnteConfig(cfg);
      },
      onError: () => {
        setLoadingData(false);
      }
    });
    return () => unsub();
  }, [user]);

  const dynamicTeamMembers =
    Array.isArray(teamConfig?.memberOrder) && teamConfig.memberOrder.length > 0
      ? teamConfig.memberOrder
      : Object.keys(membersProfile);

  const dynamicBiodataFields =
    Array.isArray(teamConfig?.biodataFields) && teamConfig.biodataFields.length > 0
      ? teamConfig.biodataFields
      : INITIAL_BIODATA_FIELDS;

  const selectedCompetition =
    competitions.find((c) => c.id === selectedCompetitionId) || null;

  const activeCompetitions = competitions.filter((c) => c.status !== 'Submitted');
  const activeDeadlines = activeCompetitions
    .filter((competition) => competition.deadline)
    .map((competition) => calculateDaysLeft(competition.deadline))
    .filter(Number.isFinite);
  const nearestDeadlineDays =
    activeDeadlines.length ? Math.min(...activeDeadlines) : null;

  // Lomba aktif berurutan dari deadline terdekat (untuk sidebar & sorotan Radar)
  const upcomingCompetitions = activeCompetitions
    .filter((c) => c.deadline && Number.isFinite(calculateDaysLeft(c.deadline)))
    .map((c) => ({ comp: c, days: calculateDaysLeft(c.deadline) }))
    .sort((a, b) => a.days - b.days);

  let totalBerkasCount = 0;
  let readyBerkasCount = 0;
  activeCompetitions.forEach((comp) => {
    const roster = getEffectiveParticipants(comp, dynamicTeamMembers);
    (comp.berkas || []).forEach((b) => {
      totalBerkasCount++;
      if (isBerkasComplete(b, roster)) readyBerkasCount++;
    });
  });

  const handleDeleteCompetition = async (compId) => {
    if (!user) return;
    const attachments = competitions.find((competition) => competition.id === compId)?.guidebookFiles || [];
    try {
      await deleteCompetitionById(compId);
      if (selectedCompetitionId === compId) setSelectedCompetitionId(null);
      setDeleteConfirmId(null);
      const cleanup = await Promise.allSettled(attachments.map(({ fileId }) => deleteLargeFileFromIDB(fileId)));
      if (cleanup.some(({ status }) => status === 'rejected')) {
        showToast('Lomba sudah dihapus. Sebagian lampiran lokal gagal dihapus.', 'error');
      } else {
        showToast('Data lomba berhasil dihapus dari database.');
      }
    } catch (err) {
      showToast('Gagal menghapus lomba: ' + err.message, 'error');
    }
  };

  // Belum diketahui status login: layar kosong sebentar, supaya layar login tidak berkedip
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-faint" />
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const viewKey = selectedCompetition ? `detail-${selectedCompetition.id}` : activeTab;

  return (
    <div className="min-h-screen bg-page text-ink font-sans">
      <ToastNotification toast={toast} />
      <FilePreviewModal previewModal={previewModal} onClose={closeFilePreview} />
      <DeleteConfirmModal
        deleteConfirmId={deleteConfirmId}
        onCancel={() => setDeleteConfirmId(null)}
        onConfirm={handleDeleteCompetition}
      />

      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent-600 focus:px-4 focus:py-2 focus:text-sm focus:text-on-accent"
      >
        Lewati ke konten
      </a>

      {/* NAVIGASI ATAS: tipis dan semi-transparan, seperti apple.com */}
      <header className="sticky top-0 z-40 bg-page/75 backdrop-blur-xl border-b border-line/70">
        <div className="max-w-[1120px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('radar');
              setSelectedCompetitionId(null);
            }}
            className="flex items-center gap-2.5 shrink-0"
          >
            <img src="/assets/markas-logo.svg" alt="" className="w-7 h-7 rounded-lg" />
            <span className="font-display text-[15px] font-semibold text-ink">Markas Lomba</span>
          </button>

          <nav aria-label="Menu utama" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSelectedCompetitionId(null);
                  }}
                  className={`relative px-3.5 h-9 rounded-full text-sm transition-colors ${
                    isActive ? 'text-ink' : 'text-faint hover:text-ink'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="top-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-surface"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {item.label}
                    {item.id === 'radar' && activeCompetitions.length > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-accent-600 text-on-accent text-[11px] leading-[18px] text-center tabular-nums">
                        {activeCompetitions.length}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <ThemeToggle />
          {isCloudMode && (
            <button
              type="button"
              onClick={() => signOutTeam()}
              aria-label="Keluar"
              title="Keluar"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full text-subtle hover:text-ink hover:bg-surface transition-colors"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveTab('vault');
              setSelectedCompetitionId(null);
            }}
            title={`${dynamicTeamMembers.length} anggota · ${isCloudMode ? 'tersinkron' : 'mode lokal'}`}
            className="flex items-center gap-3 shrink-0"
          >
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-faint">
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {isCloudMode ? 'Tersinkron' : 'Lokal'}
            </span>
            <span className="flex -space-x-2">
              {dynamicTeamMembers.slice(0, 4).map((name, idx) => (
                <span
                  key={name}
                  aria-hidden="true"
                  className={`w-7 h-7 rounded-full border-2 border-page flex items-center justify-center text-[11px] font-semibold ${
                    getMemberBadgeMeta(name, membersProfile[name], idx).bgClass
                  }`}
                >
                  {name[0]?.toUpperCase()}
                </span>
              ))}
            </span>
            <span className="sr-only">Buka tim</span>
          </button>
          </div>
        </div>
      </header>

      {/* KONTEN UTAMA DENGAN TRANSISI PANEL */}
      <main id="konten" tabIndex={-1} className="max-w-[1120px] mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-32 md:pb-20 focus:outline-none">
        {loadingData ? (
          <div className="h-96 flex flex-col items-center justify-center text-subtle gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-ink" />
            <p className="font-mono text-xs tracking-wide">
              Menyinkronkan data Markas Lomba...
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={viewKey}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'radar' && !selectedCompetition && (
                <RadarLombaView
                  upcomingCompetitions={upcomingCompetitions}
                  competitions={competitions}
                  teamMembers={dynamicTeamMembers}
                  membersProfile={membersProfile}
                  activeCount={activeCompetitions.length}
                  nearestDeadlineDays={nearestDeadlineDays}
                  readyBerkasCount={readyBerkasCount}
                  totalBerkasCount={totalBerkasCount}
                  onSelectCompetition={(id) => setSelectedCompetitionId(id)}
                  onGoToParser={() => setActiveTab('parser')}
                  onRequestDelete={(id) => setDeleteConfirmId(id)}
                  user={user}
                  showToast={showToast}
                />
              )}

              {activeTab === 'radar' && selectedCompetition && (
                <CompetitionDetailView
                  competition={selectedCompetition}
                  teamMembers={dynamicTeamMembers}
                  biodataFields={dynamicBiodataFields}
                  membersProfile={membersProfile}
                  user={user}
                  onBack={() => setSelectedCompetitionId(null)}
                  showToast={showToast}
                  onRequestDelete={(id) => setDeleteConfirmId(id)}
                  onOpenPreview={openFilePreview}
                />
              )}

              {activeTab === 'parser' && (
                <GuidebookParserView
                  teamMembers={dynamicTeamMembers}
                  membersProfile={membersProfile}
                  user={user}
                  showToast={showToast}
                  onSaved={(newId) => {
                    setActiveTab('radar');
                    setSelectedCompetitionId(newId);
                  }}
                />
              )}

              {activeTab === 'vault' && (
                <ProfilTimView
                  teamMembers={dynamicTeamMembers}
                  biodataFields={dynamicBiodataFields}
                  membersProfile={membersProfile}
                  user={user}
                  showToast={showToast}
                  onOpenPreview={openFilePreview}
                />
              )}

              {activeTab === 'whatsapp' && (
                <WhatsappBotView
                  competitions={competitions}
                  teamMembers={dynamicTeamMembers}
                  fonnteConfig={fonnteConfig}
                  showToast={showToast}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {/* TAB BAR ala iOS untuk HP */}
      <nav
        aria-label="Menu utama"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-page/80 backdrop-blur-xl border-t border-line/70 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setSelectedCompetitionId(null);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 h-[58px] text-[11px] ${
                  isActive ? 'text-accent-700' : 'text-faint'
                }`}
              >
                <Icon className="w-[22px] h-[22px]" />
                <span>{item.short}</span>
                {item.id === 'radar' && activeCompetitions.length > 0 && (
                  <span className="absolute top-1.5 left-1/2 ml-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-on-accent text-[10px] leading-4 text-center tabular-nums">
                    {activeCompetitions.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
