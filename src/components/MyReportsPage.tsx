import React, { useState } from 'react';
import { ArrowRight, Calendar, MapPin, PlusCircle } from 'lucide-react';
import type { ItemReport, ReportStatus, ReportType } from '../shared/types.ts';
import { formatIndonesianDate } from './HomePage.tsx';
import { StatusBadge, TypeSticker } from './StatusBadge.tsx';

interface MyReportsPageProps {
  reports: ItemReport[];
  onSelectReport: (reportId: string) => void;
  onOpenReportForm: (type: ReportType) => void;
}

export const MyReportsPage: React.FC<MyReportsPageProps> = ({
  reports,
  onSelectReport,
  onOpenReportForm,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | ReportType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');

  const filtered = reports.filter((r) => {
    if (typeFilter !== 'all' && r.type !== typeFilter) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="scrapbook-card scrapbook-paper-lines rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#221D29]">Riwayat Laporan Saya</h1>
          <p className="text-sm text-[#5A5266] mt-1">
            Seluruh laporan barang hilang dan temuan Anda tersimpan permanen di sini, termasuk yang sudah dikembalikan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenReportForm('lost')}
            className="min-h-[44px] px-3.5 rounded-xl retro-btn-primary text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
          >
            <PlusCircle className="h-4 w-4" />
            Barang Hilang
          </button>
          <button
            type="button"
            onClick={() => onOpenReportForm('found')}
            className="min-h-[44px] px-3.5 rounded-xl retro-btn-secondary text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
          >
            <PlusCircle className="h-4 w-4" />
            Barang Temuan
          </button>
        </div>
      </section>

      <section className="scrapbook-card-soft rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'lost', label: 'Barang Hilang' },
              { id: 'found', label: 'Barang Temuan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl border-[1.5px] text-xs font-semibold ${
                typeFilter === tab.id
                  ? 'border-[#221D29] bg-[#FFF2A6] text-[#221D29] shadow-[2px_2px_0px_#221D29]'
                  : 'border-[#221D29]/25 bg-[#FFFDF8] text-[#5A5266]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter status riwayat"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ReportStatus)}
          className="min-h-[42px] rounded-xl border-[1.5px] border-[#221D29] bg-[#FFFDF8] px-3 text-xs sm:text-sm font-semibold text-[#221D29]"
        >
          <option value="all">Semua Status</option>
          <option value="Belum Ditemukan">Belum Ditemukan</option>
          <option value="Sudah Ditemukan">Sudah Ditemukan</option>
          <option value="Sudah Dikembalikan">Sudah Dikembalikan</option>
        </select>
      </section>

      {filtered.length === 0 ? (
        <div className="scrapbook-card-soft rounded-2xl p-8 text-center text-sm text-[#5A5266]">
          Belum ada laporan pada filter ini. Anda dapat membuat laporan kapan saja tanpa batas jumlah.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((report) => (
            <div
              key={report.id}
              className="scrapbook-card-soft rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <TypeSticker type={report.type} />
                  <StatusBadge status={report.status} />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#221D29] truncate">
                  {report.itemName}
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5A5266]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#221D29]" />
                    {report.location}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num">
                    <Calendar className="h-3.5 w-3.5 text-[#221D29]" />
                    {formatIndonesianDate(report.createdAt)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectReport(report.id)}
                className="min-h-[44px] px-4 rounded-xl retro-btn-cream text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                Buka Detail
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
