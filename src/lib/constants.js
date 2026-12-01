export const TEAM_MEMBERS = ['Ojan', 'Uqi', 'Denis', 'Memet'];
export const DEFAULT_TEAM_NAME = 'Ok Champ!';
export const DEFAULT_PIC = 'Denis';

// Nama tim yang aman dipakai di nama file: "Ok Champ!" -> "OkChamp"
export function toFileSafeTeamName(name) {
  const safe = String(name || '').replace(/[^A-Za-z0-9_-]+/g, '');
  return safe || 'Tim';
}

export function pickDefaultPic(members) {
  return members.includes(DEFAULT_PIC) ? DEFAULT_PIC : members[0] || '';
}
export const MAX_SYSTEM_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB per file

export const DEFAULT_FONNTE_CONFIG = {
  groupTargetId: '120363413759088884@g.us',
  fonnteToken: 'KQuo5chz6AmfgArJvVfp',
  scheduleHour: '08',
  scheduleMode: 'daily', // 'daily' | 'every_n_days' | 'multiple_daily'
  intervalDays: 1,
  timesPerDay: 1
};

export const INITIAL_BIODATA_FIELDS = [
  { key: 'namaLengkap', label: 'Nama Lengkap', type: 'text', mono: false },
  { key: 'nim', label: 'NIM', type: 'text', mono: true },
  { key: 'prodi', label: 'Program Studi', type: 'text', mono: false },
  { key: 'universitas', label: 'Universitas', type: 'text', mono: false },
  { key: 'noWa', label: 'No. WhatsApp', type: 'text', mono: true },
  { key: 'email', label: 'Email', type: 'email', mono: false }
];

export const MEMBER_ACCENT_PALETTE = [
  {
    accent: '#8db580',
    bgClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    ringClass: 'ring-yellow-400/50'
  },
  {
    accent: '#86bbd8',
    bgClass: 'bg-blue-100 text-blue-900 border-blue-300',
    ringClass: 'ring-blue-400/50'
  },
  {
    accent: '#e8b45a',
    bgClass: 'bg-amber-100 text-amber-900 border-amber-300',
    ringClass: 'ring-amber-400/50'
  },
  {
    accent: '#e07a4f',
    bgClass: 'bg-rose-100 text-rose-900 border-rose-300',
    ringClass: 'ring-rose-400/50'
  },
  {
    accent: '#8ab8ac',
    bgClass: 'bg-teal-100 text-teal-900 border-teal-300',
    ringClass: 'ring-teal-400/50'
  },
  {
    accent: '#8db580',
    bgClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    ringClass: 'ring-emerald-400/50'
  }
];

export const MEMBER_BADGE_META = {
  Ojan: {
    role: 'Tech Lead & Strategy',
    ...MEMBER_ACCENT_PALETTE[0]
  },
  Uqi: {
    role: 'Systems & Data Analyst',
    ...MEMBER_ACCENT_PALETTE[1]
  },
  Denis: {
    role: 'Backend & AI Engineer',
    ...MEMBER_ACCENT_PALETTE[2]
  },
  Memet: {
    role: 'UI/UX & Visual Craft',
    ...MEMBER_ACCENT_PALETTE[3]
  }
};

export function getMemberBadgeMeta(memberKey, profile = {}, index = 0) {
  const preset = MEMBER_BADGE_META[memberKey];
  const palette = MEMBER_ACCENT_PALETTE[index % MEMBER_ACCENT_PALETTE.length];
  return {
    role: profile?.role || preset?.role || 'Anggota Tim',
    accent: preset?.accent || palette.accent,
    bgClass: preset?.bgClass || palette.bgClass,
    ringClass: preset?.ringClass || palette.ringClass
  };
}

export const INITIAL_MEMBERS_DATA = {
  Ojan: {
    id: 'Ojan',
    role: 'Tech Lead & Strategy',
    namaLengkap: 'Fauzan Ramadhan',
    nim: '22051204001',
    prodi: 'Teknik Informatika',
    universitas: 'Universitas Negeri Surabaya',
    noWa: '081234567801',
    email: 'ojan.tim@kampus.ac.id',
    ktmFileId: '',
    ktmFileName: '',
    ktmMimeType: '',
    ktmSizeBytes: 0,
    ktmThumbUrl: ''
  },
  Uqi: {
    id: 'Uqi',
    role: 'Systems & Data Analyst',
    namaLengkap: 'Muhammad Syauqi',
    nim: '22051204014',
    prodi: 'Sistem Informasi',
    universitas: 'Universitas Negeri Surabaya',
    noWa: '081234567802',
    email: 'uqi.tim@kampus.ac.id',
    ktmFileId: '',
    ktmFileName: '',
    ktmMimeType: '',
    ktmSizeBytes: 0,
    ktmThumbUrl: ''
  },
  Denis: {
    id: 'Denis',
    role: 'Backend & AI Engineer',
    namaLengkap: 'Denis Pratama',
    nim: '22051204027',
    prodi: 'Teknik Informatika',
    universitas: 'Universitas Negeri Surabaya',
    noWa: '081234567803',
    email: 'denis.tim@kampus.ac.id',
    ktmFileId: '',
    ktmFileName: '',
    ktmMimeType: '',
    ktmSizeBytes: 0,
    ktmThumbUrl: ''
  },
  Memet: {
    id: 'Memet',
    role: 'UI/UX & Visual Craft',
    namaLengkap: 'Slamet Riyadi',
    nim: '22051204039',
    prodi: 'Desain Komunikasi Visual',
    universitas: 'Universitas Negeri Surabaya',
    noWa: '081234567804',
    email: 'memet.tim@kampus.ac.id',
    ktmFileId: '',
    ktmFileName: '',
    ktmMimeType: '',
    ktmSizeBytes: 0,
    ktmThumbUrl: ''
  }
};

export function getFutureDateStr(daysFromNow) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split('T')[0];
}

export const INITIAL_COMPETITIONS = [
  {
    id: 'lomba-gemastik-2026',
    nama_lomba: 'GEMASTIK 2026 — Divisi Desain Pengalaman Pengguna (UI/UX)',
    nama_tim: 'GarudaTech',
    maxMembers: 3,
    participants: ['Ojan', 'Uqi', 'Memet'],
    pic: 'Memet',
    status: 'Proses',
    deadline: getFutureDateStr(3),
    link_guidebook: 'https://pusatprestasinasional.kemdikbud.go.id',
    link_submit: 'https://gemastik.kemdikbud.go.id/submit',
    ringkasan_aturan:
      'Tema: Inovasi Digital Inklusif untuk Akselerasi Ekonomi Lokal.\n• Ketentuan Tim: Maksimal 3 mahasiswa aktif dari perguruan tinggi yang sama.\n• Panjang Proposal: Maksimal 15 halaman (tidak termasuk cover & lampiran).\n• Format Kertas: A4, Font Times New Roman 12pt, Spasi 1.15, Margin 3-3-3-3 cm.\n• Ukuran File: Maksimal 15 MB dalam format PDF.',
    berkas: [
      {
        id: 'b-1',
        nama_berkas: 'Proposal Karya UI/UX & Link Prototipe',
        tipe: 'Karya',
        format_penamaan: 'UIUX_GarudaTech_UNESA_Proposal.pdf',
        max_size: '15 MB',
        sifat: 'Per Tim',
        teamSubmission: null,
        submissions: {
          Ojan: null,
          Uqi: null,
          Denis: null,
          Memet: null
        }
      },
      {
        id: 'b-2',
        nama_berkas: 'Scan KTM Aktif Anggota Terdaftar',
        tipe: 'Admin',
        format_penamaan: 'KTM_GarudaTech_UNESA.pdf',
        max_size: '5 MB',
        sifat: 'Per Orang',
        teamSubmission: null,
        submissions: {
          Ojan: null,
          Uqi: null,
          Denis: null,
          Memet: null
        }
      },
      {
        id: 'b-3',
        nama_berkas: 'Bukti Follow IG & Subscribe YouTube Panitia',
        tipe: 'Admin',
        format_penamaan: 'BuktiFollow_GarudaTech_UNESA.pdf',
        max_size: '5 MB',
        sifat: 'Per Orang',
        teamSubmission: null,
        submissions: {
          Ojan: null,
          Uqi: null,
          Denis: null,
          Memet: null
        }
      }
    ]
  },
  {
    id: 'lomba-kkti-2026',
    nama_lomba: 'Lomba Karya Tulis Ilmiah Nasional (LKTIN) 2026',
    nama_tim: 'GarudaTech',
    maxMembers: 3,
    participants: ['Ojan', 'Denis', 'Memet'],
    pic: 'Ojan',
    status: 'Riset',
    deadline: getFutureDateStr(7),
    link_guidebook: 'https://lktin-nasional.id/guidebook',
    link_submit: 'https://lktin-nasional.id/upload',
    ringkasan_aturan:
      'Tema: Green Entrepreneurship & Circular Economy di Era AI.\n• Ketentuan Tim: 1 tim terdiri dari maksimal 3 orang mahasiswa aktif.\n• Struktur Full Paper: Maksimal 12 halaman.\n• Font: Times New Roman 12pt, Spasi 1.5, Margin 4-3-3-3 cm.\n• Ukuran File: Maksimal 10 MB (.pdf).\n• Seluruh anggota lineup wajib unggah Twibbon di Instagram Feed.',
    berkas: [
      {
        id: 'b-201',
        nama_berkas: 'Naskah Full Paper & Lembar Orisinalitas',
        tipe: 'Karya',
        format_penamaan: 'LKTIN2026_FullPaper_GarudaTech.pdf',
        max_size: '10 MB',
        sifat: 'Per Tim',
        teamSubmission: null,
        submissions: {
          Ojan: null,
          Uqi: null,
          Denis: null,
          Memet: null
        }
      },
      {
        id: 'b-202',
        nama_berkas: 'Bukti Upload Twibbon & Share Poster IG Story',
        tipe: 'Admin',
        format_penamaan: 'LKTIN2026_TwibbonStory_GarudaTech.pdf',
        max_size: '5 MB',
        sifat: 'Per Orang',
        teamSubmission: null,
        submissions: {
          Ojan: null,
          Uqi: null,
          Denis: null,
          Memet: null
        }
      },
      {
        id: 'b-203',
        nama_berkas: 'Kartu Tanda Mahasiswa (KTM) Anggota Tim',
        tipe: 'Admin',
        format_penamaan: 'LKTIN2026_KTM_GarudaTech.pdf',
        max_size: '5 MB',
        sifat: 'Per Orang',
        teamSubmission: null,
        submissions: {
          Ojan: null,
          Uqi: null,
          Denis: null,
          Memet: null
        }
      }
    ]
  }
];
