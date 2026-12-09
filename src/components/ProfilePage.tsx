import React, { useState } from 'react';
import { Bell, Download, LogOut, Save, ShieldCheck, Smartphone } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import type { PublicUser, SchoolAffiliation } from '../shared/types.ts';

interface ProfilePageProps {
  user: PublicUser;
  onUpdated: (user: PublicUser) => void;
  onLogout: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ user, onUpdated, onLogout }) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [schoolAffiliation, setSchoolAffiliation] = useState<SchoolAffiliation>(
    user.schoolAffiliation
  );
  const [classOrUnit, setClassOrUnit] = useState(user.classOrUnit);
  const [whatsappNumber, setWhatsappNumber] = useState(user.whatsappNumber);
  const [allowWhatsApp, setAllowWhatsApp] = useState(user.allowWhatsApp);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Optional OSIS server key activation
  const [osisKey, setOsisKey] = useState('');
  const [osisMsg, setOsisMsg] = useState('');

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          schoolAffiliation,
          classOrUnit,
          whatsappNumber,
          allowWhatsApp,
        }),
      });
      onUpdated(res.user);
      setMessage('Profil berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleActivateNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  };

  const handleVerifyOsisKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setOsisMsg('');
    setError('');
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/verify-osis-key', {
        method: 'POST',
        body: JSON.stringify({ code: osisKey }),
      });
      onUpdated(res.user);
      setOsisKey('');
      setOsisMsg('Hak akses Admin OSIS berhasil diaktifkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kode otorisasi tidak valid.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header Identity Card */}
      <section className="scrapbook-card scrapbook-paper-lines rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span
            className={`inline-block rounded-md border-[1.5px] border-[#221D29] px-2.5 py-0.5 text-xs font-bold mb-1.5 ${
              user.role === 'admin' ? 'bg-[#FFF2A6]' : 'bg-[#D4ECFF]'
            }`}
          >
            {user.role === 'admin' ? 'Admin OSIS Terverifikasi' : 'Pengguna Warga Sekolah'}
          </span>
          <h1 className="text-2xl font-bold text-[#221D29]">{user.fullName}</h1>
          <p className="text-sm text-[#5A5266]">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] px-4 rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] text-sm font-bold text-[#7A1432] inline-flex items-center justify-center gap-2 shrink-0"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </section>

      {message && (
        <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#CEF2D7] px-4 py-3 text-sm font-semibold text-[#14532D]">
          {message}
        </div>
      )}
      {osisMsg && (
        <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#CEF2D7] px-4 py-3 text-sm font-semibold text-[#14532D]">
          {osisMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] px-4 py-3 text-sm font-semibold text-[#7A1432]">
          {error}
        </div>
      )}

      {/* Edit Profile Form */}
      <form onSubmit={handleSave} className="scrapbook-card-soft rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#221D29]">Ubah Informasi Profil</h2>

        <div>
          <label className="block text-xs font-semibold text-[#221D29] mb-1">Nama Lengkap</label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#221D29] mb-1">
              Status di Sekolah
            </label>
            <select
              value={schoolAffiliation}
              onChange={(e) => setSchoolAffiliation(e.target.value as SchoolAffiliation)}
              className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-sm"
            >
              <option value="Siswa">Siswa</option>
              <option value="Guru">Guru</option>
              <option value="Staf TU">Staf TU</option>
              <option value="OSIS">OSIS</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#221D29] mb-1">
              Kelas / Unit
            </label>
            <input
              type="text"
              value={classOrUnit}
              onChange={(e) => setClassOrUnit(e.target.value)}
              placeholder="Contoh: XII IPA 3 / Ruang Guru"
              className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#221D29] mb-1">
            Nomor WhatsApp
          </label>
          <input
            type="tel"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="08xxxxxxxxxx"
            className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 text-sm"
          />
          <label className="mt-2 flex items-start gap-2 text-xs text-[#5A5266] cursor-pointer">
            <input
              type="checkbox"
              checked={allowWhatsApp}
              disabled={!whatsappNumber.trim()}
              onChange={(e) => setAllowWhatsApp(e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              Izinkan tombol WhatsApp tampil pada laporan yang saya izinkan.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-5 rounded-xl retro-btn-secondary text-sm font-bold inline-flex items-center gap-2"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </form>

      {/* Device Notifications & Multiplatform PWA Install */}
      <section className="scrapbook-card-soft rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#221D29]">Notifikasi &amp; Aplikasi Perangkat</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#221D29]/20 bg-[#FFFDF8] p-4">
          <div className="flex items-start gap-2.5">
            <Bell className="h-5 w-5 text-[#221D29] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#221D29]">Notifikasi Browser / Perangkat</p>
              <p className="text-xs text-[#5A5266]">
                Status saat ini:{' '}
                <span className="font-semibold text-[#221D29]">
                  {notifPermission === 'granted'
                    ? 'Aktif'
                    : notifPermission === 'denied'
                      ? 'Diblokir oleh browser'
                      : notifPermission === 'unsupported'
                        ? 'Tidak didukung di mode browser ini'
                        : 'Belum diaktifkan'}
                </span>
              </p>
            </div>
          </div>

          {notifPermission === 'default' && (
            <button
              type="button"
              onClick={handleActivateNotif}
              className="min-h-[42px] px-4 rounded-xl retro-btn-primary text-xs font-bold shrink-0"
            >
              Aktifkan Notifikasi
            </button>
          )}
        </div>

        {!isInstalled && (isInstallable || isIOS) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#221D29]/20 bg-[#FFFDF8] p-4">
            <div className="flex items-start gap-2.5">
              <Smartphone className="h-5 w-5 text-[#221D29] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#221D29]">Pasang di Layar Utama (PWA)</p>
                <p className="text-xs text-[#5A5266]">
                  Akses Lost &amp; Found layaknya aplikasi Android/iOS tanpa membuka tab browser berulang kali.
                </p>
              </div>
            </div>
            {isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="min-h-[42px] px-4 rounded-xl retro-btn-cream text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <Download className="h-4 w-4" />
                Pasang Aplikasi
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="min-h-[42px] px-4 rounded-xl retro-btn-cream text-xs font-bold shrink-0"
              >
                Cara Pasang di iPhone/iPad
              </button>
            )}
          </div>
        )}
      </section>

      {/* Secure OSIS Admin Authorization Section (only for standard users) */}
      {user.role !== 'admin' && (
        <section className="scrapbook-card-soft rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#221D29] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#221D29]">Otorisasi Admin OSIS</h2>
              <p className="text-xs text-[#5A5266] mt-0.5">
                Pengurus OSIS dapat ditetapkan langsung melalui Dashboard Admin OSIS oleh admin aktif, atau menggunakan kode otorisasi server jika tersedia.
              </p>
            </div>
          </div>
          <form onSubmit={handleVerifyOsisKey} className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={osisKey}
              onChange={(e) => setOsisKey(e.target.value)}
              placeholder="Masukkan kode otorisasi OSIS (opsional)"
              className="flex-1 min-h-[42px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={!osisKey.trim()}
              className="min-h-[42px] px-4 rounded-xl retro-btn-cream text-xs font-bold disabled:opacity-50"
            >
              Verifikasi
            </button>
          </form>
        </section>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D29]/55 p-4">
          <div className="scrapbook-card w-full max-w-sm rounded-2xl p-5 space-y-3">
            <h3 className="text-lg font-bold text-[#221D29]">Pasang di iPhone / iPad</h3>
            <ol className="text-sm text-[#5A5266] list-decimal pl-5 space-y-1">
              <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.</li>
              <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl retro-btn-cream text-sm font-bold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
