import React from 'react';
import { motion } from 'framer-motion';
import { Users, CheckCircle2, Lock, UserPlus } from 'lucide-react';
import { TEAM_MEMBERS, getMemberBadgeMeta } from '../lib/constants';

export function LineupSelectorPanel({
  teamMembers = TEAM_MEMBERS,
  membersProfile = {},
  maxMembers,
  onChangeMaxMembers,
  participants,
  onChangeParticipants,
  compact = false,
  layoutScope = 'default'
}) {
  const pool =
    Array.isArray(teamMembers) && teamMembers.length > 0 ? teamMembers : TEAM_MEMBERS;
  const maxQuotaOptions = Array.from(
    { length: Math.max(4, pool.length) },
    (_, i) => i + 1
  );

  const safeMax = Math.min(pool.length, Math.max(1, Number(maxMembers) || Math.min(3, pool.length)));
  const safeParticipants = Array.isArray(participants)
    ? participants.filter((m) => pool.includes(m))
    : [];
  const isQuotaFull = safeParticipants.length >= safeMax;

  const handleMaxSelect = (newMax) => {
    onChangeMaxMembers(newMax);
    if (safeParticipants.length > newMax) {
      onChangeParticipants(safeParticipants.slice(0, newMax));
    }
  };

  const handleToggleMember = (memberName) => {
    const exists = safeParticipants.includes(memberName);
    if (exists) {
      if (safeParticipants.length <= 1) return;
      onChangeParticipants(safeParticipants.filter((m) => m !== memberName));
    } else {
      if (safeParticipants.length >= safeMax) return;
      const next = pool.filter(
        (m) => safeParticipants.includes(m) || m === memberName
      );
      onChangeParticipants(next);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[#DFDDD4] bg-[#F8F7F3] ${
        compact ? 'p-4' : 'p-5'
      } space-y-4`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-metric text-[11px] font-bold uppercase tracking-[0.12em] text-lime-800 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>Batas Maksimal & Lineup Peserta</span>
          </span>
          <p className="text-xs text-[#525866] mt-1">
            Tentukan kuota anggota dari guidebook lalu pilih siapa saja yang turun di lomba ini.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span className="text-xs text-[#525866] font-medium">Kuota:</span>
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#DCD9CE] shadow-sm">
            {maxQuotaOptions.map((num) => {
              const active = safeMax === num;
              const disabledOpt = num > pool.length;
              return (
                <motion.button
                  key={num}
                  type="button"
                  disabled={disabledOpt}
                  whileTap={disabledOpt ? undefined : { scale: 0.94 }}
                  onClick={() => handleMaxSelect(num)}
                  className={`relative px-2.5 py-1 rounded-lg font-metric text-xs font-bold transition-colors ${
                    disabledOpt
                      ? 'text-slate-300 cursor-not-allowed'
                      : active
                      ? 'text-white'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`quota-pill-${layoutScope}`}
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#111318]"
                    />
                  )}
                  <span className="relative z-10">{num} Org</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* CHIP PEMILIH ANGGOTA */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {pool.map((member, idx) => {
          const isSelected = safeParticipants.includes(member);
          const isLocked = !isSelected && isQuotaFull;
          const meta = getMemberBadgeMeta(member, membersProfile[member], idx);

          return (
            <motion.button
              key={member}
              type="button"
              disabled={isLocked}
              whileHover={isLocked ? undefined : { y: -1.5 }}
              whileTap={isLocked ? undefined : { scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
              onClick={() => handleToggleMember(member)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'bg-lime-100/80 border-lime-500 text-[#111318] shadow-sm'
                  : isLocked
                  ? 'bg-[#EFECE4]/60 border-[#E4E2DA] text-[#9CA3AF] cursor-not-allowed'
                  : 'bg-white border-[#DCD9CE] text-[#111318] hover:border-[#111318]/40'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: isSelected
                      ? meta.accent
                      : isLocked
                      ? '#D1D5DB'
                      : '#9CA3AF'
                  }}
                />
                <span className="text-xs font-bold truncate">{member}</span>
              </div>
              {isSelected ? (
                <CheckCircle2 className="w-4 h-4 text-lime-700 shrink-0" />
              ) : isLocked ? (
                <Lock className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
              ) : (
                <UserPlus className="w-3.5 h-3.5 text-[#7C8290] shrink-0" />
              )}
            </motion.button>
          );
        })}
      </div>

      {/* INDIKATOR KUOTA & PESAN KUNCI */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-[#E4E2DA] text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`font-mono px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              isQuotaFull
                ? 'bg-lime-100 text-lime-900 border-lime-300'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            TERPILIH: {safeParticipants.length}/{safeMax}
          </span>
          <span className="text-[#111318] font-semibold">
            {safeParticipants.join(' • ')}
          </span>
        </div>

        {isQuotaFull && safeMax < pool.length && (
          <span className="text-[11px] text-amber-800 flex items-center gap-1 font-medium">
            <Lock className="w-3 h-3 shrink-0" />
            <span>
              Kuota {safeMax} org penuh — nonaktifkan 1 anggota untuk ganti.
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
