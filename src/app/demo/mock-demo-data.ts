export type DemoRole = 'employee' | 'manager' | 'hr';

export type DemoLeaveType = 'sick' | 'personal' | 'vacation' | 'wfh';

export type DemoLeaveStatus =
  | 'pending_manager'
  | 'pending_hr'
  | 'approved'
  | 'rejected';

export interface DemoUser {
  id: string;
  name: string;
  initials: string;
  role: DemoRole;
  roleLabel: string;
  department: string;
  position: string;
  email: string;
  avatarBg: string;
}

export interface DemoLeaveItem {
  id: string;
  userId: string;
  userName: string;
  department: string;
  leaveType: DemoLeaveType;
  durationLabel: string;
  dateLabel: string;
  dayOfMonth: number;
  totalDays: number;
  hoursLabel: string;
  reason: string;
  status: DemoLeaveStatus;
  waitingFor: string;
  step1By?: string;
  step2By?: string;
  officeCLevelNotified?: boolean;
}

export const DEMO_USERS: Record<DemoRole, DemoUser> = {
  employee: {
    id: 'EMP-IT-03',
    name: 'ธนพล วัฒนา (นัท)',
    initials: 'ธว',
    role: 'employee',
    roleLabel: 'พนักงานทั่วไป',
    department: 'IT',
    position: 'Full-Stack Developer',
    email: 'nat.it@dbcgroup.asia',
    avatarBg: 'from-blue-500 to-indigo-600',
  },
  manager: {
    id: 'EMP-IT-01',
    name: 'กิตติพงศ์ วรโชติ (บอส)',
    initials: 'กว',
    role: 'manager',
    roleLabel: 'หัวหน้าฝ่าย IT',
    department: 'IT',
    position: 'IT Engineering Manager',
    email: 'boss.it@dbcgroup.asia',
    avatarBg: 'from-violet-500 to-purple-600',
  },
  hr: {
    id: 'EMP-HR-01',
    name: 'ศิริพร บริหารงาน (แพรว)',
    initials: 'ศบ',
    role: 'hr',
    roleLabel: 'HR / Admin',
    department: 'สำนักงาน',
    position: 'People & HR Lead',
    email: 'hr@dbcgroup.asia',
    avatarBg: 'from-emerald-500 to-teal-600',
  },
};

export const DEMO_LEAVE_TYPE_META: Record<
  DemoLeaveType,
  {
    label: string;
    short: string;
    color: string;
    dot: string;
    pillLight: string;
    pillDark: string;
    quota: number;
    used: number;
    sparkline: number[];
  }
> = {
  sick: {
    label: 'ลาป่วย',
    short: 'ป่วย',
    color: '#F43F5E',
    dot: 'bg-rose-500',
    pillLight: 'bg-rose-50 text-rose-700 border-rose-200/80',
    pillDark: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    quota: 30,
    used: 1.5,
    sparkline: [0, 0.5, 0, 1, 0, 0],
  },
  personal: {
    label: 'ลากิจ',
    short: 'กิจ',
    color: '#F59E0B',
    dot: 'bg-amber-500',
    pillLight: 'bg-amber-50 text-amber-700 border-amber-200/80',
    pillDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    quota: 3,
    used: 0.5,
    sparkline: [0, 0, 0.25, 0, 0.25, 0],
  },
  vacation: {
    label: 'ลาพักร้อน',
    short: 'พักร้อน',
    color: '#0EA5E9',
    dot: 'bg-sky-500',
    pillLight: 'bg-sky-50 text-sky-700 border-sky-200/80',
    pillDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    quota: 6,
    used: 2,
    sparkline: [0, 1, 0, 0, 1, 0],
  },
  wfh: {
    label: 'Work From Home',
    short: 'WFH',
    color: '#2563EB',
    dot: 'bg-blue-600',
    pillLight: 'bg-blue-50 text-blue-700 border-blue-200/80',
    pillDark: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    quota: 0,
    used: 4,
    sparkline: [1, 0, 1, 1, 0, 1],
  },
};

export const INITIAL_DEMO_LEAVES: DemoLeaveItem[] = [
  {
    id: 'LV-2026-108',
    userId: 'EMP-IT-03',
    userName: 'ธนพล วัฒนา (นัท)',
    department: 'IT',
    leaveType: 'personal',
    durationLabel: 'ครึ่งวันเช้า',
    dateLabel: '22 ธ.ค. 2026',
    dayOfMonth: 22,
    totalDays: 0.5,
    hoursLabel: '4 ชั่วโมง',
    reason: 'ต่อใบขับขี่และติดต่อราชการช่วงเช้า',
    status: 'pending_manager',
    waitingFor: 'กิตติพงศ์ วรโชติ (หัวหน้าฝ่าย IT)',
  },
  {
    id: 'LV-2026-107',
    userId: 'EMP-IT-04',
    userName: 'ปาล์มมี่ ศรีสุข',
    department: 'IT',
    leaveType: 'vacation',
    durationLabel: 'เต็มวัน',
    dateLabel: '24–25 ธ.ค. 2026',
    dayOfMonth: 24,
    totalDays: 2,
    hoursLabel: '2 วัน',
    reason: 'เดินทางกลับต่างจังหวัดกับครอบครัว',
    status: 'pending_hr',
    waitingFor: 'ศิริพร บริหารงาน (HR)',
    step1By: 'กิตติพงศ์ วรโชติ',
  },
  {
    id: 'LV-2026-105',
    userId: 'EMP-IT-03',
    userName: 'ธนพล วัฒนา (นัท)',
    department: 'IT',
    leaveType: 'sick',
    durationLabel: 'เต็มวัน',
    dateLabel: '14 ธ.ค. 2026',
    dayOfMonth: 14,
    totalDays: 1,
    hoursLabel: '1 วัน',
    reason: 'มีไข้หวัดและพบแพทย์ตามนัด (แนบใบรับรองแพทย์แล้ว)',
    status: 'approved',
    waitingFor: 'อนุมัติครบแล้ว',
    step1By: 'กิตติพงศ์ วรโชติ',
    step2By: 'ศิริพร บริหารงาน',
    officeCLevelNotified: true,
  },
  {
    id: 'LV-2026-104',
    userId: 'EMP-AE-02',
    userName: 'มายด์ พรพิมล',
    department: 'AE',
    leaveType: 'vacation',
    durationLabel: 'เต็มวัน',
    dateLabel: '18 ธ.ค. 2026',
    dayOfMonth: 18,
    totalDays: 1,
    hoursLabel: '1 วัน',
    reason: 'พักผ่อนประจำปี',
    status: 'approved',
    waitingFor: 'อนุมัติครบแล้ว',
    step1By: 'หัวหน้าฝ่าย AE',
    step2By: 'ศิริพร บริหารงาน',
    officeCLevelNotified: true,
  },
  {
    id: 'LV-2026-102',
    userId: 'EMP-CON-01',
    userName: 'แอนดี้ ปรึกษา',
    department: 'Consult',
    leaveType: 'wfh',
    durationLabel: 'เต็มวัน',
    dateLabel: '19 ธ.ค. 2026',
    dayOfMonth: 19,
    totalDays: 1,
    hoursLabel: '1 วัน',
    reason: 'ประชุมลูกค้าออนไลน์และจัดทำ Proposal',
    status: 'approved',
    waitingFor: 'อนุมัติครบแล้ว',
    step1By: 'CEO (รักษาการ Consult)',
    step2By: 'ศิริพร บริหารงาน',
    officeCLevelNotified: false,
  },
];

export const DEMO_MONTHLY_CHART = [
  { month: 'ก.ค.', sick: 2, personal: 1, vacation: 3, wfh: 4 },
  { month: 'ส.ค.', sick: 3.5, personal: 1.5, vacation: 4, wfh: 5 },
  { month: 'ก.ย.', sick: 1.5, personal: 0.5, vacation: 2, wfh: 3 },
  { month: 'ต.ค.', sick: 2.5, personal: 2, vacation: 5, wfh: 4 },
  { month: 'พ.ย.', sick: 4, personal: 1, vacation: 3.5, wfh: 6 },
  { month: 'ธ.ค.', sick: 3, personal: 1.5, vacation: 7, wfh: 5 },
];

export const DEMO_DEPT_SUMMARY = [
  { dept: 'IT', headcount: 6, sick: 2.5, personal: 1, vacation: 4 },
  { dept: 'AE', headcount: 8, sick: 4, personal: 2, vacation: 6 },
  { dept: 'Consult', headcount: 7, sick: 3, personal: 1.5, vacation: 5 },
  { dept: 'Marketing&BD', headcount: 5, sick: 2, personal: 1, vacation: 3.5 },
  { dept: 'สำนักงาน', headcount: 4, sick: 1.5, personal: 0.5, vacation: 2 },
];
