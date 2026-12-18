'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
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
  FileText,
  Filter,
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
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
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
  DemoAnalyticsTab,
  DemoManagementTab,
} from './components/DemoManagementAndAnalytics';
import {
  DemoAttachmentModal,
  DemoEmployeeModal,
  DemoHolidayModal,
  DemoLeaveRequestDrawer,
  DemoLeaveReturnModal,
  DemoPolicyModal,
  DemoSystemSettingsModal,
} from './components/DemoModals';
import {
  DEMO_DEPARTMENTS,
  DEMO_LEAVE_TYPE_META,
  DEMO_ROLE_META,
  DEMO_USERS_BY_ROLE,
  DemoAttendanceItem,
  DemoHolidayItem,
  DemoLeaveItem,
  DemoLeaveType,
  DemoRole,
  DemoUser,
  INITIAL_DEMO_ATTENDANCE,
  INITIAL_DEMO_EMPLOYEES,
  INITIAL_DEMO_HOLIDAYS,
  INITIAL_DEMO_LEAVES,
} from './mock-demo-data';

type DemoTab = 'OFFICE' | 'CALENDAR' | 'APPROVALS' | 'DASHBOARD' | 'MANAGEMENT';
type CheckInMode = 'office' | 'wfh' | 'offsite';
type ApprovalSubTab = 'ACTION_QUEUE' | 'MY_HISTORY' | 'ALL_HISTORY';

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export default function TwentyFirstFullParityDemoPage() {
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<DemoRole>('employee');
  const [activeTab, setActiveTab] = useState<DemoTab>('OFFICE');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Core interactive mock state
  const [employees, setEmployees] = useState<DemoUser[]>(INITIAL_DEMO_EMPLOYEES);
  const [leaves, setLeaves] = useState<DemoLeaveItem[]>(INITIAL_DEMO_LEAVES);
  const [attendance, setAttendance] = useState<DemoAttendanceItem[]>(INITIAL_DEMO_ATTENDANCE);
  const [holidays, setHolidays] = useState<DemoHolidayItem[]>(INITIAL_DEMO_HOLIDAYS);

  // Tab 1 (Check-in & Office) state
  const [selectedMode, setSelectedMode] = useState<CheckInMode>('office');
  const [meetLink, setMeetLink] = useState('https://meet.google.com/dbc-standup');
  const [offsitePlace, setOffsitePlace] = useState('บูธ QSNCC Hall 2');
  const [offsiteCompanions, setOffsiteCompanions] = useState('ปาล์มมี่, บอส');
  const [officeNote, setOfficeNote] = useState('');
  const [attendanceDate, setAttendanceDate] = useState('2026-12-18');
  const [attendanceDeptFilter, setAttendanceDeptFilter] = useState('ALL');

  // Tab 2 (Calendar) state
  const [selectedDay, setSelectedDay] = useState<number>(18);
  const [calDeptFilter, setCalDeptFilter] = useState<string>('ALL');
  const [calStatusFilter, setCalStatusFilter] = useState<'ACTIVE' | 'APPROVED_ONLY'>('ACTIVE');

  // Tab 3 (Approvals) state
  const [approvalSubTab, setApprovalSubTab] = useState<ApprovalSubTab>('ACTION_QUEUE');
  const [approvalSearch, setApprovalSearch] = useState('');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState('ALL');
  const [approvalDeptFilter, setApprovalDeptFilter] = useState('ALL');
  const [actionComments, setActionComments] = useState<Record<string, string>>({});

  // Modals & Drawers
  const [commandOpen, setCommandOpen] = useState(false);
  const [leaveDrawerOpen, setLeaveDrawerOpen] = useState(false);
  const [leaveDrawerDay, setLeaveDrawerDay] = useState(28);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [returnTargetLeave, setReturnTargetLeave] = useState<DemoLeaveItem | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<string | null>(null);
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<DemoUser | null>(null);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [systemSettingsOpen, setSystemSettingsOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setLeaveDrawerOpen(false);
        setPolicyOpen(false);
        setReturnTargetLeave(null);
        setPreviewAttachment(null);
        setEmployeeModalOpen(false);
        setHolidayModalOpen(false);
        setSystemSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentUser = DEMO_USERS_BY_ROLE[activeRole];
  const isHrOrCLevelOrAdmin =
    activeRole === 'hr' || activeRole === 'c_level' || activeRole === 'admin';
  const isHrOrAdmin = activeRole === 'hr' || activeRole === 'admin';

  // Auto-switch off restricted tabs if role switches to employee/manager
  useEffect(() => {
    if (!isHrOrCLevelOrAdmin && (activeTab === 'DASHBOARD' || activeTab === 'MANAGEMENT')) {
      setActiveTab('OFFICE');
    }
    setCalDeptFilter('ALL');
  }, [activeRole, isHrOrCLevelOrAdmin, activeTab]);

  // Scoped leaves per role (strict department privacy for employee & manager!)
  const visibleLeaves = useMemo(() => {
    if (isHrOrCLevelOrAdmin) return leaves;
    return leaves.filter(
      (lv) => lv.department === currentUser.department || lv.userId === currentUser.id
    );
  }, [leaves, isHrOrCLevelOrAdmin, currentUser]);

  // Can current user act on a leave or return request?
  const canActOnLeave = (lv: DemoLeaveItem): boolean => {
    if (lv.userId === currentUser.id && activeRole !== 'admin') return false;
    if (lv.returnRequest && (lv.returnRequest.status === 'pending_manager' || lv.returnRequest.status === 'pending_hr')) {
      if (activeRole === 'admin') return true;
      if (lv.returnRequest.status === 'pending_manager') {
        return activeRole === 'manager' && lv.department === currentUser.department;
      }
      if (lv.returnRequest.status === 'pending_hr') {
        return activeRole === 'hr';
      }
    }
    if (activeRole === 'admin') {
      return (
        lv.status === 'pending_manager' ||
        lv.status === 'pending_c_level' ||
        lv.status === 'pending_hr'
      );
    }
    if (activeRole === 'manager') {
      return lv.status === 'pending_manager' && lv.department === currentUser.department;
    }
    if (activeRole === 'c_level') {
      return (
        lv.status === 'pending_c_level' ||
        (lv.status === 'pending_manager' &&
          (currentUser.managedDepartments || []).includes(lv.department))
      );
    }
    if (activeRole === 'hr') {
      return lv.status === 'pending_hr';
    }
    return false;
  };

  const pendingActionCount = useMemo(
    () => visibleLeaves.filter((lv) => canActOnLeave(lv)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleLeaves, activeRole, currentUser]
  );

  // Today's own check-in record
  const myTodayAttendance = useMemo(
    () =>
      attendance.find(
        (a) => a.userId === currentUser.id && a.date === '2026-12-18'
      ) || null,
    [attendance, currentUser.id]
  );

  // Quota summary cards
  const quotaCards = useMemo(() => {
    return (['sick', 'personal', 'vacation', 'wfh'] as DemoLeaveType[]).map((t) => {
      const meta = DEMO_LEAVE_TYPE_META[t];
      const extraUsed = leaves
        .filter(
          (l) =>
            l.userId === currentUser.id &&
            l.leaveType === t &&
            l.status === 'approved' &&
            !INITIAL_DEMO_LEAVES.some((orig) => orig.id === l.id)
        )
        .reduce((acc, l) => acc + l.totalDays, 0);
      const pending = leaves
        .filter(
          (l) =>
            l.userId === currentUser.id &&
            l.leaveType === t &&
            (l.status === 'pending_manager' ||
              l.status === 'pending_c_level' ||
              l.status === 'pending_hr')
        )
        .reduce((acc, l) => acc + l.totalDays, 0);
      const used = Number((meta.used + extraUsed).toFixed(2));
      const remaining =
        meta.quota > 0 ? Math.max(0, Number((meta.quota - used).toFixed(2))) : 0;
      const pct = meta.quota > 0 ? Math.min(100, Math.round((used / meta.quota) * 100)) : 30;
      return { type: t, meta, used, pending, remaining, pct };
    });
  }, [leaves, currentUser.id]);

  // Handlers
  const handleManualRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      showToast('รีเฟรชข้อมูลล่าสุดเรียบร้อยแล้ว (Auto-Refresh ทำงานทุก 30 วินาที)');
    }, 550);
  };

  const handleCheckIn = () => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const note =
      selectedMode === 'wfh'
        ? meetLink.trim()
        : selectedMode === 'offsite'
          ? `${offsitePlace}${offsiteCompanions ? ` · ไปกับ: ${offsiteCompanions}` : ''}`
          : officeNote.trim() || undefined;

    const newRec: DemoAttendanceItem = {
      id: `ATT-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      department: currentUser.department,
      date: '2026-12-18',
      checkInTime: hhmm,
      workLocation: selectedMode,
      note,
    };

    setAttendance((prev) => [
      newRec,
      ...prev.filter((a) => !(a.userId === currentUser.id && a.date === '2026-12-18')),
    ]);
    showToast(
      `Check-in สำเร็จเวลา ${hhmm} น. (${
        selectedMode === 'office'
          ? 'เข้าออฟฟิศ'
          : selectedMode === 'wfh'
            ? 'WFH — แจ้งแชท 1 พร้อมลิงก์ Meet แล้ว'
            : `ออกนอกสถานที่: ${offsitePlace}`
      })`
    );
  };

  const handleCheckOut = () => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setAttendance((prev) =>
      prev.map((a) =>
        a.userId === currentUser.id && a.date === '2026-12-18'
          ? { ...a, checkOutTime: hhmm }
          : a
      )
    );
    showToast(`บันทึก Check-out เวลา ${hhmm} น. เรียบร้อยแล้ว`);
  };

  const handleSubmitNewLeave = (data: {
    leaveType: DemoLeaveType;
    durationType: 'full' | 'half_morning' | 'half_afternoon' | 'hourly';
    hours: number;
    startDate: string;
    endDate: string;
    reason: string;
    attachmentName?: string;
  }) => {
    const totalDays =
      data.durationType === 'full'
        ? 1
        : data.durationType === 'hourly'
          ? Number((data.hours / 8).toFixed(3))
          : 0.5;
    const durationLabel =
      data.durationType === 'full'
        ? 'เต็มวัน'
        : data.durationType === 'half_morning'
          ? 'ครึ่งวันเช้า'
          : data.durationType === 'half_afternoon'
            ? 'ครึ่งวันบ่าย'
            : `รายชั่วโมง (${data.hours} ชม.)`;
    const hoursLabel =
      data.durationType === 'full'
        ? '1 วัน'
        : data.durationType === 'hourly'
          ? `${data.hours} ชั่วโมง`
          : '4 ชั่วโมง';
    const dayNum = Number(data.startDate.slice(8, 10)) || 28;
    const initStatus =
      activeRole === 'employee'
        ? 'pending_manager'
        : activeRole === 'manager' || activeRole === 'hr'
          ? 'pending_c_level'
          : 'pending_hr';
    const waitingFor =
      initStatus === 'pending_manager'
        ? 'กิตติพงศ์ วรโชติ (หัวหน้าฝ่าย IT)'
        : initStatus === 'pending_c_level'
          ? 'ดร.อนันต์ วิสัยทัศน์ไกล (C-Level)'
          : 'ศิริพร บริหารงาน (HR)';

    const item: DemoLeaveItem = {
      id: `LV-${selectedYear}-${Math.floor(110 + Math.random() * 880)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      department: currentUser.department,
      leaveType: data.leaveType,
      durationType: data.durationType,
      durationLabel,
      startDate: data.startDate,
      endDate: data.endDate,
      dateLabel: `${dayNum} ธ.ค. ${selectedYear}`,
      dayOfMonth: dayNum,
      totalDays,
      hoursLabel,
      reason: data.reason,
      attachmentName: data.attachmentName,
      status: initStatus,
      waitingFor,
    };
    setLeaves((prev) => [item, ...prev]);
    setLeaveDrawerOpen(false);
    showToast(
      `ยื่นใบ${DEMO_LEAVE_TYPE_META[data.leaveType].label} (${hoursLabel}) สำเร็จ — ส่ง Email แจ้ง ${waitingFor} แล้ว`
    );
  };

  const handleApproveLeave = (id: string) => {
    setLeaves((prev) =>
      prev.map((lv) => {
        if (lv.id !== id) return lv;
        if (lv.status === 'pending_manager' || lv.status === 'pending_c_level') {
          showToast(`อนุมัติขั้นที่ 1 แล้ว (#${lv.id}) — ส่ง Email แจ้ง HR อนุมัติขั้นที่ 2`);
          return {
            ...lv,
            status: 'pending_hr',
            step1By: currentUser.name,
            waitingFor: 'ศิริพร บริหารงาน (HR)',
          };
        }
        if (lv.status === 'pending_hr') {
          const notifyCLevelOffice = lv.leaveType !== 'wfh';
          showToast(
            `อนุมัติสมบูรณ์ (#${lv.id}) — แจ้งแชท 1 + Email ผู้ลา${
              notifyCLevelOffice ? ' + แจ้ง C-Level ฝ่ายสำนักงานแล้ว' : ''
            }`
          );
          return {
            ...lv,
            status: 'approved',
            step2By: currentUser.name,
            waitingFor: 'อนุมัติครบแล้ว',
            officeCLevelNotified: notifyCLevelOffice,
          };
        }
        return lv;
      })
    );
  };

  const handleRejectLeave = (id: string) => {
    const reason = (actionComments[id] || '').trim() || 'ไม่อนุมัติคำขอ';
    setLeaves((prev) =>
      prev.map((lv) =>
        lv.id === id ? { ...lv, status: 'rejected', waitingFor: `ไม่อนุมัติ (${reason})` } : lv
      )
    );
    showToast(`ไม่อนุมัติใบลา #${id} — คืนโควต้าและส่ง Email แจ้งพนักงานแล้ว`);
  };

  const handleCancelOwnLeave = (id: string) => {
    setLeaves((prev) =>
      prev.map((lv) =>
        lv.id === id ? { ...lv, status: 'cancelled', waitingFor: 'ยกเลิกโดยผู้ยื่น' } : lv
      )
    );
    showToast(`ยกเลิกใบลา #${id} เรียบร้อยแล้ว — คืนโควต้าที่กันไว้ทันที`);
  };

  const handleRequestReturn = (leaveId: string, returnDays: number, reason: string) => {
    setLeaves((prev) =>
      prev.map((lv) =>
        lv.id === leaveId
          ? {
              ...lv,
              returnRequest: {
                status: 'pending_manager',
                returnDays,
                reason,
              },
            }
          : lv
      )
    );
    showToast(`ส่งคำขอคืนวันลา #${leaveId} (${returnDays === 0.5 ? '4 ชั่วโมง' : `${returnDays} วัน`}) แล้ว — รอหัวหน้าฝ่ายอนุมัติ`);
  };

  const handleProcessReturn = (leaveId: string, approve: boolean) => {
    setLeaves((prev) =>
      prev.map((lv) => {
        if (lv.id !== leaveId || !lv.returnRequest) return lv;
        if (!approve) {
          showToast(`ปฏิเสธคำขอคืนวันลา #${leaveId} แล้ว`);
          return { ...lv, returnRequest: { ...lv.returnRequest, status: 'rejected' } };
        }
        if (lv.returnRequest.status === 'pending_manager') {
          showToast(`อนุมัติคืนวันลาขั้นที่ 1 แล้ว (#${leaveId}) — ส่งต่อ HR`);
          return { ...lv, returnRequest: { ...lv.returnRequest, status: 'pending_hr' } };
        }
        const remainingDays = Math.max(0, Number((lv.totalDays - lv.returnRequest.returnDays).toFixed(2)));
        showToast(`HR อนุมัติคืนวันลาสมบูรณ์ (#${leaveId}) — คืนโควต้ากลับให้พนักงานแล้ว`);
        return {
          ...lv,
          totalDays: remainingDays,
          hoursLabel: remainingDays === 0.5 ? '4 ชั่วโมง' : `${remainingDays} วัน`,
          status: remainingDays === 0 ? 'cancelled' : lv.status,
          returnRequest: { ...lv.returnRequest, status: 'approved' },
        };
      })
    );
  };

  // Calendar computed cells
  const calendarLeaves = useMemo(() => {
    return visibleLeaves.filter((lv) => {
      if (lv.status === 'rejected' || lv.status === 'cancelled') return false;
      if (calStatusFilter === 'APPROVED_ONLY' && lv.status !== 'approved') return false;
      if (isHrOrCLevelOrAdmin && calDeptFilter !== 'ALL' && lv.department !== calDeptFilter) {
        return false;
      }
      return true;
    });
  }, [visibleLeaves, calStatusFilter, calDeptFilter, isHrOrCLevelOrAdmin]);

  const decCells = useMemo(() => {
    const cells: Array<{
      day: number | null;
      isWeekend: boolean;
      holiday?: DemoHolidayItem;
      dayLeaves: DemoLeaveItem[];
    }> = [
      { day: null, isWeekend: false, dayLeaves: [] },
      { day: null, isWeekend: false, dayLeaves: [] },
    ];
    for (let d = 1; d <= 31; d++) {
      const dow = (d + 1) % 7;
      const holiday = holidays.find((h) => h.dayOfMonth === d);
      cells.push({
        day: d,
        isWeekend: dow === 0 || dow === 6,
        holiday,
        dayLeaves:
          dow === 0 || dow === 6 || holiday
            ? []
            : calendarLeaves.filter((lv) => lv.dayOfMonth === d),
      });
    }
    return cells;
  }, [calendarLeaves, holidays]);

  const selectedDayHoliday = holidays.find((h) => h.dayOfMonth === selectedDay);
  const selectedDayLeaves = calendarLeaves.filter((lv) => lv.dayOfMonth === selectedDay);

  // Approvals filtered list
  const approvalList = useMemo(() => {
    const q = approvalSearch.trim().toLowerCase();
    return visibleLeaves.filter((lv) => {
      if (approvalSubTab === 'ACTION_QUEUE' && !canActOnLeave(lv)) return false;
      if (approvalSubTab === 'MY_HISTORY' && lv.userId !== currentUser.id) return false;
      if (approvalStatusFilter !== 'ALL') {
        if (approvalStatusFilter === 'PENDING') {
          if (
            lv.status !== 'pending_manager' &&
            lv.status !== 'pending_c_level' &&
            lv.status !== 'pending_hr'
          ) {
            return false;
          }
        } else if (lv.status !== approvalStatusFilter) {
          return false;
        }
      }
      if (isHrOrCLevelOrAdmin && approvalDeptFilter !== 'ALL' && lv.department !== approvalDeptFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lv.userName.toLowerCase().includes(q) ||
        lv.id.toLowerCase().includes(q) ||
        lv.reason.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    visibleLeaves,
    approvalSubTab,
    approvalStatusFilter,
    approvalDeptFilter,
    approvalSearch,
    activeRole,
    currentUser,
  ]);

  // HR/Admin Daily Attendance Board filtering
  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) => {
      if (attendanceDeptFilter !== 'ALL' && a.department !== attendanceDeptFilter) {
        return false;
      }
      return true;
    });
  }, [attendance, attendanceDeptFilter]);

  const checkedInIds = new Set(attendance.map((a) => a.userId));
  const onLeaveTodayIds = new Set(
    leaves
      .filter((l) => l.status === 'approved' && l.dayOfMonth === 18)
      .map((l) => l.userId)
  );
  const notCheckedInUsers = employees.filter(
    (u) =>
      !checkedInIds.has(u.id) &&
      !onLeaveTodayIds.has(u.id) &&
      (attendanceDeptFilter === 'ALL' || u.department === attendanceDeptFilter)
  );

  // Navigation items (all 5 real tabs!)
  const navItems: Array<{
    id: DemoTab;
    label: string;
    short: string;
    icon: React.ReactNode;
    badge?: number;
    restricted?: boolean;
  }> = [
    {
      id: 'OFFICE',
      label: 'เช็กอิน & ออฟฟิศ',
      short: 'เช็กอิน',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'CALENDAR',
      label: 'ปฏิทินวันลา',
      short: 'ปฏิทิน',
      icon: <Calendar className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'APPROVALS',
      label: 'อนุมัติ & ประวัติ',
      short: 'อนุมัติ',
      icon: <Inbox className="h-4 w-4 shrink-0" />,
      badge: pendingActionCount,
    },
    ...(isHrOrCLevelOrAdmin
      ? [
          {
            id: 'DASHBOARD' as DemoTab,
            label: 'แดชบอร์ดสถิติ',
            short: 'สถิติ',
            icon: <BarChart3 className="h-4 w-4 shrink-0" />,
          },
          {
            id: 'MANAGEMENT' as DemoTab,
            label: 'จัดการพนักงาน & วันหยุด',
            short: 'จัดการ',
            icon: <Users className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
  ];

  // Command palette actions
  const commandActions: CommandActionItem[] = [
    {
      id: 'new-leave',
      label: 'ยื่นใบลา / WFH ใหม่',
      hint: 'เปิดฟอร์มยื่นลาป่วย ลากิจ พักร้อน หรือ WFH',
      group: 'Action',
      icon: <CalendarPlus className="h-3.5 w-3.5" />,
      onSelect: () => setLeaveDrawerOpen(true),
    },
    {
      id: 'policy',
      label: 'ดูเงื่อนไขและระเบียบการลางาน',
      hint: 'โควต้ามาตรฐาน สายการอนุมัติ และ PDPA',
      group: 'Info',
      icon: <BookOpen className="h-3.5 w-3.5" />,
      onSelect: () => setPolicyOpen(true),
    },
    {
      id: 'refresh',
      label: 'รีเฟรชข้อมูลล่าสุด',
      hint: 'ซิงค์ข้อมูลจาก Google Sheets ทันที',
      group: 'System',
      icon: <RefreshCw className="h-3.5 w-3.5" />,
      onSelect: handleManualRefresh,
    },
    {
      id: 'go-office',
      label: 'ไปที่หน้า เช็กอิน & ออฟฟิศ',
      hint: 'Check-in / Check-out และโควต้าวันลา',
      group: 'Navigate',
      icon: <LayoutDashboard className="h-3.5 w-3.5" />,
      onSelect: () => setActiveTab('OFFICE'),
    },
    {
      id: 'go-cal',
      label: 'ไปที่หน้า ปฏิทินวันลา',
      hint: 'ดูตารางวันลาและวันหยุดบริษัท',
      group: 'Navigate',
      icon: <Calendar className="h-3.5 w-3.5" />,
      onSelect: () => setActiveTab('CALENDAR'),
    },
    {
      id: 'go-approvals',
      label: 'ไปที่หน้า อนุมัติ & ประวัติ',
      hint: 'คิวอนุมัติ ยกเลิกใบลา และขอคืนวันลา',
      group: 'Navigate',
      icon: <Inbox className="h-3.5 w-3.5" />,
      onSelect: () => setActiveTab('APPROVALS'),
    },
    {
      id: 'go-dashboard',
      label: 'ไปที่หน้า แดชบอร์ดสถิติ & Export',
      hint: 'สลับเป็น HR เพื่อดูกราฟเลือกช่วงวันและ Export CSV',
      group: 'HR/Admin',
      icon: <BarChart3 className="h-3.5 w-3.5" />,
      onSelect: () => {
        if (!isHrOrCLevelOrAdmin) setActiveRole('hr');
        setActiveTab('DASHBOARD');
      },
    },
    {
      id: 'go-mgmt',
      label: 'ไปที่หน้า จัดการพนักงาน & วันหยุด',
      hint: 'เพิ่ม/แก้ไขพนักงาน จัดการวันหยุด และตั้งค่าระบบ',
      group: 'HR/Admin',
      icon: <Users className="h-3.5 w-3.5" />,
      onSelect: () => {
        if (!isHrOrCLevelOrAdmin) setActiveRole('admin');
        setActiveTab('MANAGEMENT');
      },
    },
    {
      id: 'toggle-dark',
      label: darkMode ? 'สลับเป็น Light Mode' : 'สลับเป็น Dark Mode',
      hint: 'เปลี่ยนธีมสีสว่าง / มืด',
      group: 'Theme',
      icon: darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />,
      onSelect: () => setDarkMode((d) => !d),
    },
  ];

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        darkMode ? 'bg-[#09090B] text-zinc-100' : 'bg-[#FAFAFB] text-zinc-900'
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
        {/* Desktop Collapsible Sidebar (21st.dev Shell) */}
        <aside
          className={`hidden lg:flex flex-col border-r transition-all duration-300 sticky top-0 h-screen shrink-0 ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          } ${
            darkMode
              ? 'bg-zinc-950/85 border-zinc-800/80 backdrop-blur-md'
              : 'bg-white/85 border-zinc-200/80 backdrop-blur-md'
          }`}
        >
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
                    วัน-นี้-ลา <span className="text-blue-500">by DBC</span>
                  </div>
                  <div className="text-[10px] font-medium text-zinc-400 truncate">
                    21st.dev Full-Parity Demo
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
              title={sidebarCollapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                เมนูหลัก ({navItems.length})
              </div>
            )}
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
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

            {!sidebarCollapsed && (
              <div className="pt-4 space-y-1">
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  เครื่องมือด่วน
                </div>
                <button
                  type="button"
                  onClick={() => setPolicyOpen(true)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                    darkMode
                      ? 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                      : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900'
                  }`}
                >
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span>เงื่อนไข &amp; ระเบียบการลา</span>
                </button>
                {activeRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => setSystemSettingsOpen(true)}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                      darkMode
                        ? 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                        : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900'
                    }`}
                  >
                    <Settings className="h-4 w-4 shrink-0" />
                    <span>ตั้งค่าการเชื่อมต่อระบบ</span>
                  </button>
                )}
              </div>
            )}
          </nav>

          {/* User Profile & Logout & Back */}
          <div
            className={`p-3 border-t space-y-2 ${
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
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{currentUser.name}</div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {currentUser.roleLabel} · {currentUser.department}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => showToast('ออกจากระบบเรียบร้อย (โหมดทดสอบ Demo)')}
                    className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer"
                    title="ออกจากระบบ"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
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

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
          {/* Top Glass Header with EVERY Main App Control */}
          <header
            className={`sticky top-0 z-30 border-b backdrop-blur-md ${
              darkMode
                ? 'bg-zinc-950/80 border-zinc-800/80'
                : 'bg-white/80 border-zinc-200/75'
            }`}
          >
            <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-2">
              {/* Left: Mobile Menu + Quota Quick Pills */}
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  aria-label="เปิดเมนู"
                >
                  <Menu className="h-5 w-5" />
                </button>

                {/* Live Quota Pills (matching main navbar!) */}
                <div className="hidden md:flex items-center gap-1.5">
                  {quotaCards.slice(0, 3).map(({ type, meta, remaining }) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPolicyOpen(true)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                        darkMode
                          ? 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                          : 'bg-zinc-50 border-zinc-200/80 hover:border-zinc-300'
                      }`}
                      title={`โควต้า${meta.label}คงเหลือ ${remaining}/${meta.quota} วัน`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                      <span className="text-zinc-400">{meta.short}</span>
                      <span>
                        {remaining}/{meta.quota}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right: Year + Policy + Refresh + ⌘K + Dark Mode + CTA + Logout */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(Number(e.target.value));
                    showToast(`สลับดูข้อมูลประจำปี ${e.target.value}`);
                  }}
                  aria-label="เลือกปี"
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                      : 'bg-white border-zinc-200/90 text-zinc-700'
                  }`}
                >
                  <option value={2025}>ปี 2025</option>
                  <option value={2026}>ปี 2026</option>
                  <option value={2027}>ปี 2027</option>
                </select>

                <button
                  type="button"
                  onClick={() => setPolicyOpen(true)}
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      : 'bg-white border-zinc-200/90 text-zinc-600 hover:bg-zinc-50'
                  }`}
                  title="ดูเงื่อนไขการลา"
                >
                  <BookOpen className="h-3.5 w-3.5 text-blue-500" />
                  <span className="hidden xl:inline">เงื่อนไข</span>
                </button>

                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className={`rounded-xl border p-2 transition cursor-pointer ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      : 'bg-white border-zinc-200/90 text-zinc-600 hover:bg-zinc-50'
                  }`}
                  title="รีเฟรชข้อมูล"
                  aria-label="รีเฟรชข้อมูล"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-blue-500' : ''}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      : 'bg-zinc-50 border-zinc-200/90 text-zinc-500 hover:text-zinc-800'
                  }`}
                  title="เปิด Command Palette (Ctrl+K)"
                >
                  <Command className="h-3.5 w-3.5" />
                  <kbd className="text-[10px] font-mono">⌘K</kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  className={`rounded-xl border p-2 transition cursor-pointer ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 text-amber-300 hover:bg-zinc-800'
                      : 'bg-white border-zinc-200/90 text-zinc-600 hover:bg-zinc-50'
                  }`}
                  title="สลับ Light / Dark Mode"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <ShimmerButton
                  onClick={() => {
                    setLeaveDrawerDay(selectedDay);
                    setLeaveDrawerOpen(true);
                  }}
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>+ ยื่นใบลา</span>
                </ShimmerButton>
              </div>
            </div>

            {/* Demo Role Switcher Strip (All 5 Real Roles) */}
            <div
              className={`border-t px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 ${
                darkMode
                  ? 'bg-zinc-900/50 border-zinc-800/80'
                  : 'bg-zinc-50/70 border-zinc-100'
              }`}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-500">
                  <Sparkles className="h-3 w-3" />
                  สลับมุมมองทดสอบ (Demo):
                </span>
                <SlidingTabs<DemoRole>
                  darkMode={darkMode}
                  value={activeRole}
                  onChange={setActiveRole}
                  items={[
                    { id: 'employee', label: 'พนักงานทั่วไป' },
                    { id: 'manager', label: 'หัวหน้าฝ่าย IT' },
                    { id: 'hr', label: 'HR' },
                    { id: 'c_level', label: 'C-Level' },
                    { id: 'admin', label: 'Admin' },
                  ]}
                />
              </div>
              <div className="hidden xl:flex items-center gap-2">
                <StatusPulse color="emerald" label="แยกจากระบบหลัก 100% · ปุ่มและฟังก์ชันครบทุกตัว" />
              </div>
            </div>
          </header>

          {/* Main Stage */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto space-y-6">
            {/* ============================================================
                TAB 1: เช็กอิน & ออฟฟิศ (OFFICE)
               ============================================================ */}
            {activeTab === 'OFFICE' && (
              <div className="space-y-5">
                {/* 4 Quota Spotlight Cards */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
                  {quotaCards.map(({ type, meta, used, pending, remaining, pct }) => (
                    <SpotlightCard
                      key={type}
                      darkMode={darkMode}
                      spotlightColor={`${meta.color}22`}
                      className="p-4 sm:p-5"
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
                        <div className="hidden sm:block">
                          <MiniSparkline points={meta.sparkline} stroke={meta.color} />
                        </div>
                      </div>
                      <div className="mt-3 flex items-baseline gap-1.5">
                        {meta.quota > 0 ? (
                          <>
                            <NumberTicker
                              value={remaining}
                              decimals={remaining % 1 === 0 ? 0 : 1}
                              className="text-2xl sm:text-3xl font-bold"
                            />
                            <span className="text-xs text-zinc-400">/ {meta.quota} วันคงเหลือ</span>
                          </>
                        ) : (
                          <>
                            <NumberTicker value={used} className="text-2xl sm:text-3xl font-bold" />
                            <span className="text-xs text-zinc-400">วัน (ไม่จำกัด)</span>
                          </>
                        )}
                      </div>
                      <div className="mt-3 space-y-1">
                        <div className={`h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-zinc-800' : 'bg-zinc-100'}`}>
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: meta.color }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
                          <span>ใช้แล้ว {used === 0.5 ? '4 ชั่วโมง' : `${used} วัน`}</span>
                          {pending > 0 ? (
                            <span className="text-amber-500 font-semibold">
                              รออนุมัติ {pending === 0.5 ? '4 ชม.' : `${pending} วัน`}
                            </span>
                          ) : (
                            <span>พร้อมใช้</span>
                          )}
                        </div>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>

                {/* Check-in Card + My Active Requests */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  <SpotlightCard
                    darkMode={darkMode}
                    spotlightColor="rgba(16,185,129,0.14)"
                    className="xl:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            ลงเวลาเข้า-ออกงาน (18 ธ.ค. 2026)
                          </div>
                          <h2 className="text-base font-bold mt-0.5">
                            Check-in / Check-out ประจำวัน
                          </h2>
                        </div>
                        {myTodayAttendance ? (
                          <StatusPulse
                            color={myTodayAttendance.checkOutTime ? 'blue' : 'emerald'}
                            label={
                              myTodayAttendance.checkOutTime
                                ? `ออกงาน ${myTodayAttendance.checkOutTime}`
                                : `เข้างาน ${myTodayAttendance.checkInTime}`
                            }
                          />
                        ) : (
                          <StatusPulse color="amber" label="ยังไม่เช็กอิน" />
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'office', label: 'ออฟฟิศ', icon: <Building2 className="h-4 w-4" /> },
                            { id: 'wfh', label: 'WFH', icon: <Video className="h-4 w-4" /> },
                            { id: 'offsite', label: 'ออกบูธ/ลูกค้า', icon: <MapPin className="h-4 w-4" /> },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedMode(opt.id)}
                            className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition cursor-pointer ${
                              selectedMode === opt.id
                                ? darkMode
                                  ? 'bg-blue-500/15 border-blue-500/50 text-blue-300'
                                  : 'bg-blue-50 border-blue-400 text-blue-700'
                                : darkMode
                                  ? 'bg-zinc-900 border-zinc-800 text-zinc-400'
                                  : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                            }`}
                          >
                            {opt.icon}
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>

                      {selectedMode === 'office' && (
                        <input
                          value={officeNote}
                          onChange={(e) => setOfficeNote(e.target.value)}
                          placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)..."
                          className={`w-full rounded-xl border px-3 py-2 text-xs ${
                            darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        />
                      )}

                      {selectedMode === 'wfh' && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-zinc-400">
                            ลิงก์ Google Meet (บังคับสำหรับ WFH ฉุกเฉิน)
                          </label>
                          <input
                            value={meetLink}
                            onChange={(e) => setMeetLink(e.target.value)}
                            className={`w-full rounded-xl border px-3 py-2 text-xs ${
                              darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                            }`}
                          />
                        </div>
                      )}

                      {selectedMode === 'offsite' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            value={offsitePlace}
                            onChange={(e) => setOffsitePlace(e.target.value)}
                            placeholder="สถานที่ / บูธ / ลูกค้า"
                            className={`rounded-xl border px-3 py-2 text-xs ${
                              darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                            }`}
                          />
                          <input
                            value={offsiteCompanions}
                            onChange={(e) => setOffsiteCompanions(e.target.value)}
                            placeholder="คนที่ไปด้วย (เช่น บอส, ปาล์ม)"
                            className={`rounded-xl border px-3 py-2 text-xs ${
                              darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                            }`}
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <ShimmerButton onClick={handleCheckIn} className="flex-1 py-2.5">
                        <LogIn className="h-4 w-4" />
                        <span>{myTodayAttendance ? 'อัปเดต Check-in' : 'กด Check-in เข้างาน'}</span>
                      </ShimmerButton>
                      {myTodayAttendance && !myTodayAttendance.checkOutTime && (
                        <button
                          type="button"
                          onClick={handleCheckOut}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold cursor-pointer ${
                            darkMode
                              ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Check-out</span>
                        </button>
                      )}
                    </div>
                  </SpotlightCard>

                  {/* Pipeline Summary */}
                  <SpotlightCard darkMode={darkMode} className="xl:col-span-7 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          สถานะใบลาล่าสุด ({currentUser.roleLabel})
                        </div>
                        <h2 className="text-base font-bold mt-0.5">
                          ติดตามขั้นตอนการอนุมัติ (ระบุชื่อผู้อนุมัติที่รอ)
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('APPROVALS')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 cursor-pointer"
                      >
                        <span>ไปหน้าอนุมัติ &amp; ประวัติ</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {visibleLeaves.slice(0, 3).map((lv) => {
                        const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                        return (
                          <div
                            key={lv.id}
                            className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                              darkMode
                                ? 'bg-zinc-950/60 border-zinc-800'
                                : 'bg-zinc-50/70 border-zinc-200/80'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                    darkMode ? meta.pillDark : meta.pillLight
                                  }`}
                                >
                                  {meta.label}
                                </span>
                                <span className="text-xs sm:text-sm font-bold">{lv.userName}</span>
                                <span className="text-xs text-zinc-400">
                                  {lv.dateLabel} · {lv.durationLabel} ({lv.hoursLabel})
                                </span>
                              </div>
                              <div className="text-[11px] text-blue-500 font-medium">
                                {lv.status === 'approved'
                                  ? `✓ อนุมัติสมบูรณ์${lv.officeCLevelNotified ? ' · แจ้งอีเมล C-Level ฝ่ายสำนักงานแล้ว' : ''}`
                                  : `กำลังรอ: ${lv.waitingFor}`}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {lv.attachmentName && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewAttachment(lv.attachmentName!)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-500 hover:underline cursor-pointer"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  ใบรับรองแพทย์
                                </button>
                              )}
                              {canActOnLeave(lv) && (
                                <ShimmerButton
                                  onClick={() => handleApproveLeave(lv.id)}
                                  className="px-3 py-1.5 text-[11px]"
                                >
                                  อนุมัติเลย
                                </ShimmerButton>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </SpotlightCard>
                </div>

                {/* HR / Admin ONLY Daily Attendance & On-Leave/Not-Checked-In Board */}
                {isHrOrAdmin && (
                  <SpotlightCard darkMode={darkMode} className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold">
                            กระดานลงเวลาประจำวันทั้งองค์กร (เฉพาะ HR / Admin)
                          </h3>
                          <span className="rounded-full bg-emerald-500/15 text-emerald-500 px-2.5 py-0.5 text-[11px] font-semibold">
                            Live PDPA Board
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400">
                          ซ่อนจากพนักงานทั่วไป หัวหน้าฝ่าย และ C-Level เพื่อความเป็นส่วนตัว
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          value={attendanceDate}
                          onChange={(e) => setAttendanceDate(e.target.value)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                            darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        />
                        <select
                          value={attendanceDeptFilter}
                          onChange={(e) => setAttendanceDeptFilter(e.target.value)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                            darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        >
                          <option value="ALL">ทุกแผนก</option>
                          {DEMO_DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              ฝ่าย {d}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            showToast(`Export ประวัติเช็กอินวันที่ ${attendanceDate} (CSV Demo) สำเร็จ`)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            darkMode
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Export เช็กอิน (CSV)</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-8 space-y-2">
                        <div className="text-xs font-semibold text-zinc-400">
                          เช็กอินแล้ววันนี้ ({filteredAttendance.length} คน)
                        </div>
                        {filteredAttendance.map((a) => (
                          <div
                            key={a.id}
                            className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                              darkMode
                                ? 'bg-zinc-950/60 border-zinc-800'
                                : 'bg-zinc-50/70 border-zinc-200/80'
                            }`}
                          >
                            <div>
                              <span className="font-bold">{a.userName}</span>{' '}
                              <span className="text-zinc-400">· ฝ่าย {a.department}</span>
                              {a.note && (
                                <div className="text-[11px] text-blue-500 mt-0.5">{a.note}</div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 tabular-nums">
                              <span className="rounded-md bg-blue-500/15 text-blue-500 px-2 py-0.5 font-semibold uppercase text-[10px]">
                                {a.workLocation}
                              </span>
                              <span className="font-semibold">เข้า {a.checkInTime}</span>
                              {a.checkOutTime && (
                                <span className="text-zinc-400">ออก {a.checkOutTime}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="lg:col-span-4 space-y-2">
                        <div className="text-xs font-semibold text-zinc-400">
                          ยังไม่เช็กอินวันนี้ ({notCheckedInUsers.length} คน)
                        </div>
                        <div className="space-y-1.5">
                          {notCheckedInUsers.map((u) => (
                            <div
                              key={u.id}
                              className={`rounded-xl border px-3 py-2 text-xs flex items-center justify-between ${
                                darkMode
                                  ? 'bg-zinc-950/60 border-zinc-800'
                                  : 'bg-zinc-50/70 border-zinc-200/80'
                              }`}
                            >
                              <span className="font-semibold">{u.name}</span>
                              <span className="text-[11px] text-zinc-400">{u.department}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </SpotlightCard>
                )}
              </div>
            )}

            {/* ============================================================
                TAB 2: ปฏิทินวันลา (CALENDAR)
               ============================================================ */}
            {activeTab === 'CALENDAR' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <SpotlightCard darkMode={darkMode} className="xl:col-span-8 p-5 space-y-4">
                  {/* Row 1: Month Nav + Today + Policy + New Leave */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => showToast('เปลี่ยนเป็นเดือนก่อนหน้า (Demo แสดง ธ.ค. 2026)')}
                        className={`rounded-xl border p-2 cursor-pointer ${
                          darkMode ? 'border-zinc-800 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <h2 className="text-base font-bold px-2">ธันวาคม {selectedYear}</h2>
                      <button
                        type="button"
                        onClick={() => showToast('เปลี่ยนเป็นเดือนถัดไป (Demo แสดง ธ.ค. 2026)')}
                        className={`rounded-xl border p-2 cursor-pointer ${
                          darkMode ? 'border-zinc-800 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedDay(18)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          darkMode ? 'border-zinc-800 bg-zinc-900' : 'border-zinc-200 bg-zinc-50'
                        }`}
                      >
                        วันนี้
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPolicyOpen(true)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>เงื่อนไข</span>
                      </button>
                      <ShimmerButton
                        onClick={() => {
                          setLeaveDrawerDay(selectedDay);
                          setLeaveDrawerOpen(true);
                        }}
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>+ ยื่นใบลา</span>
                      </ShimmerButton>
                    </div>
                  </div>

                  {/* Row 2: Dept Filter OR Privacy Badge + Status Filter */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isHrOrCLevelOrAdmin ? (
                        <select
                          value={calDeptFilter}
                          onChange={(e) => setCalDeptFilter(e.target.value)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        >
                          <option value="ALL">ทุกแผนก</option>
                          {DEMO_DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              ฝ่าย {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                            darkMode
                              ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                              : 'bg-blue-50 border-blue-200 text-blue-700'
                          }`}
                        >
                          <Lock className="h-3.5 w-3.5" />
                          เฉพาะฝ่าย {currentUser.department}
                        </span>
                      )}

                      <div className="inline-flex items-center gap-1.5">
                        <Filter className="h-3.5 w-3.5 text-zinc-400" />
                        <select
                          value={calStatusFilter}
                          onChange={(e) =>
                            setCalStatusFilter(e.target.value as 'ACTIVE' | 'APPROVED_ONLY')
                          }
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        >
                          <option value="ACTIVE">ทั้งหมดที่ใช้งาน</option>
                          <option value="APPROVED_ONLY">เฉพาะที่อนุมัติแล้ว</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> ป่วย</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> กิจ</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> พักร้อน</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" /> WFH</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> วันหยุด</span>
                    </div>
                  </div>

                  {/* Weekday Headers */}
                  <div className="grid grid-cols-7 text-center text-xs font-semibold text-zinc-400">
                    {WEEKDAYS.map((w, i) => (
                      <div key={w} className={i === 0 ? 'text-rose-500' : i === 6 ? 'text-blue-500' : ''}>
                        {w}
                      </div>
                    ))}
                  </div>

                  {/* Calendar Grid */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {decCells.map((cell, idx) => {
                      if (!cell.day) return <div key={`e-${idx}`} className="h-20 sm:h-24" />;
                      const isSelected = cell.day === selectedDay;
                      const isToday = cell.day === 18;
                      return (
                        <button
                          key={cell.day}
                          type="button"
                          onClick={() => setSelectedDay(cell.day!)}
                          className={`h-20 sm:h-24 rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition cursor-pointer ${
                            isSelected
                              ? 'border-blue-500 ring-2 ring-blue-500/25 bg-blue-500/10'
                              : cell.holiday
                                ? darkMode
                                  ? 'border-emerald-500/30 bg-emerald-500/10'
                                  : 'border-emerald-200 bg-emerald-50/40'
                                : cell.isWeekend
                                  ? darkMode
                                    ? 'border-zinc-800/50 bg-zinc-900/40'
                                    : 'border-zinc-100 bg-zinc-50/70'
                                  : darkMode
                                    ? 'border-zinc-800/80 bg-zinc-900/70 hover:border-zinc-700'
                                    : 'border-zinc-200/70 bg-white hover:border-zinc-300'
                          }`}
                        >
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                              isToday ? 'bg-blue-600 text-white' : cell.isWeekend ? 'text-zinc-400' : ''
                            }`}
                          >
                            {cell.day}
                          </span>
                          <div className="space-y-1 overflow-hidden w-full">
                            {cell.holiday && (
                              <div className="truncate rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-semibold">
                                {cell.holiday.name}
                              </div>
                            )}
                            {cell.dayLeaves.slice(0, 2).map((lv) => {
                              const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                              return (
                                <div
                                  key={lv.id}
                                  className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    darkMode ? meta.pillDark : meta.pillLight
                                  } ${lv.status !== 'approved' ? 'border-dashed opacity-80' : ''}`}
                                >
                                  {lv.userName.split(' ')[0]} · {lv.totalDays === 0.5 ? '4 ชม.' : meta.short}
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
                        {isHrOrCLevelOrAdmin
                          ? 'รายละเอียดวันที่เลือก'
                          : `รายการลางานในฝ่าย ${currentUser.department}`}
                      </div>
                      <h3 className="text-base font-bold mt-0.5">
                        {selectedDay} ธันวาคม {selectedYear}
                      </h3>
                    </div>
                    <ShimmerButton
                      onClick={() => {
                        setLeaveDrawerDay(selectedDay);
                        setLeaveDrawerOpen(true);
                      }}
                      className="px-3 py-1.5 text-xs"
                    >
                      ทำรายการวันนี้
                    </ShimmerButton>
                  </div>

                  {selectedDayHoliday && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-500 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>วันหยุดบริษัท: {selectedDayHoliday.name}</span>
                    </div>
                  )}

                  {selectedDayLeaves.length === 0 ? (
                    <div
                      className={`rounded-xl border border-dashed py-10 text-center text-xs text-zinc-400 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200'
                      }`}
                    >
                      {isHrOrCLevelOrAdmin
                        ? 'ไม่มีรายการวันลาในวันนี้'
                        : 'ไม่มีรายการวันลาในฝ่ายของคุณวันนี้'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedDayLeaves.map((lv) => {
                        const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                        const redacted = activeRole === 'employee' && lv.userId !== currentUser.id;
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
                                  ฝ่าย {lv.department} · {lv.durationLabel} (รวม {lv.hoursLabel})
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
                                  เหตุผลส่วนตัว (ซ่อนข้อมูลตาม PDPA)
                                </span>
                              ) : (
                                <>
                                  <div>{lv.reason}</div>
                                  {lv.attachmentName && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewAttachment(lv.attachmentName!)}
                                      className="mt-2 inline-flex items-center gap-1 text-blue-500 hover:underline font-semibold cursor-pointer"
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      ดูรูปใบรับรองแพทย์ ({lv.attachmentName})
                                    </button>
                                  )}
                                </>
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
                TAB 3: อนุมัติ & ประวัติ (APPROVALS)
               ============================================================ */}
            {activeTab === 'APPROVALS' && (
              <SpotlightCard darkMode={darkMode} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <SlidingTabs<ApprovalSubTab>
                    darkMode={darkMode}
                    value={approvalSubTab}
                    onChange={setApprovalSubTab}
                    items={[
                      { id: 'ACTION_QUEUE', label: 'คิวรออนุมัติ', badge: pendingActionCount },
                      { id: 'MY_HISTORY', label: 'ประวัติของฉัน' },
                      { id: 'ALL_HISTORY', label: 'ประวัติทั้งหมด', badge: visibleLeaves.length },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={approvalSearch}
                        onChange={(e) => setApprovalSearch(e.target.value)}
                        placeholder="ค้นหาเลขใบลา/ชื่อ/เหตุผล..."
                        className={`rounded-xl border pl-8 pr-3 py-1.5 text-xs ${
                          darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                        }`}
                      />
                    </div>
                    <select
                      value={approvalStatusFilter}
                      onChange={(e) => setApprovalStatusFilter(e.target.value)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <option value="ALL">ทุกสถานะ</option>
                      <option value="PENDING">รออนุมัติ</option>
                      <option value="approved">อนุมัติแล้ว</option>
                      <option value="rejected">ไม่อนุมัติ</option>
                      <option value="cancelled">ยกเลิกแล้ว</option>
                    </select>
                    {isHrOrCLevelOrAdmin && (
                      <select
                        value={approvalDeptFilter}
                        onChange={(e) => setApprovalDeptFilter(e.target.value)}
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
                    )}
                  </div>
                </div>

                {approvalList.length === 0 ? (
                  <div
                    className={`rounded-xl border border-dashed py-12 text-center text-xs text-zinc-400 ${
                      darkMode ? 'border-zinc-800' : 'border-zinc-200'
                    }`}
                  >
                    ไม่มีรายการใบลาในหมวดหมู่นี้
                  </div>
                ) : (
                  <div className="space-y-3">
                    {approvalList.map((lv) => {
                      const meta = DEMO_LEAVE_TYPE_META[lv.leaveType];
                      const canAct = canActOnLeave(lv);
                      const isPendingReturn =
                        lv.returnRequest &&
                        (lv.returnRequest.status === 'pending_manager' ||
                          lv.returnRequest.status === 'pending_hr');
                      const canCancelOwn =
                        lv.userId === currentUser.id &&
                        (lv.status === 'pending_manager' ||
                          lv.status === 'pending_c_level' ||
                          lv.status === 'pending_hr');
                      const canAskReturn =
                        lv.userId === currentUser.id &&
                        lv.status === 'approved' &&
                        lv.totalDays > 0 &&
                        !isPendingReturn &&
                        lv.returnRequest?.status !== 'approved';

                      return (
                        <div
                          key={lv.id}
                          className={`rounded-xl border p-4 space-y-3 ${
                            darkMode
                              ? 'bg-zinc-950/60 border-zinc-800'
                              : 'bg-zinc-50/70 border-zinc-200/80'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] text-zinc-400">#{lv.id}</span>
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                    darkMode ? meta.pillDark : meta.pillLight
                                  }`}
                                >
                                  {meta.label}
                                </span>
                                <span className="text-sm font-bold">{lv.userName}</span>
                                <span className="text-xs text-zinc-400">ฝ่าย {lv.department}</span>
                              </div>
                              <div className="text-xs text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5 text-blue-500" />
                                  {lv.dateLabel} · {lv.durationLabel} (รวม {lv.hoursLabel})
                                </span>
                                <span>เหตุผล: {lv.reason}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                                <span className="font-semibold text-blue-500">
                                  สถานะ: {lv.waitingFor}
                                </span>
                                {lv.officeCLevelNotified && (
                                  <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold">
                                    <Mail className="h-3 w-3" />
                                    แจ้ง C-Level ฝ่ายสำนักงานแล้ว
                                  </span>
                                )}
                                {lv.attachmentName && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewAttachment(lv.attachmentName!)}
                                    className="inline-flex items-center gap-1 text-blue-500 hover:underline font-semibold cursor-pointer"
                                  >
                                    <FileText className="h-3 w-3" />
                                    ดูรูปใบรับรองแพทย์
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {canCancelOwn && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelOwnLeave(lv.id)}
                                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                    darkMode
                                      ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                                  }`}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  ยกเลิกใบลา
                                </button>
                              )}

                              {canAskReturn && (
                                <button
                                  type="button"
                                  onClick={() => setReturnTargetLeave(lv)}
                                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                    darkMode
                                      ? 'border-blue-500/40 bg-blue-500/10 text-blue-300'
                                      : 'border-blue-200 bg-blue-50 text-blue-700'
                                  }`}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  ขอคืนวันลา
                                </button>
                              )}

                              {canAct && !isPendingReturn && (
                                <>
                                  <input
                                    value={actionComments[lv.id] || ''}
                                    onChange={(e) =>
                                      setActionComments((prev) => ({
                                        ...prev,
                                        [lv.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="หมายเหตุ (ถ้ามี)..."
                                    className={`rounded-xl border px-2.5 py-1.5 text-xs w-36 ${
                                      darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRejectLeave(lv.id)}
                                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                      darkMode
                                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                        : 'border-rose-200 bg-white text-rose-600 hover:bg-rose-50'
                                    }`}
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    ไม่อนุมัติ
                                  </button>
                                  <ShimmerButton
                                    onClick={() => handleApproveLeave(lv.id)}
                                    className="px-3.5 py-2 text-xs"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    {lv.status === 'pending_hr'
                                      ? 'อนุมัติขั้นที่ 2 (HR)'
                                      : 'อนุมัติขั้นที่ 1'}
                                  </ShimmerButton>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Leave Return Banner & Approval Buttons */}
                          {lv.returnRequest && (
                            <div
                              className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                                darkMode
                                  ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-200'
                                  : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                              }`}
                            >
                              <div>
                                <strong>คำขอคืนวันลา:</strong> คืน{' '}
                                {lv.returnRequest.returnDays === 0.5
                                  ? '4 ชั่วโมง'
                                  : `${lv.returnRequest.returnDays} วัน`}{' '}
                                · เหตุผล: {lv.returnRequest.reason} · สถานะ:{' '}
                                <strong>{lv.returnRequest.status}</strong>
                              </div>
                              {canAct && isPendingReturn && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleProcessReturn(lv.id, false)}
                                    className="rounded-lg border border-rose-400/40 px-2.5 py-1 text-[11px] font-semibold text-rose-500 cursor-pointer"
                                  >
                                    ปฏิเสธคืนวันลา
                                  </button>
                                  <ShimmerButton
                                    onClick={() => handleProcessReturn(lv.id, true)}
                                    className="px-3 py-1 text-[11px]"
                                  >
                                    อนุมัติคืนวันลา
                                  </ShimmerButton>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </SpotlightCard>
            )}

            {/* ============================================================
                TAB 4: แดชบอร์ดสถิติ (DASHBOARD — HR/C-Level/Admin)
               ============================================================ */}
            {activeTab === 'DASHBOARD' && isHrOrCLevelOrAdmin && (
              <DemoAnalyticsTab
                darkMode={darkMode}
                year={selectedYear}
                leaves={leaves}
                employees={employees}
                onNavigateToApprovals={() => setActiveTab('APPROVALS')}
                onToast={showToast}
              />
            )}

            {/* ============================================================
                TAB 5: จัดการพนักงาน & วันหยุด (MANAGEMENT — HR/C-Level/Admin)
               ============================================================ */}
            {activeTab === 'MANAGEMENT' && isHrOrCLevelOrAdmin && (
              <DemoManagementTab
                darkMode={darkMode}
                activeRole={activeRole}
                employees={employees}
                holidays={holidays}
                onOpenAddEmployee={() => {
                  setEditingEmployee(null);
                  setEmployeeModalOpen(true);
                }}
                onOpenEditEmployee={(emp) => {
                  setEditingEmployee(emp);
                  setEmployeeModalOpen(true);
                }}
                onDeleteEmployee={(id) => {
                  setEmployees((prev) => prev.filter((e) => e.id !== id));
                  showToast(`ลบพนักงานรหัส ${id} แล้ว (Demo)`);
                }}
                onOpenAddHoliday={() => setHolidayModalOpen(true)}
                onDeleteHoliday={(id) => {
                  setHolidays((prev) => prev.filter((h) => h.id !== id));
                  showToast('ลบวันหยุดบริษัทเรียบร้อยแล้ว (Demo)');
                }}
                onOpenSystemSettings={() => setSystemSettingsOpen(true)}
              />
            )}

            {/* Footer matching production */}
            <footer
              className={`pt-4 pb-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 ${
                darkMode ? 'border-zinc-800/80' : 'border-zinc-200/70'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                ระบบวันนี้ลา by DBC · 21st.dev Full-Parity Redesign Mockup (/demo)
              </span>
              <div className="flex items-center gap-3">
                <Link href="/privacy" className="hover:text-blue-500">
                  นโยบายความเป็นส่วนตัว
                </Link>
                <span>•</span>
                <Link href="/terms" className="hover:text-blue-500">
                  ข้อกำหนดการใช้งาน
                </Link>
              </div>
            </footer>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (matching main app 4/5-col layout!) */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl px-2 py-1.5 grid ${
          isHrOrCLevelOrAdmin ? 'grid-cols-5' : 'grid-cols-3'
        } gap-1 ${
          darkMode
            ? 'bg-zinc-950/90 border-zinc-800'
            : 'bg-white/90 border-zinc-200/80'
        }`}
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold cursor-pointer ${
                active ? 'text-blue-500 bg-blue-500/10' : 'text-zinc-400'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.short}</span>
            </button>
          );
        })}
      </nav>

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
                <span className="font-bold text-sm">วัน-นี้-ลา Demo</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-zinc-400 cursor-pointer"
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
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold cursor-pointer ${
                      activeTab === item.id ? 'bg-blue-500/15 text-blue-500' : 'text-zinc-500'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPolicyOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-zinc-500 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>เงื่อนไขการลา</span>
                </button>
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

      {/* All Interactive Modals & Drawers */}
      <DemoLeaveRequestDrawer
        open={leaveDrawerOpen}
        darkMode={darkMode}
        initialDay={leaveDrawerDay}
        onClose={() => setLeaveDrawerOpen(false)}
        onOpenPolicy={() => setPolicyOpen(true)}
        onSubmit={handleSubmitNewLeave}
      />

      <DemoPolicyModal
        open={policyOpen}
        darkMode={darkMode}
        onClose={() => setPolicyOpen(false)}
      />

      <DemoLeaveReturnModal
        leave={returnTargetLeave}
        darkMode={darkMode}
        onClose={() => setReturnTargetLeave(null)}
        onConfirm={handleRequestReturn}
      />

      <DemoEmployeeModal
        open={employeeModalOpen}
        editing={editingEmployee}
        darkMode={darkMode}
        onClose={() => setEmployeeModalOpen(false)}
        onSave={(emp) => {
          setEmployees((prev) => {
            const exists = prev.some((x) => x.id === emp.id);
            return exists ? prev.map((x) => (x.id === emp.id ? emp : x)) : [emp, ...prev];
          });
          showToast(`บันทึกข้อมูลพนักงาน ${emp.name} เรียบร้อยแล้ว (Demo)`);
        }}
      />

      <DemoHolidayModal
        open={holidayModalOpen}
        darkMode={darkMode}
        onClose={() => setHolidayModalOpen(false)}
        onSave={(date, name) => {
          const day = date.startsWith('2026-12-') ? Number(date.slice(8, 10)) : undefined;
          setHolidays((prev) => [{ id: `HOL-${Date.now()}`, date, dayOfMonth: day, name }, ...prev]);
          showToast(`เพิ่มวันหยุด "${name}" (${date}) เรียบร้อยแล้ว (Demo)`);
        }}
      />

      <DemoAttachmentModal
        fileName={previewAttachment}
        darkMode={darkMode}
        onClose={() => setPreviewAttachment(null)}
      />

      <DemoSystemSettingsModal
        open={systemSettingsOpen}
        darkMode={darkMode}
        onClose={() => setSystemSettingsOpen(false)}
        onSave={() => showToast('ตรวจสอบการเชื่อมต่อ Google Sheets / SMTP / Chat ผ่านครบทั้งหมด (Demo)')}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        actions={commandActions}
        darkMode={darkMode}
      />

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-16 lg:bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-emerald-500/30 bg-zinc-950/95 px-4 py-3 text-xs font-medium text-white shadow-2xl backdrop-blur-md flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
