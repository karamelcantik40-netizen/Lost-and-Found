import React, { useState } from 'react';
import { Eye, EyeOff, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { apiRequest, setStoredToken } from '../lib/api.ts';
import type { PublicUser, SchoolAffiliation } from '../shared/types.ts';
import {
  DetectiveCatSVG,
  LostFoundHeroTitle,
  PeekingTabbyCatSVG,
  ScrapbookBackdrop,
} from './ScrapbookArt.tsx';

interface AuthPageProps {
  onAuthenticated: (user: PublicUser) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [schoolAffiliation, setSchoolAffiliation] = useState<SchoolAffiliation>('Siswa');
  const [classOrUnit, setClassOrUnit] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [allowWhatsApp, setAllowWhatsApp] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: PublicUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: PublicUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            password,
            schoolAffiliation,
            classOrUnit,
            whatsappNumber,
            allowWhatsApp,
          }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-10 sm:py-14">
      <ScrapbookBackdrop dense />

      <div className="relative w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left/Top Scrapbook Poster Hero (matches annotated reference) */}
        <div className="lg:col-span-6 relative pt-8">
          <div className="relative mx-auto max-w-md">
            <PeekingTabbyCatSVG className="mx-auto -mb-5 h-16 w-40 relative z-10" />

            <div className="scrapbook-card scrapbook-paper-lines rounded-2xl px-6 pt-8 pb-10 relative">
              {/* Top tiny school stamp */}
              <div className="flex items-center justify-between border-b border-[#221D29]/15 pb-3 mb-5 text-xs font-semibold text-[#5A5266]">
                <span>SMAN 1 Tasikmalaya</span>
                <span className="font-mono-num">Warga Sekolah</span>
              </div>

              <LostFoundHeroTitle />

              <div className="mt-7 rounded-xl border-[1.5px] border-[#221D29] bg-[#FFC2D9] px-4 py-3 text-center shadow-[2px_2px_0px_#221D29]">
                <p className="text-sm sm:text-base font-bold text-[#221D29]">
                  Bantu temanmu menemukan barangnya!
                </p>
                <p className="mt-0.5 text-xs text-[#221D29]/80">
                  Satu ruang pelaporan untuk siswa, guru, staf TU, dan OSIS.
                </p>
              </div>
            </div>

            <DetectiveCatSVG className="hidden sm:block absolute -left-10 -bottom-8 h-28 w-28 z-10 drop-shadow-sm" />
          </div>
        </div>

        {/* Right/Bottom Cream Paper Auth Card */}
        <div className="lg:col-span-6">
          <div className="scrapbook-card rounded-2xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#221D29]">
                  {mode === 'login' ? 'Masuk ke Lost & Found' : 'Daftar Akun Warga Sekolah'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5A5266] mt-0.5">
                  {mode === 'login'
                    ? 'Gunakan email pribadi yang sudah terdaftar.'
                    : 'Langsung aktif tanpa verifikasi email.'}
                </p>
              </div>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border-[1.5px] border-[#221D29] bg-[#EFE8D8] mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`min-h-[42px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                  mode === 'login'
                    ? 'bg-[#FFFDF8] text-[#221D29] border border-[#221D29] shadow-[1px_1px_0px_#221D29]'
                    : 'text-[#5A5266] hover:text-[#221D29]'
                }`}
              >
                <LogIn className="h-4 w-4" />
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`min-h-[42px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                  mode === 'register'
                    ? 'bg-[#FFFDF8] text-[#221D29] border border-[#221D29] shadow-[1px_1px_0px_#221D29]'
                    : 'text-[#5A5266] hover:text-[#221D29]'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                Daftar
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] px-3.5 py-2.5 text-sm font-medium text-[#7A1432]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-[#221D29] mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Nabila Putri"
                    className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#221D29] mb-1">
                  Email Pribadi
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#221D29] mb-1">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 pr-11 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#5A5266] hover:text-[#221D29]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#221D29] mb-1">
                        Status di Sekolah
                      </label>
                      <select
                        value={schoolAffiliation}
                        onChange={(e) => setSchoolAffiliation(e.target.value as SchoolAffiliation)}
                        className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
                      >
                        <option value="Siswa">Siswa</option>
                        <option value="Guru">Guru</option>
                        <option value="Staf TU">Staf TU</option>
                        <option value="OSIS">Anggota OSIS</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#221D29] mb-1">
                        Kelas / Unit (Opsional)
                      </label>
                      <input
                        type="text"
                        value={classOrUnit}
                        onChange={(e) => setClassOrUnit(e.target.value)}
                        placeholder="Mis. XI-3 / Ruang TU"
                        className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#221D29] mb-1">
                      Nomor WhatsApp (Opsional)
                    </label>
                    <input
                      type="tel"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
                    />
                    {whatsappNumber.trim().length > 0 && (
                      <label className="mt-2 flex items-start gap-2 text-xs text-[#221D29] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowWhatsApp}
                          onChange={(e) => setAllowWhatsApp(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-[#221D29]"
                        />
                        <span>Izinkan tombol WhatsApp tampil pada laporan yang saya izinkan.</span>
                      </label>
                    )}
                  </div>

                  <div className="flex items-start gap-2 rounded-xl border border-[#221D29]/20 bg-[#EFE8D8] px-3 py-2 text-xs text-[#5A5266]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#221D29] mt-0.5" />
                    <span>
                      Pendaftaran membuat akun warga sekolah standar. Hak akses Admin OSIS hanya ditetapkan melalui otorisasi resmi pengurus OSIS.
                    </span>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl retro-btn-primary font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading
                  ? 'Memproses...'
                  : mode === 'login'
                    ? 'Masuk Sekarang'
                    : 'Buat Akun & Masuk'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
