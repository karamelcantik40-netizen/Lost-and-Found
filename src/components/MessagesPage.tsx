import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Flag,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { compressImageFile } from '../lib/imageCompress.ts';
import type {
  ChatMessage,
  ConversationSummary,
  ItemReport,
  PublicUser,
} from '../shared/types.ts';
import { StatusBadge, TypeSticker } from './StatusBadge.tsx';

interface MessagesPageProps {
  currentUser: PublicUser;
  selectedConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onOpenReport: (reportId: string) => void;
  refreshTrigger: number;
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const MessagesPage: React.FC<MessagesPageProps> = ({
  currentUser,
  selectedConversationId,
  onSelectConversation,
  onOpenReport,
  refreshTrigger,
}) => {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationSummary | null>(null);
  const [activeReport, setActiveReport] = useState<ItemReport | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // Verification modal state
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimText, setClaimText] = useState('');
  const [claimPhoto, setClaimPhoto] = useState<string | null>(null);

  // Abuse modal state
  const [showAbuseModal, setShowAbuseModal] = useState(false);
  const [abuseReason, setAbuseReason] = useState('Pelecehan atau bahasa tidak pantas');
  const [abuseDetails, setAbuseDetails] = useState('');
  const [abuseSuccess, setAbuseSuccess] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await apiRequest<{ conversations: ConversationSummary[] }>(
        '/api/conversations'
      );
      setConversations(res.conversations);
    } catch {
      // handled gracefully
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (convId: string) => {
    setLoadingThread(true);
    setError('');
    try {
      const res = await apiRequest<{
        conversation: ConversationSummary;
        report: ItemReport | null;
        messages: ChatMessage[];
      }>(`/api/conversations/${convId}/messages`);
      setActiveConv(res.conversation);
      setActiveReport(res.report);
      setMessages(res.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat percakapan.');
    } finally {
      setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations, refreshTrigger]);

  useEffect(() => {
    if (selectedConversationId) {
      loadMessages(selectedConversationId);
    } else {
      setActiveConv(null);
      setActiveReport(null);
      setMessages([]);
    }
  }, [selectedConversationId, loadMessages, refreshTrigger]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversationId || !text.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await apiRequest<{ message: ChatMessage; conversation: ConversationSummary }>(
        `/api/conversations/${selectedConversationId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ text: text.trim(), kind: 'text' }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setText('');
      loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const handleSendClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversationId || (!claimText.trim() && !claimPhoto)) return;
    setSending(true);
    setError('');
    try {
      const res = await apiRequest<{ message: ChatMessage; conversation: ConversationSummary }>(
        `/api/conversations/${selectedConversationId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            text: claimText.trim() || 'Mengirim bukti kepemilikan barang.',
            kind: 'verification_claim',
            proofPhotoDataUrl: claimPhoto,
          }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setActiveConv((prev) =>
        prev ? { ...prev, verificationStatus: res.conversation.verificationStatus } : prev
      );
      setClaimText('');
      setClaimPhoto(null);
      setShowClaimModal(false);
      loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim bukti kepemilikan.');
    } finally {
      setSending(false);
    }
  };

  const handleRequestVerification = async () => {
    if (!selectedConversationId) return;
    setSending(true);
    try {
      const res = await apiRequest<{ message: ChatMessage }>(
        `/api/conversations/${selectedConversationId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            text: 'Mohon sebutkan ciri khusus barang atau kirim foto bukti kepemilikan sebelumnya agar saya dapat memastikan barang ini milik Anda.',
            kind: 'verification_request',
          }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim permintaan verifikasi.');
    } finally {
      setSending(false);
    }
  };

  const handleVerifyDecision = async (decision: 'verified' | 'rejected') => {
    if (!selectedConversationId) return;
    setSending(true);
    try {
      const res = await apiRequest<{ conversation: ConversationSummary; message: ChatMessage }>(
        `/api/conversations/${selectedConversationId}/verify`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }
      );
      setActiveConv((prev) =>
        prev ? { ...prev, verificationStatus: res.conversation.verificationStatus } : prev
      );
      setMessages((prev) => [...prev, res.message]);
      loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses verifikasi.');
    } finally {
      setSending(false);
    }
  };

  const handleProofPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setClaimPhoto(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca foto bukti.');
    }
  };

  const handleSubmitAbuse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversationId) return;
    try {
      await apiRequest('/api/abuse-reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'conversation',
          targetId: selectedConversationId,
          reason: abuseReason,
          details: abuseDetails,
        }),
      });
      setAbuseSuccess(
        'Laporan penyalahgunaan dikirim. Admin OSIS kini diizinkan memeriksa percakapan ini.'
      );
      setShowAbuseModal(false);
      setAbuseDetails('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    }
  };

  const isReportAuthor = activeConv?.reportAuthorId === currentUser.id;
  const activeSummary =
    conversations.find((c) => c.id === selectedConversationId) || activeConv;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Conversations List */}
      <aside
        className={`lg:col-span-4 scrapbook-card-soft rounded-2xl p-4 flex flex-col ${
          selectedConversationId ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="border-b border-[#221D29]/15 pb-3 mb-3">
          <h1 className="text-lg font-bold text-[#221D29]">Daftar Percakapan</h1>
          <p className="text-xs text-[#5A5266] mt-0.5">
            Komunikasi langsung pemilik &amp; penemu barang
          </p>
        </div>

        {loadingList ? (
          <p className="text-sm text-[#5A5266] py-6 text-center">Memuat percakapan...</p>
        ) : conversations.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-sm text-[#5A5266]">
            <MessageSquare className="h-8 w-8 mx-auto opacity-50" />
            <p>Belum ada percakapan.</p>
            <p className="text-xs">
              Buka salah satu laporan di Beranda lalu tekan &ldquo;Hubungi Pelapor via Chat&rdquo;.
            </p>
          </div>
        ) : (
          <div className="space-y-2 overflow-y-auto max-h-[65vh]">
            {conversations.map((conv) => {
              const selected = conv.id === selectedConversationId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`w-full rounded-xl border-[1.5px] p-3 text-left transition-colors ${
                    selected
                      ? 'border-[#221D29] bg-[#FFF2A6] shadow-[2px_2px_0px_#221D29]'
                      : 'border-[#221D29]/25 bg-[#FFFDF8] hover:bg-[#FFF8DD]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-[#221D29] truncate">
                      {conv.otherPartyName}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#5A5266] shrink-0">
                      {formatMessageTime(conv.lastMessageAt)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#7A1432] truncate mt-0.5">
                    {conv.reportTitle}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="text-xs text-[#5A5266] truncate">{conv.lastMessageText}</p>
                    {conv.unreadCount > 0 && (
                      <span className="font-mono-num inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-[#221D29] bg-[#FF98C3] px-1.5 text-[11px] font-bold text-[#221D29]">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      {/* Active Chat Thread */}
      <section
        className={`lg:col-span-8 scrapbook-card rounded-2xl flex flex-col min-h-[520px] max-h-[78vh] ${
          selectedConversationId ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {!selectedConversationId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#5A5266]">
            <MessageSquare className="h-10 w-10 mb-2 opacity-40" />
            <p className="text-base font-bold text-[#221D29]">Pilih Percakapan</p>
            <p className="text-xs sm:text-sm mt-1 max-w-sm">
              Pilih percakapan di sebelah kiri untuk berdiskusi, memverifikasi kepemilikan barang, dan menyepakati lokasi pengambilan.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="p-4 border-b-[1.5px] border-[#221D29] bg-[#EFE8D8] rounded-t-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectConversation(null)}
                  aria-label="Kembali ke daftar chat"
                  className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#221D29] bg-[#FFFDF8]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm sm:text-base font-bold text-[#221D29] truncate">
                      {activeSummary?.otherPartyName || 'Pengguna'}
                    </h2>
                    {activeReport && <TypeSticker type={activeReport.type} />}
                    {activeReport && <StatusBadge status={activeReport.status} />}
                  </div>
                  {activeReport && (
                    <button
                      type="button"
                      onClick={() => onOpenReport(activeReport.id)}
                      className="text-xs font-semibold text-[#5A5266] underline hover:text-[#221D29] truncate block"
                    >
                      Lihat laporan: {activeReport.itemName}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAbuseModal(true)}
                className="min-h-[38px] px-3 rounded-xl border border-[#221D29]/30 bg-[#FFFDF8] text-xs font-semibold text-[#7A1432] inline-flex items-center gap-1.5"
              >
                <Flag className="h-3.5 w-3.5" />
                Laporkan Chat
              </button>
            </div>

            {/* Ownership Verification Strip */}
            <div className="px-4 py-3 border-b border-[#221D29]/15 bg-[#FFF9E8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 text-xs text-[#221D29]">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">
                    Verifikasi Kepemilikan:{' '}
                    {activeConv?.verificationStatus === 'verified'
                      ? 'Terverifikasi'
                      : activeConv?.verificationStatus === 'pending'
                        ? 'Menunggu Pemeriksaan Pelapor'
                        : activeConv?.verificationStatus === 'rejected'
                          ? 'Butuh Bukti Tambahan'
                          : 'Belum Diverifikasi'}
                  </span>
                  <p className="text-[#5A5266]">
                    Jangan mengklaim atau menyerahkan barang hanya berdasarkan kemiripan nama/foto.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                {!isReportAuthor ? (
                  <button
                    type="button"
                    onClick={() => setShowClaimModal(true)}
                    className="min-h-[38px] px-3 rounded-xl retro-btn-primary text-xs font-bold whitespace-nowrap"
                  >
                    Kirim Bukti Kepemilikan
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleRequestVerification}
                      className="min-h-[38px] px-3 rounded-xl retro-btn-cream text-xs font-semibold whitespace-nowrap"
                    >
                      Minta Ciri Khusus
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyDecision('verified')}
                      className="min-h-[38px] px-3 rounded-xl retro-btn-secondary text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verifikasi Cocok
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyDecision('rejected')}
                      className="min-h-[38px] px-3 rounded-xl border border-[#221D29] bg-[#FFD6DF] text-xs font-bold text-[#7A1432] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Belum Sesuai
                    </button>
                  </>
                )}
              </div>
            </div>

            {error && (
              <div className="mx-4 mt-3 rounded-xl border border-[#221D29] bg-[#FFD6DF] px-3 py-2 text-xs font-medium text-[#7A1432]">
                {error}
              </div>
            )}

            {abuseSuccess && (
              <div className="mx-4 mt-3 rounded-xl border border-[#221D29] bg-[#CEF2D7] px-3 py-2 text-xs font-medium text-[#14532D]">
                {abuseSuccess}
              </div>
            )}

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingThread ? (
                <p className="text-center text-sm text-[#5A5266] py-8">Memuat pesan...</p>
              ) : messages.length === 0 ? (
                <p className="text-center text-sm text-[#5A5266] py-8">
                  Belum ada pesan. Mulailah dengan menyapa dan menanyakan ciri khusus barang.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  const isSystem = msg.kind === 'verification_result';
                  const isClaim = msg.kind === 'verification_claim';

                  if (isSystem) {
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div className="rounded-xl border border-[#221D29]/30 bg-[#FFF2A6] px-4 py-2 text-xs font-semibold text-[#221D29] text-center max-w-md">
                          {msg.text}
                          <div className="mt-1 font-mono-num text-[10px] text-[#5A5266]">
                            {formatMessageTime(msg.createdAt)}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] rounded-2xl border-[1.5px] border-[#221D29] px-3.5 py-2.5 text-sm ${
                          isClaim
                            ? 'bg-[#FFE5F0]'
                            : isMine
                              ? 'bg-[#C5F096]'
                              : 'bg-[#FFFDF8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <span className="text-[11px] font-bold text-[#221D29]">
                            {isMine ? 'Anda' : msg.senderName}
                          </span>
                          {isClaim && (
                            <span className="rounded border border-[#221D29] bg-[#FFF2A6] px-1.5 py-0.5 text-[10px] font-bold">
                              Bukti Kepemilikan
                            </span>
                          )}
                        </div>
                        <p className="whitespace-pre-line text-[#221D29]">{msg.text}</p>
                        {msg.proofPhotoDataUrl && (
                          <img
                            src={msg.proofPhotoDataUrl}
                            alt="Bukti kepemilikan"
                            className="mt-2 max-h-56 rounded-lg border border-[#221D29]/30 object-cover"
                          />
                        )}
                        <div className="mt-1 text-right font-mono-num text-[10px] text-[#5A5266]">
                          {formatMessageTime(msg.createdAt)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t-[1.5px] border-[#221D29] bg-[#EFE8D8] rounded-b-2xl flex items-center gap-2"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Tulis pesan untuk koordinasi atau verifikasi..."
                className="flex-1 min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                aria-label="Kirim pesan"
                className="min-h-[44px] px-4 rounded-xl retro-btn-primary text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </form>
          </>
        )}
      </section>

      {/* Ownership Proof Modal */}
      {showClaimModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D29]/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="scrapbook-card w-full max-w-md rounded-2xl p-5 space-y-4">
            <h3 className="text-lg font-bold text-[#221D29]">Kirim Bukti Kepemilikan</h3>
            <p className="text-xs text-[#5A5266]">
              Sebutkan ciri khusus yang tidak ada di deskripsi publik (misalnya isi tas, stiker di bagian bawah, wallpaper HP, atau nomor seri) serta foto lama jika ada.
            </p>
            <form onSubmit={handleSendClaim} className="space-y-3">
              <textarea
                rows={3}
                required
                value={claimText}
                onChange={(e) => setClaimText(e.target.value)}
                placeholder="Jelaskan ciri khusus barang milik Anda..."
                className="w-full rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] p-3 text-sm"
              />
              {claimPhoto ? (
                <div className="space-y-2">
                  <img
                    src={claimPhoto}
                    alt="Pratinjau bukti"
                    className="h-36 w-full object-cover rounded-xl border border-[#221D29]"
                  />
                  <button
                    type="button"
                    onClick={() => setClaimPhoto(null)}
                    className="text-xs font-semibold text-[#7A1432] underline"
                  >
                    Hapus foto bukti
                  </button>
                </div>
              ) : (
                <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#221D29]/50 bg-[#FFFDF8] text-xs font-semibold text-[#5A5266]">
                  <Camera className="h-4 w-4" />
                  Lampirkan Foto Bukti Lama (Opsional)
                  <input type="file" accept="image/*" onChange={handleProofPhoto} className="hidden" />
                </label>
              )}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowClaimModal(false)}
                  className="flex-1 min-h-[42px] rounded-xl retro-btn-cream text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="flex-1 min-h-[42px] rounded-xl retro-btn-primary text-sm font-bold"
                >
                  Kirim Bukti
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Chat Abuse Modal */}
      {showAbuseModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D29]/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="scrapbook-card w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#7A1432]" />
              <h3 className="text-lg font-bold text-[#221D29]">Laporkan Penyalahgunaan Chat</h3>
            </div>
            <p className="text-xs text-[#5A5266]">
              Admin OSIS menjaga privasi chat dan hanya akan memeriksa percakapan ini setelah Anda mengirim laporan masalah.
            </p>
            <form onSubmit={handleSubmitAbuse} className="space-y-3">
              <select
                value={abuseReason}
                onChange={(e) => setAbuseReason(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-sm"
              >
                <option value="Pelecehan atau bahasa tidak pantas">
                  Pelecehan atau bahasa tidak pantas
                </option>
                <option value="Upaya klaim palsu / penipuan">
                  Upaya klaim palsu / penipuan
                </option>
                <option value="Spam atau pemerasan">Spam atau pemerasan</option>
              </select>
              <textarea
                rows={3}
                value={abuseDetails}
                onChange={(e) => setAbuseDetails(e.target.value)}
                placeholder="Keterangan singkat untuk Admin OSIS..."
                className="w-full rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] p-3 text-sm"
              />
              <div className="flex gap-2">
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
                  Laporkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
