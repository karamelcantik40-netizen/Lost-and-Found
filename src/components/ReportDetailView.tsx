import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  Flag,
  ImageOff,
  MapPin,
  MessageSquare,
  Sparkles,
  User,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  ItemReport,
  MatchCandidate,
  PublicUser,
  ReportStatus,
} from '../shared/types.ts';
import { formatIndonesianDate } from './HomePage.tsx';
import { StatusBadge, TypeSticker } from './StatusBadge.tsx';

interface ReportDetailViewProps {
  reportId: string;
  currentUser: PublicUser;
  onBack: () => void;
  onOpenReport: (reportId: string) => void;
  onOpenChat: (conversationId: string) => void;
  onStatusChanged: () => void;
}

export const ReportDetailView: React.FC<ReportDetailViewProps> = ({
  reportId,
  currentUser,
  onBack,
  onOpenReport,
  onOpenChat,
  onStatusChanged,
}) => {
  const [report, setReport] = useState<ItemReport | null>(null);
  const [matches, setMatches] = useState<MatchCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);

  // Abuse report modal state
  const [showAbuseModal, setShowAbuseModal] = useState(false);
  const [abuseReason, setAbuseReason] = useState('Laporan spam atau palsu');
  const [abuseDetails, setAbuseDetails] = useState('');
  const [abuseSent, setAbuseSent] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{ report: ItemReport; potentialMatches: MatchCandidate[] }>(
      `/api/reports/${reportId}`
    )
      .then((res) => {
        if (!active) return;
        setReport(res.report);
        setMatches(res.potentialMatches);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat detail laporan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reportId]);

  const handleStartChat = async () => {
    if (!report) return;
    setChatLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ conversationId: string }>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({ reportId: report.id }),
      });
      onOpenChat(res.conversationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka percakapan.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleUpdateStatus = async (nextStatus: ReportStatus) => {
    if (!report) return;
    setStatusLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ report: ItemReport }>(
        `/api/reports/${report.id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setReport(res.report);
      onStatusChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleSubmitAbuse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report) return;
    try {
      await apiRequest('/api/abuse-reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'report',
          targetId: report.id,
          reason: abuseReason,
          details: abuseDetails,
        }),
      });
      setAbuseSent(true);
      setShowAbuseModal(false);
      setAbuseDetails('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan masalah.');
    }
  };

  if (loading) {
    return (
      <div className="scrapbook-card rounded-2xl p-8 text-center text-sm text-[#5A5266]">
        Memuat detail laporan...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="scrapbook-card rounded-2xl p-6 space-y-4">
        <p className="text-sm font-semibold text-[#7A1432]">{error || 'Laporan tidak ditemukan.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 rounded-xl retro-btn-cream text-sm font-semibold inline-flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </button>
      </div>
    );
  }

  const isOwner = report.authorId === currentUser.id;
  const isAdmin = currentUser.role === 'admin';
  const canChangeLostStatus = report.type === 'lost' && (isOwner || isAdmin);
  const canMarkFoundReturned =
    report.type === 'found' && (isOwner || isAdmin) && report.status !== 'Sudah Dikembalikan';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 rounded-xl retro-btn-cream text-sm font-semibold inline-flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </button>

        {!isOwner && (
          <button
            type="button"
            onClick={() => setShowAbuseModal(true)}
            className="min-h-[42px] px-3 rounded-xl border border-[#221D29]/30 bg-[#FFFDF8] text-xs font-semibold text-[#5A5266] hover:text-[#7A1432] inline-flex items-center gap-1.5"
          >
            <Flag className="h-3.5 w-3.5" />
            Laporkan Masalah
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] px-4 py-3 text-sm font-medium text-[#7A1432]">
          {error}
        </div>
      )}

      {abuseSent && (
        <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#CEF2D7] px-4 py-3 text-sm font-medium text-[#14532D]">
          Laporan masalah telah diteruskan ke Admin OSIS untuk ditinjau.
        </div>
      )}

      {/* Main Detail Card */}
      <div className="scrapbook-card rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-[#221D29] bg-[#EFE8D8] min-h-[260px] flex items-center justify-center">
          {report.photoDataUrl ? (
            <img
              src={report.photoDataUrl}
              alt={report.itemName}
              referrerPolicy="no-referrer"
              className="h-full max-h-[460px] w-full object-cover"
            />
          ) : (
            <div className="p-8 text-center flex flex-col items-center gap-2 text-[#5A5266]">
              <ImageOff className="h-10 w-10 opacity-60" />
              <span className="text-sm font-medium">Pelapor tidak melampirkan foto</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <TypeSticker type={report.type} />
              <StatusBadge status={report.status} />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#221D29]">{report.itemName}</h1>

            <p className="text-sm sm:text-base text-[#221D29]/90 whitespace-pre-line leading-relaxed">
              {report.description}
            </p>

            <div className="rounded-xl border border-[#221D29]/20 bg-[#FFFDF8] p-4 space-y-2.5 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#221D29] shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-[#5A5266] block">
                    {report.type === 'lost'
                      ? 'Lokasi Terakhir Terlihat'
                      : 'Lokasi Pengambilan Barang'}
                  </span>
                  <span className="font-semibold text-[#221D29]">{report.location}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-[#221D29] shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-[#5A5266] block">
                    Tanggal Laporan
                  </span>
                  <span className="font-mono-num font-medium text-[#221D29]">
                    {formatIndonesianDate(report.createdAt)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="h-4 w-4 text-[#221D29] shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-[#5A5266] block">Pelapor</span>
                  <span className="font-semibold text-[#221D29]">
                    {report.authorName} · {report.authorAffiliation}
                    {report.authorClassOrUnit ? ` (${report.authorClassOrUnit})` : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Actions & Ownership Controls */}
          <div className="space-y-4 pt-3 border-t border-[#221D29]/15">
            {!isOwner && (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={chatLoading}
                  onClick={handleStartChat}
                  className="flex-1 min-h-[46px] px-4 rounded-xl retro-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <MessageSquare className="h-4 w-4" />
                  {chatLoading ? 'Membuka Chat...' : 'Hubungi Pelapor via Chat'}
                </button>

                {report.allowWhatsApp && report.whatsappUrl && (
                  <a
                    href={report.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[46px] px-4 rounded-xl retro-btn-secondary text-sm font-bold inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Hubungi via WhatsApp
                  </a>
                )}
              </div>
            )}

            {(canChangeLostStatus || canMarkFoundReturned || isAdmin) && (
              <div className="rounded-xl border border-[#221D29]/25 bg-[#EFE8D8] p-4 space-y-2.5">
                <p className="text-xs font-bold text-[#221D29]">
                  {isAdmin && !isOwner
                    ? 'Kontrol Status Admin OSIS (Penanganan Khusus)'
                    : 'Perbarui Status Laporan Anda'}
                </p>

                {report.type === 'lost' || isAdmin ? (
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        'Belum Ditemukan',
                        'Sudah Ditemukan',
                        'Sudah Dikembalikan',
                      ] as ReportStatus[]
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={statusLoading || report.status === st}
                        onClick={() => handleUpdateStatus(st)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl border-[1.5px] text-xs font-bold transition-colors ${
                          report.status === st
                            ? 'border-[#221D29] bg-[#FFF2A6] text-[#221D29]'
                            : 'border-[#221D29]/30 bg-[#FFFDF8] text-[#221D29] hover:bg-[#FFF4CC]'
                        } disabled:opacity-60`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={statusLoading}
                    onClick={() => handleUpdateStatus('Sudah Dikembalikan')}
                    className="min-h-[42px] px-4 rounded-xl retro-btn-secondary text-xs sm:text-sm font-bold"
                  >
                    Tandai Sudah Dikembalikan ke Pemilik
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Potential Matches Panel */}
      <section className="scrapbook-card-soft rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl border-[1.5px] border-[#221D29] bg-[#FFF2A6] flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4 text-[#221D29]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#221D29]">
              Kemungkinan Laporan yang Berkaitan
            </h2>
            <p className="text-xs sm:text-sm text-[#5A5266] mt-0.5">
              Sistem mendeteksi kemiripan nama/deskripsi. Jangan langsung mengklaim hanya dari kemiripan nama atau foto—lakukan verifikasi ciri khusus melalui chat terlebih dahulu.
            </p>
          </div>
        </div>

        {matches.length === 0 ? (
          <p className="text-sm text-[#5A5266]">
            Belum ditemukan laporan {report.type === 'lost' ? 'barang temuan' : 'barang hilang'} yang mirip saat ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matches.map((m) => (
              <button
                key={m.report.id}
                type="button"
                onClick={() => onOpenReport(m.report.id)}
                className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] p-3.5 text-left hover:bg-[#FFF9E2] transition-colors flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <TypeSticker type={m.report.type} />
                    <StatusBadge status={m.report.status} />
                  </div>
                  <h3 className="text-sm font-bold text-[#221D29] truncate">
                    {m.report.itemName}
                  </h3>
                  <p className="text-xs text-[#5A5266] line-clamp-1">{m.reason}</p>
                  <p className="text-xs text-[#5A5266] truncate">Lokasi: {m.report.location}</p>
                </div>
                <span className="font-mono-num text-xs font-bold rounded-lg border border-[#221D29] bg-[#FFF2A6] px-2 py-1 shrink-0">
                  {Math.round(m.score * 100)}% mirip
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Abuse Report Modal */}
      {showAbuseModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D29]/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="scrapbook-card w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#7A1432]" />
              <h3 className="text-lg font-bold text-[#221D29]">Laporkan Laporan Bermasalah</h3>
            </div>
            <form onSubmit={handleSubmitAbuse} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#221D29] mb-1">Alasan</label>
                <select
                  value={abuseReason}
                  onChange={(e) => setAbuseReason(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 py-2 text-sm"
                >
                  <option value="Laporan spam atau palsu">Laporan spam atau palsu</option>
                  <option value="Konten tidak pantas">Konten tidak pantas</option>
                  <option value="Dugaan penipuan klaim">Dugaan penipuan klaim</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#221D29] mb-1">
                  Keterangan Tambahan
                </label>
                <textarea
                  rows={3}
                  value={abuseDetails}
                  onChange={(e) => setAbuseDetails(e.target.value)}
                  placeholder="Jelaskan masalah yang ditemukan untuk ditinjau Admin OSIS..."
                  className="w-full rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAbuseModal(false)}
                  className="flex-1 min-h-[42px] rounded-xl retro-btn-cream text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl retro-btn-primary text-sm font-bold"
                >
                  Kirim ke OSIS
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
