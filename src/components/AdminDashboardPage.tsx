import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  AbuseReport,
  ChatMessage,
  ItemReport,
  PublicUser,
  ReportStatus,
} from '../shared/types.ts';
import { formatIndonesianDate } from './HomePage.tsx';
import { StatusBadge, TypeSticker } from './StatusBadge.tsx';

interface AdminDashboardPageProps {
  currentUser: PublicUser;
  onSelectReport: (reportId: string) => void;
  onDataChanged: () => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  currentUser,
  onSelectReport,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<'reports' | 'users' | 'abuse'>('reports');
  const [reports, setReports] = useState<ItemReport[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [abuseReports, setAbuseReports] = useState<AbuseReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit modal
  const [editingReport, setEditingReport] = useState<ItemReport | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editStatus, setEditStatus] = useState<ReportStatus>('Belum Ditemukan');

  // Audited conversation viewer (only for reported chats!)
  const [inspectedTicket, setInspectedTicket] = useState<AbuseReport | null>(null);
  const [inspectedMessages, setInspectedMessages] = useState<ChatMessage[]>([]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{
        reports: ItemReport[];
        users: PublicUser[];
        abuseReports: AbuseReport[];
      }>('/api/admin/overview');
      setReports(res.reports);
      setUsers(res.users);
      setAbuseReports(res.abuseReports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dashboard Admin OSIS.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleOpenEdit = (r: ItemReport) => {
    setEditingReport(r);
    setEditName(r.itemName);
    setEditDesc(r.description);
    setEditLocation(r.location);
    setEditStatus(r.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    setError('');
    try {
      await apiRequest(`/api/reports/${editingReport.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          itemName: editName,
          description: editDesc,
          location: editLocation,
        }),
      });
      if (editStatus !== editingReport.status) {
        await apiRequest(`/api/reports/${editingReport.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: editStatus }),
        });
      }
      setEditingReport(null);
      await loadOverview();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan laporan.');
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    setError('');
    try {
      await apiRequest(`/api/reports/${reportId}`, { method: 'DELETE' });
      await loadOverview();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus laporan.');
    }
  };

  const handleToggleUserActive = async (target: PublicUser) => {
    setError('');
    try {
      await apiRequest(`/api/admin/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status akun.');
    }
  };

  const handleToggleUserAdmin = async (target: PublicUser) => {
    setError('');
    try {
      await apiRequest(`/api/admin/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: target.role === 'admin' ? 'user' : 'admin' }),
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui peran pengguna.');
    }
  };

  const handleInspectConversation = async (ticket: AbuseReport) => {
    setError('');
    try {
      const res = await apiRequest<{
        ticket: AbuseReport;
        messages: ChatMessage[];
      }>(`/api/admin/abuse-reports/${ticket.id}/messages`);
      setInspectedTicket(res.ticket);
      setInspectedMessages(res.messages);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka percakapan bermasalah.');
    }
  };

  const handleResolveAbuse = async (ticketId: string) => {
    setError('');
    try {
      await apiRequest(`/api/admin/abuse-reports/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'resolved' }),
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyelesaikan tiket.');
    }
  };

  return (
    <div className="space-y-5">
      <section className="scrapbook-card scrapbook-paper-lines rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-[#221D29] bg-[#FFF2A6] px-2.5 py-0.5 text-xs font-bold mb-1.5">
              <Shield className="h-3.5 w-3.5" />
              Panel Khusus Admin OSIS
            </span>
            <h1 className="text-2xl font-bold text-[#221D29]">Dashboard Moderasi Sekolah</h1>
            <p className="text-sm text-[#5A5266] mt-0.5">
              Kelola laporan bermasalah, akun warga sekolah, dan tinjau percakapan hanya apabila ada laporan penyalahgunaan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'reports', label: `Laporan (${reports.length})` },
                { id: 'users', label: `Pengguna (${users.length})` },
                { id: 'abuse', label: `Masalah (${abuseReports.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[42px] px-3.5 rounded-xl border-[1.5px] text-xs sm:text-sm font-bold whitespace-nowrap ${
                  tab === t.id
                    ? 'border-[#221D29] bg-[#FFC2D9] text-[#221D29] shadow-[2px_2px_0px_#221D29]'
                    : 'border-[#221D29]/25 bg-[#FFFDF8] text-[#5A5266]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] px-4 py-3 text-sm font-semibold text-[#7A1432]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="scrapbook-card-soft rounded-2xl p-8 text-center text-sm text-[#5A5266]">
          Memuat data moderasi OSIS...
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-3">
          {reports.map((r) => (
            <div
              key={r.id}
              className="scrapbook-card-soft rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <TypeSticker type={r.type} />
                  <StatusBadge status={r.status} />
                </div>
                <button
                  type="button"
                  onClick={() => onSelectReport(r.id)}
                  className="text-base font-bold text-[#221D29] hover:underline text-left block truncate"
                >
                  {r.itemName}
                </button>
                <p className="text-xs text-[#5A5266] line-clamp-1">
                  Pelapor: {r.authorName} · Lokasi: {r.location} ·{' '}
                  <span className="font-mono-num">{formatIndonesianDate(r.createdAt)}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(r)}
                  className="min-h-[40px] px-3 rounded-xl retro-btn-cream text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit / Status
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReport(r.id)}
                  className="min-h-[40px] px-3 rounded-xl border-[1.5px] border-[#221D29] bg-[#FFD6DF] text-xs font-bold text-[#7A1432] inline-flex items-center gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Spam
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'users' ? (
        <div className="space-y-3">
          {users.map((u) => {
            const isSelf = u.id === currentUser.id;
            return (
              <div
                key={u.id}
                className="scrapbook-card-soft rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#221D29]">{u.fullName}</span>
                    <span
                      className={`rounded-md border border-[#221D29] px-2 py-0.5 text-[11px] font-bold ${
                        u.role === 'admin' ? 'bg-[#FFF2A6]' : 'bg-[#EFE8D8]'
                      }`}
                    >
                      {u.role === 'admin' ? 'Admin OSIS' : u.schoolAffiliation}
                    </span>
                    {!u.isActive && (
                      <span className="rounded-md border border-[#221D29] bg-[#FFD6DF] px-2 py-0.5 text-[11px] font-bold text-[#7A1432]">
                        Dinonaktifkan
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5A5266] truncate">
                    {u.email} {u.classOrUnit ? `· ${u.classOrUnit}` : ''}
                  </p>
                </div>

                {!isSelf && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleUserAdmin(u)}
                      className="min-h-[40px] px-3 rounded-xl retro-btn-cream text-xs font-bold"
                    >
                      {u.role === 'admin' ? 'Cabut Admin' : 'Jadikan Admin OSIS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleUserActive(u)}
                      className={`min-h-[40px] px-3 rounded-xl border-[1.5px] border-[#221D29] text-xs font-bold inline-flex items-center gap-1.5 ${
                        u.isActive
                          ? 'bg-[#FFD6DF] text-[#7A1432]'
                          : 'bg-[#CEF2D7] text-[#14532D]'
                      }`}
                    >
                      {u.isActive ? (
                        <>
                          <UserX className="h-3.5 w-3.5" />
                          Nonaktifkan
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5" />
                          Aktifkan
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {abuseReports.length === 0 ? (
            <div className="scrapbook-card-soft rounded-2xl p-8 text-center text-sm text-[#5A5266]">
              Belum ada laporan penyalahgunaan atau spam dari pengguna.
            </div>
          ) : (
            abuseReports.map((ticket) => (
              <div
                key={ticket.id}
                className="scrapbook-card-soft rounded-2xl p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#221D29] bg-[#FFD6DF] px-2 py-0.5 text-xs font-bold text-[#7A1432]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {ticket.targetType === 'conversation' ? 'Chat Bermasalah' : 'Laporan Bermasalah'}
                    </span>
                    <span className="rounded-md border border-[#221D29]/30 bg-[#FFFDF8] px-2 py-0.5 text-xs font-semibold">
                      Status: {ticket.status}
                    </span>
                  </div>
                  <span className="font-mono-num text-xs text-[#5A5266]">
                    {formatIndonesianDate(ticket.createdAt)}
                  </span>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-[#221D29]">
                  {ticket.targetLabel}
                </h3>
                <p className="text-xs sm:text-sm text-[#221D29]">
                  <strong>Alasan:</strong> {ticket.reason}
                  {ticket.details ? ` — ${ticket.details}` : ''}
                </p>
                <p className="text-xs text-[#5A5266]">Dilaporkan oleh: {ticket.reporterName}</p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {ticket.targetType === 'conversation' ? (
                    <button
                      type="button"
                      onClick={() => handleInspectConversation(ticket)}
                      className="min-h-[40px] px-3 rounded-xl retro-btn-primary text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Periksa Isi Chat Terlapor
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectReport(ticket.targetId)}
                      className="min-h-[40px] px-3 rounded-xl retro-btn-cream text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Buka Laporan Terlapor
                    </button>
                  )}
                  {ticket.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => handleResolveAbuse(ticket.id)}
                      className="min-h-[40px] px-3 rounded-xl retro-btn-secondary text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Tandai Selesai
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Report Modal */}
      {editingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D29]/55 p-4">
          <div className="scrapbook-card w-full max-w-md rounded-2xl p-5 space-y-4">
            <h3 className="text-lg font-bold text-[#221D29]">Edit Laporan (Admin OSIS)</h3>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Barang</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] p-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Lokasi</label>
                <input
                  type="text"
                  required
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Status (Penanganan Khusus)
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ReportStatus)}
                  className="w-full min-h-[42px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-sm"
                >
                  <option value="Belum Ditemukan">Belum Ditemukan</option>
                  <option value="Sudah Ditemukan">Sudah Ditemukan</option>
                  <option value="Sudah Dikembalikan">Sudah Dikembalikan</option>
                </select>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingReport(null)}
                  className="flex-1 min-h-[42px] rounded-xl retro-btn-cream text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl retro-btn-primary text-sm font-bold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspected Reported Chat Modal */}
      {inspectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D29]/55 p-4">
          <div className="scrapbook-card w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="text-base font-bold text-[#221D29]">
                Pemeriksaan Chat Terlapor: {inspectedTicket.targetLabel}
              </h3>
              <p className="text-xs text-[#5A5266]">
                Akses ini dibuka khusus karena terdapat tiket laporan masalah ({inspectedTicket.reason}).
              </p>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 border-y border-[#221D29]/15 py-3">
              {inspectedMessages.length === 0 ? (
                <p className="text-sm text-[#5A5266]">Tidak ada pesan dalam percakapan ini.</p>
              ) : (
                inspectedMessages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#221D29]/25 bg-[#FFFDF8] p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold text-[#221D29]">
                      <span>{m.senderName}</span>
                      <span className="font-mono-num text-[#5A5266]">
                        {formatIndonesianDate(m.createdAt)}
                      </span>
                    </div>
                    <p className="text-[#221D29]">{m.text}</p>
                  </div>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => setInspectedTicket(null)}
              className="min-h-[42px] rounded-xl retro-btn-cream text-sm font-bold"
            >
              Tutup Pemeriksaan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
