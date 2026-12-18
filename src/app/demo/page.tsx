'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Command,
  Download,
  EyeOff,
  Home,
  Inbox,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import {
  CommandActionItem,
  CommandPalette,
  MiniSparkline,
  NumberTicker,
  ShimmerButton,
  SlidingTabs,
  SpotlightCard,
  StatusPulse,
} from './components/TwentyFirstPrimitives';
import {
  DEMO_DEPT_SUMMARY,
  DEMO_LEAVE_TYPE_META,
  DEMO_MONTHLY_CHART,
  DEMO_USERS,
  DemoLeaveItem,
  DemoLeaveType,
  DemoRole,
  INITIAL_DEMO_LEAVES,
} from './mock-demo-data';

type DemoSection = 'WORKSPACE' | 'CALENDAR' | 'APPROVALS' | 'ANALYTICS';
type CheckInMode = 'office' | 'wfh' | 'offsite';
type DurationOption = 'full' | 'half_morning' | 'half_afternoon' | 'hourly';
type RangePreset = 'this_month' | 'this_quarter' | 'full_year';

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export default function TwentyFirstDemoPage() {
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<DemoRole>('employee');
  const [activeSection, setActiveSection] = useState<DemoSection>('WORKSPACE');
  const [commandOpen, setCommandOpen] = useState(false);

  // Interactive demo state
  const [leaves, setLeaves] = useState<DemoLeaveItem[]>(INITIAL_DEMO_LEAVES);
  const [checkedInMode, setCheckedInMode] = useState<CheckInMode | null>(null);
  const [checkInTime, setCheckInTime] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<CheckInMode>('office');
  const [meetLink, setMeetLink] = useState('https://meet.google.com/dbc-standup');
  const [offsitePlace, setOffsitePlace] = useState('บูธ QSNCC Hall 2');
  const [offsiteCompanions, setOffsiteCompanions] = useState('ปาล์มมี่, บอส');

  // Calendar state (Dec 2026: Dec 1 is Tuesday -> offset 2)
  const [selectedDay, setSelectedDay] = useState<number>(18);

  // Analytics date range state
  const [rangePreset, setRangePreset] = useState<RangePreset>('this_month');

  // Slide-over Leave Request Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reqType, setReqType] = useState<DemoLeaveType>('vacation');
  const [reqDuration, setReqDuration] = useState<DurationOption>('full');
  const [reqHours, setReqHours] = useState<number>(3);
  const [reqDay, setReqDay] = useState<number>(28);
  const [reqReason, setReqReason] = useState('');

  // Toast notification
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  // Global Cmd+K / Ctrl+K shortcut for 21st.dev Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentUser = DEMO_USERS[activeRole];

  // Role-scoped leaves (respecting department-only privacy for employee & manager!)
  const visibleLeaves = useMemo(() => {
    if (activeRole === 'hr') return leaves;
    return leaves.filter(
      (lv) => lv.department === currentUser.department || lv.userId === currentUser.id
    );
  }, [leaves, activeRole, currentUser]);

  const pendingActionCount = useMemo(() => {
    if (activeRole === 'manager') {
      return visibleLeaves.filter((l) => l.status === 'pending_manager').length;
    }
    if (activeRole === 'hr') {
      return leaves.filter((l) => l.status === 'pending_hr').length;
    }
    return visibleLeaves.filter(
      (l) =>
        l.userId === currentUser.id &&
        (l.status === 'pending_manager' || l.status === 'pending_hr')
    ).length;
  }, [visibleLeaves, leaves, activeRole, currentUser.id]);

  // Live quota metrics
  const quotaCards = useMemo(() => {
    const types: DemoLeaveType[] = ['sick', 'personal', 'vacation', 'wfh'];
    return types.map((t) => {
      const meta = DEMO_LEAVE_TYPE_META[t];
      const extraApproved = leaves
        .filter(
          (l) =>
            l.userId === DEMO_USERS.employee.id &&
            l.leaveType === t &&
            l.status === 'approved' &&
            !INITIAL_DEMO_LEAVES.some((orig) => orig.id === l.id)
        )
        .reduce((acc, l) => acc + l.totalDays, 0);
      const used = Number((meta.used + extraApproved).toFixed(2));
      const remaining = meta.quota > 0 ? Math.max(0, Number((meta.quota - used).toFixed(2))) : 0;
      const pct = meta.quota > 0 ? Math.min(100, Math.round((used / meta.quota) * 100)) : 35;
      return { type: t, meta, used, remaining, pct };
    });
  }, [leaves]);

  // Analytics multiplier by range preset
  const rangeFactor = rangePreset === 'this_month' ? 1 : rangePreset === 'this_quarter' ? 2.6 : 5.4;
  const rangeLabel =
    rangePreset === 'this_month'
      ? '1 ธ.ค. – 31 ธ.ค. 2026'
      : rangePreset === 'this_quarter'
        ? '1 ต.ค. – 31 ธ.ค. 2026'
        : 'ประจำปี 2026';

  const handleCheckIn = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setCheckedInMode(selectedMode);
    setCheckInTime(`${hh}:${mm} น.`);
    const modeText =
      selectedMode === 'office'
        ? 'เข้าออฟฟิศ'
        : selectedMode === 'wfh'
          ? 'WFH (แจ้งแชทพร้อมลิงก์ Meet แล้ว)'
          : `ออกนอกสถานที่: ${offsitePlace}${offsiteCompanions ? ` (ไปกับ ${offsiteCompanions})` : ''}`;
    showToast(`เช็กอินสำเร็จเวลา ${hh}:${mm} น. — ${modeText}`);
  };

  const handleCheckOut = () => {
    setCheckedInMode(null);
    setCheckInTime(null);
    showToast('บันทึกเวลา Check-out เลิกงานเรียบร้อยแล้ว');
  };

  const handleApproveLeave = (id: string) => {
    setLeaves((prev) =>
      prev.map((lv) => {
        if (lv.id !== id) return lv;
        if (lv.status === 'pending_manager') {
          showToast(
            `อนุมัติขั้นที่ 1 แล้ว (#${lv.id}) — ส่ง Email แจ้ง HR ดำเนินการขั้นที่ 2`
          );
          return {
            ...lv,
            status: 'pending_hr',
            step1By: currentUser.name,
            waitingFor: 'ศิริพร บริหารงาน (HR)',
          };
        }
        if (lv.status === 'pending_hr') {
          const notifyOfficeCLevel = lv.leaveType !== 'wfh';
          showToast(
            `อนุมัติสมบูรณ์ (#${lv.id}) — ส่งแชท 1 + Email แจ้งพนักงาน${
              notifyOfficeCLevel ? ' + แจ้ง C-Level ฝ่ายสำนักงานแล้ว' : ''
            }`
          );
          return {
            ...lv,
            status: 'approved',
            step2By: currentUser.name,
            waitingFor: 'อนุมัติครบแล้ว',
            officeCLevelNotified: notifyOfficeCLevel,
          };
        }
        return lv;
      })
    );
  };

  const handleRejectLeave = (id: string) => {
    setLeaves((prev) =>
      prev.map((lv) =>
        lv.id === id
          ? { ...lv, status: 'rejected', waitingFor: 'ไม่อนุมัติ' }
          : lv
      )
    );
    showToast(`ไม่อนุมัติใบลา #${id} — คืนโควต้าที่กันไว้และส่ง Email แจ้งพนักงานแล้ว`);
  };

  const handleSubmitNewLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const totalDays =
      reqDuration === 'full'
        ? 1
        : reqDuration === 'hourly'
          ? Number((reqHours / 8).toFixed(3))
          : 0.5;
    const durationLabel =
      reqDuration === 'full'
        ? 'เต็มวัน'
        : reqDuration === 'half_morning'
          ? 'ครึ่งวันเช้า'
          : reqDuration === 'half_afternoon'
            ? 'ครึ่งวันบ่าย'
            : `รายชั่วโมง (${reqHours} ชม.)`;
    const hoursLabel =
      reqDuration === 'full'
        ? '1 วัน'
        : reqDuration === 'hourly'
          ? `${reqHours} ชั่วโมง`
          : '4 ชั่วโมง';

    const newItem: DemoLeaveItem = {
      id: `LV-2026-${Math.floor(110 + Math.random() * 880)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      department: currentUser.department,
      leaveType: reqType,
      durationLabel,
      dateLabel: `${reqDay} ธ.ค. 2026`,
      dayOfMonth: reqDay,
      totalDays,
      hoursLabel,
      reason: reqReason.trim() || 'ยื่นใบลาทดสอบจากหน้า 21st.dev Demo',
      status: activeRole === 'employee' ? 'pending_manager' : 'pending_hr',
      waitingFor:
        activeRole === 'employee'
          ? 'กิตติพงศ์ วรโชติ (หัวหน้าฝ่าย IT)'
          : 'ศิริพร บริหารงาน (HR)',
    };

    setLeaves((prev) => [newItem, ...prev]);
    setDrawerOpen(false);
    setReqReason('');
    showToast(
      `ยื่นใบ${DEMO_LEAVE_TYPE_META[reqType].label} (${hoursLabel}) สำเร็จ — ส่ง Email แจ้งผู้อนุมัติแล้ว`
    );
  };

  const commandActions: CommandActionItem[] = [
    {
      id: 'new-leave',
      label: 'ยื่นใบลาใหม่',
      hint: 'เปิดฟอร์มยื่นลาป่วย ลากิจ พักร้อน หรือ WFH',
      group: 'Action',
      icon: <CalendarPlus className="h-3.5 w-3.5" />,
      onSelect: () => setDrawerOpen(true),
    },
    {
      id: 'go-workspace',
      label: 'ไปที่หน้า Workspace (ภาพรวม)',
      hint: 'เช็กอินรายวัน โควต้า และสถานะใบลา',
      group: 'Navigate',
      icon: <Home className="h-3.5 w-3.5" />,
      onSelect: () => setActiveSection('WORKSPACE'),
    },
    {
      id: 'go-calendar',
      label: 'ไปที่ปฏิทินวันลาของทีม',
      hint: 'ดูวันลาแบบแยกสิทธิ์ตามฝ่าย',
      group: 'Navigate',
      icon: <Calendar className="h-3.5 w-3.5" />,
      onSelect: () => setActiveSection('CALENDAR'),
    },
    {
      id: 'go-approvals',
      label: 'ไปที่คิวอนุมัติ & ประวัติการลา',
      hint: 'พิจารณาใบลาและดูสายการอนุมัติ',
      group: 'Navigate',
      icon: <Inbox className="h-3.5 w-3.5" />,
      onSelect: () => setActiveSection('APPROVALS'),
    },
    {
      id: 'go-analytics',
      label: 'ไปที่แดชบอร์ดสถิติ & Export',
      hint: 'เลือกช่วงวันที่และส่งออกรายงาน',
      group: 'Navigate',
      icon: <BarChart3 className="h-3.5 w-3.5" />,
      onSelect: () => {
        setActiveRole('hr');
        setActiveSection('ANALYTICS');
      },
    },
    {
      id: 'toggle-theme',
      label: darkMode ? 'สลับเป็น Light Mode' : 'สลับเป็น Dark Mode',
      hint: 'ทดลองธีมสว่าง/มืดสไตล์ 21st.dev',
      group: 'Theme',
      icon: darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />,
      onSelect: () => setDarkMode((d) => !d),
    },
  ];

  // December 2026 calendar cells (31 days, starts Tuesday = offset 2)
  const decCells = useMemo(() => {
    const cells: Array<{ day: number | null; isWeekend: boolean; dayLeaves: DemoLeaveItem[] }> = [
      { day: null, isWeekend: false, dayLeaves: [] },
      { day: null, isWeekend: false, dayLeaves: [] },
    ];
    for (let d = 1; d <= 31; d++) {
      const dow = (d + 1) % 7; // Dec 1 2026 is Tue (2)
      cells.push({
        day: d,
        isWeekend: dow === 0 || dow === 6,
        dayLeaves: visibleLeaves.filter(
          (lv) => lv.status !== 'rejected' && lv.dayOfMonth === d
        ),
      });
    }
    return cells;
  }, [visibleLeaves]);

  const selectedDayLeaves = useMemo(
    () =>
      visibleLeaves.filter(
        (lv) => lv.status !== 'rejected' && lv.dayOfMonth === selectedDay
      ),
    [visibleLeaves, selectedDay]
  );

  const navItems: Array<{
    id: DemoSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'WORKSPACE', label: 'ภาพรวม & เช็กอิน', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
    { id: 'CALENDAR', label: 'ปฏิทินทีม', icon: <Calendar className="h-4 w-4 shrink-0" /> },
    {
      id: 'APPROVALS',
      label: 'คำขอ & อนุมัติ',
      icon: <Inbox className="h-4 w-4 shrink-0" />,
      badge: pendingActionCount,
    },
    { id: 'ANALYTICS', label: 'สถิติ & Export', icon: <BarChart3 className="h-4 w-4 shrink-0" /> },
  ];

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        darkMode
          ? 'bg-[#09090B] text-zinc-100'
          : 'bg-[#FAFAFB] text-zinc-900'
      }`}
    >
      {/* Subtle 21st.dev Ambient Mesh Background */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-60"
        style={{
          backgroundImage: darkMode
            ? 'radial-gradient(circle at 18% 0%, rgba(37,99,235,0.14), transparent 36%), radial-gradient(circle at 86% 12%, rgba(99,102,241,0.10), transparent 34%)'
            : 'radial-gradient(circle at 18% 0%, rgba(37,99,235,0.07), transparent 38%), radial-gradient(circle at 86% 8%, rgba(14,165,233,0.06), transparent 34%)',
        }}
      />

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Collapsible Sidebar (21st.dev Shell Pattern) */}
        <aside
          className={`hidden lg:flex flex-col border-r transition-all duration-300 sticky top-0 h-screen shrink-0 ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          } ${
            darkMode
              ? 'bg-zinc-950/85 border-zinc-800/80 backdrop-blur-md'
              : 'bg-white/85 border-zinc-200/80 backdrop-blur-md'
          }`}
        >
          {/* Brand Row */}
          <div
            className={`flex items-center justify-between h-16 px-4 border-b ${
              darkMode ? 'border-zinc-800/80' : 'border-zinc-100'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shrink-0">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <div className="text-sm font-bold tracking-tight truncate">
                    วัน-นี้-ลา <span className="text-blue-500">v2</span>
                  </div>
                  <div className="text-[10px] font-medium text-zinc-400 truncate">
                    21st.dev Design Mockup
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className={`rounded-lg p-1.5 transition cursor-pointer ${
                darkMode
                  ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700'
              }`}
              title={sidebarCollapsed ? 'ขยายแถบด้านข้าง' : 'ย่อแถบด้านข้าง'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 p-3 space-y-1">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Workspace
              </div>
            )}
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? darkMode
                        ? 'bg-zinc-800/90 text-white shadow-xs'
                        : 'bg-blue-50/90 text-blue-700 border border-blue-200/60'
                      : darkMode
                        ? 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                        : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900'
                  }`}
                  title={item.label}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-blue-600 text-white'
                          : darkMode
                            ? 'bg-zinc-800 text-zinc-300'
                            : 'bg-zinc-200/80 text-zinc-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom User Profile & Back Link */}
          <div
            className={`p-3 border-t space-y-2.5 ${
              darkMode ? 'border-zinc-800/80' : 'border-zinc-100'
            }`}
          >
            {!sidebarCollapsed && (
              <div
                className={`rounded-xl p-2.5 border ${
                  darkMode
                    ? 'bg-zinc-900/70 border-zinc-800'
                    : 'bg-zinc-50/90 border-zinc-200/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${currentUser.avatarBg} text-xs font-bold text-white shrink-0`}
                  >
                    {currentUser.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {currentUser.roleLabel} · ฝ่าย {currentUser.department}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <Link
              href="/"
              className={`w-full flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                darkMode
                  ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-900'
                  : 'border-zinc-200/90 text-zinc-600 hover:bg-zinc-100/80'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              {!sidebarCollapsed && <span>กลับหน้าระบบหลัก</span>}
            </Link>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Glass Header */}
          <header
            className={`sticky top-0 z-30 h-16 border-b backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 ${
              darkMode
                ? 'bg-zinc-950/75 border-zinc-800/80'
                : 'bg-white/75 border-zinc-200/75'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="เปิดเมนู"
              >
                <Menu className="h-5 w-5" />
              </button>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  darkMode
                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                    : 'bg-blue-50 border-blue-200/80 text-blue-700'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>21st.dev Redesign Demo</span>
              </span>

              <div className="hidden md:flex items-center gap-2 pl-1">
                <StatusPulse color="emerald" label="ข้อมูลจำลอง (แยกจากระบบหลัก)" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Role Preview Switcher */}
              <div className="hidden xl:block">
                <SlidingTabs<DemoRole>
                  darkMode={darkMode}
                  value={activeRole}
                  onChange={setActiveRole}
                  items={[
                    { id: 'employee', label: 'พนักงานทั่วไป' },
                    { id: 'manager', label: 'หัวหน้าฝ่าย IT' },
                    { id: 'hr', label: 'HR / Admin' },
                  ]}
                />
              </div>

              {/* Cmd+K Search Trigger */}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className={`hidden sm:inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  darkMode
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    : 'bg-zinc-50/90 border-zinc-200/90 text-zinc-500 hover:border-zinc-300 hover:text-zinc-800'
                }`}
              >
                <Command className="h-3.5 w-3.5" />
                <span>ค้นหาคำสั่ง...</span>
                <kbd
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold ${
                    darkMode ? 'bg-zinc-800 text-zinc-400' : 'bg-white border border-zinc-200 text-zinc-400'
                  }`}
                >
                  ⌘K
                </kbd>
              </button>

              {/* Light / Dark Mode Switch */}
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className={`rounded-xl border p-2 transition cursor-pointer ${
                  darkMode
                    ? 'bg-zinc-900 border-zinc-800 text-amber-300 hover:bg-zinc-800'
                    : 'bg-white border-zinc-200/90 text-zinc-600 hover:bg-zinc-100'
                }`}
                title="สลับ Light / Dark Mode"
                aria-label="สลับธีมสว่างและมืด"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Shimmer CTA */}
              <ShimmerButton onClick={() => setDrawerOpen(true)}>
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>ยื่นใบลา</span>
              </ShimmerButton>
            </div>
          </header>

          {/* Mobile Role Switcher & Section Bar */}
          <div className="xl:hidden px-4 pt-3 flex flex-wrap items-center justify-between gap-2">
            <SlidingTabs<DemoRole>
              darkMode={darkMode}
              value={activeRole}
              onChange={setActiveRole}
              items={[
                { id: 'employee', label: 'พนักงาน' },
                { id: 'manager', label: 'หัวหน้าฝ่าย' },
                { id: 'hr', label: 'HR/Admin' },
              ]}
            />
          </div>

          {/* Main Stage */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto space-y-6">
            {/* Hero Greeting Row */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-zinc-400">
                  วันศุกร์ที่ 18 ธันวาคม 2026 · มุมมอง: {currentUser.roleLabel} (ฝ่าย {currentUser.department})
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight mt-0.5">
                  สวัสดีคุณ {currentUser.name}
                </h1>
              </div>

              <div className="flex items-center gap-2 lg:hidden overflow-x-auto pb-1">
                <SlidingTabs<DemoSection>
                  darkMode={darkMode}
                  value={activeSection}
                  onChange={setActiveSection}
                  items={navItems.map((n) => ({
                    id: n.id,
                    label: n.label,
                    badge: n.badge,
                  }))}
                />
              </div>
            </div>

            {/* ============================================================
                SECTION 1: WORKSPACE (21st.dev BENTO GRID)
               ============================================================ */}
            {activeSection === 'WORKSPACE' && (
              <div className="space-y-5">
                {/* 4 Spotlight Quota KPI Bento Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {quotaCards.map(({ type, meta, used, remaining, pct }) => (
                    <SpotlightCard
                      key={type}
                      darkMode={darkMode}
                      spotlightColor={`${meta.color}22`}
                      className="p-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            darkMode ? meta.pillDark : meta.pillLight
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                        <MiniSparkline points={meta.sparkline} stroke={meta.color} />
                      </div>

                      <div className="mt-4 flex items-baseline gap-1.5">
                        {meta.quota > 0 ? (
                          <>
                            <NumberTicker
                              value={remaining}
                              decimals={remaining % 1 === 0 ? 0 : 1}
                              className="text-3xl font-bold tracking-tight"
                            />
                            <span className="text-xs font-medium text-zinc-400">
                              / {meta.quota} วันคงเหลือ
                            </span>
                          </>
                        ) : (
                          <>
                            <NumberTicker
                              value={used}
                              decimals={0}
                              className="text-3xl font-bold tracking-tight"
                            />
                            <span className="text-xs font-medium text-zinc-400">
                              วัน (ไม่จำกัดโควต้า)
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-3.5 space-y-1.5">
                        <div
                          className={`h-1.5 w-full rounded-full overflow-hidden ${
                            darkMode ? 'bg-zinc-800' : 'bg-zinc-100'
                          }`}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: meta.color }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
                          <span>
                            ใช้ไปแล้ว {used === 0.5 ? '4 ชั่วโมง' : `${used} วัน`}
                          </span>
                          <span>{meta.quota > 0 ? `${pct}%` : 'Active'}</span>
                        </div>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>

                {/* Main Bento Row: Check-In Tile (5 cols) + Approval Pipeline & Team Privacy (7 cols) */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  {/* Interactive Quick Check-In Bento Card */}
                  <SpotlightCard
                    darkMode={darkMode}
                    spotlightColor="rgba(16, 185, 129, 0.14)"
                    className="xl:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Daily Attendance
                          </div>
                          <h2 className="text-base font-bold tracking-tight mt-0.5">
                            ลงเวลาเข้า-ออกงานวันนี้
                          </h2>
                        </div>
                        {checkedInMode ? (
                          <StatusPulse color="emerald" label={`เข้างาน ${checkInTime}`} />
                        ) : (
                          <StatusPulse color="amber" label="ยังไม่เช็กอิน" />
                        )}
                      </div>

                      {/* Segmented Location Selector */}
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'office', label: 'ออฟฟิศ', icon: <Building2 className="h-4 w-4" /> },
                            { id: 'wfh', label: 'WFH', icon: <Video className="h-4 w-4" /> },
                            { id: 'offsite', label: 'ออกบูธ/ลูกค้า', icon: <MapPin className="h-4 w-4" /> },
                          ] as const
                        ).map((opt) => {
                          const active = selectedMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSelectedMode(opt.id)}
                              className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all cursor-pointer ${
                                active
                                  ? darkMode
                                    ? 'bg-blue-500/15 border-blue-500/50 text-blue-300'
                                    : 'bg-blue-50 border-blue-400 text-blue-700 shadow-xs'
                                  : darkMode
                                    ? 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                                    : 'bg-zinc-50/70 border-zinc-200/80 text-zinc-600 hover:border-zinc-300'
                              }`}
                            >
                              {opt.icon}
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Conditional Fields */}
                      {selectedMode === 'wfh' && (
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-semibold text-zinc-400">
                            ลิงก์ Google Meet (ส่งเข้าแชททีมอัตโนมัติ)
                          </label>
                          <input
                            value={meetLink}
                            onChange={(e) => setMeetLink(e.target.value)}
                            className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-hidden focus:border-blue-500 ${
                              darkMode
                                ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                                : 'bg-zinc-50/70 border-zinc-200 text-zinc-900'
                            }`}
                          />
                        </div>
                      )}

                      {selectedMode === 'offsite' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-400">
                              สถานที่ / งานออกบูธ
                            </label>
                            <input
                              value={offsitePlace}
                              onChange={(e) => setOffsitePlace(e.target.value)}
                              className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-hidden focus:border-blue-500 ${
                                darkMode
                                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                                  : 'bg-zinc-50/70 border-zinc-200 text-zinc-900'
                              }`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-400">
                              คนที่ไปด้วย
                            </label>
                            <input
                              value={offsiteCompanions}
                              onChange={(e) => setOffsiteCompanions(e.target.value)}
                              className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-hidden focus:border-blue-500 ${
                                darkMode
                                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                                  : 'bg-zinc-50/70 border-zinc-200 text-zinc-900'
                              }`}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pt-2">
                      {!checkedInMode ? (
                        <ShimmerButton onClick={handleCheckIn} className="w-full py-2.5">
                          <LogIn className="h-4 w-4" />
                          <span>กด Check-in เข้างานตอนนี้</span>
                        </ShimmerButton>
                      ) : (
                        <button
                          type="button"
                          onClick={handleCheckOut}
                          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                            darkMode
                              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
                              : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100/80'
                          }`}
                        >
                          <LogOut className="h-4 w-4" />
                          <span>กด Check-out เลิกงาน</span>
                        </button>
                      )}
                    </div>
                  </SpotlightCard>

                  {/* Live Approval Timeline Bento Card */}
                  <SpotlightCard
                    darkMode={darkMode}
                    spotlightColor="rgba(59, 130, 246, 0.14)"
                    className="xl:col-span-7 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Live Leave Pipeline
                        </div>
                        <h2 className="text-base font-bold tracking-tight mt-0.5">
                          ติดตามสถานะใบลา &amp; สายการอนุมัติ
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSection('APPROVALS')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 hover:text-blue-400 cursor-pointer"
                      >
                        <span>ดูทั้งหมด</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      {visibleLeaves.slice(0, 3).map((lv) => {
                        const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                        const step1Done =
                          lv.status === 'pending_hr' || lv.status === 'approved';
                        const step2Done = lv.status === 'approved';

                        return (
                          <div
                            key={lv.id}
                            className={`rounded-xl border p-3.5 space-y-3 transition ${
                              darkMode
                                ? 'bg-zinc-950/60 border-zinc-800/90'
                                : 'bg-zinc-50/70 border-zinc-200/75'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                                    darkMode ? meta.pillDark : meta.pillLight
                                  }`}
                                >
                                  {meta.label}
                                </span>
                                <span className="text-xs sm:text-sm font-bold truncate">
                                  {lv.userName}
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                  · {lv.dateLabel} ({lv.durationLabel} · {lv.hoursLabel})
                                </span>
                              </div>

                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  lv.status === 'approved'
                                    ? darkMode
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-emerald-50 text-emerald-700'
                                    : lv.status === 'rejected'
                                      ? 'bg-rose-500/15 text-rose-400'
                                      : darkMode
                                        ? 'bg-amber-500/15 text-amber-300'
                                        : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {lv.status === 'approved'
                                  ? 'อนุมัติสมบูรณ์'
                                  : lv.status === 'rejected'
                                    ? 'ไม่อนุมัติ'
                                    : `รอ: ${lv.waitingFor}`}
                              </span>
                            </div>

                            {/* 3-Node Visual Flow Stepper */}
                            <div className="grid grid-cols-3 gap-2 text-[11px]">
                              <div className="flex items-center gap-1.5">
                                <CheckCircle2
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    step1Done ? 'text-emerald-500' : 'text-amber-500'
                                  }`}
                                />
                                <span className="truncate text-zinc-400">
                                  1. หัวหน้าฝ่าย {step1Done ? '✓' : '(รอ)'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <CheckCircle2
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    step2Done
                                      ? 'text-emerald-500'
                                      : step1Done
                                        ? 'text-amber-500'
                                        : 'text-zinc-500/40'
                                  }`}
                                />
                                <span className="truncate text-zinc-400">
                                  2. HR ยืนยัน {step2Done ? '✓' : step1Done ? '(รอ)' : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Mail
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    lv.officeCLevelNotified
                                      ? 'text-blue-500'
                                      : 'text-zinc-500/40'
                                  }`}
                                />
                                <span className="truncate text-zinc-400">
                                  {lv.leaveType === 'wfh'
                                    ? 'แชททีม'
                                    : 'แจ้ง C-Level สำนักงาน'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </SpotlightCard>
                </div>
              </div>
            )}

            {/* ============================================================
                SECTION 2: TEAM CALENDAR (DEPARTMENT PRIVACY)
               ============================================================ */}
            {activeSection === 'CALENDAR' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <SpotlightCard
                  darkMode={darkMode}
                  className="xl:col-span-8 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className={`rounded-lg border p-1.5 cursor-pointer ${
                          darkMode ? 'border-zinc-800 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <h2 className="text-base font-bold px-2">ธันวาคม 2026</h2>
                      <button
                        type="button"
                        className={`rounded-lg border p-1.5 cursor-pointer ${
                          darkMode ? 'border-zinc-800 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        activeRole === 'hr'
                          ? darkMode
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : darkMode
                            ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                            : 'bg-blue-50 border-blue-200 text-blue-700'
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      {activeRole === 'hr'
                        ? 'มุมมอง HR: แสดงทุกฝ่าย'
                        : `ความเป็นส่วนตัว: เฉพาะฝ่าย ${currentUser.department}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-7 text-center text-xs font-semibold text-zinc-400 pb-1">
                    {WEEKDAYS.map((w, i) => (
                      <div
                        key={w}
                        className={i === 0 ? 'text-rose-500' : i === 6 ? 'text-blue-500' : ''}
                      >
                        {w}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {decCells.map((cell, idx) => {
                      if (!cell.day) {
                        return <div key={`e-${idx}`} className="h-20 sm:h-24 rounded-xl" />;
                      }
                      const isSelected = cell.day === selectedDay;
                      const isToday = cell.day === 18;
                      return (
                        <button
                          key={cell.day}
                          type="button"
                          onClick={() => setSelectedDay(cell.day!)}
                          className={`h-20 sm:h-24 rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                            isSelected
                              ? 'border-blue-500 ring-2 ring-blue-500/25 bg-blue-500/10'
                              : cell.isWeekend
                                ? darkMode
                                  ? 'border-zinc-800/60 bg-zinc-900/40'
                                  : 'border-zinc-100 bg-zinc-50/70'
                                : darkMode
                                  ? 'border-zinc-800/80 bg-zinc-900/70 hover:border-zinc-700'
                                  : 'border-zinc-200/70 bg-white hover:border-zinc-300'
                          }`}
                        >
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                              isToday
                                ? 'bg-blue-600 text-white'
                                : cell.isWeekend
                                  ? 'text-zinc-400'
                                  : ''
                            }`}
                          >
                            {cell.day}
                          </span>
                          <div className="space-y-1 overflow-hidden w-full">
                            {cell.dayLeaves.slice(0, 2).map((lv) => {
                              const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                              return (
                                <div
                                  key={lv.id}
                                  className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    darkMode ? meta.pillDark : meta.pillLight
                                  }`}
                                >
                                  {lv.userName.split(' ')[0]} · {meta.short}
                                </div>
                              );
                            })}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </SpotlightCard>

                {/* Right Day Inspector */}
                <SpotlightCard darkMode={darkMode} className="xl:col-span-4 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b pb-3 border-zinc-200/70 dark:border-zinc-800">
                    <div>
                      <div className="text-[11px] font-semibold text-zinc-400">
                        รายละเอียดวันที่เลือก
                      </div>
                      <h3 className="text-base font-bold mt-0.5">
                        {selectedDay} ธันวาคม 2026
                      </h3>
                    </div>
                    <ShimmerButton
                      onClick={() => {
                        setReqDay(selectedDay);
                        setDrawerOpen(true);
                      }}
                      className="px-3 py-1.5 text-xs"
                    >
                      + ลาวันนี้
                    </ShimmerButton>
                  </div>

                  {selectedDayLeaves.length === 0 ? (
                    <div
                      className={`rounded-xl border border-dashed py-10 text-center text-xs text-zinc-400 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200'
                      }`}
                    >
                      ไม่มีรายการลาใน{activeRole === 'hr' ? 'วันนี้' : `ฝ่าย ${currentUser.department} วันนี้`}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedDayLeaves.map((lv) => {
                        const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                        const redacted =
                          activeRole === 'employee' && lv.userId !== currentUser.id;
                        return (
                          <div
                            key={lv.id}
                            className={`rounded-xl border p-3.5 space-y-2 ${
                              darkMode
                                ? 'bg-zinc-950/60 border-zinc-800'
                                : 'bg-zinc-50/80 border-zinc-200/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold">{lv.userName}</div>
                                <div className="text-[11px] text-zinc-400">
                                  ฝ่าย {lv.department} · {lv.durationLabel} ({lv.hoursLabel})
                                </div>
                              </div>
                              <span
                                className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${
                                  darkMode ? meta.pillDark : meta.pillLight
                                }`}
                              >
                                {meta.short}
                              </span>
                            </div>

                            <div
                              className={`rounded-lg px-2.5 py-2 text-xs ${
                                darkMode ? 'bg-zinc-900 text-zinc-300' : 'bg-white text-zinc-600'
                              }`}
                            >
                              {redacted ? (
                                <span className="inline-flex items-center gap-1.5 text-zinc-400 italic">
                                  <EyeOff className="h-3.5 w-3.5" />
                                  เหตุผลส่วนตัว (ซ่อนตาม PDPA)
                                </span>
                              ) : (
                                lv.reason
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </SpotlightCard>
              </div>
            )}

            {/* ============================================================
                SECTION 3: APPROVALS & LEAVE RETURN
               ============================================================ */}
            {activeSection === 'APPROVALS' && (
              <SpotlightCard darkMode={darkMode} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold">
                      คิวอนุมัติ &amp; ประวัติใบลา ({visibleLeaves.length} รายการ)
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      ลองสลับบทบาทด้านบนเป็น &ldquo;หัวหน้าฝ่าย IT&rdquo; หรือ &ldquo;HR / Admin&rdquo; เพื่อทดลองกดอนุมัติแบบ 2 ขั้นตอน
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {visibleLeaves.map((lv) => {
                    const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                    const canApprove =
                      (activeRole === 'manager' && lv.status === 'pending_manager') ||
                      (activeRole === 'hr' && lv.status === 'pending_hr');
                    const canRequestReturn =
                      lv.userId === currentUser.id && lv.status === 'approved';

                    return (
                      <div
                        key={lv.id}
                        className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition ${
                          darkMode
                            ? 'bg-zinc-950/60 border-zinc-800 hover:border-zinc-700'
                            : 'bg-zinc-50/70 border-zinc-200/80 hover:border-zinc-300'
                        }`}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-zinc-400">
                              #{lv.id}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                darkMode ? meta.pillDark : meta.pillLight
                              }`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-sm font-bold">{lv.userName}</span>
                            <span className="text-xs text-zinc-400">
                              ฝ่าย {lv.department}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-blue-500" />
                              {lv.dateLabel} · {lv.durationLabel} (รวม {lv.hoursLabel})
                            </span>
                            <span>เหตุผล: {lv.reason}</span>
                          </div>
                          <div className="text-[11px] font-medium text-blue-500">
                            สถานะปัจจุบัน: {lv.waitingFor}
                            {lv.officeCLevelNotified
                              ? ' · ส่งอีเมลแจ้ง C-Level ฝ่ายสำนักงานแล้ว ✓'
                              : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRejectLeave(lv.id)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                  darkMode
                                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                    : 'border-rose-200 bg-white text-rose-600 hover:bg-rose-50'
                                }`}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>ไม่อนุมัติ</span>
                              </button>
                              <ShimmerButton
                                onClick={() => handleApproveLeave(lv.id)}
                                className="px-3.5 py-2 text-xs"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {lv.status === 'pending_manager'
                                    ? 'อนุมัติขั้นที่ 1'
                                    : 'อนุมัติขั้นสุดท้าย (HR)'}
                                </span>
                              </ShimmerButton>
                            </>
                          )}

                          {canRequestReturn && (
                            <button
                              type="button"
                              onClick={() =>
                                showToast(
                                  `ส่งคำขอคืนวันลา #${lv.id} แล้ว — รอหัวหน้าฝ่ายและ HR อนุมัติคืนโควต้า`
                                )
                              }
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                darkMode
                                  ? 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                              }`}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>ขอคืนวันลา</span>
                            </button>
                          )}

                          {!canApprove && !canRequestReturn && (
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                lv.status === 'approved'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : lv.status === 'rejected'
                                    ? 'bg-rose-500/15 text-rose-500'
                                    : 'bg-amber-500/15 text-amber-500'
                              }`}
                            >
                              {lv.status === 'approved'
                                ? 'อนุมัติแล้ว'
                                : lv.status === 'rejected'
                                  ? 'ไม่อนุมัติ'
                                  : 'รออนุมัติ'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SpotlightCard>
            )}

            {/* ============================================================
                SECTION 4: EXECUTIVE ANALYTICS & DATE-RANGE EXPORT
               ============================================================ */}
            {activeSection === 'ANALYTICS' && (
              <div className="space-y-5">
                <SpotlightCard darkMode={darkMode} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold">
                        แดชบอร์ดสถิติการลา &amp; Export ตามช่วงวันที่
                      </h2>
                      <span className="rounded-full bg-blue-500/15 text-blue-500 px-2.5 py-0.5 text-xs font-semibold">
                        {rangeLabel}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      มุมมองสำหรับ Admin / C-Level / HR — เลือกช่วงวันเพื่อดูสถิติและ Export CSV
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <SlidingTabs<RangePreset>
                      darkMode={darkMode}
                      value={rangePreset}
                      onChange={setRangePreset}
                      items={[
                        { id: 'this_month', label: 'เดือนนี้' },
                        { id: 'this_quarter', label: 'ไตรมาสนี้' },
                        { id: 'full_year', label: 'ทั้งปี 2026' },
                      ]}
                    />
                    <ShimmerButton
                      onClick={() =>
                        showToast(`ดาวน์โหลดรายงาน CSV ช่วง ${rangeLabel} เรียบร้อย (Demo)`)
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </ShimmerButton>
                  </div>
                </SpotlightCard>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  {/* Stacked Bar Chart */}
                  <SpotlightCard darkMode={darkMode} className="xl:col-span-7 p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold">แนวโน้มวันลารายเดือน</h3>
                        <p className="text-xs text-zinc-400">
                          แยกตามประเภท ลาป่วย / ลากิจ / พักร้อน / WFH
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> ป่วย</span>
                        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> กิจ</span>
                        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> พักร้อน</span>
                        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" /> WFH</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-6 gap-3 items-end h-52 pt-4 border-b border-zinc-200/70 dark:border-zinc-800 pb-2">
                      {DEMO_MONTHLY_CHART.map((m) => {
                        const total = Number(
                          ((m.sick + m.personal + m.vacation + m.wfh) * (rangeFactor / 2)).toFixed(1)
                        );
                        const hPct = Math.min(100, Math.max(16, (total / 48) * 100));
                        return (
                          <div key={m.month} className="flex flex-col items-center justify-end h-full gap-1.5">
                            <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
                              {total}
                            </span>
                            <div
                              className={`w-full max-w-[36px] h-36 rounded-lg flex flex-col justify-end overflow-hidden ${
                                darkMode ? 'bg-zinc-800/70' : 'bg-zinc-100'
                              }`}
                            >
                              <div
                                style={{ height: `${hPct}%` }}
                                className="w-full flex flex-col justify-end rounded-lg overflow-hidden transition-all duration-500"
                              >
                                <div style={{ flexGrow: m.sick }} className="bg-rose-500" />
                                <div style={{ flexGrow: m.personal }} className="bg-amber-500" />
                                <div style={{ flexGrow: m.vacation }} className="bg-sky-500" />
                                <div style={{ flexGrow: m.wfh }} className="bg-blue-600" />
                              </div>
                            </div>
                            <span className="text-xs font-medium text-zinc-400">
                              {m.month}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </SpotlightCard>

                  {/* Department Breakdown */}
                  <SpotlightCard darkMode={darkMode} className="xl:col-span-5 p-5 sm:p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold">สรุปวันลาแยกตามฝ่าย</h3>
                      <p className="text-xs text-zinc-400">
                        ครอบคลุมทั้ง 5 ฝ่ายหลักขององค์กร
                      </p>
                    </div>
                    <div className="space-y-3.5">
                      {DEMO_DEPT_SUMMARY.map((d) => {
                        const total = Number(
                          ((d.sick + d.personal + d.vacation) * (rangeFactor / 2)).toFixed(1)
                        );
                        const pct = Math.min(100, Math.max(14, (total / 34) * 100));
                        return (
                          <div key={d.dept} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold flex items-center gap-1.5">
                                <Briefcase className="h-3.5 w-3.5 text-zinc-400" />
                                {d.dept}
                                <span className="text-zinc-400 font-normal">
                                  ({d.headcount} คน)
                                </span>
                              </span>
                              <span className="font-bold text-blue-500 tabular-nums">
                                {total} วัน
                              </span>
                            </div>
                            <div
                              className={`h-2 rounded-full overflow-hidden ${
                                darkMode ? 'bg-zinc-800' : 'bg-zinc-100'
                              }`}
                            >
                              <div
                                style={{ width: `${pct}%` }}
                                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </SpotlightCard>
                </div>
              </div>
            )}

            {/* Footer Note */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Isolated Demo Route (/demo) — ใช้สไตล์และ Component Patterns จาก 21st.dev (SpotlightCard, Bento Grid, Collapsible Sidebar, ShimmerButton, SlidingTabs, CommandPalette ⌘K)
              </span>
              <span className="inline-flex items-center gap-1">
                <UserCheck className="h-3.5 w-3.5" /> ไม่เชื่อมฐานข้อมูลจริง
              </span>
            </div>
          </main>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/50 backdrop-blur-xs flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-64 h-full p-4 flex flex-col justify-between border-r ${
              darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">วัน-นี้-ลา v2 Demo</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold cursor-pointer ${
                      activeSection === item.id
                        ? 'bg-blue-500/15 text-blue-500'
                        : 'text-zinc-500'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <Link
              href="/"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-semibold"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> กลับหน้าระบบหลัก
            </Link>
          </div>
        </div>
      )}

      {/* Slide-Over New Leave Request Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md h-full border-l p-6 flex flex-col justify-between overflow-y-auto shadow-2xl ${
              darkMode
                ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            <form onSubmit={handleSubmitNewLeave} className="space-y-5">
              <div className="flex items-center justify-between border-b pb-4 border-zinc-200/70 dark:border-zinc-800">
                <div>
                  <h2 className="text-base font-bold">ยื่นคำขอลางาน (Demo)</h2>
                  <p className="text-xs text-zinc-400">
                    จำลองการยื่นใบลาแบบไม่บันทึกเข้า Google Sheet จริง
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-400">
                  ประเภทการลา
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['sick', 'personal', 'vacation', 'wfh'] as DemoLeaveType[]).map((t) => {
                    const meta = DEMO_LEAVE_TYPE_META[t];
                    const active = reqType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setReqType(t);
                          if (t !== 'personal' && reqDuration === 'hourly') {
                            setReqDuration('full');
                          }
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                          active
                            ? 'border-blue-500 bg-blue-500/10 text-blue-500'
                            : darkMode
                              ? 'border-zinc-800 bg-zinc-900 text-zinc-300'
                              : 'border-zinc-200 bg-zinc-50/70 text-zinc-700'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-400">
                  รูปแบบช่วงเวลา
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'full', label: 'เต็มวัน' },
                      { id: 'half_morning', label: 'ครึ่งวันเช้า' },
                      { id: 'half_afternoon', label: 'ครึ่งวันบ่าย' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setReqDuration(d.id)}
                      className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer transition ${
                        reqDuration === d.id
                          ? 'border-blue-500 bg-blue-500/10 text-blue-500'
                          : darkMode
                            ? 'border-zinc-800 bg-zinc-900 text-zinc-400'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                {reqType === 'personal' && (
                  <button
                    type="button"
                    onClick={() => setReqDuration('hourly')}
                    className={`w-full rounded-xl border py-2 text-xs font-semibold cursor-pointer transition ${
                      reqDuration === 'hourly'
                        ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                        : darkMode
                          ? 'border-zinc-800 bg-zinc-900 text-zinc-400'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                    }`}
                  >
                    ลารายชั่วโมง (1–7 ชม.)
                  </button>
                )}
              </div>

              {reqDuration === 'hourly' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-400">
                    จำนวนชั่วโมง: <strong className="text-blue-500">{reqHours} ชั่วโมง</strong>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={7}
                    value={reqHours}
                    onChange={(e) => setReqHours(Number(e.target.value))}
                    className="w-full accent-blue-500"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-400">
                  วันที่ลา (ธันวาคม 2026)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={reqDay}
                  onChange={(e) => setReqDay(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
                  className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-400">
                  เหตุผลการลา
                </label>
                <textarea
                  rows={3}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="ระบุเหตุผลสั้นๆ..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-hidden focus:border-blue-500 ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className={`flex-1 rounded-xl border py-2.5 text-xs font-semibold cursor-pointer ${
                    darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
                  }`}
                >
                  ยกเลิก
                </button>
                <ShimmerButton type="submit" className="flex-1 py-2.5">
                  <Check className="h-4 w-4" />
                  <span>ส่งใบลา (Demo)</span>
                </ShimmerButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        actions={commandActions}
        darkMode={darkMode}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-emerald-500/30 bg-zinc-950/95 px-4 py-3 text-xs font-medium text-white shadow-2xl backdrop-blur-md flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
