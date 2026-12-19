import { useMemo } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  FilePlus2,
  Printer,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BenhNhan, PhieuChamSoc } from '../types/care';
import {
  formatDateVN,
  getRecordWarnings,
  getTodayISO,
  isRecordAttention,
  parseBenhLyList,
} from '../utils/health';

interface DashboardViewProps {
  patients: BenhNhan[];
  records: PhieuChamSoc[];
  onCreateRecord: () => void;
  onViewRecord: (record: PhieuChamSoc) => void;
  onOpenPrint: (record: PhieuChamSoc) => void;
  onNavigatePatients: () => void;
  onNavigateRecords: () => void;
}

const BMI_COLORS: Record<string, string> = {
  'Bình thường': '#0F6B5D',
  'Thừa cân': '#D97706',
  'Thiếu cân': '#B45309',
  'Chưa đủ dữ liệu': '#A8A29E',
};

export function DashboardView({
  patients,
  records,
  onCreateRecord,
  onViewRecord,
  onOpenPrint,
  onNavigatePatients,
  onNavigateRecords,
}: DashboardViewProps) {
  const todayISO = getTodayISO();
  const currentMonthPrefix = todayISO.slice(0, 7);

  const stats = useMemo(() => {
    const todayCount = records.filter((r) => r.NgayChamSoc === todayISO).length;
    const monthCount = records.filter((r) => r.NgayChamSoc.startsWith(currentMonthPrefix)).length;
    const attentionCount = records.filter((r) => isRecordAttention(r)).length;
    return {
      todayCount,
      monthCount,
      totalPatients: patients.length,
      attentionCount,
    };
  }, [patients, records, todayISO, currentMonthPrefix]);

  // 14 ngày gần nhất
  const dailyChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      counts.set(r.NgayChamSoc, (counts.get(r.NgayChamSoc) || 0) + 1);
    }
    const result: { date: string; label: string; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      result.push({
        date: iso,
        label,
        count: counts.get(iso) || 0,
      });
    }
    return result;
  }, [records]);

  const bmiChartData = useMemo(() => {
    const counts: Record<string, number> = {
      'Bình thường': 0,
      'Thừa cân': 0,
      'Thiếu cân': 0,
    };
    for (const r of records) {
      if (r.PhanLoaiBMI && counts[r.PhanLoaiBMI] !== undefined) {
        counts[r.PhanLoaiBMI] += 1;
      }
    }
    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [records]);

  const conditionBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of patients) {
      const list = parseBenhLyList(p.BenhLyTienSu);
      for (const item of list) {
        counts.set(item, (counts.get(item) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [patients]);

  const recentRecords = useMemo(() => {
    return [...records]
      .sort((a, b) => {
        const dateCmp = b.NgayChamSoc.localeCompare(a.NgayChamSoc);
        if (dateCmp !== 0) return dateCmp;
        return (b.CreatedAt || b.MaPhieu).localeCompare(a.CreatedAt || a.MaPhieu);
      })
      .slice(0, 10);
  }, [records]);

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2421] sm:text-[26px]">
            Tổng quan chăm sóc sức khỏe
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Hôm nay, {formatDateVN(todayISO)} · {records.length} phiếu chăm sóc đã lưu trong hệ thống
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onNavigatePatients}
            className="hidden min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#E5E1D8] bg-white px-4 py-2 text-sm font-medium text-[#1C2421] transition-colors hover:bg-[#F3F1EC] sm:inline-flex"
          >
            <Users className="h-4 w-4 text-[#0F6B5D]" />
            Danh sách người bệnh
          </button>
          <button
            type="button"
            onClick={onCreateRecord}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F6B5D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B5247]"
          >
            <FilePlus2 className="h-4 w-4" />
            Tạo phiếu mới
          </button>
        </div>
      </div>

      {/* 4 KPI cards — clean hairline borders, tabular numerals, zero nested boxes */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Lượt chăm sóc hôm nay</span>
            <Calendar className="h-4 w-4 text-[#0F6B5D]" />
          </div>
          <div className="tabular-nums mt-3 text-3xl font-bold text-[#1C2421]">
            {stats.todayCount}
          </div>
          <p className="mt-1 text-xs text-[#78716C]">Ngày {formatDateVN(todayISO)}</p>
        </div>

        <div className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Lượt trong tháng</span>
            <Calendar className="h-4 w-4 text-[#B47B2B]" />
          </div>
          <div className="tabular-nums mt-3 text-3xl font-bold text-[#1C2421]">
            {stats.monthCount}
          </div>
          <p className="mt-1 text-xs text-[#78716C]">
            Tháng {todayISO.slice(5, 7)}/{todayISO.slice(0, 4)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E1D8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
            <span>Người được chăm sóc</span>
            <Users className="h-4 w-4 text-[#0F6B5D]" />
          </div>
          <div className="tabular-nums mt-3 text-3xl font-bold text-[#1C2421]">
            {stats.totalPatients}
          </div>
          <p className="mt-1 text-xs text-[#78716C]">Tổng hồ sơ đang quản lý</p>
        </div>

        <div className="rounded-xl border border-[#FECACA] bg-[#FFFBFB] p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#991B1B]">
            <span>Phiếu cần lưu ý</span>
            <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="tabular-nums mt-3 text-3xl font-bold text-[#B91C1C]">
            {stats.attentionCount}
          </div>
          <p className="mt-1 text-xs text-[#991B1B]/80">Dị ứng, sinh hiệu hoặc BMI lưu ý</p>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Daily care visits */}
        <div className="rounded-xl border border-[#E5E1D8] bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#1C2421]">
                Lượt chăm sóc 14 ngày gần nhất
              </h2>
              <p className="text-xs text-[#78716C]">Theo ngày ghi nhận trên phiếu</p>
            </div>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE2" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#78716C', fontSize: 11 }}
                  axisLine={{ stroke: '#E5E1D8' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#78716C', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F3F1EC' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5E1D8',
                    borderRadius: '8px',
                    fontSize: '13px',
                  }}
                  formatter={(value: unknown) => [`${String(value)} lượt`, 'Số phiếu']}
                />
                <Bar dataKey="count" fill="#0F6B5D" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* BMI & chronic disease distribution */}
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E5E1D8] bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-[#1C2421]">Phân loại BMI</h2>
            <p className="text-xs text-[#78716C]">
              Thiếu cân &lt; 18.5 · Bình thường 18.5–23 · Thừa cân &gt; 23
            </p>
            {bmiChartData.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#78716C]">Chưa có dữ liệu BMI</div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 sm:flex-nowrap sm:justify-start">
                <div className="h-[126px] w-[126px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={bmiChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={36}
                        outerRadius={56}
                        paddingAngle={2}
                      >
                        {bmiChartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={BMI_COLORS[entry.name] || '#A8A29E'}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          `${String(value)} phiếu`,
                          String(name),
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2 text-sm">
                  {bmiChartData.map((entry) => {
                    const pct =
                      records.length > 0 ? Math.round((entry.value / records.length) * 100) : 0;
                    return (
                      <div key={entry.name} className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-[#1C2421]">{entry.name}</span>
                        <span className="tabular-nums shrink-0 text-xs text-[#57534E]">
                          {entry.value} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#EDEAE2] pt-4">
            <h3 className="text-sm font-semibold text-[#1C2421]">Bệnh lý tiền sử phổ biến</h3>
            {conditionBreakdown.length === 0 ? (
              <p className="mt-2 text-xs text-[#78716C]">Chưa ghi nhận bệnh lý tiền sử.</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {conditionBreakdown.map((item) => {
                  const widthPct =
                    patients.length > 0
                      ? Math.min(100, Math.round((item.count / patients.length) * 100))
                      : 0;
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#44403C]">{item.name}</span>
                        <span className="tabular-nums font-medium text-[#1C2421]">
                          {item.count} người
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE5]">
                        <div
                          className="h-full rounded-full bg-[#B47B2B]"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent 10 care records */}
      <div className="rounded-xl border border-[#E5E1D8] bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-[#EDEAE2] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#1C2421]">10 phiếu chăm sóc gần nhất</h2>
            <p className="text-xs text-[#78716C]">Bấm vào từng dòng để xem chi tiết hoặc in A4</p>
          </div>
          <button
            type="button"
            onClick={onNavigateRecords}
            className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-[#0F6B5D] hover:underline"
          >
            Xem tất cả
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {recentRecords.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-[#57534E]">Chưa có phiếu chăm sóc nào trong hệ thống.</p>
            <button
              type="button"
              onClick={onCreateRecord}
              className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F6B5D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B5247]"
            >
              <FilePlus2 className="h-4 w-4" />
              Tạo phiếu đầu tiên
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE5]">
            {recentRecords.map((r) => {
              const warnings = getRecordWarnings(r);
              const dangerWarning = warnings.find((w) => w.level === 'danger');
              return (
                <div
                  key={r.MaPhieu}
                  className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-[#FAF9F6] sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onViewRecord(r)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#1C2421]">{r.HoTen}</span>
                      <span className="font-mono text-xs text-[#78716C]">{r.MaPhieu}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534E]">
                      <span className="tabular-nums">{formatDateVN(r.NgayChamSoc)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        BMI <strong className="tabular-nums text-[#1C2421]">{r.BMI || '—'}</strong>{' '}
                        {r.PhanLoaiBMI ? `(${r.PhanLoaiBMI})` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>HA: {r.HuyetAp || '—'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{r.NhanVienChamSoc || 'Chưa ghi nhân viên'}</span>
                    </div>
                    {dangerWarning ? (
                      <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{dangerWarning.message}</span>
                      </div>
                    ) : null}
                  </button>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onOpenPrint(r)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E1D8] bg-white px-3.5 py-2 text-xs font-medium text-[#1C2421] transition-colors hover:bg-[#F3F1EC]"
                      title="Xem bản in A4 / Xuất PDF"
                    >
                      <Printer className="h-4 w-4 text-[#0F6B5D]" />
                      In A4
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewRecord(r)}
                      className="inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-xs font-semibold text-[#0F6B5D] transition-colors hover:bg-[#E6F2F0]"
                    >
                      Chi tiết
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
