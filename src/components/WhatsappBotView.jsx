import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Filter,
  Check,
  Copy,
  Send,
  Webhook,
  Save,
  Loader2,
  Clock,
  Eye,
  EyeOff,
  X,
  Terminal,
  CheckCircle2,
  CalendarClock
} from 'lucide-react';
import { DEFAULT_FONNTE_CONFIG, TEAM_MEMBERS } from '../lib/constants';
import { appId, firebaseProjectId, saveFonnteConfig } from '../lib/storage';
import {
  calculateDaysLeft,
  getEffectiveMaxMembers,
  getEffectiveParticipants,
  hasFileEntry
} from '../lib/utils';
import { TactileButton } from './TactileButton';

const FILTER_OPTIONS = [
  { key: 'ALL_ACTIVE', label: 'Semua Lomba Aktif' },
  { key: 'H7', label: 'Mendesak (≤ H-7)' },
  { key: 'H3', label: 'Kritis (≤ H-3)' },
  { key: 'H1', label: 'Besok / Hari Ini (≤ H-1)' }
];

function buildGoogleAppsScript({
  projectId,
  appIdValue,
  fonnteToken,
  groupTargetId,
  scheduleHour,
  scheduleMode,
  intervalDays,
  timesPerDay,
  daysThreshold
}) {
  const safeHour = String(scheduleHour || '08').padStart(2, '0');
  const hourInt = parseInt(safeHour, 10) || 8;
  const intervalHours =
    timesPerDay > 1 ? Math.max(1, Math.floor(24 / Number(timesPerDay))) : 24;

  const scheduleSummary =
    scheduleMode === 'every_n_days'
      ? `Setiap ${intervalDays} hari sekali pukul ${safeHour}:00 WIB`
      : scheduleMode === 'multiple_daily'
      ? `${timesPerDay}x sehari (setiap ${intervalHours} jam)`
      : `Harian setiap jam ${safeHour}:00 - ${(hourInt + 1) % 24}:00 WIB`;

  return `/**
 * ============================================================================
 * BOT PENGINGAT MARKAS LOMBA — GOOGLE APPS SCRIPT OTOMATIS
 * Jadwal Target : ${scheduleSummary}
 * Sumber Data   : Firestore REST API (Lineup-Aware & File-Type-Aware)
 * Pengirim      : API Fonnte (https://api.fonnte.com/send)
 * ============================================================================
 */

const CONFIG = {
  FIREBASE_PROJECT_ID: '${projectId}',
  APP_ID: '${appIdValue}',
  FONNTE_TOKEN: '${fonnteToken}',
  GROUP_TARGET_ID: '${groupTargetId}',
  DAYS_THRESHOLD: ${Number(daysThreshold) || 7} // Kirim pengingat jika deadline <= H-${Number(daysThreshold) || 7}
};

function kirimPengingatMarkasLomba() {
  const url =
    'https://firestore.googleapis.com/v1/projects/' +
    CONFIG.FIREBASE_PROJECT_ID +
    '/databases/(default)/documents/artifacts/' +
    CONFIG.APP_ID +
    '/public/data/competitions?pageSize=100';

  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    Logger.log('Gagal mengambil data Firestore: ' + res.getContentText());
    return;
  }

  const json = JSON.parse(res.getContentText());
  const docs = json.documents || [];
  if (docs.length === 0) {
    Logger.log('Tidak ada dokumen lomba ditemukan.');
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const activeBlocks = [];

  docs.forEach(function (doc) {
    const comp = parseFirestoreFields(doc.fields || {});
    if (!comp || comp.status === 'Submitted' || !comp.deadline) return;

    const targetDate = new Date(comp.deadline);
    targetDate.setHours(0, 0, 0, 0);
    const diffMs = targetDate.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    // Filter hanya lomba dengan deadline <= DAYS_THRESHOLD (mis. H-7)
    if (daysLeft > CONFIG.DAYS_THRESHOLD) return;

    const roster = Array.isArray(comp.participants) && comp.participants.length > 0
      ? comp.participants
      : ['Ojan', 'Uqi', 'Denis', 'Memet'];
    const maxMem = comp.maxMembers || roster.length;

    let dayLabel = 'H-' + daysLeft + ' (' + comp.deadline + ')';
    if (daysLeft < 0) {
      dayLabel = 'LEWAT ' + Math.abs(daysLeft) + ' HARI (' + comp.deadline + ')';
    } else if (daysLeft === 0) {
      dayLabel = 'HARI INI! (' + comp.deadline + ')';
    }

    const missingLines = [];
    const berkasList = Array.isArray(comp.berkas) ? comp.berkas : [];

    berkasList.forEach(function (b) {
      if (b.sifat === 'Per Tim') {
        const hasTeamFile = Boolean(b.teamSubmission && (b.teamSubmission.fileId || b.teamSubmission.dataUrl));
        if (!hasTeamFile) {
          missingLines.push(
            '   • [Per Tim] *' + b.nama_berkas + '* (\`' + b.format_penamaan + '\`) → Belum diunggah (PIC: *' + (comp.pic || roster[0]) + '*)'
          );
        }
      } else {
        const subs = b.submissions || {};
        const missingMembers = roster.filter(function (member) {
          const entry = subs[member];
          return !(entry && (entry.fileId || entry.dataUrl));
        });
        if (missingMembers.length > 0) {
          missingLines.push(
            '   • [Per Orang] *' + b.nama_berkas + '* (\`' + b.format_penamaan + '\`) → Belum Upload: *' + missingMembers.join(', ') + '*'
          );
        }
      }
    });

    const statusBerkasText =
      missingLines.length === 0
        ? '   ✅ Semua berkas wajib untuk ' + roster.length + ' peserta sudah lengkap! Siap digabung & disubmit.'
        : missingLines.join('\\n');

    activeBlocks.push(
      '🏆 *' + comp.nama_lomba + '*\\n' +
      '⏳ Deadline: *' + dayLabel + '*\\n' +
      '👥 Lineup Tim (Maks ' + maxMem + '): *' + roster.join(', ') + '*\\n' +
      '📌 Status: ' + (comp.status || 'Proses') + ' | PIC: *' + (comp.pic || '-') + '*\\n' +
      '📂 *Cek Kelengkapan Berkas:*\\n' +
      statusBerkasText
    );
  });

  if (activeBlocks.length === 0) {
    Logger.log('Tidak ada lomba aktif dengan deadline <= H-' + CONFIG.DAYS_THRESHOLD + '.');
    return;
  }

  const finalMessage =
    '🚨 *RADAR PENGINGAT MARKAS LOMBA*\\n' +
    'Update otomatis kondisi dashboard hari ini (tagihan disesuaikan per lineup lomba):\\n\\n' +
    activeBlocks.join('\\n\\n────────────────────\\n\\n') +
    '\\n\\n👉 *Segera unggah karya tim / bukti peserta di Dashboard agar berkas bisa langsung digabung sesuai format guidebook!*';

  const fonnteRes = UrlFetchApp.fetch('https://api.fonnte.com/send', {
    method: 'post',
    headers: {
      Authorization: CONFIG.FONNTE_TOKEN
    },
    payload: {
      target: CONFIG.GROUP_TARGET_ID,
      message: finalMessage,
      countryCode: '62'
    },
    muteHttpExceptions: true
  });

  Logger.log('Status Fonnte (' + fonnteRes.getResponseCode() + '): ' + fonnteRes.getContentText());
}

/**
 * OPSIONAL: Jalankan fungsi ini 1x secara manual di editor Apps Script
 * untuk memasang trigger otomatis sesuai pengaturan jadwal (${scheduleSummary}).
 */
function pasangTriggerOtomatis() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach(function (t) {
    if (t.getHandlerFunction() === 'kirimPengingatMarkasLomba') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ${
    scheduleMode === 'multiple_daily'
      ? `ScriptApp.newTrigger('kirimPengingatMarkasLomba')
    .timeBased()
    .everyHours(${intervalHours})
    .create();`
      : `ScriptApp.newTrigger('kirimPengingatMarkasLomba')
    .timeBased()
    .everyDays(${scheduleMode === 'every_n_days' ? Math.max(1, Number(intervalDays) || 1) : 1})
    .atHour(${hourInt})
    .create();`
  }

  Logger.log('Trigger otomatis berhasil dipasang: ${scheduleSummary}');
}

// ============================================================================
// HELPER PARSER FIRESTORE REST API -> OBJEK JAVASCRIPT
// ============================================================================
function parseFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const arr = val.arrayValue.values || [];
    return arr.map(parseFirestoreValue);
  }
  if ('mapValue' in val) {
    return parseFirestoreFields(val.mapValue.fields || {});
  }
  return null;
}

function parseFirestoreFields(fields) {
  const obj = {};
  Object.keys(fields || {}).forEach(function (key) {
    obj[key] = parseFirestoreValue(fields[key]);
  });
  return obj;
}
`;
}

export function WhatsappBotView({
  competitions,
  teamMembers = TEAM_MEMBERS,
  fonnteConfig = DEFAULT_FONNTE_CONFIG,
  showToast
}) {
  const [groupTargetId, setGroupTargetId] = useState(
    fonnteConfig.groupTargetId || DEFAULT_FONNTE_CONFIG.groupTargetId
  );
  const [fonnteToken, setFonnteToken] = useState(
    fonnteConfig.fonnteToken || DEFAULT_FONNTE_CONFIG.fonnteToken
  );
  const [showToken, setShowToken] = useState(false);
  const [deadlineFilter, setDeadlineFilter] = useState('ALL_ACTIVE');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [sendingDirect, setSendingDirect] = useState(false);

  // Modal Setup Otomatis Google Apps Script
  const [showAppsScriptModal, setShowAppsScriptModal] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [customProjectId, setCustomProjectId] = useState(firebaseProjectId);
  const [customAppId, setCustomAppId] = useState(appId);
  const [scheduleMode, setScheduleMode] = useState(fonnteConfig.scheduleMode || 'daily');
  const [scheduleHour, setScheduleHour] = useState(fonnteConfig.scheduleHour || '08');
  const [intervalDays, setIntervalDays] = useState(fonnteConfig.intervalDays || 1);
  const [timesPerDay, setTimesPerDay] = useState(fonnteConfig.timesPerDay || 1);
  const [daysThreshold, setDaysThreshold] = useState(7);

  useEffect(() => {
    if (fonnteConfig) {
      if (fonnteConfig.groupTargetId) setGroupTargetId(fonnteConfig.groupTargetId);
      if (fonnteConfig.fonnteToken) setFonnteToken(fonnteConfig.fonnteToken);
      if (fonnteConfig.scheduleHour) setScheduleHour(fonnteConfig.scheduleHour);
      if (fonnteConfig.scheduleMode) setScheduleMode(fonnteConfig.scheduleMode);
      if (fonnteConfig.intervalDays) setIntervalDays(fonnteConfig.intervalDays);
      if (fonnteConfig.timesPerDay) setTimesPerDay(fonnteConfig.timesPerDay);
    }
  }, [fonnteConfig]);

  const generateDynamicWhatsappMessage = () => {
    const activeList = competitions
      .filter((c) => c.status !== 'Submitted')
      .filter((c) => {
        const d = calculateDaysLeft(c.deadline);
        if (deadlineFilter === 'H7') return d <= 7;
        if (deadlineFilter === 'H3') return d <= 3;
        if (deadlineFilter === 'H1') return d <= 1;
        return true;
      });

    if (activeList.length === 0) {
      return `✅ *MARKAS LOMBA UPDATE*\n\nTidak ada lomba aktif pada kategori filter jadwal ini. Semua anggota tim (${teamMembers.join(
        ', '
      )}) dalam kondisi aman! 🚀`;
    }

    const blocks = activeList.map((comp) => {
      const daysLeft = calculateDaysLeft(comp.deadline);
      const roster = getEffectiveParticipants(comp, teamMembers);
      const maxMem = getEffectiveMaxMembers(comp, teamMembers);

      const dayLabel =
        !comp.deadline
          ? 'Deadline belum ditetapkan'
          : daysLeft < 0
          ? `LEWAT ${Math.abs(daysLeft)} HARI (${comp.deadline})`
          : daysLeft === 0
          ? `HARI INI! (${comp.deadline})`
          : `H-${daysLeft} (${comp.deadline})`;

      const missingLines = [];
      (comp.berkas || []).forEach((b) => {
        if (b.sifat === 'Per Tim') {
          if (!hasFileEntry(b.teamSubmission)) {
            missingLines.push(
              `   • [Per Tim] *${b.nama_berkas}* (\`${b.format_penamaan}\`) → Belum diunggah (PIC: *${comp.pic}*)`
            );
          }
        } else {
          const subs = b.submissions || {};
          const missingMembers = roster.filter((m) => !hasFileEntry(subs[m]));
          if (missingMembers.length > 0) {
            missingLines.push(
              `   • [Per Orang] *${b.nama_berkas}* (\`${b.format_penamaan}\`) → Belum Upload: *${missingMembers.join(
                ', '
              )}*`
            );
          }
        }
      });

      const statusBerkasText =
        missingLines.length === 0
          ? `   ✅ Semua berkas wajib untuk ${roster.length} peserta sudah lengkap! Siap digabung & submit.`
          : missingLines.join('\n');

      return `🏆 *${comp.nama_lomba}*\n⏳ Deadline: *${dayLabel}*\n👥 Lineup Tim (Maks ${maxMem}): *${roster.join(
        ', '
      )}*\n📌 Status: ${comp.status} | PIC: *${comp.pic}*\n📂 *Cek Kelengkapan Berkas:*\n${statusBerkasText}`;
    });

    return `🚨 *RADAR PENGINGAT MARKAS LOMBA*\nBerikut update otomatis kondisi dashboard kita hari ini (tagihan disesuaikan per lineup lomba):\n\n${blocks.join(
      '\n\n────────────────────\n\n'
    )}\n\n👉 *Segera unggah karya tim / bukti peserta di Dashboard agar berkas bisa langsung digabung sesuai format guidebook!*`;
  };

  const waMessage = generateDynamicWhatsappMessage();

  const webhookPayloadJson = JSON.stringify(
    {
      target: groupTargetId,
      message: waMessage,
      countryCode: '62'
    },
    null,
    2
  );

  const generatedAppsScript = buildGoogleAppsScript({
    projectId: customProjectId,
    appIdValue: customAppId,
    fonnteToken,
    groupTargetId,
    scheduleHour,
    scheduleMode,
    intervalDays,
    timesPerDay,
    daysThreshold
  });

  const handleSaveFonnteConfig = async () => {
    if (!groupTargetId.trim() || !fonnteToken.trim()) {
      showToast('ID Grup WhatsApp dan Token Fonnte tidak boleh kosong.', 'error');
      return;
    }
    setSavingConfig(true);
    try {
      await saveFonnteConfig({
        groupTargetId: groupTargetId.trim(),
        fonnteToken: fonnteToken.trim(),
        scheduleHour,
        scheduleMode,
        intervalDays: Number(intervalDays) || 1,
        timesPerDay: Number(timesPerDay) || 1,
        updatedAt: new Date().toISOString()
      });
      showToast('Konfigurasi Fonnte tersimpan ke meta/fonnte_config!');
    } catch (err) {
      showToast('Gagal menyimpan config Fonnte: ' + err.message, 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSendDirectFonnte = async () => {
    if (!fonnteToken.trim() || !groupTargetId.trim()) {
      showToast('Lengkapi Token Fonnte dan ID Grup WhatsApp terlebih dahulu.', 'error');
      return;
    }

    setSendingDirect(true);
    try {
      const formData = new FormData();
      formData.append('target', groupTargetId.trim());
      formData.append('message', waMessage);
      formData.append('countryCode', '62');

      const response = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: fonnteToken.trim()
        },
        body: formData
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.status === false) {
        throw new Error(
          data.reason || data.detail || `Fonnte API menolak permintaan (HTTP ${response.status}).`
        );
      }

      showToast(
        `Pengingat WhatsApp berhasil dikirim ke grup ${groupTargetId} via Fonnte!`
      );
    } catch (err) {
      showToast(
        `Gagal mengirim via Fonnte: ${err.message}`,
        'error'
      );
    } finally {
      setSendingDirect(false);
    }
  };

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(waMessage);
    setCopiedMsg(true);
    showToast('Teks pengingat WA berhasil disalin ke clipboard!');
    setTimeout(() => setCopiedMsg(false), 2500);
  };

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(webhookPayloadJson);
    setCopiedPayload(true);
    showToast('Payload JSON webhook Fonnte berhasil disalin!');
    setTimeout(() => setCopiedPayload(false), 2500);
  };

  const handleCopyAppsScript = () => {
    navigator.clipboard.writeText(generatedAppsScript);
    setCopiedScript(true);
    showToast('Skrip lengkap Google Apps Script berhasil disalin!');
    setTimeout(() => setCopiedScript(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* HEADER PANEL */}
      <div className="rounded-3xl bg-white border border-[#E4E2DA] p-6 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 mb-3">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
            <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-emerald-800">
              AUTOMATED SQUAD DISPATCHER • FONNTE API
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111318] tracking-tight">
            Bot Pengingat WhatsApp
          </h2>
          <p className="text-sm text-[#525866] mt-1.5 max-w-2xl">
            Kirim pengingat langsung ke grup WhatsApp atau pasang bot otomatis Google Apps Script agar berjalan tiap jam{' '}
            <span className="font-mono font-semibold text-[#111318]">08.00 WIB</span> meski laptop dalam keadaan mati.
          </p>
        </div>

        <TactileButton
          variant="primary"
          onClick={() => setShowAppsScriptModal(true)}
          className="shrink-0"
        >
          <CalendarClock className="w-4 h-4 text-[#C8F558]" />
          <span>Setup Otomatis Jam {String(scheduleHour).padStart(2, '0')}.00 WIB</span>
        </TactileButton>
      </div>

      {/* FILTER JADWAL REMINDER DENGAN LAYOUT PILL */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-metric text-xs font-bold uppercase tracking-wider text-[#525866] mr-1">
          <Filter className="w-3.5 h-3.5 text-emerald-700" />
          <span>Filter Jadwal:</span>
        </span>
        {FILTER_OPTIONS.map((f) => {
          const active = deadlineFilter === f.key;
          return (
            <motion.button
              key={f.key}
              whileTap={{ scale: 0.96 }}
              onClick={() => setDeadlineFilter(f.key)}
              className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active ? 'text-white' : 'text-[#525866] hover:text-[#111318]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="wa-filter-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-emerald-700 shadow-sm"
                />
              )}
              <span className="relative z-10">{f.label}</span>
            </motion.button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* PRATINJAU PESAN WHATSAPP */}
        <div className="lg:col-span-7 bg-white border border-[#E4E2DA] rounded-3xl p-6 flex flex-col justify-between space-y-4 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="font-metric text-xs font-bold text-[#111318] uppercase tracking-[0.12em]">
                  Pratinjau Pesan Grup WA
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <TactileButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCopyMessage}
                >
                  {copiedMsg ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Teks</span>
                    </>
                  )}
                </TactileButton>

                <TactileButton
                  variant="emerald"
                  size="sm"
                  onClick={handleSendDirectFonnte}
                  disabled={sendingDirect}
                >
                  {sendingDirect ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengirim...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Kirim Langsung via Fonnte</span>
                    </>
                  )}
                </TactileButton>
              </div>
            </div>

            {/* WhatsApp Light Bubble Frame */}
            <div className="p-5 rounded-2xl bg-[#EFEAE2] border border-[#DCD6CA] bg-dossier-dots shadow-inner">
              <div className="bg-[#DCF8C6] border border-[#C3E8A8] rounded-2xl rounded-tl-sm p-4 text-xs sm:text-sm text-[#111B21] whitespace-pre-wrap leading-relaxed font-sans shadow-sm">
                {waMessage}
              </div>
              <div className="font-mono text-right text-[10px] text-[#667781] mt-2.5">
                Bot Markas Lomba • Target: {groupTargetId}
              </div>
            </div>
          </div>
        </div>

        {/* PANEL KREDENSIAL & INTEGRASI FONNTE */}
        <div className="lg:col-span-5 bg-white border border-[#E4E2DA] rounded-3xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-emerald-700" />
              <h3 className="font-metric text-xs font-bold text-[#111318] uppercase tracking-[0.12em]">
                Konfigurasi API Fonnte
              </h3>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#F3F1EA] text-[#525866] border border-[#E4E2DA]">
              meta/fonnte_config
            </span>
          </div>

          <p className="text-xs text-[#525866] leading-relaxed">
            Simpan token dan ID grup ke database agar seluruh anggota tim tersinkronisasi dan siap dipakai kirim langsung maupun skrip otomatis.
          </p>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                Endpoint API Fonnte
              </label>
              <code className="block w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs font-mono text-emerald-800">
                POST https://api.fonnte.com/send
              </code>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                ID Grup WhatsApp Tim (<code className="font-mono">groupTargetId</code>)
              </label>
              <input
                type="text"
                value={groupTargetId}
                onChange={(e) => setGroupTargetId(e.target.value)}
                placeholder="1203630xxxx@g.us"
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs font-mono text-[#111318] focus:border-[#111318] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                Token API Device Fonnte (<code className="font-mono">fonnteToken</code>)
              </label>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={fonnteToken}
                  onChange={(e) => setFonnteToken(e.target.value)}
                  placeholder="Masukkan token device Fonnte..."
                  className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD9CE] text-xs font-mono text-[#111318] focus:border-[#111318] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#646A78] hover:text-[#111318]"
                  title={showToken ? 'Sembunyikan Token' : 'Lihat Token'}
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <TactileButton
                variant="primary"
                size="sm"
                onClick={handleSaveFonnteConfig}
                disabled={savingConfig}
                className="flex-1"
              >
                {savingConfig ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C8F558]" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-[#C8F558]" />
                )}
                <span>Simpan Config</span>
              </TactileButton>

              <TactileButton
                variant="lime"
                size="sm"
                onClick={() => setShowAppsScriptModal(true)}
                className="flex-1"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Setup Otomatis</span>
              </TactileButton>
            </div>
          </div>

          <div className="pt-2 border-t border-[#F0EEE6]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-[#525866]">
                Contoh Payload JSON Body
              </span>
              <button
                onClick={handleCopyPayload}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                {copiedPayload ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>JSON Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E2DA] text-[11px] font-mono text-[#374151] overflow-x-auto max-h-44">
              {webhookPayloadJson}
            </pre>
          </div>
        </div>
      </div>

      {/* MODAL SETUP OTOMATIS GOOGLE APPS SCRIPT */}
      <AnimatePresence>
        {showAppsScriptModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAppsScriptModal(false)}
            className="fixed inset-0 z-50 bg-[#111318]/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E4E2DA] rounded-3xl max-w-4xl w-full p-6 shadow-2xl my-6 space-y-5 max-h-[90vh] flex flex-col"
            >
              <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-[#EFECE4] shrink-0">
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    SERVERLESS CRON • GOOGLE APPS SCRIPT (GRATIS)
                  </span>
                  <h3 className="font-display text-xl font-extrabold text-[#111318] mt-0.5">
                    Setup Otomatis Harian (Jam {String(scheduleHour).padStart(2, '0')}.00 WIB)
                  </h3>
                  <p className="text-xs text-[#525866] mt-1">
                    Pengingat tetap terkirim otomatis ke grup WA meski laptop dan browser dalam keadaan mati.
                  </p>
                </div>
                <button
                  onClick={() => setShowAppsScriptModal(false)}
                  className="p-1.5 rounded-xl text-[#646A78] hover:text-[#111318] hover:bg-[#F3F1EA]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-5 pr-1">
                {/* PANDUAN 3 LANGKAH */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E4E2DA]">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-lime-100 text-lime-900 border border-lime-300">
                      LANGKAH 1
                    </span>
                    <h4 className="font-display text-sm font-bold text-[#111318] mt-2">
                      Buka script.google.com
                    </h4>
                    <p className="text-xs text-[#525866] mt-1 leading-relaxed">
                      Login dengan akun Google, klik <strong>New Project</strong>, lalu hapus kode bawaan di editor.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E4E2DA]">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-lime-100 text-lime-900 border border-lime-300">
                      LANGKAH 2
                    </span>
                    <h4 className="font-display text-sm font-bold text-[#111318] mt-2">
                      Tempel & Simpan Skrip
                    </h4>
                    <p className="text-xs text-[#525866] mt-1 leading-relaxed">
                      Klik <strong>Copy Skrip Lengkap</strong> di bawah, tempel ke editor, lalu tekan <code className="font-mono">Ctrl+S</code> & uji coba fungsi <code className="font-mono">kirimPengingatMarkasLomba</code>.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E4E2DA]">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-lime-100 text-lime-900 border border-lime-300">
                      LANGKAH 3
                    </span>
                    <h4 className="font-display text-sm font-bold text-[#111318] mt-2">
                      Pasang Time-Driven Trigger
                    </h4>
                    <p className="text-xs text-[#525866] mt-1 leading-relaxed">
                      Buka menu <strong>Triggers (ikon jam)</strong> → pilih fungsi <code className="font-mono">kirimPengingatMarkasLomba</code> → Time-driven → atur jam & frekuensi, atau jalankan <code className="font-mono">pasangTriggerOtomatis()</code> sekali.
                    </p>
                  </div>
                </div>

                {/* KONFIGURATOR JADWAL & PARAMETER SKRIP */}
                <div className="p-4 rounded-2xl bg-[#F8F7F3] border border-[#DFDDD4] space-y-3">
                  <div className="flex items-center gap-2 font-metric text-xs font-bold uppercase tracking-wider text-[#111318]">
                    <Terminal className="w-4 h-4 text-emerald-700" />
                    <span>Parameter & Jadwal Trigger Otomatis</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                        Firebase Project ID
                      </label>
                      <input
                        type="text"
                        value={customProjectId}
                        onChange={(e) => setCustomProjectId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD9CE] font-mono text-xs text-[#111318]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                        App ID Firestore
                      </label>
                      <input
                        type="text"
                        value={customAppId}
                        onChange={(e) => setCustomAppId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD9CE] font-mono text-xs text-[#111318]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                        Pola Frekuensi Kirim
                      </label>
                      <select
                        value={scheduleMode}
                        onChange={(e) => setScheduleMode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD9CE] text-xs font-semibold text-[#111318]"
                      >
                        <option value="daily">Setiap Hari (1x / hari)</option>
                        <option value="every_n_days">Setiap N Hari Sekali</option>
                        <option value="multiple_daily">Beberapa Kali Sehari</option>
                      </select>
                    </div>

                    {scheduleMode === 'multiple_daily' ? (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                          Frekuensi per Hari
                        </label>
                        <select
                          value={timesPerDay}
                          onChange={(e) => setTimesPerDay(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD9CE] font-mono text-xs text-[#111318]"
                        >
                          <option value={2}>2x sehari (tiap 12 jam)</option>
                          <option value={3}>3x sehari (tiap 8 jam)</option>
                          <option value={4}>4x sehari (tiap 6 jam)</option>
                        </select>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                            Jam (WIB)
                          </label>
                          <select
                            value={scheduleHour}
                            onChange={(e) => setScheduleHour(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#DCD9CE] font-mono text-xs text-[#111318]"
                          >
                            {Array.from({ length: 24 }, (_, h) =>
                              String(h).padStart(2, '0')
                            ).map((hh) => (
                              <option key={hh} value={hh}>
                                {hh}:00
                              </option>
                            ))}
                          </select>
                        </div>
                        {scheduleMode === 'every_n_days' ? (
                          <div>
                            <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                              Tiap (Hari)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={intervalDays}
                              onChange={(e) => setIntervalDays(e.target.value)}
                              className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#DCD9CE] font-mono text-xs text-[#111318]"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                              Batas H-
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={daysThreshold}
                              onChange={(e) => setDaysThreshold(e.target.value)}
                              className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#DCD9CE] font-mono text-xs text-[#111318]"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* PREVIEW CODE APPS SCRIPT */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-bold text-[#111318]">
                      Kode Siap Pakai (Code.gs)
                    </span>
                    <TactileButton
                      variant="emerald"
                      size="sm"
                      onClick={handleCopyAppsScript}
                    >
                      {copiedScript ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Skrip Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copy Skrip Lengkap</span>
                        </>
                      )}
                    </TactileButton>
                  </div>
                  <pre className="p-4 rounded-2xl bg-[#111318] text-[#E5E7EB] text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed border border-[#252B38]">
                    {generatedAppsScript}
                  </pre>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
