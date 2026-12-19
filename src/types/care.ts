export type GioiTinh = 'Nam' | 'Nữ';

export type PhanLoaiBMI = 'Thiếu cân' | 'Bình thường' | 'Thừa cân' | '';

export type DiUngTrangThai = 'Chưa ghi nhận' | 'Có';

export const BENH_LY_OPTIONS = [
  'Tăng/Giảm HA',
  'Đái tháo đường',
  'Tim mạch',
  'Hen suyễn / COPD',
  'Khác',
] as const;

export type BenhLyOption = (typeof BENH_LY_OPTIONS)[number];

export interface BenhNhan {
  MaBN: string;
  HoTen: string;
  GioiTinh: GioiTinh;
  NamSinh: string;
  DienThoai: string;
  ChieuCaoMacDinh: string; // meters e.g. "1.65"
  CanNangGanNhat: string; // kg e.g. "60"
  BenhLyTienSu: string; // comma-separated list
  BenhLyKhac: string;
  PhauThuatNhapVien: string;
  DiUngTrangThai: DiUngTrangThai;
  DiUngChiTiet: string;
  NgayTao: string;
  CapNhatCuoi: string;
}

export interface PhieuChamSoc {
  MaPhieu: string;
  MaBN: string;
  NgayChamSoc: string; // YYYY-MM-DD

  // Mục 1: Thông tin thời điểm khám
  HoTen: string;
  GioiTinh: GioiTinh;
  NamSinh: string;
  DienThoai: string;
  ChieuCao: string; // meters
  CanNang: string; // kg
  BMI: string; // e.g. "22.0"
  PhanLoaiBMI: PhanLoaiBMI;

  // Mục 2: Tình trạng & sinh hoạt thường ngày
  HuyetAp: string; // e.g. "120/80"
  NhietDo: string; // e.g. "36.6"
  SpO2: string; // e.g. "98"
  GiacNgu: string;
  AnUong: string;
  TieuHoa: string;
  TheDucTheThao: string;

  // Mục 3: Tiền sử & an toàn
  BenhLyDaMac: string; // comma-separated list
  BenhLyKhac: string;
  PhauThuatNhapVien: string;
  DiUngTrangThai: DiUngTrangThai;
  DiUngChiTiet: string;

  // Mục 4: Triệu chứng
  TrieuChungChinh: string;
  ThoiDiemKhoiPhat: string;
  DienTien: string;
  TrieuChungKemTheo: string;

  // Mục 5: Phác đồ chăm sóc
  PhacDoChamSoc: string;

  // Mục 6: Dặn dò & nhân sự
  DanDoTheoDoi: string;
  NhanVienChamSoc: string;

  CreatedAt: string;
  UpdatedAt: string;
}

export type QuyenNguoiDung = 'Admin' | 'NhanVien';

export type TrangThaiNhanVien = 'Đang hoạt động' | 'Ngừng hoạt động' | 'Tạm nghỉ';

export interface NhanVien {
  MaNV: string;
  HoTenNV: string;
  VaiTro: string;
  DienThoai: string;
  TrangThai: TrangThaiNhanVien;
  TenDangNhap?: string;
  MatKhau?: string; // Never returned from Sheets GET_ALL/LOGIN; only sent when Admin creates or resets a password
  Quyen?: QuyenNguoiDung;
}

export interface AuthUser {
  MaNV: string;
  HoTenNV: string;
  VaiTro: string;
  Quyen: QuyenNguoiDung;
  TenDangNhap: string;
}

export interface AppSettings {
  orgLine1: string;
  orgLine2: string;
  orgAddress: string;
  leftLogoUrl: string; // empty string = default transparent SVG Logo Hội Nam Y
  rightLogoUrl: string; // empty string = default transparent SVG Logo Chùa Bửu Long
  appsScriptUrl: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

export type SyncQueueAction =
  | 'UPSERT_PATIENT'
  | 'DELETE_PATIENT'
  | 'UPSERT_RECORD'
  | 'DELETE_RECORD'
  | 'UPSERT_STAFF'
  | 'DELETE_STAFF';

export interface SyncQueueItem {
  id: string;
  action: SyncQueueAction;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export type AppView =
  | 'dashboard'
  | 'patients'
  | 'records'
  | 'staff'
  | 'settings';
