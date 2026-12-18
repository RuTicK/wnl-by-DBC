'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  KeyRound,
  Mail,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  NumberTicker,
  ShimmerButton,
  SlidingTabs,
  SpotlightCard,
} from './TwentyFirstPrimitives';
import {
  DEMO_DEPARTMENTS,
  DEMO_DEPT_SUMMARY,
  DEMO_MONTHLY_CHART_12,
  DEMO_ROLE_META,
  DemoHolidayItem,
  DemoLeaveItem,
  DemoRole,
  DemoUser,
} from '../mock-demo-data';

type RangePreset = 'this_month' | 'last_month' | 'this_quarter' | 'full_year';

export function DemoAnalyticsTab({
  darkMode,
  year,
  leaves,
  employees,
  onNavigateToApprovals,
  onToast,
}: {
  darkMode: boolean;
  year: number;
  leaves: DemoLeaveItem[];
  employees: DemoUser[];
  onNavigateToApprovals: () => void;
  onToast: (msg: string) => void;
}) {
  const [startDate, setStartDate] = useState(`${year}-12-01`);
  const [endDate, setEndDate] = useState(`${year}-12-31`);
  const [preset, setPreset] = useState<RangePreset>('this_month');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const applyPreset = (p: RangePreset) => {
    setPreset(p);
    if (p === 'this_month') {
      setStartDate(`${year}-12-01`);
      setEndDate(`${year}-12-31`);
    } else if (p === 'last_month') {
      setStartDate(`${year}-11-01`);
      setEndDate(`${year}-11-30`);
    } else if (p === 'this_quarter') {
      setStartDate(`${year}-10-01`);
      setEndDate(`${year}-12-31`);
    } else {
      setStartDate(`${year}-01-01`);
      setEndDate(`${year}-12-31`);
    }
  };

  const rangeLeaves = useMemo(
    () =>
      leaves.filter(
        (l) => l.endDate >= startDate && l.startDate <= endDate
      ),
    [leaves, startDate, endDate]
  );

  const approvedDays = useMemo(
    () =>
      Number(
        rangeLeaves
          .filter((l) => l.status === 'approved')
          .reduce((acc, l) => acc + l.totalDays, 0)
          .toFixed(2)
      ),
    [rangeLeaves]
  );
  const approvedCount = rangeLeaves.filter((l) => l.status === 'approved').length;
  const pendingStep1 = rangeLeaves.filter(
    (l) => l.status === 'pending_manager' || l.status === 'pending_c_level'
  ).length;
  const pendingHr = rangeLeaves.filter((l) => l.status === 'pending_hr').length;

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((u) => {
      if (deptFilter !== 'ALL' && u.department !== deptFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.englishName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [employees, deptFilter, searchQuery]);

  const startMonth = Number(startDate.slice(5, 7)) || 1;
  const endMonth = Number(endDate.slice(5, 7)) || 12;

  return (
    <div className="space-y-5">
      {/* Header + Date Range Filter Bar + 2 CSV Exports */}
      <SpotlightCard darkMode={darkMode} className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-500 shrink-0">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold">สถิติการลา &amp; โควต้าพนักงาน</h2>
                <span className="rounded-full bg-blue-500/15 text-blue-500 px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                  {startDate} – {endDate}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                เลือกช่วงวันที่เพื่อดูข้อมูลและส่งออกรายงาน (Export Excel/CSV) ตามช่วงที่เลือก
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onToast(`Export สรุปโควต้าช่วง ${startDate} ถึง ${endDate} (CSV Demo) สำเร็จ`)
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                darkMode
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Export สรุปโควต้า (Excel/CSV)</span>
            </button>

            <ShimmerButton
              onClick={() =>
                onToast(`Export ประวัติการลาช่วง ${startDate} ถึง ${endDate} (CSV Demo) สำเร็จ`)
              }
            >
              <Download className="h-4 w-4" />
              <span>Export ประวัติการลา (Excel/CSV)</span>
            </ShimmerButton>
          </div>
        </div>

        <div
          className={`border-t pt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            darkMode ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
              <Calendar className="h-3.5 w-3.5 text-blue-500" />
              ช่วงวันที่ดูข้อมูล &amp; Export:
            </span>
            <label
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${
                darkMode
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-700'
              }`}
            >
              <span className="text-zinc-400">ตั้งแต่</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent font-semibold focus:outline-hidden tabular-nums"
              />
            </label>
            <label
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${
                darkMode
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-700'
              }`}
            >
              <span className="text-zinc-400">ถึง</span>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent font-semibold focus:outline-hidden tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <SlidingTabs<RangePreset>
              darkMode={darkMode}
              value={preset}
              onChange={applyPreset}
              items={[
                { id: 'this_month', label: 'เดือนนี้' },
                { id: 'last_month', label: 'เดือนที่แล้ว' },
                { id: 'this_quarter', label: 'ไตรมาสนี้' },
                { id: 'full_year', label: `ทั้งปี ${year}` },
              ]}
            />
            {preset !== 'full_year' && (
              <button
                type="button"
                onClick={() => applyPreset('full_year')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                รีเซ็ต
              </button>
            )}
            <span className="rounded-lg bg-blue-500/10 text-blue-500 px-2.5 py-1.5 text-[11px] font-semibold tabular-nums">
              พบใบลาในช่วงนี้ {rangeLeaves.length} รายการ
            </span>
          </div>
        </div>
      </SpotlightCard>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard darkMode={darkMode} spotlightColor="rgba(16,185,129,0.16)" className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>อนุมัติแล้วรวม</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <NumberTicker
              value={approvedDays}
              decimals={approvedDays % 1 === 0 ? 0 : 1}
              className="text-2xl sm:text-3xl font-bold"
            />
            <span className="text-xs text-zinc-400">วัน ({approvedCount} รายการ)</span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-500 font-medium">
            อนุมัติครบ 2 ขั้นตอนแล้ว
          </div>
        </SpotlightCard>

        <button type="button" onClick={onNavigateToApprovals} className="text-left cursor-pointer">
          <SpotlightCard darkMode={darkMode} spotlightColor="rgba(245,158,11,0.16)" className="p-5 h-full">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>รออนุมัติขั้นที่ 1 (Manager/C-Level)</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <NumberTicker value={pendingStep1} className="text-2xl sm:text-3xl font-bold text-amber-500" />
              <span className="text-xs text-zinc-400">รายการ</span>
            </div>
            <div className="mt-2 text-[11px] text-amber-500 font-semibold">
              คลิกไปหน้าอนุมัติ →
            </div>
          </SpotlightCard>
        </button>

        <button type="button" onClick={onNavigateToApprovals} className="text-left cursor-pointer">
          <SpotlightCard darkMode={darkMode} spotlightColor="rgba(59,130,246,0.16)" className="p-5 h-full">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>รอ HR อนุมัติ (ขั้นที่ 2/2)</span>
              <Clock className="h-4 w-4 text-blue-500" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <NumberTicker value={pendingHr} className="text-2xl sm:text-3xl font-bold text-blue-500" />
              <span className="text-xs text-zinc-400">รายการ</span>
            </div>
            <div className="mt-2 text-[11px] text-blue-500 font-semibold">
              ผ่านขั้นที่ 1 แล้ว →
            </div>
          </SpotlightCard>
        </button>

        <SpotlightCard darkMode={darkMode} className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>จำนวนพนักงานในสังกัด</span>
            <Users className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <NumberTicker value={employees.length} className="text-2xl sm:text-3xl font-bold" />
            <span className="text-xs text-zinc-400">คน</span>
          </div>
          <div className="mt-2 text-[11px] text-zinc-400">
            ครอบคลุม {DEMO_DEPARTMENTS.length} ฝ่ายหลัก
          </div>
        </SpotlightCard>
      </div>

      {/* Charts Row: 12-Month Chart + Department Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SpotlightCard darkMode={darkMode} className="xl:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">กราฟสรุปวันลารายเดือน (ม.ค. – ธ.ค.)</h3>
              <p className="text-xs text-zinc-400">ไฮไลต์เฉพาะเดือนที่อยู่ในช่วงวันที่เลือก</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> ป่วย</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> กิจ</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> พักร้อน</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" /> WFH</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="grid grid-cols-12 gap-1.5 items-end h-52 min-w-[440px] pt-4 pb-2 border-b border-zinc-200/70 dark:border-zinc-800">
              {DEMO_MONTHLY_CHART_12.map((m, idx) => {
                const mNum = idx + 1;
                const inRange = mNum >= startMonth && mNum <= endMonth;
                const total = Number((m.sick + m.personal + m.vacation + m.wfh).toFixed(1));
                const hPct = Math.min(100, Math.max(14, (total / 18) * 100));
                return (
                  <div
                    key={m.month}
                    className={`flex flex-col items-center justify-end h-full gap-1 transition-opacity ${
                      inRange ? 'opacity-100' : 'opacity-25'
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-zinc-400 tabular-nums">
                      {inRange ? total : ''}
                    </span>
                    <div
                      className={`w-full max-w-[26px] h-36 rounded-md flex flex-col justify-end overflow-hidden ${
                        darkMode ? 'bg-zinc-800/70' : 'bg-zinc-100'
                      }`}
                    >
                      <div
                        style={{ height: `${hPct}%` }}
                        className="w-full flex flex-col justify-end rounded-md overflow-hidden"
                      >
                        <div style={{ flexGrow: m.sick }} className="bg-rose-500" />
                        <div style={{ flexGrow: m.personal }} className="bg-amber-500" />
                        <div style={{ flexGrow: m.vacation }} className="bg-sky-500" />
                        <div style={{ flexGrow: m.wfh }} className="bg-blue-600" />
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-zinc-400">{m.month}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard darkMode={darkMode} className="xl:col-span-5 p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold">สถิติแยกตามแผนก (Department Summary)</h3>
            <p className="text-xs text-zinc-400">เปรียบเทียบวันลาที่ใช้ในแต่ละฝ่าย</p>
          </div>
          <div className="space-y-3.5">
            {DEMO_DEPT_SUMMARY.map((d) => {
              const total = d.sick + d.personal + d.vacation;
              const pct = Math.min(100, Math.max(12, (total / 14) * 100));
              return (
                <div key={d.dept} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-zinc-400" />
                      {d.dept}
                      <span className="text-zinc-400 font-normal">({d.headcount} คน)</span>
                    </span>
                    <span className="font-bold text-blue-500 tabular-nums">รวม {total} วัน</span>
                  </div>
                  <div className={`h-2 rounded-full overflow-hidden ${darkMode ? 'bg-zinc-800' : 'bg-zinc-100'}`}>
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                    />
                  </div>
                  <div className="flex gap-3 text-[11px] text-zinc-400 tabular-nums">
                    <span>ป่วย {d.sick}</span>
                    <span>กิจ {d.personal}</span>
                    <span>พักร้อน {d.vacation}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </SpotlightCard>
      </div>

      {/* Employee Quota Table with Dept Filter + Search */}
      <SpotlightCard darkMode={darkMode} className="overflow-hidden">
        <div
          className={`p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            darkMode ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <div>
            <h3 className="text-sm sm:text-base font-bold">
              ตารางสรุปโควต้าวันลาคงเหลือรายบุคคล (ปี {year})
            </h3>
            <p className="text-xs text-zinc-400">
              เก็บเฉพาะข้อมูลตามหลัก PDPA พร้อมกรองตามฝ่ายและค้นหาชื่อ/อีเมล
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                darkMode
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-200'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-700'
              }`}
            >
              <option value="ALL">ทุกแผนก ({employees.length} คน)</option>
              {DEMO_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  แผนก {d}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ/อีเมล..."
                className={`rounded-xl border pl-8 pr-7 py-2 text-xs focus:outline-hidden focus:border-blue-500 ${
                  darkMode
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className={`border-b text-zinc-400 font-semibold whitespace-nowrap ${
                  darkMode ? 'bg-zinc-950/60 border-zinc-800' : 'bg-zinc-50 border-zinc-100'
                }`}
              >
                <th className="py-3 px-5">พนักงาน (TH / EN / Email)</th>
                <th className="py-3 px-4">ฝ่าย / ตำแหน่ง</th>
                <th className="py-3 px-3 text-center">ลาป่วย</th>
                <th className="py-3 px-3 text-center">ลากิจ</th>
                <th className="py-3 px-3 text-center">พักร้อน</th>
                <th className="py-3 px-4 text-center">รออนุมัติ</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${darkMode ? 'divide-zinc-800/80' : 'divide-zinc-100'}`}>
              {filteredEmployees.map((emp) => {
                const roleMeta = DEMO_ROLE_META[emp.role];
                const pendingDays = leaves
                  .filter(
                    (l) =>
                      l.userId === emp.id &&
                      (l.status === 'pending_manager' ||
                        l.status === 'pending_c_level' ||
                        l.status === 'pending_hr')
                  )
                  .reduce((acc, l) => acc + l.totalDays, 0);
                return (
                  <tr
                    key={emp.id}
                    className={darkMode ? 'hover:bg-zinc-900/60' : 'hover:bg-zinc-50/70'}
                  >
                    <td className="py-3 px-5">
                      <div className="font-semibold text-sm">{emp.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        {emp.englishName} · {emp.email}
                      </div>
                      {emp.secondaryEmail && (
                        <div className="text-[11px] text-indigo-500">↳ {emp.secondaryEmail}</div>
                      )}
                      <span
                        className={`mt-1 inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          darkMode ? roleMeta.badgeDark : roleMeta.badgeLight
                        }`}
                      >
                        {roleMeta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{emp.department}</div>
                      <div className="text-[11px] text-zinc-400">{emp.position}</div>
                      {emp.managedDepartments && emp.managedDepartments.length > 0 && (
                        <div className="text-[10px] text-amber-500 mt-0.5">
                          ดูแลฝ่าย: {emp.managedDepartments.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      <span className="font-bold">28.5</span>
                      <span className="text-zinc-400"> / 30</span>
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      <span className="font-bold">2.5</span>
                      <span className="text-zinc-400"> / 3</span>
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      <span className="font-bold">4</span>
                      <span className="text-zinc-400"> / 6</span>
                    </td>
                    <td className="py-3 px-4 text-center tabular-nums">
                      {pendingDays > 0 ? (
                        <span className="rounded-full bg-amber-500/15 text-amber-500 px-2.5 py-0.5 font-semibold">
                          {pendingDays === 0.5 ? '4 ชม.' : `${pendingDays} วัน`}
                        </span>
                      ) : (
                        <span className="text-zinc-400">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SpotlightCard>
    </div>
  );
}

export function DemoManagementTab({
  darkMode,
  activeRole,
  employees,
  holidays,
  onOpenAddEmployee,
  onOpenEditEmployee,
  onDeleteEmployee,
  onOpenAddHoliday,
  onDeleteHoliday,
  onOpenSystemSettings,
}: {
  darkMode: boolean;
  activeRole: DemoRole;
  employees: DemoUser[];
  holidays: DemoHolidayItem[];
  onOpenAddEmployee: () => void;
  onOpenEditEmployee: (emp: DemoUser) => void;
  onDeleteEmployee: (id: string) => void;
  onOpenAddHoliday: () => void;
  onDeleteHoliday: (id: string) => void;
  onOpenSystemSettings: () => void;
}) {
  const [subTab, setSubTab] = useState<'EMPLOYEES' | 'HOLIDAYS'>('EMPLOYEES');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'ALL' && e.department !== deptFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q)
      );
    });
  }, [employees, deptFilter, search]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation + Primary Actions */}
      <SpotlightCard darkMode={darkMode} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SlidingTabs<'EMPLOYEES' | 'HOLIDAYS'>
          darkMode={darkMode}
          value={subTab}
          onChange={setSubTab}
          items={[
            {
              id: 'EMPLOYEES',
              label: 'จัดการรายชื่อพนักงาน',
              badge: employees.length,
              icon: <Users className="h-3.5 w-3.5" />,
            },
            {
              id: 'HOLIDAYS',
              label: 'จัดการวันหยุดบริษัท',
              badge: holidays.length,
              icon: <Sparkles className="h-3.5 w-3.5" />,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          {activeRole === 'admin' && (
            <button
              type="button"
              onClick={onOpenSystemSettings}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition ${
                darkMode
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Settings className="h-3.5 w-3.5 text-blue-500" />
              <span>ตั้งค่าระบบ (Admin)</span>
            </button>
          )}

          {subTab === 'EMPLOYEES' ? (
            <ShimmerButton onClick={onOpenAddEmployee}>
              <UserPlus className="h-3.5 w-3.5" />
              <span>เพิ่มพนักงานใหม่</span>
            </ShimmerButton>
          ) : (
            <ShimmerButton onClick={onOpenAddHoliday}>
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มวันหยุดใหม่</span>
            </ShimmerButton>
          )}
        </div>
      </SpotlightCard>

      {/* Admin Connection Status Strip */}
      {activeRole === 'admin' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Google Sheets DB', status: 'เชื่อมต่อแล้ว', icon: <ShieldCheck className="h-4 w-4 text-emerald-500" /> },
            { label: 'Google OAuth Login', status: 'เปิดใช้งาน', icon: <KeyRound className="h-4 w-4 text-blue-500" /> },
            { label: 'SMTP Email Alert', status: 'พร้อมส่งเมล', icon: <Mail className="h-4 w-4 text-violet-500" /> },
            { label: 'Google Chat (แชท 1)', status: 'เชื่อมต่อแล้ว', icon: <MessageSquare className="h-4 w-4 text-amber-500" /> },
          ].map((c) => (
            <SpotlightCard key={c.label} darkMode={darkMode} className="p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {c.icon}
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{c.label}</div>
                  <div className="text-[10px] text-emerald-500 font-semibold">{c.status}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSystemSettings}
                className="text-[11px] font-semibold text-blue-500 hover:underline cursor-pointer shrink-0"
              >
                ตั้งค่า
              </button>
            </SpotlightCard>
          ))}
        </div>
      )}

      {/* Employees Table */}
      {subTab === 'EMPLOYEES' && (
        <SpotlightCard darkMode={darkMode} className="overflow-hidden">
          <div
            className={`p-4 border-b flex flex-wrap items-center justify-between gap-2 ${
              darkMode ? 'border-zinc-800' : 'border-zinc-100'
            }`}
          >
            <div className="text-xs font-semibold text-zinc-400">
              ทั้งหมด {filteredEmployees.length} คน (รองรับ 5 ฝ่าย: AE, สำนักงาน, Consult, Marketing&amp;BD, IT)
            </div>
            <div className="flex items-center gap-2">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <option value="ALL">ทุกฝ่าย</option>
                {DEMO_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    ฝ่าย {d}
                  </option>
                ))}
              </select>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาพนักงาน..."
                className={`rounded-xl border px-3 py-1.5 text-xs focus:outline-hidden focus:border-blue-500 ${
                  darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              />
            </div>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
            {filteredEmployees.map((emp) => {
              const roleMeta = DEMO_ROLE_META[emp.role];
              return (
                <div
                  key={emp.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-xl bg-gradient-to-br ${emp.avatarBg} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                    >
                      {emp.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold">{emp.name}</span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            darkMode ? roleMeta.badgeDark : roleMeta.badgeLight
                          }`}
                        >
                          {roleMeta.label}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 truncate">
                        {emp.email} · ฝ่าย {emp.department} · {emp.position}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenEditEmployee(emp)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                        darkMode
                          ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200'
                          : 'border-zinc-200 hover:bg-zinc-50 text-zinc-700'
                      }`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>แก้ไข</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEmployee(emp.id)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                        darkMode
                          ? 'border-rose-500/35 text-rose-300 hover:bg-rose-500/15'
                          : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ลบ</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </SpotlightCard>
      )}

      {/* Holidays List */}
      {subTab === 'HOLIDAYS' && (
        <SpotlightCard darkMode={darkMode} className="overflow-hidden">
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
            {holidays.map((h) => (
              <div
                key={h.id}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-emerald-500/15 text-emerald-500 px-3 py-1.5 text-xs font-bold tabular-nums">
                    {h.date}
                  </span>
                  <span className="text-sm font-semibold">{h.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteHoliday(h.id)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    darkMode
                      ? 'border-rose-500/35 text-rose-300 hover:bg-rose-500/15'
                      : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>ลบ</span>
                </button>
              </div>
            ))}
          </div>
        </SpotlightCard>
      )}
    </div>
  );
}
