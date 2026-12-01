import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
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
  CalendarClock,
  Users as UsersIcon,
  ChevronDown
} from 'lucide-react';
import { DEFAULT_FONNTE_CONFIG, TEAM_MEMBERS } from '../lib/constants';
import { TEAM_LOGIN_EMAIL, appId, firebaseProjectId, normalizeTeamCode, saveFonnteConfig } from '../lib/storage';
import { FIREBASE_WEB_CONFIG } from '../lib/firebaseConfig';
import {
  calculateDaysLeft,
  getEffectiveMaxMembers,
  getEffectiveParticipants,
  hasFileEntry
} from '../lib/utils';
import { TactileButton } from './TactileButton';
import { Dialog, FieldRow, PageHeader, Panel, Section, fieldInputClass } from './ui';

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
  daysThreshold,
  apiKey,
  teamEmail,
  teamCode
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
  DAYS_THRESHOLD: ${Number(daysThreshold) || 7}, // Kirim pengingat jika deadline <= H-${Number(daysThreshold) || 7}
  // Login akun tim supaya bisa membaca Firestore (aturan database hanya mengizinkan akun tim)
  FIREBASE_API_KEY: '${apiKey}',
  TEAM_EMAIL: '${teamEmail}',
  TEAM_CODE: '${teamCode || 'ISI_KODE_TIM_DI_SINI'}'
};

function ambilTokenFirebase_() {
  const res = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + CONFIG.FIREBASE_API_KEY,
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ email: CONFIG.TEAM_EMAIL, password: CONFIG.TEAM_CODE, returnSecureToken: true }),
      muteHttpExceptions: true
    }
  );
  if (res.getResponseCode() !== 200) {
    Logger.log('Login Firebase gagal, cek TEAM_CODE: ' + res.getContentText());
    return null;
  }
  return JSON.parse(res.getContentText()).idToken;
}

function kirimPengingatMarkasLomba() {
  const url =
    'https://firestore.googleapis.com/v1/projects/' +
    CONFIG.FIREBASE_PROJECT_ID +
    '/databases/(default)/documents/artifacts/' +
    CONFIG.APP_ID +
    '/public/data/competitions?pageSize=100';

  const idToken = ambilTokenFirebase_();
  if (!idToken) return;

  const res = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + idToken },
    muteHttpExceptions: true
  });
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
  // Kode tim hanya diketik saat menyalin skrip; tidak disimpan di mana pun
  const [scriptTeamCode, setScriptTeamCode] = useState('');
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
    apiKey: FIREBASE_WEB_CONFIG.apiKey,
    teamEmail: TEAM_LOGIN_EMAIL,
    teamCode: normalizeTeamCode(scriptTeamCode),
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

  const hourLabel = `${String(scheduleHour).padStart(2, '0')}.00 WIB`;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={`Fonnte · otomatis ${hourLabel}`}
        title="Pengingat WhatsApp"
        subtitle="Ringkasan deadline dan berkas yang kurang, dikirim ke grup tim setiap hari."
        actions={
          <>
            <TactileButton variant="secondary" onClick={handleCopyMessage}>
              {copiedMsg ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedMsg ? 'Tersalin' : 'Salin pesan'}</span>
            </TactileButton>
            <TactileButton variant="primary" onClick={handleSendDirectFonnte} disabled={sendingDirect}>
              {sendingDirect ? (
                <Loader2 className="w-4 h-4 animate-spin text-on-accent" />
              ) : (
                <Send className="w-4 h-4 text-on-accent" />
              )}
              <span>{sendingDirect ? 'Mengirim…' : 'Kirim ke grup'}</span>
            </TactileButton>
          </>
        }
      />

      <div
        role="tablist"
        aria-label="Lomba yang masuk pesan"
        className="flex flex-wrap sm:inline-flex sm:flex-nowrap items-center gap-1 rounded-2xl sm:rounded-full bg-surface p-1"
      >
        {FILTER_OPTIONS.map((f) => {
          const active = deadlineFilter === f.key;
          return (
            <motion.button
              key={f.key}
              whileTap={{ scale: 0.96 }}
              onClick={() => setDeadlineFilter(f.key)}
              role="tab"
              aria-selected={active}
              className={`relative min-h-[44px] sm:min-h-[36px] px-4 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
                active ? 'text-ink' : 'text-faint hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="wa-filter-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-surface-strong"
                />
              )}
              <span className="relative z-10">{f.label}</span>
            </motion.button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 lg:gap-8 items-start">
        {/* PRATINJAU: tampilan chat grup */}
        <Panel className="overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-3.5 border-b border-line/70">
            <span className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <UsersIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink">Grup tim</p>
              <p className="text-xs text-faint truncate">Pratinjau pesan · {groupTargetId || 'ID grup belum diisi'}</p>
            </div>
          </div>
          <div className="wa-chat bg-dossier-dots px-4 sm:px-6 py-6 max-h-[620px] overflow-y-auto">
            <div className="max-w-[560px] wa-bubble rounded-2xl rounded-tl-md px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed">
              {waMessage}
              <p className="mt-2 text-right text-[11px] wa-meta">{hourLabel.replace(' WIB', '')}</p>
            </div>
          </div>
        </Panel>

        {/* PENGATURAN */}
        <div className="space-y-8">
          <Section
            title="Fonnte"
            id="fonnte-title"
            description="Tersimpan ke database, jadi seluruh tim memakai pengaturan yang sama."
          >
            <Panel className="divide-y divide-line/70 overflow-hidden">
              <FieldRow label="ID grup" htmlFor="wa-group">
                <input
                  id="wa-group"
                  type="text"
                  value={groupTargetId}
                  onChange={(e) => setGroupTargetId(e.target.value)}
                  placeholder="1203630xxxx@g.us"
                  className={`${fieldInputClass} tabular-nums`}
                />
              </FieldRow>
              <FieldRow label="Token device" htmlFor="wa-token">
                <div className="flex items-center gap-2">
                  <input
                    id="wa-token"
                    type={showToken ? 'text' : 'password'}
                    value={fonnteToken}
                    onChange={(e) => setFonnteToken(e.target.value)}
                    placeholder="Token dari dashboard Fonnte"
                    className={fieldInputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    aria-label={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-full text-faint hover:text-ink hover:bg-surface shrink-0"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FieldRow>
            </Panel>
            <div className="flex justify-end">
              <TactileButton variant="primary" onClick={handleSaveFonnteConfig} disabled={savingConfig}>
                {savingConfig ? (
                  <Loader2 className="w-4 h-4 animate-spin text-on-accent" />
                ) : (
                  <Save className="w-4 h-4 text-on-accent" />
                )}
                <span>Simpan pengaturan</span>
              </TactileButton>
            </div>
          </Section>

          <Section title="Kirim otomatis" id="otomatis-title">
            <Panel className="p-5 space-y-4">
              <div className="flex items-start gap-3">
                <CalendarClock className="w-5 h-5 text-accent-700 shrink-0 mt-0.5" />
                <p className="text-sm text-subtle leading-relaxed">
                  Google Apps Script mengirim pesan ini setiap hari pukul{' '}
                  <span className="text-ink font-semibold">{hourLabel}</span>, walaupun laptop mati.
                </p>
              </div>
              <TactileButton variant="secondary" onClick={() => setShowAppsScriptModal(true)} className="w-full">
                <Clock className="w-4 h-4" />
                <span>Atur jadwal otomatis</span>
              </TactileButton>
            </Panel>
          </Section>

          <details className="group">
            <summary className="flex items-center justify-between gap-3 px-1 min-h-[44px] cursor-pointer list-none text-sm text-subtle hover:text-ink">
              <span>Payload JSON untuk developer</span>
              <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
            </summary>
            <Panel className="mt-2 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <code className="font-code text-xs text-emerald-800">POST https://api.fonnte.com/send</code>
                <button
                  type="button"
                  onClick={handleCopyPayload}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs text-accent-700 hover:underline"
                >
                  {copiedPayload ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPayload ? 'Tersalin' : 'Salin JSON'}
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-surface text-[11px] font-code text-body overflow-x-auto max-h-44">
                {webhookPayloadJson}
              </pre>
            </Panel>
          </details>
        </div>
      </div>

      {/* DIALOG JADWAL OTOMATIS (GOOGLE APPS SCRIPT) */}
      <Dialog
        open={showAppsScriptModal}
        onClose={() => setShowAppsScriptModal(false)}
        size="xl"
        title="Jadwal otomatis"
        description="Google Apps Script mengirim pengingat ke grup WhatsApp sesuai jadwal, gratis dan tetap jalan walaupun laptop mati."
        footer={
          <>
            <TactileButton variant="ghost" onClick={() => setShowAppsScriptModal(false)}>
              Tutup
            </TactileButton>
            <TactileButton variant="primary" onClick={handleCopyAppsScript}>
              {copiedScript ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedScript ? 'Skrip tersalin' : 'Salin skrip'}</span>
            </TactileButton>
          </>
        }
      >
        <div className="space-y-8">
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                title: 'Buka script.google.com',
                body: (
                  <>
                    Masuk dengan akun Google, buat <span className="text-ink">New Project</span>, lalu hapus kode bawaan.
                  </>
                )
              },
              {
                title: 'Tempel skrip',
                body: (
                  <>
                    Salin skrip di bawah, tempel, simpan dengan <kbd className="font-code text-ink">Ctrl+S</kbd>, lalu jalankan{' '}
                    <code className="font-code text-ink">kirimPengingatMarkasLomba</code> sekali untuk uji coba.
                  </>
                )
              },
              {
                title: 'Pasang trigger',
                body: (
                  <>
                    Jalankan <code className="font-code text-ink">pasangTriggerOtomatis()</code> sekali, atau atur lewat menu
                    Triggers dengan jam yang sama.
                  </>
                )
              }
            ].map((step, i) => (
              <li key={step.title} className="rounded-2xl bg-surface p-4">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-accent-600 text-on-accent text-sm font-semibold">
                  {i + 1}
                </span>
                <p className="mt-3 text-[15px] font-semibold text-ink">{step.title}</p>
                <p className="mt-1 text-sm text-subtle leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>

          <div className="space-y-2">
            <p className="px-1 text-sm font-semibold text-subtle">Kode tim untuk bot</p>
            <Panel className="bg-surface overflow-hidden">
              <FieldRow label="Kode tim" htmlFor="as-code">
                <input
                  id="as-code"
                  type="password"
                  autoComplete="off"
                  value={scriptTeamCode}
                  onChange={(e) => setScriptTeamCode(e.target.value)}
                  placeholder="Kode yang sama dengan saat login"
                  className={fieldInputClass}
                />
              </FieldRow>
            </Panel>
            <p className="px-1 text-xs text-faint">
              Bot perlu login ke database seperti anggota tim. Kode hanya dimasukkan ke skrip yang kamu salin, tidak disimpan di dashboard.
            </p>
          </div>

          <div className="space-y-2">
            <p className="px-1 text-sm font-semibold text-subtle">Jadwal</p>
            <Panel className="bg-surface divide-y divide-line-strong/50 overflow-hidden">
              <FieldRow label="Frekuensi" htmlFor="as-mode">
                <select
                  id="as-mode"
                  value={scheduleMode}
                  onChange={(e) => setScheduleMode(e.target.value)}
                  className={`${fieldInputClass} cursor-pointer`}
                >
                  <option value="daily">Setiap hari</option>
                  <option value="every_n_days">Setiap beberapa hari</option>
                  <option value="multiple_daily">Beberapa kali sehari</option>
                </select>
              </FieldRow>
              {scheduleMode === 'multiple_daily' ? (
                <FieldRow label="Kali per hari" htmlFor="as-times">
                  <select
                    id="as-times"
                    value={timesPerDay}
                    onChange={(e) => setTimesPerDay(Number(e.target.value))}
                    className={`${fieldInputClass} cursor-pointer`}
                  >
                    <option value={2}>2 kali (tiap 12 jam)</option>
                    <option value={3}>3 kali (tiap 8 jam)</option>
                    <option value={4}>4 kali (tiap 6 jam)</option>
                  </select>
                </FieldRow>
              ) : (
                <FieldRow label="Jam (WIB)" htmlFor="as-hour">
                  <select
                    id="as-hour"
                    value={scheduleHour}
                    onChange={(e) => setScheduleHour(e.target.value)}
                    className={`${fieldInputClass} cursor-pointer tabular-nums`}
                  >
                    {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((hh) => (
                      <option key={hh} value={hh}>
                        {hh}.00
                      </option>
                    ))}
                  </select>
                </FieldRow>
              )}
              {scheduleMode === 'every_n_days' ? (
                <FieldRow label="Setiap … hari" htmlFor="as-interval">
                  <input
                    id="as-interval"
                    type="number"
                    min={1}
                    max={30}
                    value={intervalDays}
                    onChange={(e) => setIntervalDays(e.target.value)}
                    className={`${fieldInputClass} tabular-nums`}
                  />
                </FieldRow>
              ) : (
                scheduleMode !== 'multiple_daily' && (
                  <FieldRow label="Lomba sampai H-" htmlFor="as-threshold">
                    <input
                      id="as-threshold"
                      type="number"
                      min={1}
                      max={60}
                      value={daysThreshold}
                      onChange={(e) => setDaysThreshold(e.target.value)}
                      className={`${fieldInputClass} tabular-nums`}
                    />
                  </FieldRow>
                )
              )}
            </Panel>
          </div>

          <details className="group">
            <summary className="flex items-center justify-between gap-3 px-1 min-h-[44px] cursor-pointer list-none text-sm font-semibold text-subtle hover:text-ink">
              <span>Firebase (biasanya tidak perlu diubah)</span>
              <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
            </summary>
            <Panel className="mt-2 bg-surface divide-y divide-line-strong/50 overflow-hidden">
              <FieldRow label="Project ID" htmlFor="as-project">
                <input
                  id="as-project"
                  type="text"
                  value={customProjectId}
                  onChange={(e) => setCustomProjectId(e.target.value)}
                  className={`${fieldInputClass} font-code text-[14px]`}
                />
              </FieldRow>
              <FieldRow label="App ID" htmlFor="as-app">
                <input
                  id="as-app"
                  type="text"
                  value={customAppId}
                  onChange={(e) => setCustomAppId(e.target.value)}
                  className={`${fieldInputClass} font-code text-[14px]`}
                />
              </FieldRow>
            </Panel>
          </details>

          <div className="space-y-2">
            <p className="px-1 text-sm font-semibold text-subtle">Code.gs</p>
            <pre className="p-4 rounded-2xl bg-surface text-body text-xs font-code overflow-x-auto max-h-72 leading-relaxed">
              {generatedAppsScript}
            </pre>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
