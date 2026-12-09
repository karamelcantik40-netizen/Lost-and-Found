import React, { useState } from 'react';
import { Camera, MapPin, PackageSearch, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { compressImageFile } from '../lib/imageCompress.ts';
import type { ItemReport, MatchCandidate, PublicUser, ReportType } from '../shared/types.ts';

interface ReportFormModalProps {
  type: ReportType;
  user: PublicUser;
  onClose: () => void;
  onCreated: (report: ItemReport, matches: MatchCandidate[]) => void;
}

export const ReportFormModal: React.FC<ReportFormModalProps> = ({
  type,
  user,
  onClose,
  onCreated,
}) => {
  const [itemName, setItemName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [allowWhatsApp, setAllowWhatsApp] = useState(
    Boolean(user.allowWhatsApp && user.whatsappNumber)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat foto.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        report: ItemReport;
        potentialMatches: MatchCandidate[];
      }>('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          type,
          itemName,
          description,
          location,
          photoDataUrl,
          allowWhatsApp,
        }),
      });
      onCreated(res.report, res.potentialMatches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmitting(false);
    }
  };

  const isLost = type === 'lost';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#221D29]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="scrapbook-card w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#221D29]/15 pb-3 mb-4">
          <div>
            <span
              className={`inline-block rounded-md border-[1.5px] border-[#221D29] px-2.5 py-0.5 text-xs font-bold mb-1 ${
                isLost ? 'bg-[#FFC2D9]' : 'bg-[#C5F096]'
              }`}
            >
              {isLost ? 'Laporan Barang Hilang' : 'Laporan Barang Temuan'}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-[#221D29]">
              {isLost ? 'Laporkan Barang yang Hilang' : 'Laporkan Barang yang Ditemukan'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#221D29]/25 bg-[#FFFDF8] text-[#221D29] hover:bg-[#EFE8D8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] px-3.5 py-2.5 text-sm font-medium text-[#7A1432]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#221D29] mb-1">
              Nama Barang
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={
                isLost
                  ? 'Contoh: Tumbler Pink Corkcicle / Dompet Kulit Hitam'
                  : 'Contoh: Botol Minum Warna Pink / Kunci Motor Honda'
              }
              className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#221D29] mb-1">
              Deskripsi &amp; Ciri-ciri Barang
            </label>
            <textarea
              required
              minLength={6}
              maxLength={1000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan warna, merek, stiker, goresan, atau ciri khusus lainnya agar mudah dikenali dan dicocokkan."
              className="w-full rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#221D29] mb-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {isLost
                  ? 'Lokasi Terakhir Barang Terlihat'
                  : 'Lokasi Pengambilan Barang'}
              </span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={
                isLost
                  ? 'Contoh: Kantin Belakang, Lab Komputer, atau Lapangan Basket'
                  : 'Contoh: Di meja saya (XI MIPA 1), Pos Satpam, atau Ruang OSIS'
              }
              className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
            />
            {!isLost && (
              <p className="mt-1 text-xs text-[#5A5266]">
                Penemu bebas menentukan lokasi pengambilan barang yang aman di sekolah (tidak harus di ruang TU).
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#221D29] mb-1">
              Foto Barang (Opsional)
            </label>
            {photoDataUrl ? (
              <div className="relative rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] p-2">
                <img
                  src={photoDataUrl}
                  alt="Pratinjau foto barang"
                  className="h-44 w-full object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  className="mt-2 min-h-[38px] px-3 rounded-lg border border-[#221D29] bg-[#FFD6DF] text-xs font-semibold text-[#7A1432]"
                >
                  Hapus Foto
                </button>
              </div>
            ) : (
              <label className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#221D29]/50 bg-[#FFFDF8] px-4 py-3 text-sm font-medium text-[#5A5266] hover:bg-[#FFF4CC]">
                <Camera className="h-4 w-4 text-[#221D29]" />
                <span>Pilih atau Ambil Foto Barang</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="rounded-xl border border-[#221D29]/20 bg-[#EFE8D8] px-3.5 py-2.5 text-xs text-[#221D29] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Tanggal Laporan</span>
              <span className="font-mono-num text-[#5A5266]">Otomatis saat dikirim</span>
            </div>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowWhatsApp}
                disabled={!user.whatsappNumber}
                onChange={(e) => setAllowWhatsApp(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span className="text-[#5A5266]">
                {user.whatsappNumber
                  ? `Tampilkan tombol WhatsApp (${user.whatsappNumber}) di detail laporan ini.`
                  : 'Tambahkan nomor WhatsApp di menu Profil jika ingin menampilkan tombol WhatsApp.'}
              </span>
            </label>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[#221D29]/15 bg-[#E3F2FF] px-3 py-2 text-xs text-[#221D29]">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              Laporan langsung tayang tanpa antre persetujuan &amp; sistem otomatis mencari kemungkinan kecocokan.
            </span>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] rounded-xl retro-btn-cream text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`flex-1 min-h-[46px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 ${
                isLost ? 'retro-btn-primary' : 'retro-btn-secondary'
              }`}
            >
              <PackageSearch className="h-4 w-4" />
              {submitting ? 'Mengirim...' : 'Kirim Laporan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
