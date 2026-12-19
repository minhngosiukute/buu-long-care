import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Edit3,
  FilePlus2,
  Phone,
  Printer,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BENH_LY_OPTIONS,
  type BenhNhan,
  type DiUngTrangThai,
  type GioiTinh,
  type PhieuChamSoc,
} from '../types/care';
import {
  calculateAge,
  formatDateVN,
  generateMaBN,
  getTodayISO,
  joinBenhLyList,
  normalizeHeightMeters,
  parseBenhLyList,
  removeVietnameseTones,
} from '../utils/health';
import { ConfirmDialog } from './ConfirmDialog';

interface PatientsViewProps {
  patients: BenhNhan[];
  records: PhieuChamSoc[];
  selectedPatientId: string | null;
  onSelectPatient: (id: string | null) => void;
  onSavePatient: (patient: BenhNhan, isNew: boolean) => void;
  onDeletePatient: (maBN: string) => void;
  onCreateRecordForPatient: (patient: BenhNhan) => void;
  onViewRecord: (record: PhieuChamSoc) => void;
  onOpenPrint: (record: PhieuChamSoc) => void;
}

export function PatientsView({
  patients,
  records,
  selectedPatientId,
  onSelectPatient,
  onSavePatient,
  onDeletePatient,
  onCreateRecordForPatient,
  onViewRecord,
  onOpenPrint,
}: PatientsViewProps) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | GioiTinh>('all');
  const [conditionFilter, setConditionFilter] = useState<string>('all');
  const [allergyFilter, setAllergyFilter] = useState<'all' | 'Có' | 'Chưa ghi nhận'>('all');

  const [editingPatient, setEditingPatient] = useState<BenhNhan | null>(null);
  const [isNewPatientModal, setIsNewPatientModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BenhNhan | null>(null);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.MaBN === selectedPatientId) || null,
    [patients, selectedPatientId]
  );

  const filteredPatients = useMemo(() => {
    const q = removeVietnameseTones(search.trim());
    return patients
      .filter((p) => {
        if (genderFilter !== 'all' && p.GioiTinh !== genderFilter) return false;
        if (allergyFilter !== 'all' && p.DiUngTrangThai !== allergyFilter) return false;
        if (conditionFilter !== 'all') {
          const list = parseBenhLyList(p.BenhLyTienSu);
          if (!list.includes(conditionFilter)) return false;
        }
        if (q) {
          const hay = removeVietnameseTones(`${p.MaBN} ${p.HoTen} ${p.DienThoai}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.CapNhatCuoi || b.NgayTao).localeCompare(a.CapNhatCuoi || a.NgayTao));
  }, [patients, search, genderFilter, conditionFilter, allergyFilter]);

  const patientRecords = useMemo(() => {
    if (!selectedPatient) return [];
    return records
      .filter((r) => r.MaBN === selectedPatient.MaBN)
      .sort((a, b) => {
        const cmp = b.NgayChamSoc.localeCompare(a.NgayChamSoc);
        if (cmp !== 0) return cmp;
        return (b.CreatedAt || b.MaPhieu).localeCompare(a.CreatedAt || a.MaPhieu);
      });
  }, [records, selectedPatient]);

  const recordCountByPatient = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      map.set(r.MaBN, (map.get(r.MaBN) || 0) + 1);
    }
    return map;
  }, [records]);

  const latestRecordByPatient = useMemo(() => {
    const map = new Map<string, PhieuChamSoc>();
    for (const r of records) {
      const existing = map.get(r.MaBN);
      if (!existing || r.NgayChamSoc > existing.NgayChamSoc) {
        map.set(r.MaBN, r);
      }
    }
    return map;
  }, [records]);

  const openCreateModal = () => {
    const today = getTodayISO();
    setIsNewPatientModal(true);
    setEditingPatient({
      MaBN: generateMaBN(patients),
      HoTen: '',
      GioiTinh: 'Nữ',
      NamSinh: '',
      DienThoai: '',
      ChieuCaoMacDinh: '',
      CanNangGanNhat: '',
      BenhLyTienSu: '',
      BenhLyKhac: '',
      PhauThuatNhapVien: '',
      DiUngTrangThai: 'Chưa ghi nhận',
      DiUngChiTiet: '',
      NgayTao: today,
      CapNhatCuoi: today,
    });
  };

  const openEditModal = (patient: BenhNhan) => {
    setIsNewPatientModal(false);
    setEditingPatient({ ...patient });
  };

  const handleModalSave = (patient: BenhNhan) => {
    onSavePatient(patient, isNewPatientModal);
    setEditingPatient(null);
    onSelectPatient(patient.MaBN);
  };

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2421] sm:text-[26px]">
            Người được chăm sóc
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Hồ sơ tổng hợp & lịch sử các lần chăm sóc (REF_ROWS) · {patients.length} hồ sơ
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F6B5D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247]"
        >
          <UserPlus className="h-4 w-4" />
          Thêm người mới
        </button>
      </div>

      {/* Master-Detail container */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* MASTER: List + Search + Filters */}
        <div
          className={`rounded-xl border border-[#E5E1D8] bg-white lg:col-span-5 ${
            selectedPatient ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="space-y-3 border-b border-[#EDEAE2] p-3.5 sm:p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo họ tên, SĐT, mã BN..."
                className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] pr-10 pl-10 text-base text-[#1C2421] placeholder:text-[#78716C] focus:border-[#0F6B5D] focus:bg-white focus:outline-none"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#78716C] hover:text-[#1C2421]"
                  aria-label="Xóa từ khóa"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {/* Horizontally scrollable quick filter strip */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setGenderFilter('all');
                  setAllergyFilter('all');
                  setConditionFilter('all');
                }}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  genderFilter === 'all' && allergyFilter === 'all' && conditionFilter === 'all'
                    ? 'border-[#0F6B5D] bg-[#0F6B5D] text-white'
                    : 'border-[#E5E1D8] bg-[#FAF9F6] text-[#44403C]'
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setAllergyFilter(allergyFilter === 'Có' ? 'all' : 'Có')}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  allergyFilter === 'Có'
                    ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#E5E1D8] bg-[#FAF9F6] text-[#44403C]'
                }`}
              >
                Có dị ứng
              </button>
              {(['Nam', 'Nữ'] as GioiTinh[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenderFilter(genderFilter === g ? 'all' : g)}
                  className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                    genderFilter === g
                      ? 'border-[#0F6B5D] bg-[#E6F2F0] text-[#0B5247]'
                      : 'border-[#E5E1D8] bg-[#FAF9F6] text-[#44403C]'
                  }`}
                >
                  {g}
                </button>
              ))}
              {BENH_LY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setConditionFilter(conditionFilter === opt ? 'all' : opt)}
                  className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                    conditionFilter === opt
                      ? 'border-[#0F6B5D] bg-[#E6F2F0] text-[#0B5247]'
                      : 'border-[#E5E1D8] bg-[#FAF9F6] text-[#44403C]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[680px] divide-y divide-[#EFECE5] overflow-y-auto lg:max-h-[640px]">
            {filteredPatients.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-[#78716C]">
                Không tìm thấy hồ sơ phù hợp với bộ lọc.
              </div>
            ) : (
              filteredPatients.map((p) => {
                const age = calculateAge(p.NamSinh);
                const count = recordCountByPatient.get(p.MaBN) || 0;
                const latest = latestRecordByPatient.get(p.MaBN);
                const active = selectedPatient?.MaBN === p.MaBN;
                const hasAllergy = p.DiUngTrangThai === 'Có';
                const telHref = p.DienThoai ? `tel:${p.DienThoai.replace(/\s+/g, '')}` : '';
                return (
                  <div
                    key={p.MaBN}
                    className={`p-4 transition-colors ${
                      active ? 'bg-[#E6F2F0]/60' : 'hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPatient(p.MaBN)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#1C2421]">{p.HoTen}</div>
                          <div className="font-mono text-xs text-[#78716C]">{p.MaBN}</div>
                        </div>
                        {latest?.PhanLoaiBMI ? (
                          <span
                            className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${
                              latest.PhanLoaiBMI === 'Bình thường'
                                ? 'bg-[#E6F2F0] text-[#0B5247]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            BMI {latest.BMI} · {latest.PhanLoaiBMI}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534E]">
                        <span>{p.GioiTinh}</span>
                        {age !== null ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {p.NamSinh} ({age} tuổi)
                            </span>
                          </>
                        ) : null}
                        {p.DienThoai ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{p.DienThoai}</span>
                          </>
                        ) : null}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-medium text-[#0F6B5D]">{count} phiếu</span>
                      </div>

                      {latest?.NgayChamSoc ? (
                        <div className="mt-1 text-xs text-[#78716C]">
                          Khám gần nhất: <span className="tabular-nums">{formatDateVN(latest.NgayChamSoc)}</span>
                        </div>
                      ) : null}

                      {hasAllergy ? (
                        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Dị ứng: {p.DiUngChiTiet || 'Cần lưu ý đặc biệt'}
                          </span>
                        </div>
                      ) : p.BenhLyTienSu ? (
                        <div className="mt-1 truncate text-xs text-[#92400E]">
                          Tiền sử: {p.BenhLyTienSu}
                          {p.BenhLyKhac ? ` (${p.BenhLyKhac})` : ''}
                        </div>
                      ) : null}
                    </button>

                    {/* Quick actions on mobile & tablet */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 lg:hidden">
                      <button
                        type="button"
                        onClick={() => onSelectPatient(p.MaBN)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm font-medium text-[#1C2421]"
                      >
                        Xem hồ sơ
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateRecordForPatient(p)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F6B5D] px-3 text-sm font-semibold text-white"
                      >
                        <FilePlus2 className="h-4 w-4" />
                        Tạo phiếu
                      </button>
                      {telHref ? (
                        <a
                          href={telHref}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#D8E5E2] bg-[#F2FAF8] px-3 text-[#0B5247]"
                          aria-label={`Gọi ${p.HoTen}`}
                          title="Gọi điện"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* DETAIL: Profile + Clinical Alert + Related Records (REF_ROWS) */}
        <div
          className={`rounded-xl border border-[#E5E1D8] bg-white lg:col-span-7 ${
            selectedPatient ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedPatient ? (
            <div className="px-6 py-20 text-center">
              <p className="text-base font-medium text-[#44403C]">
                Chọn một người bệnh ở danh sách bên trái
              </p>
              <p className="mt-1 text-sm text-[#78716C]">
                Xem thông tin tiền sử, cảnh báo dị ứng và toàn bộ lịch sử chăm sóc liên quan.
              </p>
            </div>
          ) : (
            <div>
              {/* Detail Header */}
              <div className="border-b border-[#EDEAE2] p-5 sm:p-6">
                <button
                  type="button"
                  onClick={() => onSelectPatient(null)}
                  className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F6B5D] lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Quay lại danh sách
                </button>

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h2 className="text-xl font-bold text-[#1C2421] sm:text-2xl">
                        {selectedPatient.HoTen}
                      </h2>
                      <span className="font-mono text-xs text-[#78716C]">
                        {selectedPatient.MaBN}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#57534E]">
                      {selectedPatient.GioiTinh}
                      {selectedPatient.NamSinh
                        ? ` · Sinh năm ${selectedPatient.NamSinh} (${
                            calculateAge(selectedPatient.NamSinh) ?? '—'
                          } tuổi)`
                        : ''}
                      {selectedPatient.DienThoai ? ` · SĐT: ${selectedPatient.DienThoai}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedPatient.DienThoai ? (
                      <a
                        href={`tel:${selectedPatient.DienThoai.replace(/\s+/g, '')}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D8E5E2] bg-[#F2FAF8] px-3.5 text-sm font-medium text-[#0B5247]"
                      >
                        <Phone className="h-4 w-4" />
                        Gọi
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => openEditModal(selectedPatient)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E1D8] bg-white px-3.5 text-sm font-medium text-[#1C2421] transition-colors hover:bg-[#F3F1EC]"
                    >
                      <Edit3 className="h-4 w-4 text-[#0F6B5D]" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(selectedPatient)}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#FECACA] bg-white text-sm font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                      aria-label="Xóa hồ sơ"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Red Clinical Alert if allergy or chronic diseases */}
                {(selectedPatient.DiUngTrangThai === 'Có' ||
                  selectedPatient.BenhLyTienSu.trim() ||
                  selectedPatient.BenhLyKhac.trim()) && (
                  <div className="mt-4 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
                      <div className="space-y-1 text-sm text-[#7F1D1D]">
                        <p className="font-semibold text-[#991B1B]">
                          Lưu ý an toàn y tế & tiền sử
                        </p>
                        {selectedPatient.DiUngTrangThai === 'Có' ? (
                          <p>
                            <strong>Dị ứng:</strong>{' '}
                            {selectedPatient.DiUngChiTiet || 'Có tiền sử dị ứng (chưa ghi chi tiết)'}
                          </p>
                        ) : null}
                        {selectedPatient.BenhLyTienSu || selectedPatient.BenhLyKhac ? (
                          <p>
                            <strong>Bệnh lý đã mắc:</strong>{' '}
                            {[selectedPatient.BenhLyTienSu, selectedPatient.BenhLyKhac]
                              .filter(Boolean)
                              .join(' — ')}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick metrics */}
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <div className="rounded-lg bg-[#FAF9F6] px-3.5 py-2.5">
                    <div className="text-xs text-[#78716C]">Chiều cao mặc định</div>
                    <div className="tabular-nums mt-0.5 font-semibold text-[#1C2421]">
                      {selectedPatient.ChieuCaoMacDinh
                        ? `${selectedPatient.ChieuCaoMacDinh} m`
                        : 'Chưa cập nhật'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] px-3.5 py-2.5">
                    <div className="text-xs text-[#78716C]">Cân nặng gần nhất</div>
                    <div className="tabular-nums mt-0.5 font-semibold text-[#1C2421]">
                      {selectedPatient.CanNangGanNhat
                        ? `${selectedPatient.CanNangGanNhat} kg`
                        : 'Chưa cập nhật'}
                    </div>
                  </div>
                  <div className="col-span-2 rounded-lg bg-[#FAF9F6] px-3.5 py-2.5 sm:col-span-1">
                    <div className="text-xs text-[#78716C]">Cập nhật cuối</div>
                    <div className="tabular-nums mt-0.5 font-semibold text-[#1C2421]">
                      {formatDateVN(selectedPatient.CapNhatCuoi || selectedPatient.NgayTao)}
                    </div>
                  </div>
                </div>

                {selectedPatient.PhauThuatNhapVien ? (
                  <p className="mt-3 text-sm text-[#44403C]">
                    <span className="font-medium text-[#1C2421]">Phẫu thuật / nhập viện trước đây:</span>{' '}
                    {selectedPatient.PhauThuatNhapVien}
                  </p>
                ) : null}

                {/* Primary AppSheet Action Button */}
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onCreateRecordForPatient(selectedPatient)}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F6B5D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247] sm:w-auto"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    Tạo phiếu chăm sóc mới cho người này
                  </button>
                  <p className="mt-1.5 text-xs text-[#78716C]">
                    Tự động điền sẵn họ tên, năm sinh, chiều cao, tiền sử bệnh và thông tin dị ứng.
                  </p>
                </div>
              </div>

              {/* REF_ROWS: Related Records */}
              <div className="p-5 sm:p-6">
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="text-base font-semibold text-[#1C2421]">
                    Lịch sử các lần chăm sóc ({patientRecords.length})
                  </h3>
                </div>

                {patientRecords.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#D6D1C7] px-5 py-8 text-center text-sm text-[#78716C]">
                    Chưa có phiếu chăm sóc nào cho người này.
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFECE5] rounded-xl border border-[#EDEAE2]">
                    {patientRecords.map((r) => (
                      <div
                        key={r.MaPhieu}
                        className="flex flex-col gap-2 px-4 py-3.5 hover:bg-[#FAF9F6] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <button
                          type="button"
                          onClick={() => onViewRecord(r)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="tabular-nums font-semibold text-[#1C2421]">
                              {formatDateVN(r.NgayChamSoc)}
                            </span>
                            <span className="font-mono text-xs text-[#78716C]">{r.MaPhieu}</span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#57534E]">
                            <span>
                              BMI: <strong className="tabular-nums">{r.BMI || '—'}</strong>{' '}
                              {r.PhanLoaiBMI ? `(${r.PhanLoaiBMI})` : ''}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>HA: {r.HuyetAp || '—'}</span>
                            <span aria-hidden="true">·</span>
                            <span>SpO2: {r.SpO2 ? `${r.SpO2}%` : '—'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{r.NhanVienChamSoc || '—'}</span>
                          </div>
                          {r.TrieuChungChinh ? (
                            <p className="mt-1 line-clamp-2 text-xs text-[#44403C]">
                              {r.TrieuChungChinh}
                            </p>
                          ) : null}
                        </button>
                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => onOpenPrint(r)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E1D8] bg-white px-2.5 py-1 text-xs font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
                          >
                            <Printer className="h-3.5 w-3.5 text-[#0F6B5D]" />
                            In A4
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewRecord(r)}
                            className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs font-medium text-[#0F6B5D] hover:bg-[#E6F2F0]"
                          >
                            Xem
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Patient Add/Edit Modal */}
      {editingPatient ? (
        <PatientFormModal
          initial={editingPatient}
          isNew={isNewPatientModal}
          onSave={handleModalSave}
          onClose={() => setEditingPatient(null)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa hồ sơ người được chăm sóc?"
        message={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa hồ sơ "${deleteTarget.HoTen}" (${deleteTarget.MaBN})? Các phiếu chăm sóc lịch sử vẫn được giữ nguyên để đối chiếu.`
            : ''
        }
        confirmLabel="Xóa hồ sơ"
        onConfirm={() => {
          if (deleteTarget) {
            onDeletePatient(deleteTarget.MaBN);
            if (selectedPatientId === deleteTarget.MaBN) {
              onSelectPatient(null);
            }
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

interface PatientFormModalProps {
  initial: BenhNhan;
  isNew: boolean;
  onSave: (patient: BenhNhan) => void;
  onClose: () => void;
}

function PatientFormModal({ initial, isNew, onSave, onClose }: PatientFormModalProps) {
  const [form, setForm] = useState<BenhNhan>(initial);
  const [error, setError] = useState('');

  const selectedConditions = parseBenhLyList(form.BenhLyTienSu);
  const hasOtherCondition = selectedConditions.includes('Khác');

  const toggleCondition = (item: string) => {
    const set = new Set(selectedConditions);
    if (set.has(item)) set.delete(item);
    else set.add(item);
    const nextList = Array.from(set);
    setForm((prev) => ({
      ...prev,
      BenhLyTienSu: joinBenhLyList(nextList),
      BenhLyKhac: nextList.includes('Khác') ? prev.BenhLyKhac : '',
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.HoTen.trim()) {
      setError('Vui lòng nhập Họ và tên.');
      return;
    }
    const normalizedH = normalizeHeightMeters(form.ChieuCaoMacDinh);
    onSave({
      ...form,
      HoTen: form.HoTen.trim(),
      DienThoai: form.DienThoai.trim(),
      ChieuCaoMacDinh: normalizedH !== null ? normalizedH.toFixed(2) : '',
      CanNangGanNhat: form.CanNangGanNhat.trim(),
      BenhLyKhac: hasOtherCondition ? form.BenhLyKhac.trim() : '',
      DiUngChiTiet: form.DiUngTrangThai === 'Có' ? form.DiUngChiTiet.trim() : '',
      CapNhatCuoi: getTodayISO(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#E5E1D8] bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EDEAE2] px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#1C2421]">
              {isNew ? 'Thêm hồ sơ người được chăm sóc' : 'Cập nhật hồ sơ người bệnh'}
            </h2>
            <p className="font-mono text-xs text-[#78716C]">Mã BN: {form.MaBN}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3F1EC]"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {error ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-sm font-medium text-[#B91C1C]">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                Họ và tên <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                value={form.HoTen}
                onChange={(e) => {
                  setError('');
                  setForm({ ...form, HoTen: e.target.value });
                }}
                placeholder="Ví dụ: Nguyễn Thị A"
                className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">Giới tính</label>
              <div className="grid grid-cols-2 gap-2">
                {(['Nam', 'Nữ'] as GioiTinh[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setForm({ ...form, GioiTinh: g })}
                    className={`min-h-[46px] rounded-lg border text-base font-medium transition-colors ${
                      form.GioiTinh === g
                        ? 'border-[#0F6B5D] bg-[#E6F2F0] text-[#0B5247]'
                        : 'border-[#E5E1D8] bg-white text-[#57534E] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">Năm sinh</label>
              <input
                type="text"
                inputMode="numeric"
                value={form.NamSinh}
                onChange={(e) => setForm({ ...form, NamSinh: e.target.value })}
                placeholder="Ví dụ: 1965"
                className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                Số điện thoại
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={form.DienThoai}
                onChange={(e) => setForm({ ...form, DienThoai: e.target.value })}
                placeholder="Ví dụ: 0908 123 456"
                className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Chiều cao (m)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.ChieuCaoMacDinh}
                  onChange={(e) => setForm({ ...form, ChieuCaoMacDinh: e.target.value })}
                  placeholder="1.60"
                  className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Cân nặng (kg)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.CanNangGanNhat}
                  onChange={(e) => setForm({ ...form, CanNangGanNhat: e.target.value })}
                  placeholder="55"
                  className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#EDEAE2] pt-4">
            <label className="mb-2 block text-sm font-medium text-[#1C2421]">
              Bệnh lý tiền sử đã mắc
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {BENH_LY_OPTIONS.map((opt) => {
                const checked = selectedConditions.includes(opt);
                return (
                  <label
                    key={opt}
                    className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-3.5 text-sm transition-colors ${
                      checked
                        ? 'border-[#0F6B5D] bg-[#E6F2F0]/60 font-medium text-[#0B5247]'
                        : 'border-[#E5E1D8] bg-white text-[#44403C]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCondition(opt)}
                      className="h-5 w-5 accent-[#0F6B5D]"
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
            {hasOtherCondition ? (
              <input
                type="text"
                value={form.BenhLyKhac}
                onChange={(e) => setForm({ ...form, BenhLyKhac: e.target.value })}
                placeholder="Ghi rõ bệnh lý khác..."
                className="mt-2.5 min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
            ) : null}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
              Phẫu thuật / nhập viện trước đây
            </label>
            <textarea
              rows={2}
              value={form.PhauThuatNhapVien}
              onChange={(e) => setForm({ ...form, PhauThuatNhapVien: e.target.value })}
              placeholder="Ghi chú nếu có..."
              className="w-full rounded-lg border border-[#E5E1D8] px-3.5 py-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">Dị ứng</label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['Chưa ghi nhận', 'Có'] as DiUngTrangThai[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      DiUngTrangThai: st,
                      DiUngChiTiet: st === 'Có' ? form.DiUngChiTiet : '',
                    })
                  }
                  className={`min-h-[46px] rounded-lg border text-sm font-medium transition-colors ${
                    form.DiUngTrangThai === st
                      ? st === 'Có'
                        ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
                        : 'border-[#0F6B5D] bg-[#E6F2F0] text-[#0B5247]'
                      : 'border-[#E5E1D8] bg-white text-[#57534E]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            {form.DiUngTrangThai === 'Có' ? (
              <input
                type="text"
                value={form.DiUngChiTiet}
                onChange={(e) => setForm({ ...form, DiUngChiTiet: e.target.value })}
                placeholder="Ghi rõ tác nhân / biểu hiện dị ứng..."
                className="mt-2.5 min-h-[46px] w-full rounded-lg border border-[#FCA5A5] bg-[#FFFBFB] px-3.5 text-base focus:border-[#B91C1C] focus:outline-none"
              />
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-[#EDEAE2] bg-[#FAF9F6] px-4 py-3 pb-safe sm:justify-end sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] flex-1 rounded-xl border border-[#E5E1D8] bg-white px-4 text-base font-medium text-[#1C2421] hover:bg-[#F3F1EC] sm:flex-none"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="min-h-[48px] flex-[1.5] rounded-xl bg-[#0F6B5D] px-5 text-base font-semibold text-white hover:bg-[#0B5247] sm:flex-none"
          >
            Lưu hồ sơ
          </button>
        </div>
      </form>
    </div>
  );
}
