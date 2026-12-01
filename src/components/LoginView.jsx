import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Loader2 } from 'lucide-react';
import { TEAM_LOGIN_EMAIL, normalizeTeamCode, signInWithTeamCode } from '../lib/storage';
import { ThemeToggle } from './ui';

const ERROR_TEXT = {
  'auth/invalid-credential': 'Kode tim salah. Coba lagi.',
  'auth/invalid-login-credentials': 'Kode tim salah. Coba lagi.',
  'auth/wrong-password': 'Kode tim salah. Coba lagi.',
  'auth/user-not-found': 'Akun tim belum dibuat di Firebase.',
  'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.',
  'auth/network-request-failed': 'Tidak ada koneksi internet.',
  'auth/operation-not-allowed': 'Login Email/Password belum diaktifkan di Firebase.'
};

/** Layar masuk: satu kolom kode tim, ala layar kunci Apple. */
export function LoginView() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!normalizeTeamCode(code)) {
      setError('Masukkan kode tim.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signInWithTeamCode(code);
    } catch (err) {
      setError(ERROR_TEXT[err?.code] || `Gagal masuk (${err?.code || err?.message || 'tidak diketahui'}).`);
      setShake((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-page text-ink font-sans flex flex-col">
      <div className="flex justify-end p-4 sm:p-6">
        <ThemeToggle />
      </div>

      <main className="flex-1 flex items-center justify-center px-6 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-sm text-center"
        >
          <img src="/assets/markas-logo.svg" alt="" className="w-16 h-16 rounded-2xl mx-auto" />
          <h1 className="mt-6 font-display text-[34px] font-semibold leading-tight">Markas Lomba</h1>
          <p className="mt-2 text-[17px] text-subtle">Masukkan kode tim untuk membuka dashboard.</p>

          <motion.form
            key={shake}
            onSubmit={handleSubmit}
            animate={shake ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : undefined}
            transition={{ duration: 0.45 }}
            className="mt-10 space-y-3"
          >
            {/* username tersembunyi supaya pengelola password browser bisa menyimpan kodenya */}
            <input type="text" name="username" autoComplete="username" value={TEAM_LOGIN_EMAIL} readOnly hidden />
            <label htmlFor="team-code" className="sr-only">
              Kode tim
            </label>
            <div className="relative">
              <input
                id="team-code"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Kode tim"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                className="w-full h-14 pl-5 pr-16 rounded-2xl bg-canvas text-[17px] text-ink placeholder:text-ghost outline-none ring-1 ring-line focus:ring-2 focus:ring-accent-400 transition"
              />
              <button
                type="submit"
                disabled={busy}
                aria-label="Masuk"
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-accent-600 hover:bg-accent-500 text-on-accent transition active:scale-95 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
              </button>
            </div>
            <p id="login-error" role="alert" className="min-h-[20px] text-sm text-rose-700">
              {error}
            </p>
          </motion.form>
        </motion.div>
      </main>
    </div>
  );
}
