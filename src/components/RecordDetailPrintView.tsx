import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Edit3,
  FileText,
  ImageDown,
  Loader2,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  BENH_LY_OPTIONS,
  type AppSettings,
  type PhieuChamSoc,
} from '../types/care';
import {
  calculateAge,
  formatDatePrintVN,
  formatDateVN,
  getRecordWarnings,
  parseBenhLyList,
  removeVietnameseTones,
} from '../utils/health';
import { ConfirmDialog } from './ConfirmDialog';
import { LeftOrgLogo, RightOrgLogo } from './OrgLogos';

interface RecordDetailPrintViewProps {
  record: PhieuChamSoc;
  settings: AppSettings;
  defaultMode?: 'detail' | 'print';
  onBack: () => void;
  onEdit: (record: PhieuChamSoc) => void;
  onDelete: (maPhieu: string) => void;
  onNotify?: (type: 'success' | 'error' | 'info', text: string) => void;
}

function buildExportFilename(record: PhieuChamSoc, ext: 'pdf' | 'png'): string {
  const cleanName = removeVietnameseTones(record.HoTen || 'KhachHang')
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  const dateCompact = (record.NgayChamSoc || new Date().toISOString().slice(0, 10))
    .replace(/-/g, '')
    .slice(0, 8);
  return `PhieuChamSoc_${cleanName || 'KhachHang'}_${dateCompact}.${ext}`;
}

function waitForNextFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTimeout(resolve, 60);
      });
    });
  });
}

function PrintCheckbox({ checked, label }: { checked: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        style={{
          display: 'inline-flex',
          width: '13px',
          height: '13px',
          alignItems: 'center',
          justifyContent: 'center',
          border: '1px solid #1C2421',
          backgroundColor: checked ? '#0F6B5D' : '#FFFFFF',
          flexShrink: 0,
        }}
      >
        {checked ? (
          <svg
            width="9"
            height="9"
            viewBox="0 0 12 12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M2 6.2L4.8 9L10 3"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
      <span>{label}</span>
    </span>
  );
}

export function RecordDetailPrintView({
  record,
  settings,
  defaultMode = 'detail',
  onBack,
  onEdit,
  onDelete,
  onNotify,
}: RecordDetailPrintViewProps) {
  const [mode, setMode] = useState<'detail' | 'print'>(defaultMode);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'png' | null>(null);
  const [exportError, setExportError] = useState('');
  const printSheetRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(794);
  const [sheetHeight, setSheetHeight] = useState<number>(1123);

  const A4_WIDTH_PX = 794;

  useEffect(() => {
    if (mode !== 'print') return;

    const updateSize = () => {
      if (previewContainerRef.current) {
        const measuredW = previewContainerRef.current.clientWidth;
        if (measuredW > 0) setContainerWidth(measuredW);
      }
      if (printSheetRef.current) {
        const measuredH = printSheetRef.current.offsetHeight;
        if (measuredH > 0) setSheetHeight(measuredH);
      }
    };

    updateSize();
    const ro = new ResizeObserver(() => {
      updateSize();
    });
    if (previewContainerRef.current) ro.observe(previewContainerRef.current);
    if (printSheetRef.current) ro.observe(printSheetRef.current);

    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [mode, record]);

  const previewScale =
    containerWidth > 0 && containerWidth < A4_WIDTH_PX
      ? Math.max(0.32, containerWidth / A4_WIDTH_PX)
      : 1;

  const selectedDiseases = parseBenhLyList(record.BenhLyDaMac);
  const age = calculateAge(record.NamSinh);
  const warnings = getRecordWarnings(record);

  const captureSheetCanvas = async (): Promise<HTMLCanvasElement> => {
    // Ensure A4 sheet is visible in the DOM before capturing
    if (mode !== 'print') {
      setMode('print');
    }
    await waitForNextFrames();

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await document.fonts.ready;
    }

    const sheetEl = printSheetRef.current;
    if (!sheetEl) {
      throw new Error('Không tìm thấy khung phiếu A4 để xuất file.');
    }

    return html2canvas(sheetEl, {
      scale: 2.5,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 1024,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc, clonedEl) => {
        // Ensure clean white canvas with exact A4 portrait width and zero outer chrome/shadow
        clonedDoc.documentElement.style.backgroundColor = '#ffffff';
        clonedDoc.body.style.backgroundColor = '#ffffff';
        clonedDoc.body.style.margin = '0';
        clonedDoc.body.style.padding = '0';

        // Reset any mobile/tablet preview scale wrapper so export stays full crisp A4 width
        const scaleInner = clonedEl.closest<HTMLElement>('.print-scale-inner');
        if (scaleInner) {
          scaleInner.style.transform = 'none';
          scaleInner.style.width = `${A4_WIDTH_PX}px`;
          scaleInner.style.height = 'auto';
          scaleInner.style.margin = '0';
        }
        const scaleOuter = clonedEl.closest<HTMLElement>('.print-scale-outer');
        if (scaleOuter) {
          scaleOuter.style.height = 'auto';
          scaleOuter.style.width = `${A4_WIDTH_PX}px`;
          scaleOuter.style.maxWidth = 'none';
          scaleOuter.style.overflow = 'visible';
          scaleOuter.style.margin = '0';
        }

        // Force exact native A4 width and strip outer border/shadow
        clonedEl.style.transform = 'none';
        clonedEl.style.width = `${A4_WIDTH_PX}px`;
        clonedEl.style.maxWidth = `${A4_WIDTH_PX}px`;
        clonedEl.style.minWidth = `${A4_WIDTH_PX}px`;
        clonedEl.style.boxSizing = 'border-box';
        clonedEl.style.margin = '0';
        clonedEl.style.padding = '36px 42px';
        clonedEl.style.border = 'none';
        clonedEl.style.borderRadius = '0';
        clonedEl.style.boxShadow = 'none';
        clonedEl.style.backgroundColor = '#ffffff';
        clonedEl.style.color = '#111827';

        // Guarantee yellow BMI cell renders cleanly without oklch
        const bmiCells = clonedEl.querySelectorAll<HTMLElement>('.bmi-yellow-box');
        bmiCells.forEach((cell) => {
          cell.style.backgroundColor = '#FEF08A';
          cell.style.borderColor = '#CA8A04';
        });

        // Strip shadows from any inner descendants just in case
        const allNodes = clonedEl.querySelectorAll<HTMLElement>('*');
        allNodes.forEach((node) => {
          if (node.style.boxShadow) {
            node.style.boxShadow = 'none';
          }
        });
      },
    });
  };

  const handleDownloadPDF = async () => {
    if (exportingType) return;
    setExportError('');
    setExportingType('pdf');
    try {
      const canvas = await captureSheetCanvas();
      const imgData = canvas.toDataURL('image/png', 1.0);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
      const marginX = 6;
      const marginY = 6;
      const usableWidth = pageWidth - marginX * 2;
      const usableHeight = pageHeight - marginY * 2;

      const imgRatio = canvas.width / canvas.height;
      let renderWidth = usableWidth;
      let renderHeight = renderWidth / imgRatio;

      // Scale down proportionally if taller than 1 A4 page so nothing clips or overflows
      if (renderHeight > usableHeight) {
        renderHeight = usableHeight;
        renderWidth = renderHeight * imgRatio;
      }

      const offsetX = (pageWidth - renderWidth) / 2;
      const offsetY = marginY;

      pdf.addImage(imgData, 'PNG', offsetX, offsetY, renderWidth, renderHeight, undefined, 'FAST');
      const filename = buildExportFilename(record, 'pdf');
      pdf.save(filename);
      onNotify?.('success', `Đã tải file PDF: ${filename}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể tạo file PDF. Vui lòng thử lại.';
      setExportError(msg);
      onNotify?.('error', msg);
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPNG = async () => {
    if (exportingType) return;
    setExportError('');
    setExportingType('png');
    try {
      const canvas = await captureSheetCanvas();
      const dataUrl = canvas.toDataURL('image/png', 1.0);
      const filename = buildExportFilename(record, 'png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onNotify?.('success', `Đã tải ảnh PNG: ${filename}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể tạo ảnh PNG. Vui lòng thử lại.';
      setExportError(msg);
      onNotify?.('error', msg);
    } finally {
      setExportingType(null);
    }
  };

  const handlePrint = () => {
    setMode('print');
    setTimeout(() => {
      window.print();
    }, 120);
  };

  return (
    <div className="space-y-4">
      {/* Top action bar (hidden when printing) */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-xl border border-[#E5E1D8] bg-white p-3.5 sm:p-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="whitespace-nowrap">Quay lại</span>
          </button>
          <div className="min-w-0">
            <div className="truncate font-semibold text-[#1C2421]">{record.HoTen}</div>
            <div className="truncate font-mono text-xs text-[#78716C]">
              {record.MaPhieu} · {formatDateVN(record.NgayChamSoc)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-[#F3F1EC] p-1">
            <button
              type="button"
              onClick={() => setMode('detail')}
              className={`min-h-[38px] whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                mode === 'detail'
                  ? 'bg-white text-[#1C2421] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C2421]'
              }`}
            >
              Chi tiết
            </button>
            <button
              type="button"
              onClick={() => setMode('print')}
              className={`min-h-[38px] whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                mode === 'print'
                  ? 'bg-white text-[#1C2421] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C2421]'
              }`}
            >
              Bản in A4
            </button>
          </div>

          <button
            type="button"
            disabled={exportingType !== null}
            onClick={() => void handleDownloadPDF()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F6B5D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247] disabled:cursor-wait disabled:opacity-75"
          >
            {exportingType === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exportingType === 'pdf' ? 'Đang tạo PDF...' : 'Tải file PDF'}
          </button>

          <button
            type="button"
            disabled={exportingType !== null}
            onClick={() => void handleDownloadPNG()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8E5E2] bg-[#F2FAF8] px-3.5 text-sm font-medium text-[#0B5247] transition-colors hover:bg-[#E0F0EC] disabled:cursor-wait disabled:opacity-70"
            title="Lưu nhanh thành ảnh PNG để gửi Zalo"
          >
            {exportingType === 'png' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImageDown className="h-4 w-4" />
            )}
            {exportingType === 'png' ? 'Đang tạo ảnh...' : 'Tải ảnh (PNG)'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm font-medium text-[#1C2421] transition-colors hover:bg-[#F3F1EC]"
            title="In trực tiếp ra máy in giấy"
          >
            <Printer className="h-4 w-4 text-[#0F6B5D]" />
            In phiếu
          </button>

          <button
            type="button"
            onClick={() => onEdit(record)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm font-medium text-[#1C2421] hover:bg-[#F3F1EC]"
          >
            <Edit3 className="h-4 w-4 text-[#0F6B5D]" />
            Sửa
          </button>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#FECACA] bg-white px-3 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
            aria-label="Xóa phiếu"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {exportError ? (
        <div className="no-print rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]">
          {exportError}
        </div>
      ) : null}

      {/* Warning banner in detail mode */}
      {mode === 'detail' && warnings.length > 0 ? (
        <div className="no-print rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
            <div>
              <p className="text-sm font-semibold text-[#991B1B]">Cảnh báo chỉ số & an toàn</p>
              <p className="mt-0.5 text-sm text-[#7F1D1D]">
                {warnings.map((w) => w.message).join(' · ')}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Detail card view (hidden when printing so A4 sheet prints cleanly) */}
      {mode === 'detail' ? (
        <div className="no-print space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E5E1D8] bg-white p-5 lg:col-span-2">
              <h3 className="mb-3 flex items-center gap-2 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
                <FileText className="h-4 w-4" />
                1. Thông tin hành chính & chỉ số BMI
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-[#78716C]">Họ và tên</dt>
                  <dd className="font-semibold text-[#1C2421]">{record.HoTen}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Giới tính</dt>
                  <dd className="font-medium text-[#1C2421]">{record.GioiTinh}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Năm sinh</dt>
                  <dd className="tabular-nums font-medium text-[#1C2421]">
                    {record.NamSinh || '—'} {age !== null ? `(${age} tuổi)` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Số điện thoại</dt>
                  <dd className="tabular-nums font-medium text-[#1C2421]">
                    {record.DienThoai || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Chiều cao</dt>
                  <dd className="tabular-nums font-medium text-[#1C2421]">
                    {record.ChieuCao ? `${record.ChieuCao} m` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Cân nặng</dt>
                  <dd className="tabular-nums font-medium text-[#1C2421]">
                    {record.CanNang ? `${record.CanNang} kg` : '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bmi-yellow-box flex flex-col justify-center rounded-xl border-2 border-[#EAB308] bg-[#FEF08A] p-5">
              <div className="text-xs font-semibold text-[#713F12]">Chỉ số BMI & Phân loại</div>
              <div className="tabular-nums mt-1 text-4xl font-bold text-[#1C2421]">
                {record.BMI || '—'}
              </div>
              <div className="mt-1 text-base font-bold text-[#713F12]">
                {record.PhanLoaiBMI || 'Chưa đủ dữ liệu'}
              </div>
              <p className="mt-2 text-xs text-[#713F12]/80">
                Thiếu cân &lt; 18.5 · Bình thường 18.5–23 · Thừa cân &gt; 23
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E1D8] bg-white p-5">
            <h3 className="mb-3 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              2. Tình trạng sức khỏe & sinh hoạt thường ngày
            </h3>
            <div className="grid grid-cols-3 gap-2 text-sm sm:gap-3">
              <div className="rounded-lg bg-[#FAF9F6] p-2.5 sm:p-3">
                <div className="text-[11px] text-[#78716C] sm:text-xs">Huyết áp</div>
                <div className="tabular-nums mt-0.5 text-base font-bold text-[#1C2421] sm:text-lg">
                  {record.HuyetAp || '—'}
                </div>
                <div className="text-[10px] text-[#78716C]">mm/Hg</div>
              </div>
              <div className="rounded-lg bg-[#FAF9F6] p-2.5 sm:p-3">
                <div className="text-[11px] text-[#78716C] sm:text-xs">Nhiệt độ</div>
                <div className="tabular-nums mt-0.5 text-base font-bold text-[#1C2421] sm:text-lg">
                  {record.NhietDo ? `${record.NhietDo}°C` : '—'}
                </div>
                <div className="text-[10px] text-[#78716C]">Độ C</div>
              </div>
              <div className="rounded-lg bg-[#FAF9F6] p-2.5 sm:p-3">
                <div className="text-[11px] text-[#78716C] sm:text-xs">SpO2</div>
                <div className="tabular-nums mt-0.5 text-base font-bold text-[#1C2421] sm:text-lg">
                  {record.SpO2 ? `${record.SpO2}%` : '—'}
                </div>
                <div className="text-[10px] text-[#78716C]">% Oxy</div>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs text-[#78716C]">Giấc ngủ</dt>
                <dd className="font-medium text-[#1C2421]">{record.GiacNgu || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Ăn uống</dt>
                <dd className="font-medium text-[#1C2421]">{record.AnUong || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Tiêu hóa</dt>
                <dd className="font-medium text-[#1C2421]">{record.TieuHoa || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Thể dục, thể thao</dt>
                <dd className="font-medium text-[#1C2421]">{record.TheDucTheThao || '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#E5E1D8] bg-white p-5">
            <h3 className="mb-3 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
              3. Tiền sử bệnh & an toàn
            </h3>
            <div className="space-y-2.5 text-sm">
              <p>
                <span className="font-medium text-[#57534E]">Bệnh lý đã mắc: </span>
                <span className="font-semibold text-[#1C2421]">
                  {record.BenhLyDaMac || 'Chưa ghi nhận'}
                  {record.BenhLyKhac ? ` — ${record.BenhLyKhac}` : ''}
                </span>
              </p>
              <p>
                <span className="font-medium text-[#57534E]">Phẫu thuật / nhập viện trước đây: </span>
                <span className="text-[#1C2421]">{record.PhauThuatNhapVien || 'Chưa ghi nhận'}</span>
              </p>
              <p>
                <span className="font-medium text-[#57534E]">Dị ứng: </span>
                <span
                  className={`font-semibold ${
                    record.DiUngTrangThai === 'Có' ? 'text-[#B91C1C]' : 'text-[#0F6B5D]'
                  }`}
                >
                  {record.DiUngTrangThai}
                  {record.DiUngTrangThai === 'Có' && record.DiUngChiTiet
                    ? ` — ${record.DiUngChiTiet}`
                    : ''}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E5E1D8] bg-white p-5">
              <h3 className="mb-3 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
                4. Triệu chứng
              </h3>
              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs text-[#78716C]">Triệu chứng chính</dt>
                  <dd className="whitespace-pre-line font-medium text-[#1C2421]">
                    {record.TrieuChungChinh || '—'}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#78716C]">Thời điểm khởi phát</dt>
                    <dd className="text-[#1C2421]">{record.ThoiDiemKhoiPhat || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Diễn tiến</dt>
                    <dd className="text-[#1C2421]">{record.DienTien || '—'}</dd>
                  </div>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">
                    Triệu chứng kèm theo, yếu tố liên quan, điều trị trước đó
                  </dt>
                  <dd className="whitespace-pre-line text-[#1C2421]">
                    {record.TrieuChungKemTheo || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5E1D8] bg-white p-5">
                <h3 className="mb-3 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
                  5. Phác đồ chăm sóc
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#1C2421]">
                  {record.PhacDoChamSoc || 'Chưa ghi phác đồ chăm sóc.'}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E1D8] bg-white p-5">
                <h3 className="mb-3 border-b border-[#EDEAE2] pb-2 text-base font-bold text-[#0F6B5D]">
                  6. Dặn dò - Theo dõi & Nhân viên
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#1C2421]">
                  {record.DanDoTheoDoi || '—'}
                </p>
                <p className="mt-3 border-t border-[#EDEAE2] pt-2.5 text-sm text-[#57534E]">
                  Nhân viên chăm sóc:{' '}
                  <strong className="text-[#1C2421]">{record.NhanVienChamSoc || '—'}</strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* EXACT A4 PRINT TEMPLATE (auto-scaled on mobile/tablet; full crisp 794px width on print/PDF/PNG) */}
      <div
        ref={previewContainerRef}
        className={`${
          mode === 'print' ? 'block' : 'hidden print-only'
        } w-full overflow-hidden`}
      >
        {mode === 'print' && previewScale < 0.99 ? (
          <p className="no-print mb-2 text-center text-xs text-[#78716C]">
            Bản xem trước A4 tự thu gọn ({Math.round(previewScale * 100)}%) cho vừa màn hình — khi tải PDF/PNG vẫn giữ nguyên độ nét chuẩn khổ A4.
          </p>
        ) : null}

        <div
          className="print-scale-outer mx-auto overflow-hidden"
          style={{
            width: previewScale < 1 ? `${Math.round(A4_WIDTH_PX * previewScale)}px` : `${A4_WIDTH_PX}px`,
            maxWidth: '100%',
            height: previewScale < 1 ? `${Math.ceil(sheetHeight * previewScale)}px` : 'auto',
          }}
        >
          <div
            className="print-scale-inner"
            style={{
              width: `${A4_WIDTH_PX}px`,
              transform: previewScale < 1 ? `scale(${previewScale})` : 'none',
              transformOrigin: 'top left',
            }}
          >
            <div
              ref={printSheetRef}
              className="print-sheet rounded-xl border border-[#D6D1C7] bg-white px-[42px] py-[36px] text-[#111827] shadow-md"
            >
          {/* Header with 2 transparent logos + centered unit name & address */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-[#0F6B5D] pb-3.5">
            <div className="flex w-[76px] shrink-0 items-center justify-center bg-transparent">
              <LeftOrgLogo
                src={settings.leftLogoUrl}
                alt="Logo Hội Nam Y"
                className="h-[68px] w-[68px] bg-transparent object-contain"
              />
            </div>

            <div className="flex-1 text-center">
              <div className="text-[12px] font-bold tracking-wide text-[#0F6B5D] uppercase sm:text-[13px]">
                {settings.orgLine1}
              </div>
              <div className="mt-0.5 text-[13px] font-bold tracking-wide text-[#1C2421] uppercase sm:text-[15px]">
                {settings.orgLine2}
              </div>
              <div className="mt-1 text-[11px] text-[#44403C] sm:text-[12px]">
                Địa chỉ: {settings.orgAddress}
              </div>
            </div>

            <div className="flex w-[76px] shrink-0 items-center justify-center bg-transparent">
              <RightOrgLogo
                src={settings.rightLogoUrl}
                alt="Logo đơn vị"
                className="h-[68px] w-[68px] bg-transparent object-contain"
              />
            </div>
          </div>

          {/* Document Title */}
          <div className="mt-4 mb-4 text-center">
            <h1 className="font-serif text-[19px] font-bold tracking-wide text-[#111827] uppercase sm:text-[21px]">
              PHIẾU THEO DÕI CHĂM SÓC SỨC KHỎE
            </h1>
            <div className="mt-1 text-[12px] text-[#374151] italic">
              {formatDatePrintVN(record.NgayChamSoc)} &nbsp;·&nbsp; Mã phiếu:{' '}
              <span className="font-mono not-italic font-medium">{record.MaPhieu}</span>
            </div>
          </div>

          {/* 1. Thông tin hành chính & chỉ số BMI */}
          <div className="print-avoid-break mb-3">
            <h2 className="mb-1.5 text-[12.5px] font-bold text-[#0F6B5D] uppercase">
              1. Thông tin người được chăm sóc
            </h2>
            <table className="w-full border-collapse border border-[#9CA3AF] text-[12px]">
              <tbody>
                <tr>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5" colSpan={2}>
                    <span className="font-medium">Họ và tên:</span>{' '}
                    <strong className="uppercase">{record.HoTen}</strong>
                  </td>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium mr-2">Giới tính:</span>
                    <span className="inline-flex items-center gap-3">
                      <PrintCheckbox checked={record.GioiTinh === 'Nam'} label="Nam" />
                      <PrintCheckbox checked={record.GioiTinh === 'Nữ'} label="Nữ" />
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Năm sinh:</span>{' '}
                    <span className="tabular-nums font-semibold">
                      {record.NamSinh || '......'}
                    </span>
                    {age !== null ? ` (${age} tuổi)` : ''}
                  </td>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Điện thoại:</span>{' '}
                    <span className="tabular-nums font-semibold">
                      {record.DienThoai || '..............'}
                    </span>
                  </td>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Mã hồ sơ:</span>{' '}
                    <span className="font-mono">{record.MaBN}</span>
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Chiều cao:</span>{' '}
                    <span className="tabular-nums font-semibold">
                      {record.ChieuCao ? `${record.ChieuCao} m` : '....... m'}
                    </span>
                  </td>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Cân nặng:</span>{' '}
                    <span className="tabular-nums font-semibold">
                      {record.CanNang ? `${record.CanNang} kg` : '....... kg'}
                    </span>
                  </td>
                  <td className="bmi-yellow-box border border-[#CA8A04] bg-[#FEF08A] px-2.5 py-1.5">
                    <span className="font-bold text-[#713F12]">BMI: </span>
                    <strong className="tabular-nums text-[13px] text-[#111827]">
                      {record.BMI || '—'}
                    </strong>
                    <span className="ml-2 font-bold text-[#713F12]">
                      ({record.PhanLoaiBMI || 'Chưa tính'})
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 2. Tình trạng & sinh hoạt thường ngày */}
          <div className="print-avoid-break mb-3">
            <h2 className="mb-1.5 text-[12.5px] font-bold text-[#0F6B5D] uppercase">
              2. Tình trạng sức khỏe & sinh hoạt thường ngày
            </h2>
            <table className="w-full border-collapse border border-[#9CA3AF] text-[12px]">
              <tbody>
                <tr>
                  <td className="w-1/3 border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Huyết áp:</span>{' '}
                    <strong className="tabular-nums">{record.HuyetAp || '.........'}</strong> mm/Hg
                  </td>
                  <td className="w-1/3 border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">Nhiệt độ:</span>{' '}
                    <strong className="tabular-nums">{record.NhietDo || '......'}</strong> °C
                  </td>
                  <td className="w-1/3 border border-[#9CA3AF] px-2.5 py-1.5">
                    <span className="font-medium">SpO2:</span>{' '}
                    <strong className="tabular-nums">{record.SpO2 || '......'}</strong> %
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#9CA3AF] px-2.5 py-1.5" colSpan={3}>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                      <div>
                        <span className="font-medium">Giấc ngủ:</span> {record.GiacNgu || '......................'}
                      </div>
                      <div>
                        <span className="font-medium">Ăn uống:</span> {record.AnUong || '......................'}
                      </div>
                      <div>
                        <span className="font-medium">Tiêu hóa:</span> {record.TieuHoa || '......................'}
                      </div>
                      <div>
                        <span className="font-medium">Thể dục, thể thao:</span>{' '}
                        {record.TheDucTheThao || '......................'}
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 3. Tiền sử & an toàn */}
          <div className="print-avoid-break mb-3">
            <h2 className="mb-1.5 text-[12.5px] font-bold text-[#0F6B5D] uppercase">
              3. Tiền sử bệnh & thông tin an toàn
            </h2>
            <div className="space-y-2 border border-[#9CA3AF] px-3 py-2 text-[12px]">
              <div>
                <div className="mb-1 font-medium">Bệnh lý đã mắc:</div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-1">
                  {BENH_LY_OPTIONS.map((opt) => (
                    <PrintCheckbox
                      key={opt}
                      checked={selectedDiseases.includes(opt)}
                      label={opt}
                    />
                  ))}
                </div>
                {record.BenhLyKhac ? (
                  <div className="mt-1 pl-1">
                    <span className="font-medium">Chi tiết bệnh lý khác:</span> {record.BenhLyKhac}
                  </div>
                ) : null}
              </div>

              <div className="border-t border-[#D1D5DB] pt-1.5">
                <span className="font-medium">Phẫu thuật / nhập viện trước đây:</span>{' '}
                {record.PhauThuatNhapVien || '................................................................'}
              </div>

              <div className="border-t border-[#D1D5DB] pt-1.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-medium">Dị ứng:</span>
                  <PrintCheckbox
                    checked={record.DiUngTrangThai !== 'Có'}
                    label="Chưa ghi nhận"
                  />
                  <PrintCheckbox checked={record.DiUngTrangThai === 'Có'} label="Có" />
                  {record.DiUngTrangThai === 'Có' ? (
                    <span className="font-semibold text-[#991B1B]">
                      (Tác nhân / biểu hiện: {record.DiUngChiTiet || '............................'})
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Triệu chứng */}
          <div className="print-avoid-break mb-3">
            <h2 className="mb-1.5 text-[12.5px] font-bold text-[#0F6B5D] uppercase">
              4. Triệu chứng
            </h2>
            <div className="space-y-2 border border-[#9CA3AF] px-3 py-2 text-[12px]">
              <div className="min-h-[30px]">
                <span className="font-medium">Triệu chứng chính:</span>{' '}
                <span className="whitespace-pre-line">{record.TrieuChungChinh}</span>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-[#D1D5DB] pt-1.5">
                <div>
                  <span className="font-medium">Thời điểm khởi phát:</span>{' '}
                  {record.ThoiDiemKhoiPhat}
                </div>
                <div>
                  <span className="font-medium">Diễn tiến:</span> {record.DienTien}
                </div>
              </div>
              <div className="min-h-[30px] border-t border-[#D1D5DB] pt-1.5">
                <span className="font-medium">
                  Triệu chứng kèm theo, yếu tố liên quan, điều trị trước đó:
                </span>{' '}
                <span className="whitespace-pre-line">{record.TrieuChungKemTheo}</span>
              </div>
            </div>
          </div>

          {/* 5. Phác đồ chăm sóc */}
          <div className="print-avoid-break mb-3">
            <h2 className="mb-1.5 text-[12.5px] font-bold text-[#0F6B5D] uppercase">
              5. Phác đồ chăm sóc
            </h2>
            <div className="min-h-[82px] whitespace-pre-line border border-[#9CA3AF] px-3 py-2 text-[12px] leading-relaxed">
              {record.PhacDoChamSoc}
            </div>
          </div>

          {/* 6. Dặn dò - Theo dõi & chữ ký nhân viên */}
          <div className="print-avoid-break">
            <h2 className="mb-1.5 text-[12.5px] font-bold text-[#0F6B5D] uppercase">
              6. Dặn dò - Theo dõi
            </h2>
            <div className="min-h-[68px] whitespace-pre-line border border-[#9CA3AF] px-3 py-2 text-[12px] leading-relaxed">
              {record.DanDoTheoDoi}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-8 text-center text-[12px]">
              <div className="text-left text-[11px] text-[#4B5563]">
                <p className="italic">
                  Lưu ý: Phiếu theo dõi phục vụ chăm sóc sức khỏe ban đầu & dưỡng sinh. Khi có dấu
                  hiệu bất thường cấp tính, vui lòng đến cơ sở y tế gần nhất.
                </p>
              </div>
              <div>
                <div className="italic text-[#374151]">
                  {formatDatePrintVN(record.NgayChamSoc)}
                </div>
                <div className="mt-1 font-bold uppercase text-[#111827]">Nhân viên chăm sóc</div>
                <div className="text-[11px] italic text-[#4B5563]">(Ký, ghi rõ họ tên)</div>
                <div className="h-14" />
                <div className="font-semibold text-[#111827]">
                  {record.NhanVienChamSoc || '....................................'}
                </div>
              </div>
            </div>
          </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Xóa phiếu chăm sóc?"
        message={`Bạn chắc chắn muốn xóa phiếu "${record.MaPhieu}" của ${record.HoTen}?`}
        confirmLabel="Xóa phiếu"
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete(record.MaPhieu);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
