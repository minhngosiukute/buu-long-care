import { useMemo, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Search, UserPlus, X } from 'lucide-react';
import {
  BENH_LY_OPTIONS,
  type BenhNhan,
  type DiUngTrangThai,
  type GioiTinh,
  type NhanVien,
  type PhieuChamSoc,
} from '../types/care';
import {
  calculateAge,
  calculateBMI,
  generateMaBN,
  generateMaPhieu,
  getRecordWarnings,
  getTodayISO,
  joinBenhLyList,
  parseBenhLyList,
  removeVietnameseTones,
} from '../utils/health';

const SLEEP_CHIPS = ['Tốt', 'Bình thường', 'Kém/Khó ngủ', 'Hay tỉnh giấc'];
const EAT_CHIPS = ['Tốt', 'Bình thường', 'Kém/Chán ăn', 'Ăn kiêng'];
const DIGEST_CHIPS = ['Tốt', 'Bình thường', 'Đầy bụng', 'Táo bón', 'Tiêu lỏng'];
const EXERCISE_CHIPS = ['Bình thường', 'Tập đều', 'Thỉnh thoảng', 'Ít vận động', 'Đi bộ mỗi ngày'];
const THERAPY_SNIPPETS = [
  'Xoa bóp giải cơ cổ vai gáy',
  'Bấm huyệt thông kinh lạc',
  'Châm cứu điều hòa khí huyết',
  'Cứu ngải ấm huyệt đạo',
  'Xông thảo dược Nam Y',
  'Chườm nóng thảo dược',
  'Hướng dẫn thở dưỡng sinh',
  'Tư vấn dinh dưỡng & sinh hoạt',
];
const STAFF_OTHER_VALUE = '__OTHER__';

interface CareRecordFormModalProps {
  patients: BenhNhan[];
  records: PhieuChamSoc[];
  staff: NhanVien[];
  editingRecord: PhieuChamSoc | null;
  preselectedPatient: BenhNhan | null;
  currentUserName?: string;
  onSave: (record: PhieuChamSoc, newOrUpdatedPatient: BenhNhan, isNewRecord: boolean) => void;
  onClose: () => void;
}

export function CareRecordFormModal({
  patients,
  records,
  staff,
  editingRecord,
  preselectedPatient,
  currentUserName,
  onSave,
  onClose,
}: CareRecordFormModalProps) {
  const isNewRecord = !editingRecord;
  const todayISO = getTodayISO();
  const defaultNewStaffName =
    (currentUserName || '').trim() ||
    staff.find((s) => s.TrangThai === 'Đang hoạt động')?.HoTenNV ||
    '';

  const buildInitialForm = (): PhieuChamSoc => {
    if (editingRecord) {
      return { ...editingRecord };
    }
    if (preselectedPatient) {
      // Auto-fill from patient profile + their most recent record if any
      const latest = records
        .filter((r) => r.MaBN === preselectedPatient.MaBN)
        .sort((a, b) => b.NgayChamSoc.localeCompare(a.NgayChamSoc))[0];
      const h = preselectedPatient.ChieuCaoMacDinh || latest?.ChieuCao || '';
      const w = latest?.CanNang || preselectedPatient.CanNangGanNhat || '';
      const bmiRes = calculateBMI(h, w);

      return {
        MaPhieu: generateMaPhieu(records, todayISO),
        MaBN: preselectedPatient.MaBN,
        NgayChamSoc: todayISO,
        HoTen: preselectedPatient.HoTen,
        GioiTinh: preselectedPatient.GioiTinh,
        NamSinh: preselectedPatient.NamSinh,
        DienThoai: preselectedPatient.DienThoai,
        ChieuCao: bmiRes.heightMeters ? bmiRes.heightMeters.toFixed(2) : h,
        CanNang: w,
        BMI: bmiRes.bmi,
        PhanLoaiBMI: bmiRes.phanLoai,
        HuyetAp: '',
        NhietDo: '',
        SpO2: '',
        GiacNgu: 'Bình thường',
        AnUong: 'Bình thường',
        TieuHoa: 'Bình thường',
        TheDucTheThao: 'Bình thường',
        BenhLyDaMac: preselectedPatient.BenhLyTienSu || latest?.BenhLyDaMac || '',
        BenhLyKhac: preselectedPatient.BenhLyKhac || latest?.BenhLyKhac || '',
        PhauThuatNhapVien:
          preselectedPatient.PhauThuatNhapVien || latest?.PhauThuatNhapVien || '',
        DiUngTrangThai: preselectedPatient.DiUngTrangThai || latest?.DiUngTrangThai || 'Chưa ghi nhận',
        DiUngChiTiet: preselectedPatient.DiUngChiTiet || latest?.DiUngChiTiet || '',
        TrieuChungChinh: '',
        ThoiDiemKhoiPhat: '',
        DienTien: '',
        TrieuChungKemTheo: '',
        PhacDoChamSoc: '',
        DanDoTheoDoi: '',
        NhanVienChamSoc: defaultNewStaffName,
        CreatedAt: new Date().toISOString(),
        UpdatedAt: new Date().toISOString(),
      };
    }

    return {
      MaPhieu: generateMaPhieu(records, todayISO),
      MaBN: '',
      NgayChamSoc: todayISO,
      HoTen: '',
      GioiTinh: 'Nữ',
      NamSinh: '',
      DienThoai: '',
      ChieuCao: '',
      CanNang: '',
      BMI: '',
      PhanLoaiBMI: '',
      HuyetAp: '',
      NhietDo: '',
      SpO2: '',
      GiacNgu: 'Bình thường',
      AnUong: 'Bình thường',
      TieuHoa: 'Bình thường',
      TheDucTheThao: 'Bình thường',
      BenhLyDaMac: '',
      BenhLyKhac: '',
      PhauThuatNhapVien: '',
      DiUngTrangThai: 'Chưa ghi nhận',
      DiUngChiTiet: '',
      TrieuChungChinh: '',
      ThoiDiemKhoiPhat: '',
      DienTien: '',
      TrieuChungKemTheo: '',
      PhacDoChamSoc: '',
      DanDoTheoDoi: '',
      NhanVienChamSoc: defaultNewStaffName,
      CreatedAt: new Date().toISOString(),
      UpdatedAt: new Date().toISOString(),
    };
  };

  const activeStaff = useMemo(
    () => staff.filter((s) => s.TrangThai === 'Đang hoạt động'),
    [staff]
  );

  const [form, setForm] = useState<PhieuChamSoc>(buildInitialForm);
  const [isCustomStaff, setIsCustomStaff] = useState<boolean>(() => {
    const initialName = (editingRecord?.NhanVienChamSoc || defaultNewStaffName || '').trim();
    if (!initialName) return false;
    return !staff.some((s) => s.TrangThai === 'Đang hoạt động' && s.HoTenNV === initialName);
  });
  const [patientQuery, setPatientQuery] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [isNewInlinePatient, setIsNewInlinePatient] = useState(
    !editingRecord && !preselectedPatient
  );
  const [error, setError] = useState('');

  const bmiCalc = useMemo(
    () => calculateBMI(form.ChieuCao, form.CanNang),
    [form.ChieuCao, form.CanNang]
  );

  const age = useMemo(() => calculateAge(form.NamSinh), [form.NamSinh]);

  const liveWarnings = useMemo(
    () =>
      getRecordWarnings({
        ...form,
        BMI: bmiCalc.bmi,
        PhanLoaiBMI: bmiCalc.phanLoai,
      }),
    [form, bmiCalc]
  );

  const spo2Warning = liveWarnings.find((w) => w.field === 'SpO2');
  const tempWarning = liveWarnings.find((w) => w.field === 'NhietDo');
  const bpWarning = liveWarnings.find((w) => w.field === 'HuyetAp');

  const matchingPatients = useMemo(() => {
    const q = removeVietnameseTones(patientQuery.trim());
    if (!q) return patients.slice(0, 8);
    return patients
      .filter((p) =>
        removeVietnameseTones(`${p.MaBN} ${p.HoTen} ${p.DienThoai}`).includes(q)
      )
      .slice(0, 8);
  }, [patients, patientQuery]);

  const selectedConditions = parseBenhLyList(form.BenhLyDaMac);
  const hasOtherCondition = selectedConditions.includes('Khác');

  const selectExistingPatient = (p: BenhNhan) => {
    const latest = records
      .filter((r) => r.MaBN === p.MaBN)
      .sort((a, b) => b.NgayChamSoc.localeCompare(a.NgayChamSoc))[0];
    const h = p.ChieuCaoMacDinh || latest?.ChieuCao || '';
    const w = latest?.CanNang || p.CanNangGanNhat || '';
    const calc = calculateBMI(h, w);

    setForm((prev) => ({
      ...prev,
      MaBN: p.MaBN,
      HoTen: p.HoTen,
      GioiTinh: p.GioiTinh,
      NamSinh: p.NamSinh,
      DienThoai: p.DienThoai,
      ChieuCao: calc.heightMeters ? calc.heightMeters.toFixed(2) : h,
      CanNang: w,
      BMI: calc.bmi,
      PhanLoaiBMI: calc.phanLoai,
      BenhLyDaMac: p.BenhLyTienSu || latest?.BenhLyDaMac || '',
      BenhLyKhac: p.BenhLyKhac || latest?.BenhLyKhac || '',
      PhauThuatNhapVien: p.PhauThuatNhapVien || latest?.PhauThuatNhapVien || '',
      DiUngTrangThai: p.DiUngTrangThai || 'Chưa ghi nhận',
      DiUngChiTiet: p.DiUngChiTiet || '',
    }));
    setIsNewInlinePatient(false);
    setPatientQuery('');
    setShowPatientDropdown(false);
    setError('');
  };

  const switchToNewPatient = () => {
    setForm((prev) => ({
      ...prev,
      MaBN: '',
      HoTen: patientQuery.trim() || prev.HoTen,
    }));
    setIsNewInlinePatient(true);
    setShowPatientDropdown(false);
  };

  const toggleCondition = (item: string) => {
    const set = new Set(selectedConditions);
    if (set.has(item)) set.delete(item);
    else set.add(item);
    const nextList = Array.from(set);
    setForm((prev) => ({
      ...prev,
      BenhLyDaMac: joinBenhLyList(nextList),
      BenhLyKhac: nextList.includes('Khác') ? prev.BenhLyKhac : '',
    }));
  };

  const appendChipValue = (
    field: 'GiacNgu' | 'AnUong' | 'TieuHoa' | 'TheDucTheThao',
    value: string
  ) => {
    setForm((prev) => {
      const current = prev[field].trim();
      if (current === value) return prev;
      return { ...prev, [field]: value };
    });
  };

  const appendTherapySnippet = (snippet: string) => {
    setForm((prev) => {
      const cur = prev.PhacDoChamSoc.trim();
      if (!cur) return { ...prev, PhacDoChamSoc: `${snippet}.` };
      if (cur.includes(snippet)) return prev;
      const sep = cur.endsWith('.') || cur.endsWith('\n') ? ' ' : '. ';
      return { ...prev, PhacDoChamSoc: `${cur}${sep}${snippet}.` };
    });
  };

  const handleHeightBlur = () => {
    if (bmiCalc.heightMeters !== null) {
      setForm((prev) => ({ ...prev, ChieuCao: bmiCalc.heightMeters!.toFixed(2) }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.HoTen.trim()) {
      setError('Vui lòng nhập Họ và tên người được chăm sóc.');
      return;
    }

    const nowISO = new Date().toISOString();
    const maBN = form.MaBN.trim() || generateMaBN(patients);
    const normalizedH =
      bmiCalc.heightMeters !== null ? bmiCalc.heightMeters.toFixed(2) : form.ChieuCao.trim();

    const finalRecord: PhieuChamSoc = {
      ...form,
      MaPhieu:
        isNewRecord && !editingRecord
          ? generateMaPhieu(records, form.NgayChamSoc || todayISO)
          : form.MaPhieu,
      MaBN: maBN,
      NgayChamSoc: form.NgayChamSoc || todayISO,
      HoTen: form.HoTen.trim(),
      DienThoai: form.DienThoai.trim(),
      ChieuCao: normalizedH,
      CanNang: form.CanNang.trim(),
      BMI: bmiCalc.bmi,
      PhanLoaiBMI: bmiCalc.phanLoai,
      BenhLyKhac: hasOtherCondition ? form.BenhLyKhac.trim() : '',
      DiUngChiTiet: form.DiUngTrangThai === 'Có' ? form.DiUngChiTiet.trim() : '',
      NhanVienChamSoc: form.NhanVienChamSoc.trim(),
      CreatedAt: isNewRecord ? nowISO : form.CreatedAt,
      UpdatedAt: nowISO,
    };

    const existingPatient = patients.find((p) => p.MaBN === maBN);
    const patientPayload: BenhNhan = {
      MaBN: maBN,
      HoTen: finalRecord.HoTen,
      GioiTinh: finalRecord.GioiTinh,
      NamSinh: finalRecord.NamSinh,
      DienThoai: finalRecord.DienThoai,
      ChieuCaoMacDinh: finalRecord.ChieuCao || existingPatient?.ChieuCaoMacDinh || '',
      CanNangGanNhat: finalRecord.CanNang || existingPatient?.CanNangGanNhat || '',
      BenhLyTienSu: finalRecord.BenhLyDaMac,
      BenhLyKhac: finalRecord.BenhLyKhac,
      PhauThuatNhapVien: finalRecord.PhauThuatNhapVien,
      DiUngTrangThai: finalRecord.DiUngTrangThai,
      DiUngChiTiet: finalRecord.DiUngChiTiet,
      NgayTao: existingPatient?.NgayTao || todayISO,
      CapNhatCuoi: todayISO,
    };

    onSave(finalRecord, patientPayload, isNewRecord);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] md:items-center md:p-4">
      <form
        onSubmit={handleSubmit}
        className="flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-[#F8F7F4] shadow-2xl md:h-[92vh] md:rounded-2xl md:border md:border-[#E5E1D8]"
      >
        {/* Sticky Form Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#E5E1D8] bg-white px-4 py-3 md:px-5 md:py-4">
          <div className="min-w-0 pr-2">
            <h2 className="truncate text-base font-bold text-[#1C2421] md:text-xl">
              {isNewRecord ? 'Tạo phiếu chăm sóc sức khỏe' : 'Chỉnh sửa phiếu chăm sóc'}
            </h2>
            <p className="mt-0.5 truncate font-mono text-xs text-[#78716C]">
              {form.MaPhieu}
              {form.MaBN ? ` · ${form.MaBN}` : ' · Sẽ cấp mã BN mới'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F3F1EC]"
            aria-label="Đóng form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable 6-section form body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {error ? (
            <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]">
              {error}
            </div>
          ) : null}

          {/* Ngày chăm sóc + Chọn người cũ / thêm mới */}
          <div className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1.5 block text-sm font-semibold text-[#1C2421]">
                  Ngày chăm sóc
                </label>
                <input
                  type="date"
                  value={form.NgayChamSoc}
                  onChange={(e) => setForm({ ...form, NgayChamSoc: e.target.value })}
                  className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              {isNewRecord ? (
                <div className="relative md:col-span-8">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-sm font-semibold text-[#1C2421]">
                      Chọn người đã có hồ sơ hoặc nhập mới
                    </label>
                    <button
                      type="button"
                      onClick={switchToNewPatient}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#0F6B5D] hover:bg-[#E6F2F0]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Người mới
                    </button>
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                    <input
                      type="text"
                      value={patientQuery}
                      onFocus={() => setShowPatientDropdown(true)}
                      onChange={(e) => {
                        setPatientQuery(e.target.value);
                        setShowPatientDropdown(true);
                      }}
                      placeholder="Gõ tên, SĐT hoặc mã BN để tự điền..."
                      className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] pr-4 pl-10 text-base focus:border-[#0F6B5D] focus:bg-white focus:outline-none"
                    />
                  </div>
                  {showPatientDropdown ? (
                    <div className="absolute right-0 left-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#E5E1D8] bg-white shadow-lg">
                      <div className="flex items-center justify-between border-b border-[#EFECE5] px-3.5 py-2 text-xs text-[#78716C]">
                        <span>Hồ sơ sẵn có ({matchingPatients.length})</span>
                        <button
                          type="button"
                          onClick={() => setShowPatientDropdown(false)}
                          className="font-medium text-[#0F6B5D]"
                        >
                          Đóng
                        </button>
                      </div>
                      {matchingPatients.map((p) => (
                        <button
                          key={p.MaBN}
                          type="button"
                          onClick={() => selectExistingPatient(p)}
                          className="flex w-full items-center justify-between border-b border-[#F3F1EC] px-3.5 py-2.5 text-left text-sm last:border-0 hover:bg-[#E6F2F0]/50"
                        >
                          <div>
                            <div className="font-semibold text-[#1C2421]">{p.HoTen}</div>
                            <div className="text-xs text-[#57534E]">
                              {p.MaBN} · {p.GioiTinh}
                              {p.NamSinh ? ` · ${p.NamSinh}` : ''}
                              {p.DienThoai ? ` · ${p.DienThoai}` : ''}
                            </div>
                          </div>
                          {p.DiUngTrangThai === 'Có' ? (
                            <span className="text-xs font-medium text-[#B91C1C]">Có dị ứng</span>
                          ) : null}
                        </button>
                      ))}
                      {matchingPatients.length === 0 ? (
                        <button
                          type="button"
                          onClick={switchToNewPatient}
                          className="flex w-full items-center gap-2 px-3.5 py-3 text-left text-sm font-medium text-[#0F6B5D] hover:bg-[#E6F2F0]/50"
                        >
                          <UserPlus className="h-4 w-4" />
                          Thêm người mới "{patientQuery}"
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {!isNewInlinePatient && form.MaBN ? (
                    <p className="mt-1.5 text-xs font-medium text-[#0F6B5D]">
                      Đã liên kết hồ sơ {form.MaBN} — tự động điền tiền sử & dị ứng.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* MỤC 1: Thông tin hành chính & chỉ số nhân trắc BMI */}
          <section className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <h3 className="mb-4 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              1. Thông tin hành chính & Chỉ số BMI
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="md:col-span-2">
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
                  placeholder="Nhập họ và tên đầy đủ"
                  className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Giới tính
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['Nam', 'Nữ'] as GioiTinh[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setForm({ ...form, GioiTinh: g })}
                      className={`min-h-[46px] rounded-lg border text-base font-semibold transition-colors ${
                        form.GioiTinh === g
                          ? 'border-[#0F6B5D] bg-[#E6F2F0] text-[#0B5247]'
                          : 'border-[#E5E1D8] bg-white text-[#57534E]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Năm sinh {age !== null ? <span className="text-[#0F6B5D]">({age} tuổi)</span> : null}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.NamSinh}
                  onChange={(e) => setForm({ ...form, NamSinh: e.target.value })}
                  placeholder="Ví dụ: 1962"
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
                  placeholder="0908 xxx xxx"
                  className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Chiều cao (m)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.ChieuCao}
                  onChange={(e) => setForm({ ...form, ChieuCao: e.target.value })}
                  onBlur={handleHeightBlur}
                  placeholder="1.60 (hoặc 160)"
                  className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
                {bmiCalc.autoConvertedFromCm && bmiCalc.heightMeters !== null ? (
                  <p className="mt-1 text-xs text-[#0F6B5D]">
                    Tự hiểu là {bmiCalc.heightMeters.toFixed(2)} m
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Cân nặng (kg)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.CanNang}
                  onChange={(e) => setForm({ ...form, CanNang: e.target.value })}
                  placeholder="Ví dụ: 58"
                  className="tabular-nums min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              {/* Ô nền màu vàng nổi bật tự động phân loại BMI đúng quy tắc HRS_1.xlsx */}
              <div className="bmi-yellow-box flex flex-col justify-center rounded-xl border-2 border-[#EAB308] bg-[#FEF08A] px-4 py-3">
                <div className="text-xs font-semibold tracking-wide text-[#713F12]">
                  Chỉ số BMI (tự tính)
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2">
                  <span className="tabular-nums text-2xl font-bold text-[#1C2421]">
                    {bmiCalc.bmi || '—'}
                  </span>
                  <span className="text-sm font-bold text-[#713F12]">
                    {bmiCalc.phanLoai || 'Chưa đủ'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* MỤC 2: Tình trạng sức khỏe & sinh hoạt thường ngày */}
          <section className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <h3 className="mb-4 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              2. Tình trạng sức khỏe & Sinh hoạt thường ngày
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Huyết áp (mm/Hg)
                </label>
                <input
                  type="text"
                  value={form.HuyetAp}
                  onChange={(e) => setForm({ ...form, HuyetAp: e.target.value })}
                  placeholder="Ví dụ: 120/80"
                  className={`tabular-nums min-h-[46px] w-full rounded-lg border px-3.5 text-base focus:outline-none ${
                    bpWarning
                      ? bpWarning.level === 'danger'
                        ? 'border-[#B91C1C] bg-[#FEF2F2]'
                        : 'border-[#D97706] bg-[#FFFBEB]'
                      : 'border-[#E5E1D8] focus:border-[#0F6B5D]'
                  }`}
                />
                {bpWarning ? (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#B91C1C]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {bpWarning.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Nhiệt độ (°C)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.NhietDo}
                  onChange={(e) => setForm({ ...form, NhietDo: e.target.value })}
                  placeholder="Ví dụ: 36.6"
                  className={`tabular-nums min-h-[46px] w-full rounded-lg border px-3.5 text-base focus:outline-none ${
                    tempWarning
                      ? tempWarning.level === 'danger'
                        ? 'border-[#B91C1C] bg-[#FEF2F2]'
                        : 'border-[#D97706] bg-[#FFFBEB]'
                      : 'border-[#E5E1D8] focus:border-[#0F6B5D]'
                  }`}
                />
                {tempWarning ? (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#B45309]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {tempWarning.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  SpO2 (%)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.SpO2}
                  onChange={(e) => setForm({ ...form, SpO2: e.target.value })}
                  placeholder="Ví dụ: 98"
                  className={`tabular-nums min-h-[46px] w-full rounded-lg border px-3.5 text-base focus:outline-none ${
                    spo2Warning
                      ? 'border-[#B91C1C] bg-[#FEF2F2]'
                      : 'border-[#E5E1D8] focus:border-[#0F6B5D]'
                  }`}
                />
                {spo2Warning ? (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {spo2Warning.message} — Cần theo dõi sát!
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <LifestyleField
                label="Giấc ngủ"
                value={form.GiacNgu}
                chips={SLEEP_CHIPS}
                placeholder="Chọn nhanh hoặc nhập ghi chú giấc ngủ..."
                onChange={(v) => setForm({ ...form, GiacNgu: v })}
                onChipClick={(v) => appendChipValue('GiacNgu', v)}
              />
              <LifestyleField
                label="Ăn uống"
                value={form.AnUong}
                chips={EAT_CHIPS}
                placeholder="Chọn nhanh hoặc nhập tình trạng ăn uống..."
                onChange={(v) => setForm({ ...form, AnUong: v })}
                onChipClick={(v) => appendChipValue('AnUong', v)}
              />
              <LifestyleField
                label="Tiêu hóa"
                value={form.TieuHoa}
                chips={DIGEST_CHIPS}
                placeholder="Chọn nhanh hoặc nhập tình trạng tiêu hóa..."
                onChange={(v) => setForm({ ...form, TieuHoa: v })}
                onChipClick={(v) => appendChipValue('TieuHoa', v)}
              />
              <LifestyleField
                label="Thể dục, thể thao"
                value={form.TheDucTheThao}
                chips={EXERCISE_CHIPS}
                placeholder="Chọn nhanh hoặc nhập thói quen vận động..."
                onChange={(v) => setForm({ ...form, TheDucTheThao: v })}
                onChipClick={(v) => appendChipValue('TheDucTheThao', v)}
              />
            </div>
          </section>

          {/* MỤC 3: Tiền sử & an toàn */}
          <section className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <h3 className="mb-4 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              3. Tiền sử bệnh & Thông tin an toàn
            </h3>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#1C2421]">
                Bệnh lý đã mắc (có thể chọn nhiều)
              </label>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-5">
                {BENH_LY_OPTIONS.map((opt) => {
                  const checked = selectedConditions.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-3.5 text-sm transition-colors ${
                        checked
                          ? 'border-[#0F6B5D] bg-[#E6F2F0]/70 font-medium text-[#0B5247]'
                          : 'border-[#E5E1D8] bg-white text-[#44403C]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCondition(opt)}
                        className="h-5 w-5 shrink-0 accent-[#0F6B5D]"
                      />
                      <span className="leading-tight">{opt}</span>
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

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                Phẫu thuật / nhập viện trước đây
              </label>
              <input
                type="text"
                value={form.PhauThuatNhapVien}
                onChange={(e) => setForm({ ...form, PhauThuatNhapVien: e.target.value })}
                placeholder="Ghi rõ năm và lý do nếu có..."
                className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-[#1C2421]">
                Dị ứng thuốc / thức ăn / khác
              </label>
              <div className="grid grid-cols-2 gap-3 md:max-w-sm">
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
                    className={`min-h-[46px] rounded-lg border text-sm font-semibold transition-colors ${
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
          </section>

          {/* MỤC 4: Triệu chứng */}
          <section className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <h3 className="mb-4 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              4. Triệu chứng hiện tại
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Triệu chứng chính
                </label>
                <textarea
                  rows={2}
                  value={form.TrieuChungChinh}
                  onChange={(e) => setForm({ ...form, TrieuChungChinh: e.target.value })}
                  placeholder="Mô tả than phiền chính của người được chăm sóc..."
                  className="w-full rounded-lg border border-[#E5E1D8] px-3.5 py-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Thời điểm khởi phát
                </label>
                <input
                  type="text"
                  value={form.ThoiDiemKhoiPhat}
                  onChange={(e) => setForm({ ...form, ThoiDiemKhoiPhat: e.target.value })}
                  placeholder="Ví dụ: 3 ngày trước, sáng nay..."
                  className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Diễn tiến
                </label>
                <input
                  type="text"
                  value={form.DienTien}
                  onChange={(e) => setForm({ ...form, DienTien: e.target.value })}
                  placeholder="Tăng dần, giảm sau nghỉ ngơi, tái phát..."
                  className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Triệu chứng kèm theo, yếu tố liên quan, điều trị trước đó
                </label>
                <textarea
                  rows={2}
                  value={form.TrieuChungKemTheo}
                  onChange={(e) => setForm({ ...form, TrieuChungKemTheo: e.target.value })}
                  placeholder="Ghi chú thuốc đang dùng hoặc can thiệp trước đó..."
                  className="w-full rounded-lg border border-[#E5E1D8] px-3.5 py-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* MỤC 5: Phác đồ chăm sóc */}
          <section className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <h3 className="mb-3 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              5. Phác đồ chăm sóc
            </h3>
            <p className="mb-2.5 text-xs text-[#78716C]">
              Bấm chọn nhanh phương pháp chăm sóc Nam Y để chèn vào phác đồ:
            </p>
            <div className="mb-3 flex flex-wrap gap-2">
              {THERAPY_SNIPPETS.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => appendTherapySnippet(snippet)}
                  className="min-h-[44px] rounded-lg border border-[#D8E5E2] bg-[#F2FAF8] px-3.5 py-2 text-sm font-medium text-[#0B5247] transition-colors hover:bg-[#E0F0EC] active:bg-[#CCE6E0]"
                >
                  + {snippet}
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              value={form.PhacDoChamSoc}
              onChange={(e) => setForm({ ...form, PhacDoChamSoc: e.target.value })}
              placeholder="Ghi chi tiết phác đồ chăm sóc, huyệt đạo tác động, thời gian thực hiện..."
              className="w-full rounded-lg border border-[#E5E1D8] px-3.5 py-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
            />
          </section>

          {/* MỤC 6: Dặn dò & nhân viên chăm sóc */}
          <section className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
            <h3 className="mb-4 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              6. Dặn dò - Theo dõi & Nhân viên chăm sóc
            </h3>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1C2421]">
                  Dặn dò - Theo dõi
                </label>
                <textarea
                  rows={3}
                  value={form.DanDoTheoDoi}
                  onChange={(e) => setForm({ ...form, DanDoTheoDoi: e.target.value })}
                  placeholder="Hướng dẫn ăn uống, nghỉ ngơi, lịch hẹn tái chăm sóc..."
                  className="w-full rounded-lg border border-[#E5E1D8] px-3.5 py-2.5 text-base focus:border-[#0F6B5D] focus:outline-none"
                />
              </div>

              <div className="md:max-w-md">
                <label
                  htmlFor="care-staff-select"
                  className="mb-1.5 block text-sm font-medium text-[#1C2421]"
                >
                  Nhân viên chăm sóc
                </label>
                <div className="relative">
                  <select
                    id="care-staff-select"
                    value={
                      isCustomStaff
                        ? STAFF_OTHER_VALUE
                        : activeStaff.some((s) => s.HoTenNV === form.NhanVienChamSoc)
                        ? form.NhanVienChamSoc
                        : ''
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === STAFF_OTHER_VALUE) {
                        setIsCustomStaff(true);
                        setForm((prev) => ({
                          ...prev,
                          NhanVienChamSoc: activeStaff.some((s) => s.HoTenNV === prev.NhanVienChamSoc)
                            ? ''
                            : prev.NhanVienChamSoc,
                        }));
                      } else {
                        setIsCustomStaff(false);
                        setForm((prev) => ({ ...prev, NhanVienChamSoc: val }));
                      }
                    }}
                    className="min-h-[46px] w-full appearance-none rounded-lg border border-[#E5E1D8] bg-white pr-10 pl-3.5 text-base text-[#1C2421] focus:border-[#0F6B5D] focus:outline-none"
                  >
                    <option value="">-- Chọn nhân viên chăm sóc --</option>
                    {activeStaff.map((s) => (
                      <option key={s.MaNV} value={s.HoTenNV}>
                        {s.VaiTro ? `${s.HoTenNV} - ${s.VaiTro}` : s.HoTenNV}
                      </option>
                    ))}
                    <option value={STAFF_OTHER_VALUE}>Khác (nhập tên tay)...</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2 text-[#57534E]" />
                </div>

                {isCustomStaff ? (
                  <input
                    type="text"
                    value={form.NhanVienChamSoc}
                    onChange={(e) => setForm({ ...form, NhanVienChamSoc: e.target.value })}
                    placeholder="Nhập họ tên nhân viên ngoài danh mục..."
                    autoFocus
                    className="mt-2.5 min-h-[46px] w-full rounded-lg border border-[#0F6B5D] bg-[#FAF9F6] px-3.5 text-base focus:bg-white focus:outline-none"
                  />
                ) : null}
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Footer pinned at bottom */}
        <div className="sticky bottom-0 flex shrink-0 items-center gap-3 border-t border-[#E5E1D8] bg-white px-4 py-3 pb-safe shadow-[0_-4px_12px_rgba(0,0,0,0.04)] md:justify-end md:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] flex-1 rounded-xl border border-[#E5E1D8] bg-white px-5 text-base font-medium text-[#1C2421] hover:bg-[#F3F1EC] md:flex-none"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[48px] flex-[1.6] items-center justify-center gap-2 rounded-xl bg-[#0F6B5D] px-6 text-base font-semibold text-white transition-colors hover:bg-[#0B5247] md:flex-none"
          >
            <Check className="h-5 w-5" />
            {isNewRecord ? 'Lưu phiếu' : 'Cập nhật phiếu'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface LifestyleFieldProps {
  label: string;
  value: string;
  chips: string[];
  placeholder: string;
  onChange: (val: string) => void;
  onChipClick: (val: string) => void;
}

function LifestyleField({
  label,
  value,
  chips,
  placeholder,
  onChange,
  onChipClick,
}: LifestyleFieldProps) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[#1C2421]">{label}</label>
      <div className="flex flex-wrap gap-2">
        {chips.map((chip) => {
          const active = value === chip;
          return (
            <button
              key={chip}
              type="button"
              onClick={() => onChipClick(chip)}
              className={`min-h-[44px] rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-[#0F6B5D] bg-[#0F6B5D] text-white'
                  : 'border-[#E5E1D8] bg-[#FAF9F6] text-[#44403C] hover:bg-[#EFECE5]'
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[46px] w-full rounded-lg border border-[#E5E1D8] px-3.5 text-base focus:border-[#0F6B5D] focus:outline-none"
      />
    </div>
  );
}
