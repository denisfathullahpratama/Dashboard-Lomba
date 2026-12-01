import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  FilePlus2,
  FileText,
  X,
  Loader2,
  CheckCircle2,
  Plus,
  Trash2,
  KeyRound,
  AlertTriangle,
  SlidersHorizontal
} from 'lucide-react';
import {
  DEFAULT_TEAM_NAME,
  TEAM_MEMBERS,
  pickDefaultPic,
  toFileSafeTeamName
} from '../lib/constants';
import { formatBytesToMB } from '../lib/utils';
import { saveCompetition } from '../lib/storage';
import { deleteLargeFileFromIDB, saveLargeFileToIDB } from '../lib/idb';
import {
  analyzeGuidebook,
  GEMINI_MODELS,
  getActiveGuidebookDeadline,
  getGuidebookToday,
  GUIDEBOOK_FILE_TYPES,
  GUIDEBOOK_MAX_FILE_BYTES,
  makeRevisionDraft,
  normalizeGuidebookLink,
  resolveGuidebookModel
} from '../lib/guidebook';
import { GuidebookFindings, GuidebookRequirementSource } from './GuidebookFindings';
import { LineupSelectorPanel } from './LineupSelectorPanel';
import { TactileButton } from './TactileButton';
import { FieldRow, PageHeader, Panel, Section, fieldInputClass } from './ui';

function normalizeGuidebookFile(file) {
  if (GUIDEBOOK_FILE_TYPES.includes(file.type)) return file;
  if (file.type && file.type !== 'application/octet-stream') return null;
  const extension = file.name.split('.').pop().toLowerCase();
  const type = extension === 'pdf'
    ? 'application/pdf'
    : `image/${extension === 'jpg' ? 'jpeg' : extension}`;
  return GUIDEBOOK_FILE_TYPES.includes(type)
    ? new File([file], file.name, { type, lastModified: file.lastModified })
    : null;
}

function sourceLabel(file, page, quote) {
  if (!file) return quote ? 'Teks guidebook / pengumuman' : '';
  return file.type === 'application/pdf' && page > 0
    ? `${file.name} · hal. ${page}`
    : file.name;
}

const MONTHS_ID = {
  januari: '01', jan: '01',
  februari: '02', feb: '02',
  maret: '03', mar: '03',
  april: '04', apr: '04',
  mei: '05',
  juni: '06', jun: '06',
  juli: '07', jul: '07',
  agustus: '08', agu: '08', agt: '08',
  september: '09', sep: '09', sept: '09',
  oktober: '10', okt: '10', oct: '10',
  november: '11', nov: '11',
  desember: '12', des: '12', dec: '12'
};

function extractLocalDeadline(text) {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const idDate = text.match(
    /\b(\d{1,2})\s+(januari|jan|februari|feb|maret|mar|april|apr|mei|juni|jun|juli|jul|agustus|agu|agt|september|sep|sept|oktober|okt|oct|november|nov|desember|des|dec)\s+(20\d{2})\b/i
  );
  if (idDate) {
    const dd = String(idDate[1]).padStart(2, '0');
    const mm = MONTHS_ID[idDate[2].toLowerCase()] || '01';
    return `${idDate[3]}-${mm}-${dd}`;
  }
  return '';
}

/**
 * Fallback parser lokal (hanya berjalan jika Gemini API Key kosong).
 */
function parseGuidebookLocally(text, rawTeamName) {
  const teamName = toFileSafeTeamName(rawTeamName);
  const clean = text.trim();
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);
  const firstLine = lines[0] || 'Kompetisi Mahasiswa';

  const maxMemberMatch = clean.match(/maks(?:imal)?\s*(\d)\s*(?:orang|anggota|mahasiswa)/i);
  const extractedMax = maxMemberMatch
    ? Math.min(6, Math.max(1, parseInt(maxMemberMatch[1], 10)))
    : 3;

  const urlMatches = clean.match(/https?:\/\/[^\s)]+/gi) || [];
  const lower = clean.toLowerCase();

  const berkas = [];
  if (lower.includes('abstrak')) {
    berkas.push({
      nama_berkas: 'Abstrak Karya',
      tipe: 'Karya',
      sifat: 'Per Tim',
      format_penamaan: `Abstrak_${teamName}.pdf`,
      max_size: '5 MB'
    });
  }
  if (lower.includes('proposal') || lower.includes('paper') || lower.includes('karya') || lower.includes('essay')) {
    berkas.push({
      nama_berkas: lower.includes('paper') ? 'Full Paper Karya' : 'Proposal Karya Tim',
      tipe: 'Karya',
      sifat: 'Per Tim',
      format_penamaan: `Karya_${teamName}.pdf`,
      max_size: '15 MB'
    });
  }
  if (lower.includes('orisinalitas') || lower.includes('keaslian')) {
    berkas.push({
      nama_berkas: 'Lembar Orisinalitas Karya',
      tipe: 'Admin',
      sifat: 'Per Tim',
      format_penamaan: `Orisinalitas_${teamName}.pdf`,
      max_size: '5 MB'
    });
  }
  if (lower.includes('ktm') || lower.includes('kartu tanda mahasiswa')) {
    berkas.push({
      nama_berkas: 'Scan KTM Aktif Anggota',
      tipe: 'Admin',
      sifat: 'Per Orang',
      format_penamaan: `KTM_${teamName}.pdf`,
      max_size: '5 MB'
    });
  }
  if (lower.includes('follow') || lower.includes('twibbon') || lower.includes('instagram') || lower.includes('story')) {
    berkas.push({
      nama_berkas: 'Bukti Follow IG & Upload Twibbon',
      tipe: 'Admin',
      sifat: 'Per Orang',
      format_penamaan: `BuktiAdmin_${teamName}.pdf`,
      max_size: '5 MB'
    });
  }
  if (lower.includes('bayar') || lower.includes('pembayaran') || lower.includes('transfer')) {
    berkas.push({
      nama_berkas: 'Bukti Pembayaran Pendaftaran',
      tipe: 'Admin',
      sifat: 'Per Tim',
      format_penamaan: `BuktiBayar_${teamName}.pdf`,
      max_size: '5 MB'
    });
  }
  if (berkas.length === 0) {
    berkas.push(
      {
        nama_berkas: 'Dokumen Karya Utama',
        tipe: 'Karya',
        sifat: 'Per Tim',
        format_penamaan: `Karya_${teamName}.pdf`,
        max_size: '15 MB'
      },
      {
        nama_berkas: 'KTM & Bukti Administrasi Anggota',
        tipe: 'Admin',
        sifat: 'Per Orang',
        format_penamaan: `Admin_${teamName}.pdf`,
        max_size: '5 MB'
      }
    );
  }

  return {
    nama_lomba: firstLine.slice(0, 90),
    max_members: extractedMax,
    deadline: extractLocalDeadline(clean),
    link_guidebook: urlMatches[0] || '-',
    link_submit: urlMatches[1] || urlMatches[0] || '-',
    ringkasan_aturan:
      lines.slice(0, 8).map((l) => `• ${l}`).join('\n') ||
      '• Ikuti ketentuan format PDF dan jumlah maksimal peserta sesuai guidebook.',
    daftar_berkas: berkas
  };
}

export function GuidebookParserView({
  teamMembers = TEAM_MEMBERS,
  membersProfile = {},
  user,
  showToast,
  onSaved
}) {
  const [guidebookText, setGuidebookText] = useState('');
  const [customInstruction, setCustomInstruction] = useState('');
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [analyzedSource, setAnalyzedSource] = useState(null);
  const [revisionInstruction, setRevisionInstruction] = useState('');
  const [teamName, setTeamName] = useState(DEFAULT_TEAM_NAME);
  const [selectedPic, setSelectedPic] = useState(() => pickDefaultPic(teamMembers) || 'Denis');
  const [geminiApiKey, setGeminiApiKey] = useState(
    () =>
      globalThis.__gemini_api_key ||
      import.meta.env?.VITE_GEMINI_API_KEY ||
      localStorage.getItem('markas_gemini_key') ||
      ''
  );
  const [selectedModel, setSelectedModel] = useState(
    () => resolveGuidebookModel(localStorage.getItem('markas_gemini_model'))
  );
  const [analysisMode, setAnalysisMode] = useState('quick');
  const [parseStage, setParseStage] = useState('');
  const [parseError, setParseError] = useState('');
  const [lastEngineUsed, setLastEngineUsed] = useState(null);
  const [parsedPreview, setParsedPreview] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const activeParse = useRef(null);
  const saving = useRef(false);
  const isMounted = useRef(false);

  const isParsing = Boolean(parseStage);
  const isBusy = isParsing || isSaving;
  const hasApiKey = Boolean(geminiApiKey.trim());
  const canRevise = hasApiKey && lastEngineUsed !== 'local';

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      activeParse.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!teamMembers.includes(selectedPic) && teamMembers.length > 0) {
      setSelectedPic(pickDefaultPic(teamMembers));
    }
  }, [teamMembers, selectedPic]);

  const handleApiKeyChange = (val) => {
    setGeminiApiKey(val);
    localStorage.setItem('markas_gemini_key', val);
  };

  const handleModelChange = (val) => {
    setSelectedModel(val);
    localStorage.setItem('markas_gemini_model', val);
  };


  const addGuidebookFiles = (files) => {
    if (activeParse.current || saving.current) return;
    const accepted = [];
    for (const candidate of files) {
      const file = normalizeGuidebookFile(candidate);
      if (!file || !file.size || file.size > GUIDEBOOK_MAX_FILE_BYTES) {
        showToast(`${candidate.name}: pilih PDF/gambar yang didukung dengan ukuran 1 byte–50 MB.`, 'error');
        continue;
      }
      accepted.push({ id: crypto.randomUUID(), file });
    }
    setUploadedDocs((prev) => [...prev, ...accepted]);
  };

  const handleFileChange = (event) => {
    addGuidebookFiles(Array.from(event.target.files || []));
    event.target.value = '';
  };

  const handlePaste = (event) => {
    const files = Array.from(event.clipboardData.files).filter(({ type }) => type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    addGuidebookFiles(files.map((file) => {
      const suffix = file.type.split('/')[1];
      return new File([file], `Screenshot-${crypto.randomUUID().slice(0, 8)}.${suffix}`, { type: file.type });
    }));
  };

  const buildPreviewFromParsed = (parsed, source, today, previous) => {
    const rawList = parsed.daftar_berkas;
    const guidebookMax = Math.max(0, parsed.max_members || 0);
    const extractedMax = Math.min(
      Math.max(1, teamMembers.length),
      guidebookMax || 3
    );
    const maxMembers = previous && guidebookMax === previous.max_members_guidebook
      ? previous.maxMembers
      : extractedMax;
    const pic = previous?.pic || source.pic;
    const eligibleRoster = (previous?.participants || teamMembers)
      .filter((member) => teamMembers.includes(member));
    const prioritizedRoster = eligibleRoster.includes(pic)
      ? [pic, ...eligibleRoster.filter((member) => member !== pic)]
      : eligibleRoster;
    const participants = prioritizedRoster
      .slice(0, maxMembers)
      .sort((a, b) => teamMembers.indexOf(a) - teamMembers.indexOf(b));
    const emptySubs = Object.fromEntries(teamMembers.map((member) => [member, null]));
    const timeline = parsed.timeline || [];
    const suggestedDeadline = getActiveGuidebookDeadline(timeline, today);
    const keepManualDeadline = previous && previous.deadline !== previous.suggestedDeadline &&
      suggestedDeadline === previous.suggestedDeadline;

    return {
      nama_lomba: parsed.nama_lomba || 'Lomba Baru',
      nama_tim: source.teamName,
      maxMembers,
      max_members_guidebook: guidebookMax,
      participants,
      pic: participants.includes(pic) ? pic : participants[0] || '',
      status: 'Riset',
      deadline: keepManualDeadline ? previous.deadline : parsed.deadline || suggestedDeadline,
      suggestedDeadline,
      link_submit: normalizeGuidebookLink(parsed.link_submit),
      link_guidebook: normalizeGuidebookLink(parsed.link_guidebook),
      ringkasan_aturan: parsed.ringkasan_aturan || '',
      timeline,
      divisi_terdeteksi: [...new Set((parsed.divisi_terdeteksi || []).map((name) => name.trim()).filter(Boolean))],
      red_flags: parsed.red_flags || [],
      biaya: parsed.biaya || [],
      bobot_penilaian: parsed.bobot_penilaian || [],
      berkas: rawList.map((item) => {
        const file = source.files[item.sumber_dokumen - 1];
        const priorItem = previous?.berkas.find((entry) => entry.nama_berkas === item.nama_berkas);
        const formatEdited = priorItem?.format_eksak_dari_guidebook === null &&
          priorItem.format_penamaan === item.format_penamaan;
        const sizeEdited = priorItem?.max_size_dari_guidebook === null && priorItem.max_size === item.max_size;
        return {
          ...item,
          id: `b-${crypto.randomUUID()}`,
          nama_berkas: item.nama_berkas || 'Berkas Wajib',
          format_penamaan: item.format_penamaan || '',
          max_size: item.max_size || '',
          format_eksak_dari_guidebook: formatEdited ? null : item.format_eksak_dari_guidebook ?? false,
          max_size_dari_guidebook: sizeEdited ? null : item.max_size_dari_guidebook ?? false,
          sumber_label: sourceLabel(file, item.sumber_halaman, item.sumber_dokumen === 0 && item.kutipan_sumber),
          teamSubmission: null,
          submissions: { ...emptySubs }
        };
      })
    };
  };

  const handleParse = async ({ instruction = '', division = '' } = {}) => {
    if (activeParse.current || saving.current) return;
    const previous = instruction ? parsedPreview : null;
    const source = previous || division
      ? { ...analyzedSource, pic: parsedPreview.pic }
      : {
          files: uploadedDocs.map(({ file }) => file),
          text: guidebookText.trim(),
          focus: customInstruction.trim(),
          teamName: teamName.trim(),
          pic: selectedPic
        };
    if (division) source.focus = `Bedah khusus divisi ${division}. Sertakan aturan umum yang berlaku untuk divisi ini.`;
    if (!source.text && !source.files.length) {
      showToast('Tempel teks atau tambahkan PDF/gambar guidebook terlebih dahulu.', 'error');
      return;
    }
    if (!hasApiKey && (source.files.length || previous || division)) {
      showToast('Masukkan Gemini API Key untuk menganalisis lampiran atau menjalankan revisi.', 'error');
      return;
    }

    const controller = new AbortController();
    activeParse.current = controller;
    setParseStage('Menyiapkan analisis…');
    setParseError('');
    try {
      const today = getGuidebookToday();
      const result = hasApiKey
        ? await analyzeGuidebook({
            source,
            profile: membersProfile[source.pic],
            model: selectedModel,
            apiKey: geminiApiKey.trim(),
            deep: analysisMode === 'deep',
            today,
            signal: controller.signal,
            onStage: setParseStage,
            revision: previous && { instruction, draft: makeRevisionDraft(previous) }
          })
        : parseGuidebookLocally(source.text, source.teamName);
      controller.signal.throwIfAborted();
      setParsedPreview(buildPreviewFromParsed(result, source, today, previous));
      setAnalyzedSource(source);
      setLastEngineUsed(hasApiKey ? selectedModel : 'local');
      setRevisionInstruction('');
      showToast(hasApiKey
        ? `Analisis selesai. ${result.daftar_berkas.length} syarat ditemukan.`
        : 'Ekstraksi teks lokal selesai. Periksa kembali hasilnya.');
    } catch (error) {
      if (!controller.signal.aborted) setParseError(error.message || 'Analisis guidebook gagal.');
    } finally {
      activeParse.current = null;
      if (isMounted.current) setParseStage('');
    }
  };

  const cancelParse = () => {
    activeParse.current?.abort();
    setParseStage('Membatalkan analisis…');
  };

  const handlePreviewParticipantsChange = (nextList) => {
    setParsedPreview((prev) => ({
      ...prev,
      participants: nextList,
      pic: nextList.includes(prev.pic) ? prev.pic : pickDefaultPic(nextList) || pickDefaultPic(teamMembers)
    }));
  };

  const handleSaveParsedToDatabase = async () => {
    if (!parsedPreview || !user || activeParse.current || saving.current) return;
    saving.current = true;
    setIsSaving(true);
    const newId = `lomba-${crypto.randomUUID()}`;
    const guidebookFiles = [];
    try {
      for (const [index, file] of analyzedSource.files.entries()) {
        const fileId = `${newId}-guidebook-${index + 1}`;
        await saveLargeFileToIDB(fileId, file);
        guidebookFiles.push({ fileId, fileName: file.name });
      }
      const { suggestedDeadline, ...preview } = parsedPreview;
      const docData = {
        ...preview,
        link_submit: normalizeGuidebookLink(preview.link_submit),
        link_guidebook: normalizeGuidebookLink(preview.link_guidebook),
        guidebookFiles,
        id: newId,
        createdAt: new Date().toISOString()
      };
      await saveCompetition(newId, docData);
    } catch (err) {
      await Promise.allSettled(guidebookFiles.map(({ fileId }) => deleteLargeFileFromIDB(fileId)));
      showToast('Gagal menyimpan lomba dan lampiran: ' + err.message, 'error');
      return;
    } finally {
      saving.current = false;
      if (isMounted.current) setIsSaving(false);
    }
    showToast('Lomba berhasil disimpan ke Radar.');
    if (isMounted.current) onSaved(newId);
  };

  const updatePreviewBerkas = (idx, field, value) => {
    const updated = [...parsedPreview.berkas];
    const item = { ...updated[idx], [field]: value };
    if (field === 'format_penamaan') item.format_eksak_dari_guidebook = null;
    if (field === 'max_size') item.max_size_dari_guidebook = null;
    updated[idx] = item;
    setParsedPreview({ ...parsedPreview, berkas: updated });
  };

  const addEmptyPreviewBerkas = () => {
    const emptySubs = Object.fromEntries(teamMembers.map((m) => [m, null]));
    setParsedPreview({
      ...parsedPreview,
      berkas: [
        ...parsedPreview.berkas,
        {
          id: `b-${Date.now()}`,
          nama_berkas: 'Berkas Tambahan',
          tipe: 'Karya',
          sifat: 'Per Tim',
          format_penamaan: `${parsedPreview.nama_tim}_Karya.pdf`,
          max_size: '15 MB',
          teamSubmission: null,
          submissions: emptySubs
        }
      ]
    });
  };

  const removePreviewBerkas = (idx) => {
    const updated = parsedPreview.berkas.filter((_, i) => i !== idx);
    setParsedPreview({ ...parsedPreview, berkas: updated });
  };

  const selectedModelLabel = GEMINI_MODELS.find((m) => m.id === selectedModel)?.label || selectedModel;

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      <PageHeader
        eyebrow={hasApiKey ? `Gemini aktif · ${selectedModelLabel}` : 'Mode lokal · tanpa API key'}
        title="Bedah Guidebook"
        subtitle="Tempel teks atau lampirkan PDF dan poster lomba. Checklist berkas, deadline, dan aturan disusun otomatis."
      />

      {/* KOMPOSER: teks + lampiran */}
      <div onPaste={handlePaste} className="space-y-8">
        <fieldset disabled={isBusy} className="min-w-0 space-y-8">
          <Panel className="overflow-hidden focus-within:ring-2 focus-within:ring-accent-200 transition">
            <label htmlFor="guidebook-text" className="sr-only">
              Teks guidebook atau broadcast lomba
            </label>
            <textarea
              id="guidebook-text"
              rows={9}
              value={guidebookText}
              onChange={(e) => setGuidebookText(e.target.value)}
              placeholder="Tempel isi guidebook di sini: syarat administrasi, format nama file, timeline… Screenshot bisa ditempel langsung dengan Ctrl+V."
              className="block w-full resize-y bg-transparent px-5 pt-5 pb-3 text-[17px] leading-[1.5] text-ink placeholder:text-ghost outline-none"
            />
            <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
              <label className="cursor-pointer inline-flex items-center gap-2 min-h-[40px] sm:min-h-[36px] px-3.5 rounded-full bg-surface hover:bg-surface-strong text-sm text-ink transition active:scale-95">
                <FilePlus2 className="w-4 h-4 text-accent-700" />
                <span>Lampirkan PDF atau gambar</span>
                <input
                  type="file"
                  accept={GUIDEBOOK_FILE_TYPES.join(',')}
                  multiple
                  className="sr-only"
                  onChange={handleFileChange}
                />
              </label>
              {uploadedDocs.map(({ id, file }) => (
                <span
                  key={id}
                  className="inline-flex max-w-full items-center gap-2 min-h-[36px] pl-3 pr-1 rounded-full bg-accent-50 text-sm text-accent-900"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">{file.name}</span>
                  <span className="text-accent-700 tabular-nums shrink-0">{formatBytesToMB(file.size)}</span>
                  <button
                    type="button"
                    aria-label={`Hapus lampiran ${file.name}`}
                    onClick={() => setUploadedDocs((prev) => prev.filter((doc) => doc.id !== id))}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-accent-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              <span className="ml-auto text-xs text-faint">Maks. 50 MB per file</span>
            </div>
          </Panel>

          <Section title="Detail lomba" id="detail-lomba-title">
            <Panel className="divide-y divide-line/70 overflow-hidden">
              <FieldRow label="Nama tim" htmlFor="gb-team">
                <input
                  id="gb-team"
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Ok Champ!"
                  className={fieldInputClass}
                />
              </FieldRow>
              <FieldRow label="PIC lomba" htmlFor="gb-pic">
                <select
                  id="gb-pic"
                  value={selectedPic}
                  onChange={(e) => setSelectedPic(e.target.value)}
                  className={`${fieldInputClass} cursor-pointer`}
                >
                  {teamMembers.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </FieldRow>
              <FieldRow label="Fokus untuk AI" htmlFor="gb-focus">
                <input
                  id="gb-focus"
                  type="text"
                  value={customInstruction}
                  onChange={(e) => setCustomInstruction(e.target.value)}
                  placeholder="Opsional, misalnya: hanya divisi UI/UX, gelombang 2"
                  className={fieldInputClass}
                />
              </FieldRow>
            </Panel>
          </Section>

          <Section
            title="Gemini"
            id="gemini-title"
            description={hasApiKey ? undefined : 'Tanpa API key, hanya teks tempel yang bisa dibaca (ekstraksi lokal).'}
            action={
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-accent-700 hover:underline"
              >
                Ambil API key gratis ↗
              </a>
            }
          >
            <Panel className="divide-y divide-line/70 overflow-hidden">
              <FieldRow label="API key" htmlFor="gb-key">
                <input
                  id="gb-key"
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => handleApiKeyChange(e.target.value)}
                  placeholder="Tempel AIza…"
                  className={fieldInputClass}
                />
              </FieldRow>
              <FieldRow label="Model" htmlFor="gb-model">
                <select
                  id="gb-model"
                  value={selectedModel}
                  onChange={(e) => handleModelChange(e.target.value)}
                  className={`${fieldInputClass} cursor-pointer`}
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </FieldRow>
              {hasApiKey && (
                <FieldRow label="Mode analisis" htmlFor="gb-mode">
                  <select
                    id="gb-mode"
                    value={analysisMode}
                    onChange={(event) => setAnalysisMode(event.target.value)}
                    className={`${fieldInputClass} cursor-pointer`}
                  >
                    <option value="quick">Cepat</option>
                    <option value="deep">Audit mendalam</option>
                  </select>
                </FieldRow>
              )}
            </Panel>
          </Section>
        </fieldset>

        {parseError && (
          <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {parseError}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {isParsing && (
            <>
              <p role="status" className="mr-auto flex items-center gap-2 text-sm text-subtle">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                {parseStage}
              </p>
              <TactileButton variant="ghost" onClick={cancelParse}>
                Batal
              </TactileButton>
            </>
          )}
          <TactileButton variant="primary" size="lg" onClick={() => handleParse()} disabled={isBusy}>
            <Sparkles className="w-4 h-4 text-on-accent" />
            <span>{hasApiKey ? 'Bedah dengan Gemini' : 'Ekstrak teks'}</span>
          </TactileButton>
        </div>
      </div>

      {/* PRATINJAU HASIL BEDAH AI */}
      <AnimatePresence>
        {parsedPreview && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="bg-canvas rounded-2xl p-6 sm:p-8 space-y-6 ring-1 ring-accent-600/40"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line-soft">
              <div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    lastEngineUsed !== 'local' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {lastEngineUsed === 'local' ? 'Hasil ekstraksi teks lokal' : lastEngineUsed}
                </span>
                <h3 className="font-display text-xl font-bold text-ink mt-0.5">
                  Tentukan Lineup Anggota & Verifikasi Syarat
                </h3>
              </div>
              <TactileButton
                variant="emerald"
                onClick={handleSaveParsedToDatabase}
                disabled={isBusy || !user}
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Simpan ke Radar Lomba</span>
              </TactileButton>
            </div>

            {analyzedSource.files.length > 0 && (
              <p className="text-xs text-subtle">
                Lampiran yang ikut tersimpan di browser ini: {analyzedSource.files.map((file) => file.name).join(', ')}
              </p>
            )}

            <GuidebookFindings
              result={parsedPreview}
              onSelectDivision={canRevise ? (division) => handleParse({ division }) : undefined}
              disabled={isBusy}
            />

            {canRevise && (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const instruction = revisionInstruction.trim();
                  if (instruction) handleParse({ instruction });
                }}
              >
                <label className="flex-1 min-w-52 text-xs font-semibold text-body">
                  Revisi cepat dengan AI
                  <input
                    type="text"
                    value={revisionInstruction}
                    disabled={isBusy}
                    onChange={(event) => setRevisionInstruction(event.target.value)}
                    placeholder="Contoh: fokus ke Gelombang 2"
                    className="mt-1 block w-full px-3.5 py-2.5 rounded-xl bg-surface border border-transparent text-sm"
                  />
                </label>
                <TactileButton type="submit" variant="secondary" disabled={isBusy || !revisionInstruction.trim()}>
                  Revisi hasil
                </TactileButton>
                {isParsing && (
                  <TactileButton type="button" variant="secondary" onClick={cancelParse}>Batal</TactileButton>
                )}
              </form>
            )}
            {canRevise && isParsing && <p className="text-xs text-subtle">{parseStage}</p>}
            {canRevise && parseError && <p className="text-xs text-rose-800">{parseError}</p>}

            <fieldset disabled={isBusy} className="min-w-0 space-y-6">
              {lastEngineUsed !== 'local' && (
                <p className="text-xs text-subtle">
                  {parsedPreview.max_members_guidebook
                    ? `Batas anggota di guidebook: ${parsedPreview.max_members_guidebook} orang.`
                    : 'Batas anggota belum ditemukan di sumber.'}
                </p>
              )}
              <LineupSelectorPanel
                layoutScope="parser-preview"
                teamMembers={teamMembers}
                membersProfile={membersProfile}
                maxMembers={parsedPreview.maxMembers}
                onChangeMaxMembers={(m) =>
                  setParsedPreview((prev) => ({ ...prev, maxMembers: m }))
                }
                participants={parsedPreview.participants}
                onChangeParticipants={handlePreviewParticipantsChange}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-subtle mb-1">
                    Nama Lomba
                  </label>
                  <input
                    type="text"
                    value={parsedPreview.nama_lomba}
                    onChange={(e) =>
                      setParsedPreview({ ...parsedPreview, nama_lomba: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-transparent text-sm text-ink"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-subtle mb-1">
                      Deadline Radar
                    </label>
                    <input
                      type="date"
                      value={parsedPreview.deadline}
                      onChange={(e) =>
                        setParsedPreview({ ...parsedPreview, deadline: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-transparent font-mono text-sm text-ink"
                    />
                    {!parsedPreview.deadline && (
                      <p className="mt-1 text-xs text-subtle">Tanggal belum ditetapkan.</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-subtle mb-1">
                      PIC Lomba
                    </label>
                    <select
                      value={parsedPreview.pic}
                      onChange={(e) => setParsedPreview({ ...parsedPreview, pic: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-transparent text-sm text-ink"
                    >
                      {(parsedPreview.participants || teamMembers).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-subtle mb-1">
                    Link Submit
                  </label>
                  <input
                    type="text"
                    value={parsedPreview.link_submit}
                    onChange={(e) =>
                      setParsedPreview({ ...parsedPreview, link_submit: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-transparent text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-subtle mb-1">
                    Link Guidebook
                  </label>
                  <input
                    type="text"
                    value={parsedPreview.link_guidebook}
                    onChange={(e) =>
                      setParsedPreview({ ...parsedPreview, link_guidebook: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-transparent text-sm text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-subtle mb-1">
                  Ringkasan Aturan Teknis
                </label>
                <textarea
                  rows={5}
                  value={parsedPreview.ringkasan_aturan}
                  onChange={(e) =>
                    setParsedPreview({ ...parsedPreview, ringkasan_aturan: e.target.value })
                  }
                  className="w-full p-3.5 rounded-xl bg-surface border border-transparent text-sm text-ink leading-relaxed"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="font-metric text-xs font-bold uppercase tracking-wider text-body">
                    Daftar Berkas & Format Penamaan ({parsedPreview.berkas.length} Item)
                  </label>
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    onClick={addEmptyPreviewBerkas}
                  >
                    <Plus className="w-3.5 h-3.5 text-accent-700" />
                    <span>Tambah Item</span>
                  </TactileButton>
                </div>

                <div className="space-y-3">
                  {parsedPreview.berkas.map((b, idx) => (
                    <div
                      key={b.id || idx}
                      className="p-4 rounded-xl bg-surface-soft border border-line grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                    >
                      <div className="md:col-span-3">
                        <label className="block text-[11px] text-faint mb-1">
                          Nama Berkas
                        </label>
                        <input
                          type="text"
                          value={b.nama_berkas}
                          onChange={(e) => updatePreviewBerkas(idx, 'nama_berkas', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-surface border border-transparent text-xs text-ink"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <label className="block text-[11px] text-faint mb-1">
                          Format Penamaan
                        </label>
                        <input
                          type="text"
                          value={b.format_penamaan}
                          onChange={(e) =>
                            updatePreviewBerkas(idx, 'format_penamaan', e.target.value)
                          }
                          className="w-full px-3 py-2 rounded-lg bg-surface border border-transparent text-xs font-mono text-emerald-800"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-faint mb-1">
                          Sifat Slot
                        </label>
                        <select
                          value={b.sifat}
                          onChange={(e) => updatePreviewBerkas(idx, 'sifat', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-surface border border-transparent text-xs text-ink"
                        >
                          <option value="Per Tim">Per Tim (1 File)</option>
                          <option value="Per Orang">Per Orang (Roster)</option>
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-faint mb-1">
                          Max Size
                        </label>
                        <input
                          type="text"
                          value={b.max_size}
                          placeholder="Belum diketahui"
                          onChange={(e) => updatePreviewBerkas(idx, 'max_size', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-surface border border-transparent font-mono text-xs text-ink"
                        />
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removePreviewBerkas(idx)}
                          className="p-2 rounded-lg text-faint hover:text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <GuidebookRequirementSource item={b} className="md:col-span-12" />
                    </div>
                  ))}
                </div>
              </div>
            </fieldset>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
