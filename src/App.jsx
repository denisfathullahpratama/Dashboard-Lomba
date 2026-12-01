import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy,
  Sparkles,
  Users,
  MessageSquare,
  HardDrive,
  Loader2
} from 'lucide-react';
import {
  DEFAULT_FONNTE_CONFIG,
  INITIAL_BIODATA_FIELDS,
  INITIAL_MEMBERS_DATA,
  TEAM_MEMBERS
} from './lib/constants';
import { deleteLargeFileFromIDB, getLargeFileFromIDB } from './lib/idb';
import {
  deleteCompetitionById,
  isCloudMode,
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
import {
  DeleteConfirmModal,
  FilePreviewModal,
  ToastNotification
} from './components/Modals';

const NAV_ITEMS = [
  { id: 'radar', label: 'Radar Lomba', icon: Trophy },
  { id: 'parser', label: 'Bedah Guidebook AI', icon: Sparkles },
  { id: 'vault', label: 'Profil Tim', icon: Users },
  { id: 'whatsapp', label: 'Bot Pengingat WA', icon: MessageSquare }
];

export default function App() {
  const [user, setUser] = useState(null);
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

  const viewKey = selectedCompetition ? `detail-${selectedCompetition.id}` : activeTab;

  return (
    <div className="min-h-screen bg-tactical-grid text-[#111318] flex flex-col md:flex-row font-sans">
      <ToastNotification toast={toast} />
      <FilePreviewModal previewModal={previewModal} onClose={closeFilePreview} />
      <DeleteConfirmModal
        deleteConfirmId={deleteConfirmId}
        onCancel={() => setDeleteConfirmId(null)}
        onConfirm={handleDeleteCompetition}
      />

      {/* SIDEBAR NAVIGASI (LIGHT MODE EDITORIAL) */}
      <aside className="w-full md:w-72 bg-white/95 backdrop-blur-md border-b md:border-b-0 md:border-r border-[#E4E2DA] flex flex-col shrink-0">
        <div className="p-5 border-b border-[#EFECE4] flex items-center justify-between md:justify-start gap-3.5">
          <img
            src="/assets/markas-logo.svg"
            alt="Logo Markas Lomba"
            className="w-10 h-10 rounded-xl shrink-0 shadow-sm"
          />
          <div>
            <h1 className="font-display font-extrabold text-base tracking-tight text-[#111318] leading-tight">
              Markas Lomba
            </h1>
            <p className="font-mono text-[11px] font-semibold text-lime-800 tracking-wide">
              COMMAND CENTER • {dynamicTeamMembers.length} ORG
            </p>
          </div>
        </div>

        {/* 4 PANEL UTAMA NAVIGASI */}
        <nav className="p-3 flex md:flex-col gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setActiveTab(item.id);
                  setSelectedCompetitionId(null);
                }}
                className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'text-white'
                    : 'text-[#525866] hover:text-[#111318] hover:bg-[#F3F1EA]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#111318] shadow-[0_6px_16px_-6px_rgba(17,19,24,0.4)]"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#C8F558]' : ''
                  }`}
                />
                <span className="relative z-10">{item.label}</span>
                {item.id === 'radar' && activeCompetitions.length > 0 && (
                  <span
                    className={`relative z-10 ml-auto font-mono text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      isActive
                        ? 'bg-[#C8F558] text-[#111318]'
                        : 'bg-[#EFECE4] text-[#111318] border border-[#DCD9CE]'
                    }`}
                  >
                    {activeCompetitions.length}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* INFO PENYIMPANAN HYBRID & SKUAD AKTIF */}
        <div className="hidden md:block mt-auto p-4 m-3 rounded-2xl bg-[#FAF9F6] border border-[#E4E2DA] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-metric text-[11px] font-bold uppercase tracking-[0.12em] text-[#525866]">
              Skuad Aktif ({dynamicTeamMembers.length})
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {isCloudMode ? 'Cloud Sync' : 'Hybrid Lokal'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {dynamicTeamMembers.map((name) => {
              const hasKtm = Boolean(membersProfile[name]?.ktmFileId);
              return (
                <div
                  key={name}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E2DA] text-xs"
                >
                  <span className="font-semibold text-[#111318] truncate mr-1">{name}</span>
                  <span
                    title={hasKtm ? 'KTM tersimpan' : 'KTM belum diupload'}
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      hasKtm ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="pt-2 border-t border-[#EAE8E1] flex items-center gap-2 text-[11px] text-[#525866]">
            <HardDrive className="w-3.5 h-3.5 text-lime-700 shrink-0" />
            <span className="leading-snug">
              Maks <span className="font-mono font-semibold text-[#111318]">50 MB</span> / file (IndexedDB)
            </span>
          </div>
        </div>
      </aside>

      {/* KONTEN UTAMA DENGAN TRANSISI PANEL */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {loadingData ? (
          <div className="h-96 flex flex-col items-center justify-center text-[#525866] gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#111318]" />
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
    </div>
  );
}
