import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Lock } from 'lucide-react';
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
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm font-semibold text-subtle">
          Lineup · {safeParticipants.length} dari {safeMax} orang
        </p>
        <div role="radiogroup" aria-label="Kuota anggota" className="inline-flex rounded-full bg-surface-strong/70 p-0.5">
          {maxQuotaOptions.map((num) => {
            const active = safeMax === num;
            const disabledOpt = num > pool.length;
            return (
              <button
                key={num}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabledOpt}
                onClick={() => handleMaxSelect(num)}
                className={`relative min-w-[40px] h-8 px-2.5 rounded-full text-[13px] tabular-nums transition-colors ${
                  disabledOpt ? 'text-ghost/50 cursor-not-allowed' : active ? 'text-ink' : 'text-faint hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`quota-pill-${layoutScope}`}
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-ghost/40"
                  />
                )}
                <span className="relative z-10">{num}</span>
              </button>
            );
          })}
        </div>
      </div>

      <ul className={`rounded-2xl ${compact ? 'bg-surface' : 'bg-canvas'} divide-y divide-line-strong/50 overflow-hidden`}>
        {pool.map((member, idx) => {
          const isSelected = safeParticipants.includes(member);
          const isLocked = !isSelected && isQuotaFull;
          const meta = getMemberBadgeMeta(member, membersProfile[member], idx);
          return (
            <li key={member}>
              <button
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                disabled={isLocked}
                onClick={() => handleToggleMember(member)}
                className={`w-full flex items-center gap-3 px-4 min-h-[52px] text-left transition-colors ${
                  isLocked ? 'opacity-40 cursor-not-allowed' : 'hover:bg-surface-strong/60'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0 ${meta.bgClass}`}
                >
                  {member[0]?.toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-ink truncate">{member}</span>
                  <span className="block text-xs text-faint truncate">{meta.role}</span>
                </span>
                {isSelected ? (
                  <CheckCircle2 className="w-[22px] h-[22px] text-accent-700 shrink-0" />
                ) : isLocked ? (
                  <Lock className="w-4 h-4 text-faint shrink-0" />
                ) : (
                  <span aria-hidden="true" className="w-[22px] h-[22px] rounded-full border-2 border-ghost/60 shrink-0" />
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {isQuotaFull && safeMax < pool.length && (
        <p className="px-1 text-xs text-faint">Kuota penuh. Lepas satu anggota untuk mengganti.</p>
      )}
    </div>
  );
}
