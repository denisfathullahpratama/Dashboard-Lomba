import { TEAM_MEMBERS } from './constants';
import { getLargeFileFromIDB } from './idb';

export function getEffectiveParticipants(competition, allTeamMembers = TEAM_MEMBERS) {
  const validPool =
    Array.isArray(allTeamMembers) && allTeamMembers.length > 0
      ? allTeamMembers
      : TEAM_MEMBERS;
  if (
    Array.isArray(competition?.participants) &&
    competition.participants.length > 0
  ) {
    const filtered = competition.participants.filter((m) => validPool.includes(m));
    if (filtered.length > 0) return filtered;
  }
  return [...validPool];
}

export function getEffectiveMaxMembers(competition, allTeamMembers = TEAM_MEMBERS) {
  const max = Number(competition?.maxMembers);
  const ceiling = Math.max(4, allTeamMembers?.length || 4);
  if (max >= 1 && max <= ceiling) return max;
  return getEffectiveParticipants(competition, allTeamMembers).length || ceiling;
}

export function calculateDaysLeft(deadlineStr) {
  if (!deadlineStr) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(deadlineStr);
  target.setHours(0, 0, 0, 0);
  const diffTime = target - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getDeadlineBadge(daysLeft) {
  if (daysLeft < 0) {
    return {
      label: `LEWAT ${Math.abs(daysLeft)}H`,
      tone: 'muted',
      className: 'bg-transparent text-ghost border-line-strong'
    };
  }
  if (daysLeft === 0) {
    return {
      label: 'HARI INI!',
      tone: 'critical',
      className: 'bg-rose-400 text-on-accent border-transparent'
    };
  }
  if (daysLeft <= 3) {
    return {
      label: `H-${daysLeft}`,
      tone: 'urgent',
      className: 'bg-rose-400 text-on-accent border-transparent'
    };
  }
  if (daysLeft <= 7) {
    return {
      label: `H-${daysLeft}`,
      tone: 'warning',
      className: 'bg-transparent text-amber-700 border-amber-300'
    };
  }
  return {
    label: `H-${daysLeft}`,
    tone: 'safe',
    className: 'bg-surface text-faint border-transparent'
  };
}

export function formatBytesToMB(bytes) {
  if (!bytes || bytes <= 0) return '0.00 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.01) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${mb.toFixed(2)} MB`;
}

export function parseGuidebookMaxSizeToBytes(maxSizeStr) {
  if (!maxSizeStr) return null;
  const match = String(maxSizeStr)
    .trim()
    .match(/([\d.,]+)\s*(kb|mb|gb)?/i);
  if (!match) return null;
  const num = parseFloat(match[1].replace(',', '.'));
  if (isNaN(num)) return null;
  const unit = (match[2] || 'mb').toLowerCase();
  if (unit === 'kb') return num * 1024;
  if (unit === 'gb') return num * 1024 * 1024 * 1024;
  return num * 1024 * 1024;
}

export async function generateImageThumbnail(file, maxWidth = 280, quality = 0.65) {
  if (!file.type.startsWith('image/')) return '';
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve('');
      img.src = event.target.result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export function hasFileEntry(entry) {
  return Boolean(entry && (entry.fileId || entry.dataUrl));
}

export function isBerkasComplete(berkas, activeParticipants = TEAM_MEMBERS) {
  if (berkas.sifat === 'Per Tim') {
    return hasFileEntry(berkas.teamSubmission);
  }
  const roster =
    Array.isArray(activeParticipants) && activeParticipants.length > 0
      ? activeParticipants
      : TEAM_MEMBERS;
  const subs = berkas.submissions || {};
  const count = roster.filter((m) => hasFileEntry(subs[m])).length;
  return count === roster.length;
}

export function slugifyFieldKey(label) {
  const base = String(label || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) =>
      idx === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join('');
  return base || `field_${Date.now()}`;
}

async function loadPdfLib() {
  if (window.PDFLib) return window.PDFLib;
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-pdflib="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.PDFLib));
      existing.addEventListener('error', () =>
        reject(new Error('Gagal memuat library pdf-lib.'))
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
    script.async = true;
    script.dataset.pdflib = 'true';
    script.onload = () => resolve(window.PDFLib);
    script.onerror = () => reject(new Error('Gagal memuat library pdf-lib dari CDN.'));
    document.head.appendChild(script);
  });
}

export async function mergeMemberFilesToPdf(
  berkasItem,
  membersProfileMap,
  outputFilename,
  activeParticipants = TEAM_MEMBERS
) {
  const PDFLib = await loadPdfLib();
  const { PDFDocument, rgb, StandardFonts } = PDFLib;
  const mergedPdf = await PDFDocument.create();
  const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);

  const targetRoster =
    Array.isArray(activeParticipants) && activeParticipants.length > 0
      ? activeParticipants
      : TEAM_MEMBERS;

  let appendedCount = 0;

  for (const memberName of targetRoster) {
    const sub = berkasItem.submissions?.[memberName];
    if (!hasFileEntry(sub)) continue;

    const storedRecord = sub.fileId ? await getLargeFileFromIDB(sub.fileId) : null;
    if (!storedRecord || !storedRecord.blob) {
      throw new Error(
        `File milik ${memberName} tidak ditemukan di penyimpanan lokal browser ini. Silakan unggah ulang pada perangkat ini.`
      );
    }

    const arrayBuffer = await storedRecord.blob.arrayBuffer();
    const mimeType = storedRecord.mimeType || sub.mimeType || '';
    const profile = membersProfileMap[memberName] || {};
    const headerLabel = `${profile.namaLengkap || memberName} (${memberName}) — NIM: ${
      profile.nim || '-'
    } | ${profile.prodi || '-'}`;

    if (mimeType === 'application/pdf') {
      const donorPdf = await PDFDocument.load(arrayBuffer);
      const copiedPages = await mergedPdf.copyPages(donorPdf, donorPdf.getPageIndices());
      copiedPages.forEach((page, idx) => {
        if (idx === 0) {
          const { height } = page.getSize();
          page.drawText(headerLabel, {
            x: 24,
            y: height - 20,
            size: 9,
            font: fontBold,
            color: rgb(0.2, 0.25, 0.35)
          });
        }
        mergedPdf.addPage(page);
      });
      appendedCount++;
    } else if (mimeType.startsWith('image/')) {
      let embeddedImg;
      if (mimeType === 'image/png') {
        embeddedImg = await mergedPdf.embedPng(arrayBuffer);
      } else {
        embeddedImg = await mergedPdf.embedJpg(arrayBuffer);
      }

      const page = mergedPdf.addPage([595.28, 841.89]);
      const { width, height } = page.getSize();

      page.drawRectangle({
        x: 36,
        y: height - 68,
        width: width - 72,
        height: 36,
        color: rgb(0.95, 0.96, 0.98)
      });
      page.drawText(berkasItem.nama_berkas, {
        x: 46,
        y: height - 47,
        size: 10,
        font: fontBold,
        color: rgb(0.1, 0.15, 0.25)
      });
      page.drawText(headerLabel, {
        x: 46,
        y: height - 61,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.3, 0.35, 0.45)
      });

      const maxImgW = width - 72;
      const maxImgH = height - 115;
      const imgDims = embeddedImg.scaleToFit(maxImgW, maxImgH);

      page.drawImage(embeddedImg, {
        x: (width - imgDims.width) / 2,
        y: height - 85 - imgDims.height,
        width: imgDims.width,
        height: imgDims.height
      });
      appendedCount++;
    } else {
      throw new Error(
        `Format file milik ${memberName} (${mimeType}) tidak bisa digabung ke PDF. Gunakan PDF, JPG, atau PNG untuk berkas Per Orang.`
      );
    }
  }

  if (appendedCount === 0) {
    throw new Error('Belum ada satu pun file yang diunggah untuk berkas ini.');
  }

  const finalPdfBytes = await mergedPdf.save();
  const blob = new Blob([finalPdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const safeFilename = outputFilename.toLowerCase().endsWith('.pdf')
    ? outputFilename
    : `${outputFilename.replace(/\.[^/.]+$/, '')}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
