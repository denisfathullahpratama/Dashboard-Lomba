import React from 'react';

export function GuidebookFindings({ result, onSelectDivision, disabled }) {
  const { timeline = [], divisi_terdeteksi = [], red_flags = [], biaya = [], bobot_penilaian = [] } = result;
  if (![timeline, divisi_terdeteksi, red_flags, biaya, bobot_penilaian].some((items) => items.length)) {
    return null;
  }

  return (
    <div className="grid gap-4 text-sm text-[#374151] sm:grid-cols-2">
      {divisi_terdeteksi.length > 0 && (
        <section className="sm:col-span-2">
          <h4 className="font-bold mb-2">{onSelectDivision ? 'Bedah ulang per divisi' : 'Divisi terdeteksi'}</h4>
          <ul className="flex flex-wrap gap-2">
            {divisi_terdeteksi.map((division) => (
              <li key={division}>
                {onSelectDivision ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectDivision(division)}
                    className="rounded-lg border border-lime-300 bg-lime-50 px-3 py-1 font-semibold text-lime-900 hover:bg-lime-100 disabled:opacity-50"
                  >
                    {division}
                  </button>
                ) : (
                  <span className="inline-block rounded-lg bg-[#F3F1EA] px-3 py-1">{division}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {timeline.length > 0 && (
        <section className="rounded-xl border border-[#E4E2DA] p-4 sm:col-span-2">
          <h4 className="font-bold mb-2">Timeline</h4>
          <ul className="divide-y divide-[#E4E2DA]">
            {timeline.map(({ tahap, tanggal, keterangan, kandidat_deadline }, index) => (
              <li key={index} className="py-2 flex flex-wrap gap-x-4 gap-y-1">
                <span className="font-mono text-xs font-semibold">
                  {tanggal || 'Tanggal belum pasti'}
                </span>
                <span>
                  <strong>{tahap}</strong>
                  {kandidat_deadline && tanggal && tanggal === result.deadline && (
                    <span className="ml-2 text-xs font-semibold text-emerald-700">Deadline Radar</span>
                  )}
                  {keterangan && <span className="block text-xs mt-1">{keterangan}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {red_flags.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:col-span-2">
          <h4 className="font-bold mb-2 text-amber-900">Aturan berisiko diskualifikasi</h4>
          <ul className="list-disc pl-5 space-y-1">
            {red_flags.map((rule, index) => <li key={index}>{rule}</li>)}
          </ul>
        </section>
      )}
      {biaya.length > 0 && (
        <section className="rounded-xl border border-[#E4E2DA] p-4">
          <h4 className="font-bold mb-2">Biaya</h4>
          <ul className="list-disc pl-5 space-y-1">
            {biaya.map((fee, index) => <li key={index}>{fee}</li>)}
          </ul>
        </section>
      )}
      {bobot_penilaian.length > 0 && (
        <section className="rounded-xl border border-[#E4E2DA] p-4">
          <h4 className="font-bold mb-2">Bobot penilaian</h4>
          <dl className="space-y-1">
            {bobot_penilaian.map(({ kriteria, bobot }, index) => (
              <div key={index} className="flex justify-between gap-3">
                <dt>{kriteria}</dt>
                <dd className="font-semibold">{bobot}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}

export function GuidebookRequirementSource({ item, className = '' }) {
  const { sumber_label, kutipan_sumber, catatan, format_eksak_dari_guidebook, max_size_dari_guidebook } = item;
  const formatStatus = format_eksak_dari_guidebook === true
    ? 'Pola nama dari guidebook'
    : format_eksak_dari_guidebook === false && item.format_penamaan ? 'Saran nama file' : '';
  const sizeStatus = max_size_dari_guidebook === true
    ? 'Batas ukuran dari guidebook'
    : max_size_dari_guidebook === false && item.max_size ? 'Perkiraan batas ukuran' : '';
  const metadata = [sumber_label, formatStatus, sizeStatus].filter(Boolean);
  if (!metadata.length && !kutipan_sumber && !catatan) return null;

  return (
    <div className={`space-y-1 text-xs text-[#525866] ${className}`}>
      {metadata.length > 0 && <p className="font-semibold">{metadata.join(' · ')}</p>}
      {kutipan_sumber && <blockquote className="border-l-2 border-lime-400 pl-2">“{kutipan_sumber}”</blockquote>}
      {catatan && <p>{catatan}</p>}
    </div>
  );
}
