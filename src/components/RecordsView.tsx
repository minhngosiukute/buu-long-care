import { useMemo, useState } from 'react';
import {
  Edit3,
  FilePlus2,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { NhanVien, PhanLoaiBMI, PhieuChamSoc } from '../types/care';
import {
  formatDateVN,
  removeVietnameseTones,
} from '../utils/health';
import { ConfirmDialog } from './ConfirmDialog';

interface RecordsViewProps {
  records: PhieuChamSoc[];
  staff: NhanVien[];
  onCreateRecord: () => void;
  onViewRecord: (record: PhieuChamSoc) => void;
  onEditRecord: (record: PhieuChamSoc) => void;
  onDeleteRecord: (maPhieu: string) => void;
  onOpenPrint: (record: PhieuChamSoc) => void;
}

export function RecordsView({
  records,
  staff,
  onCreateRecord,
  onViewRecord,
  onEditRecord,
  onDeleteRecord,
  onOpenPrint,
}: RecordsViewProps) {
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [staffFilter, setStaffFilter] = useState('all');
  const [bmiFilter, setBmiFilter] = useState<'all' | Exclude<PhanLoaiBMI, ''>>('all');
  const [deleteTarget, setDeleteTarget] = useState<PhieuChamSoc | null>(null);

  const staffOptions = useMemo(() => {
    const names = new Set<string>();
    staff.forEach((s) => names.add(s.HoTenNV));
    records.forEach((r) => {
      if (r.NhanVienChamSoc) names.add(r.NhanVienChamSoc);
    });
    return Array.from(names).sort();
  }, [staff, records]);

  const filtered = useMemo(() => {
    const q = removeVietnameseTones(search.trim());
    return records
      .filter((r) => {
        if (dateFrom && r.NgayChamSoc < dateFrom) return false;
        if (dateTo && r.NgayChamSoc > dateTo) return false;
        if (staffFilter !== 'all' && r.NhanVienChamSoc !== staffFilter) return false;
        if (bmiFilter !== 'all' && r.PhanLoaiBMI !== bmiFilter) return false;
        if (q) {
          const hay = removeVietnameseTones(
            `${r.MaPhieu} ${r.MaBN} ${r.HoTen} ${r.DienThoai} ${r.TrieuChungChinh} ${r.NhanVienChamSoc}`
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = b.NgayChamSoc.localeCompare(a.NgayChamSoc);
        if (cmp !== 0) return cmp;
        return (b.CreatedAt || b.MaPhieu).localeCompare(a.CreatedAt || a.MaPhieu);
      });
  }, [records, search, dateFrom, dateTo, staffFilter, bmiFilter]);

  const hasFilters = Boolean(search || dateFrom || dateTo || staffFilter !== 'all' || bmiFilter !== 'all');

  const clearFilters = () => {
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setStaffFilter('all');
    setBmiFilter('all');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2421] sm:text-[26px]">
            Phiếu theo dõi chăm sóc
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Hiển thị {filtered.length} / {records.length} phiếu chăm sóc
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateRecord}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F6B5D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247]"
        >
          <FilePlus2 className="h-4 w-4" />
          Tạo phiếu mới
        </button>
      </div>

      {/* Filter toolbar */}
      <div className="space-y-3 rounded-xl border border-[#E5E1D8] bg-white p-3.5 sm:p-4">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã phiếu, họ tên, SĐT, triệu chứng..."
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] pr-10 pl-10 text-base focus:border-[#0F6B5D] focus:bg-white focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#78716C] hover:text-[#1C2421]"
                aria-label="Xóa tìm kiếm"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:col-span-4">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Từ ngày"
              className="tabular-nums min-h-[46px] rounded-lg border border-[#E5E1D8] bg-white px-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Đến ngày"
              className="tabular-nums min-h-[46px] rounded-lg border border-[#E5E1D8] bg-white px-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              aria-label="Lọc nhân viên chăm sóc"
              className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
            >
              <option value="all">Mọi nhân viên</option>
              {staffOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Horizontal scrollable BMI filter chips */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {(
            [
              { val: 'all', label: 'Mọi BMI' },
              { val: 'Bình thường', label: 'Bình thường' },
              { val: 'Thừa cân', label: 'Thừa cân' },
              { val: 'Thiếu cân', label: 'Thiếu cân' },
            ] as const
          ).map((item) => {
            const active = bmiFilter === item.val;
            return (
              <button
                key={item.val}
                type="button"
                onClick={() => setBmiFilter(item.val)}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-[#0F6B5D] bg-[#0F6B5D] text-white'
                    : 'border-[#E5E1D8] bg-[#FAF9F6] text-[#44403C]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              <RotateCcw className="h-4 w-4" />
              Xóa lọc
            </button>
          ) : null}
        </div>
      </div>

      {/* Results list */}
      <div className="overflow-hidden rounded-xl border border-[#E5E1D8] bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-[#57534E]">
              {hasFilters
                ? 'Không có phiếu chăm sóc nào khớp điều kiện lọc.'
                : 'Chưa có phiếu chăm sóc nào.'}
            </p>
            <button
              type="button"
              onClick={hasFilters ? clearFilters : onCreateRecord}
              className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F6B5D] px-4 text-sm font-semibold text-white hover:bg-[#0B5247]"
            >
              {hasFilters ? 'Xóa bộ lọc' : 'Tạo phiếu đầu tiên'}
            </button>
          </div>
        ) : (
          <>
            {/* Desktop table (>= 1024px) */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EDEAE2] bg-[#FAF9F6] text-xs font-semibold text-[#57534E]">
                    <th className="px-4 py-2.5">Ngày / Mã phiếu</th>
                    <th className="px-4 py-2.5">Người được chăm sóc</th>
                    <th className="px-4 py-2.5">BMI</th>
                    <th className="px-4 py-2.5">Nhân viên chăm sóc</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {filtered.map((r) => {
                    const hasAllergy = r.DiUngTrangThai === 'Có';
                    const bmiLabel = r.BMI
                      ? r.PhanLoaiBMI
                        ? `${r.BMI} · ${r.PhanLoaiBMI}`
                        : r.BMI
                      : '—';
                    return (
                      <tr
                        key={r.MaPhieu}
                        onClick={() => onViewRecord(r)}
                        className="cursor-pointer transition-colors hover:bg-[#FAF9F6]"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5 align-middle">
                          <div className="tabular-nums font-semibold text-[#1C2421]">
                            {formatDateVN(r.NgayChamSoc)}
                          </div>
                          <div className="font-mono text-[11px] text-[#78716C]">{r.MaPhieu}</div>
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#1C2421]">{r.HoTen}</span>
                            {hasAllergy ? (
                              <span className="inline-flex shrink-0 items-center rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                                Có dị ứng
                              </span>
                            ) : null}
                          </div>
                          <div className="tabular-nums text-xs text-[#78716C]">
                            {[r.DienThoai, r.NamSinh].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 align-middle">
                          {r.BMI ? (
                            <span
                              className={`tabular-nums inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${
                                r.PhanLoaiBMI === 'Bình thường'
                                  ? 'bg-[#E6F2F0] text-[#0B5247]'
                                  : r.PhanLoaiBMI
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#F3F1EC] text-[#57534E]'
                              }`}
                            >
                              {bmiLabel}
                            </span>
                          ) : (
                            <span className="text-xs text-[#78716C]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 align-middle text-sm text-[#44403C]">
                          <div className="max-w-[180px] truncate">
                            {r.NhanVienChamSoc || '—'}
                          </div>
                        </td>
                        <td
                          className="whitespace-nowrap px-4 py-2.5 text-right align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenPrint(r)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#0F6B5D] hover:bg-[#E6F2F0]"
                              title="Xem bản in A4 / Xuất PDF"
                              aria-label="Xem / In A4"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditRecord(r)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#44403C] hover:bg-[#EFECE5]"
                              title="Sửa phiếu"
                              aria-label="Sửa phiếu"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(r)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2]"
                              title="Xóa phiếu"
                              aria-label="Xóa phiếu"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Portrait Tablet Card View (< 1024px) */}
            <div className="grid grid-cols-1 divide-y divide-[#EFECE5] md:grid-cols-2 md:gap-2.5 md:divide-y-0 md:bg-[#F8F7F4] md:p-2.5 lg:hidden">
              {filtered.map((r) => {
                const hasAllergy = r.DiUngTrangThai === 'Có';
                const bmiLabel = r.BMI
                  ? r.PhanLoaiBMI
                    ? `${r.BMI} · ${r.PhanLoaiBMI}`
                    : r.BMI
                  : '';
                return (
                  <div
                    key={r.MaPhieu}
                    onClick={() => onViewRecord(r)}
                    className="flex cursor-pointer items-center justify-between gap-2 bg-white px-3.5 py-2.5 transition-colors active:bg-[#FAF9F6] md:rounded-xl md:border md:border-[#E5E1D8]"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold text-[#1C2421]">{r.HoTen}</span>
                        {hasAllergy ? (
                          <span className="inline-flex shrink-0 items-center rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                            Có dị ứng
                          </span>
                        ) : null}
                      </div>

                      <div className="tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#57534E]">
                        <span className="font-medium text-[#1C2421]">
                          {formatDateVN(r.NgayChamSoc)}
                        </span>
                        {(r.DienThoai || r.NamSinh) ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{[r.DienThoai, r.NamSinh].filter(Boolean).join(' / ')}</span>
                          </>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {bmiLabel ? (
                          <span
                            className={`tabular-nums inline-flex shrink-0 items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              r.PhanLoaiBMI === 'Bình thường'
                                ? 'bg-[#E6F2F0] text-[#0B5247]'
                                : r.PhanLoaiBMI
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : 'bg-[#F3F1EC] text-[#57534E]'
                            }`}
                          >
                            {bmiLabel}
                          </span>
                        ) : null}
                        <span className="truncate text-[11px] text-[#78716C]">
                          {r.NhanVienChamSoc || '—'}
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenPrint(r)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-[#0F6B5D] hover:bg-[#E6F2F0]"
                        aria-label="Xem / In A4"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditRecord(r)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-[#44403C] hover:bg-[#EFECE5]"
                        aria-label="Sửa phiếu"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2]"
                        aria-label="Xóa phiếu"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa phiếu chăm sóc?"
        message={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa phiếu "${deleteTarget.MaPhieu}" của ${deleteTarget.HoTen}? Thao tác này cũng sẽ gửi yêu cầu xóa lên Google Sheets nếu đã kết nối.`
            : ''
        }
        confirmLabel="Xóa phiếu"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteRecord(deleteTarget.MaPhieu);
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
