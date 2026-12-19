import type { BenhNhan, PhanLoaiBMI, PhieuChamSoc } from '../types/care';

/**
 * Chuẩn hóa chiều cao sang mét.
 * Nếu người dùng nhập > 3 (ví dụ: 160, 172), tự động hiểu là cm và chia 100 -> "1.60"
 */
export function normalizeHeightMeters(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const num = parseFloat(cleaned);
  if (Number.isNaN(num) || num <= 0) return null;
  if (num > 3) {
    return Number((num / 100).toFixed(2));
  }
  return Number(num.toFixed(2));
}

export function formatHeightInput(raw: string): string {
  const m = normalizeHeightMeters(raw);
  return m !== null ? m.toFixed(2) : '';
}

export function calculateBMI(
  chieuCaoRaw: string,
  canNangRaw: string
): { bmi: string; phanLoai: PhanLoaiBMI; heightMeters: number | null; autoConvertedFromCm: boolean } {
  const cleanedH = chieuCaoRaw.trim().replace(',', '.');
  const rawHNum = parseFloat(cleanedH);
  const autoConvertedFromCm = !Number.isNaN(rawHNum) && rawHNum > 3;

  const h = normalizeHeightMeters(chieuCaoRaw);
  const wCleaned = canNangRaw.trim().replace(',', '.');
  const w = parseFloat(wCleaned);

  if (!h || Number.isNaN(w) || w <= 0) {
    return { bmi: '', phanLoai: '', heightMeters: h, autoConvertedFromCm };
  }

  const bmiValue = w / (h * h);
  const rounded = Math.round(bmiValue * 10) / 10;

  let phanLoai: PhanLoaiBMI = 'Bình thường';
  if (rounded < 18.5) {
    phanLoai = 'Thiếu cân';
  } else if (rounded > 23) {
    phanLoai = 'Thừa cân';
  }

  return {
    bmi: rounded.toFixed(1),
    phanLoai,
    heightMeters: h,
    autoConvertedFromCm,
  };
}

export function calculateAge(namSinhRaw: string): number | null {
  const year = parseInt(namSinhRaw.trim(), 10);
  if (Number.isNaN(year) || year < 1900 || year > new Date().getFullYear()) {
    return null;
  }
  return new Date().getFullYear() - year;
}

export interface VitalWarning {
  field: 'HuyetAp' | 'NhietDo' | 'SpO2' | 'BMI' | 'DiUng';
  level: 'danger' | 'warning';
  message: string;
}

export function parseBloodPressure(bpRaw: string): { sys: number; dia: number } | null {
  const match = bpRaw.trim().match(/(\d{2,3})\s*[/\-]\s*(\d{2,3})/);
  if (!match) return null;
  return {
    sys: parseInt(match[1], 10),
    dia: parseInt(match[2], 10),
  };
}

export function getRecordWarnings(record: Partial<PhieuChamSoc>): VitalWarning[] {
  const warnings: VitalWarning[] = [];

  // Dị ứng
  if (record.DiUngTrangThai === 'Có') {
    warnings.push({
      field: 'DiUng',
      level: 'danger',
      message: record.DiUngChiTiet
        ? `Dị ứng: ${record.DiUngChiTiet}`
        : 'Có tiền sử dị ứng',
    });
  }

  // SpO2 < 95%
  if (record.SpO2) {
    const spo2 = parseFloat(record.SpO2.replace(',', '.'));
    if (!Number.isNaN(spo2) && spo2 > 0 && spo2 < 95) {
      warnings.push({
        field: 'SpO2',
        level: 'danger',
        message: `SpO2 thấp (${spo2}%)`,
      });
    }
  }

  // Nhiệt độ >= 37.5°C
  if (record.NhietDo) {
    const temp = parseFloat(record.NhietDo.replace(',', '.'));
    if (!Number.isNaN(temp) && temp >= 37.5) {
      warnings.push({
        field: 'NhietDo',
        level: temp >= 38.5 ? 'danger' : 'warning',
        message: `Thân nhiệt cao (${temp.toFixed(1)}°C)`,
      });
    } else if (!Number.isNaN(temp) && temp > 0 && temp < 35.5) {
      warnings.push({
        field: 'NhietDo',
        level: 'warning',
        message: `Thân nhiệt thấp (${temp.toFixed(1)}°C)`,
      });
    }
  }

  // Huyết áp
  if (record.HuyetAp) {
    const bp = parseBloodPressure(record.HuyetAp);
    if (bp) {
      if (bp.sys >= 140 || bp.dia >= 90) {
        warnings.push({
          field: 'HuyetAp',
          level: bp.sys >= 160 || bp.dia >= 100 ? 'danger' : 'warning',
          message: `Huyết áp cao (${bp.sys}/${bp.dia})`,
        });
      } else if (bp.sys < 90 || bp.dia < 60) {
        warnings.push({
          field: 'HuyetAp',
          level: 'warning',
          message: `Huyết áp thấp (${bp.sys}/${bp.dia})`,
        });
      }
    }
  }

  // BMI
  if (record.PhanLoaiBMI === 'Thiếu cân' || record.PhanLoaiBMI === 'Thừa cân') {
    warnings.push({
      field: 'BMI',
      level: 'warning',
      message: `BMI ${record.BMI} (${record.PhanLoaiBMI})`,
    });
  }

  return warnings;
}

export function isRecordAttention(record: PhieuChamSoc): boolean {
  const warnings = getRecordWarnings(record);
  return warnings.length > 0;
}

export function isPatientHighRisk(patient: BenhNhan): boolean {
  return (
    patient.DiUngTrangThai === 'Có' ||
    patient.BenhLyTienSu.trim().length > 0 ||
    patient.BenhLyKhac.trim().length > 0
  );
}

export function parseBenhLyList(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinBenhLyList(list: string[]): string {
  return Array.from(new Set(list.map((s) => s.trim()).filter(Boolean))).join(', ');
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateVN(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDatePrintVN(isoDate: string): string {
  if (!isoDate) return 'Ngày ...... tháng ...... năm 20...';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `Ngày ${parts[2]} tháng ${parts[1]} năm ${parts[0]}`;
}

export function generateMaBN(patients: BenhNhan[]): string {
  let maxNum = 0;
  for (const p of patients) {
    const match = p.MaBN.match(/BN-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `BN-${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateMaPhieu(records: PhieuChamSoc[], ngayChamSoc: string): string {
  const dateCompact = (ngayChamSoc || getTodayISO()).replace(/-/g, '').slice(0, 8);
  const prefix = `PCS-${dateCompact}-`;
  let maxSeq = 0;
  for (const r of records) {
    if (r.MaPhieu.startsWith(prefix)) {
      const seq = parseInt(r.MaPhieu.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(2, '0')}`;
}

export function generateMaNV(staffCount: number, existingIds: string[]): string {
  let maxNum = staffCount;
  for (const id of existingIds) {
    const match = id.match(/NV-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `NV-${String(maxNum + 1).padStart(2, '0')}`;
}

export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}
