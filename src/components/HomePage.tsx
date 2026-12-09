import React from 'react';
import { Calendar, ImageOff, MapPin, PlusCircle, Search, Sparkles } from 'lucide-react';
import type { ItemReport, PublicUser, ReportStatus, ReportSummaryCounts, ReportType } from '../shared/types.ts';
import { StatusBadge, TypeSticker } from './StatusBadge.tsx';

interface HomePageProps {
  user: PublicUser;
  reports: ItemReport[];
  summary: ReportSummaryCounts;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  typeFilter: 'all' | ReportType;
  onTypeFilterChange: (value: 'all' | ReportType) => void;
  statusFilter: 'all' | ReportStatus;
  onStatusFilterChange: (value: 'all' | ReportStatus) => void;
  onOpenReportForm: (type: ReportType) => void;
  onSelectReport: (reportId: string) => void;
  loading: boolean;
}

export function formatIndonesianDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const HomePage: React.FC<HomePageProps> = ({
  user,
  reports,
  summary,
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  onOpenReportForm,
  onSelectReport,
  loading,
}) => {
  return (
    <div className="space-y-6">
      {/* Welcome & Summary Strip */}
      <section className="scrapbook-card scrapbook-paper-lines rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <p className="text-xs font-semibold text-[#5A5266]">
              SMAN 1 Tasikmalaya · {user.schoolAffiliation}
              {user.classOrUnit ? ` (${user.classOrUnit})` : ''}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#221D29] tracking-tight">
              Halo, {user.fullName}
            </h1>
            <p className="mt-1 text-sm text-[#5A5266] max-w-xl">
              Bantu temanmu menemukan barangnya! Laporkan barang hilang atau barang temuan di lingkungan sekolah.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenReportForm('lost')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl retro-btn-primary text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              Laporkan Barang Hilang
            </button>
            <button
              type="button"
              onClick={() => onOpenReportForm('found')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl retro-btn-secondary text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              Laporkan Barang Temuan
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFE6EE] px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#7A1432]">Barang Hilang Aktif</p>
              <p className="text-xs text-[#5A5266] mt-0.5">
                Total tercatat: <span className="font-mono-num">{summary.totalLost}</span>
              </p>
            </div>
            <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#221D29]">
              {summary.activeLost}
            </span>
          </div>

          <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#E8F8D5] px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#14532D]">Barang Temuan Aktif</p>
              <p className="text-xs text-[#5A5266] mt-0.5">
                Total tercatat: <span className="font-mono-num">{summary.totalFound}</span>
              </p>
            </div>
            <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#221D29]">
              {summary.activeFound}
            </span>
          </div>

          <div className="rounded-xl border-[1.5px] border-[#221D29] bg-[#FFF4C4] px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#664200]">Sudah Dikembalikan</p>
              <p className="text-xs text-[#5A5266] mt-0.5">Tersimpan permanen di arsip</p>
            </div>
            <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#221D29]">
              {summary.returnedTotal}
            </span>
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="scrapbook-card-soft rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5A5266] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama barang, warna, ciri-ciri, atau lokasi..."
              className="w-full min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] pl-10 pr-4 py-2 text-sm text-[#221D29] focus:outline-none focus:ring-2 focus:ring-[#7F9CFF]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter status laporan"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as 'all' | ReportStatus)}
              className="min-h-[44px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 py-2 text-xs sm:text-sm font-semibold text-[#221D29]"
            >
              <option value="all">Semua Status</option>
              <option value="Belum Ditemukan">Belum Ditemukan</option>
              <option value="Sudah Ditemukan">Sudah Ditemukan</option>
              <option value="Sudah Dikembalikan">Sudah Dikembalikan</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'Semua Laporan' },
              { id: 'lost', label: 'Barang Hilang' },
              { id: 'found', label: 'Barang Temuan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTypeFilterChange(tab.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border-[1.5px] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                typeFilter === tab.id
                  ? 'border-[#221D29] bg-[#FFF2A6] text-[#221D29] shadow-[2px_2px_0px_#221D29]'
                  : 'border-[#221D29]/25 bg-[#FFFDF8] text-[#5A5266] hover:text-[#221D29]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Reports Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg font-bold text-[#221D29]">Daftar Laporan Terbaru</h2>
          <span className="font-mono-num text-xs font-semibold text-[#221D29]/80">
            {reports.length} laporan
          </span>
        </div>

        {loading ? (
          <div className="scrapbook-card-soft rounded-2xl p-8 text-center text-sm text-[#5A5266]">
            Memuat laporan warga sekolah...
          </div>
        ) : reports.length === 0 ? (
          <div className="scrapbook-card-soft rounded-2xl p-8 text-center space-y-3">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[#221D29] bg-[#FFF2A6]">
              <Sparkles className="h-6 w-6 text-[#221D29]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#221D29]">Belum ada laporan yang cocok</h3>
              <p className="text-sm text-[#5A5266] mt-1">
                Coba ubah kata kunci pencarian atau jadilah yang pertama membuat laporan barang hilang/temuan.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {reports.map((report) => (
              <button
                key={report.id}
                type="button"
                onClick={() => onSelectReport(report.id)}
                className="scrapbook-card-soft rounded-2xl overflow-hidden text-left flex flex-col hover:-translate-y-0.5 transition-transform"
              >
                {/* Media header */}
                <div className="relative h-44 w-full border-b-[1.5px] border-[#221D29] bg-[#EFE8D8] overflow-hidden">
                  {report.photoDataUrl ? (
                    <img
                      src={report.photoDataUrl}
                      alt={report.itemName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#5A5266] bg-gradient-to-br from-[#F6F2EA] to-[#E5DDCB]">
                      <ImageOff className="h-6 w-6 opacity-60" />
                      <span className="text-xs font-medium">Tanpa Foto Barang</span>
                    </div>
                  )}
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      <TypeSticker type={report.type} />
                      <StatusBadge status={report.status} />
                    </div>
                    <h3 className="text-base font-bold text-[#221D29] line-clamp-1">
                      {report.itemName}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#5A5266] line-clamp-2">
                      {report.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#221D29]/12 space-y-1 text-xs text-[#5A5266]">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#221D29]" />
                      <span className="truncate font-medium text-[#221D29]">{report.location}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">Oleh {report.authorName}</span>
                      <span className="inline-flex items-center gap-1 font-mono-num shrink-0">
                        <Calendar className="h-3 w-3" />
                        {formatIndonesianDate(report.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
