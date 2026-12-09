import React from 'react';
import { CheckCircle2, Clock, PackageCheck } from 'lucide-react';
import type { ReportStatus, ReportType } from '../shared/types.ts';

export const StatusBadge: React.FC<{ status: ReportStatus }> = ({ status }) => {
  if (status === 'Belum Ditemukan') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-[#221D29] bg-[#FFD6DF] px-2.5 py-0.5 text-xs font-semibold text-[#7A1432] whitespace-nowrap shrink-0">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        Belum Ditemukan
      </span>
    );
  }
  if (status === 'Sudah Ditemukan') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-[#221D29] bg-[#FFF0B3] px-2.5 py-0.5 text-xs font-semibold text-[#664200] whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        Sudah Ditemukan
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-[#221D29] bg-[#CEF2D7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D] whitespace-nowrap shrink-0">
      <PackageCheck className="h-3.5 w-3.5 shrink-0" />
      Sudah Dikembalikan
    </span>
  );
};

export const TypeSticker: React.FC<{ type: ReportType }> = ({ type }) => {
  if (type === 'lost') {
    return (
      <span className="inline-flex items-center rounded-md border-[1.5px] border-[#221D29] bg-[#FFC2D9] px-2 py-0.5 text-xs font-bold text-[#221D29] whitespace-nowrap shrink-0">
        Barang Hilang
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border-[1.5px] border-[#221D29] bg-[#C5F096] px-2 py-0.5 text-xs font-bold text-[#221D29] whitespace-nowrap shrink-0">
      Barang Temuan
    </span>
  );
};
