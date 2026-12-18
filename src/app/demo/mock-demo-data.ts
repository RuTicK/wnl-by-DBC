export type DemoRole = 'employee' | 'manager' | 'hr' | 'c_level' | 'admin';

export type DemoLeaveType = 'sick' | 'personal' | 'vacation' | 'wfh';

export type DemoLeaveStatus =
  | 'pending_manager'
  | 'pending_c_level'
  | 'pending_hr'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export interface DemoUser {
  id: string;
  name: string;
  englishName: string;
  initials: string;
  role: DemoRole;
  roleLabel: string;
  department: string;
  managedDepartments?: string[];
  position: string;
  email: string;
  secondaryEmail?: string;
  startDate: string;
  cLevelApproverId?: string;
  avatarBg: string;
}

export interface DemoReturnRequest {
  status: 'pending_manager' | 'pending_hr' | 'approved' | 'rejected';
  returnDays: number;
  returnHours?: number;
  reason: string;
}

export interface DemoLeaveItem {
  id: string;
  userId: string;
  userName: string;
  department: string;
  leaveType: DemoLeaveType;
  durationType: 'full' | 'half_morning' | 'half_afternoon' | 'hourly';
  durationLabel: string;
  startDate: string;
  endDate: string;
  dateLabel: string;
  dayOfMonth: number;
  totalDays: number;
  hoursLabel: string;
  reason: string;
  attachmentName?: string;
  status: DemoLeaveStatus;
  waitingFor: string;
  step1By?: string;
  step2By?: string;
  officeCLevelNotified?: boolean;
  returnRequest?: DemoReturnRequest;
}

export interface DemoAttendanceItem {
  id: string;
  userId: string;
  userName: string;
  department: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  workLocation: 'office' | 'wfh' | 'offsite';
  note?: string;
}

export interface DemoHolidayItem {
  id: string;
  date: string;
  dayOfMonth?: number;
  name: string;
}

export const DEMO_DEPARTMENTS = ['AE', 'สำนักงาน', 'Consult', 'Marketing&BD', 'IT'] as const;

export const DEMO_ROLE_META: Record<
  DemoRole,
  { label: string; short: string; badgeLight: string; badgeDark: string }
> = {
  employee: {
    label: 'พนักงานทั่วไป',
    short: 'พนักงาน',
    badgeLight: 'bg-slate-100 text-slate-700 border-slate-200',
    badgeDark: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  },
  manager: {
    label: 'หัวหน้าฝ่าย',
    short: 'หัวหน้าฝ่าย',
    badgeLight: 'bg-violet-50 text-violet-700 border-violet-200',
    badgeDark: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  hr: {
    label: 'ฝ่ายบุคคล (HR)',
    short: 'HR',
    badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    badgeDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  c_level: {
    label: 'ผู้บริหาร (C-Level)',
    short: 'C-Level',
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  admin: {
    label: 'ผู้ดูแลระบบ (Admin)',
    short: 'Admin',
    badgeLight: 'bg-blue-50 text-blue-700 border-blue-200',
    badgeDark: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
};

export const INITIAL_DEMO_EMPLOYEES: DemoUser[] = [
  {
    id: 'EMP-IT-03',
    name: 'ธนพล วัฒนา (นัท)',
    englishName: 'Thanapon Wattana',
    initials: 'ธว',
    role: 'employee',
    roleLabel: 'พนักงานทั่วไป',
    department: 'IT',
    position: 'Full-Stack Developer',
    email: 'nat.it@dbcgroup.asia',
    secondaryEmail: 'nat.it@digitalbusinessconsult.asia',
    startDate: '2024-02-01',
    avatarBg: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'EMP-IT-04',
    name: 'ปาล์มมี่ ศรีสุข',
    englishName: 'Palmy Srisuk',
    initials: 'ปศ',
    role: 'employee',
    roleLabel: 'พนักงานทั่วไป',
    department: 'IT',
    position: 'UX/UI Designer',
    email: 'palmy.it@dbcgroup.asia',
    startDate: '2024-06-15',
    avatarBg: 'from-pink-500 to-rose-500',
  },
  {
    id: 'EMP-IT-01',
    name: 'กิตติพงศ์ วรโชติ (บอส)',
    englishName: 'Kittipong Worachot',
    initials: 'กว',
    role: 'manager',
    roleLabel: 'หัวหน้าฝ่าย IT',
    department: 'IT',
    position: 'IT Engineering Manager',
    email: 'boss.it@dbcgroup.asia',
    startDate: '2021-06-15',
    cLevelApproverId: 'EMP-CL-01',
    avatarBg: 'from-violet-500 to-purple-600',
  },
  {
    id: 'EMP-HR-01',
    name: 'ศิริพร บริหารงาน (แพรว)',
    englishName: 'Siriporn Boriharn',
    initials: 'ศบ',
    role: 'hr',
    roleLabel: 'ฝ่ายบุคคล (HR)',
    department: 'สำนักงาน',
    position: 'People & HR Lead',
    email: 'hr@dbcgroup.asia',
    startDate: '2022-03-01',
    avatarBg: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'EMP-CL-01',
    name: 'ดร.อนันต์ วิสัยทัศน์ไกล',
    englishName: 'Dr. Anan Executive',
    initials: 'อว',
    role: 'c_level',
    roleLabel: 'ผู้บริหาร (C-Level)',
    department: 'Executive (C-Level)',
    managedDepartments: ['สำนักงาน', 'Consult'],
    position: 'Chief Executive Officer',
    email: 'ceo@dbcgroup.asia',
    startDate: '',
    avatarBg: 'from-amber-500 to-orange-600',
  },
  {
    id: 'EMP-ADM-01',
    name: 'รุจน์ วัชรประดิษฐ์',
    englishName: 'Rut Watcharapadit',
    initials: 'รว',
    role: 'admin',
    roleLabel: 'ผู้ดูแลระบบ (Admin)',
    department: 'IT',
    position: 'System Administrator',
    email: 'rut.wa@dbcgroup.asia',
    secondaryEmail: 'rut.wa@digitalbusinessconsult.asia',
    startDate: '2023-01-01',
    avatarBg: 'from-sky-500 to-blue-600',
  },
  {
    id: 'EMP-AE-02',
    name: 'มายด์ พรพิมล',
    englishName: 'Mild Pornpimol',
    initials: 'มพ',
    role: 'employee',
    roleLabel: 'พนักงานทั่วไป',
    department: 'AE',
    position: 'Senior Account Executive',
    email: 'mild.ae@dbcgroup.asia',
    startDate: '2023-08-01',
    avatarBg: 'from-cyan-500 to-sky-600',
  },
  {
    id: 'EMP-CON-01',
    name: 'แอนดี้ ปรึกษา',
    englishName: 'Andy Consult',
    initials: 'อป',
    role: 'employee',
    roleLabel: 'พนักงานทั่วไป',
    department: 'Consult',
    position: 'Business Consultant',
    email: 'andy.con@dbcgroup.asia',
    startDate: '2023-11-01',
    avatarBg: 'from-teal-500 to-emerald-600',
  },
];

export const DEMO_USERS_BY_ROLE: Record<DemoRole, DemoUser> = {
  employee: INITIAL_DEMO_EMPLOYEES[0],
  manager: INITIAL_DEMO_EMPLOYEES[2],
  hr: INITIAL_DEMO_EMPLOYEES[3],
  c_level: INITIAL_DEMO_EMPLOYEES[4],
  admin: INITIAL_DEMO_EMPLOYEES[5],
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
    durationType: 'half_morning',
    durationLabel: 'ครึ่งวันเช้า',
    startDate: '2026-12-22',
    endDate: '2026-12-22',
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
    durationType: 'full',
    durationLabel: 'เต็มวัน',
    startDate: '2026-12-24',
    endDate: '2026-12-25',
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
    id: 'LV-2026-106',
    userId: 'EMP-IT-01',
    userName: 'กิตติพงศ์ วรโชติ (บอส)',
    department: 'IT',
    leaveType: 'vacation',
    durationType: 'full',
    durationLabel: 'เต็มวัน',
    startDate: '2026-12-28',
    endDate: '2026-12-28',
    dateLabel: '28 ธ.ค. 2026',
    dayOfMonth: 28,
    totalDays: 1,
    hoursLabel: '1 วัน',
    reason: 'ลาพักร้อนปลายปี',
    status: 'pending_c_level',
    waitingFor: 'ดร.อนันต์ วิสัยทัศน์ไกล (C-Level)',
  },
  {
    id: 'LV-2026-105',
    userId: 'EMP-IT-03',
    userName: 'ธนพล วัฒนา (นัท)',
    department: 'IT',
    leaveType: 'sick',
    durationType: 'full',
    durationLabel: 'เต็มวัน',
    startDate: '2026-12-14',
    endDate: '2026-12-14',
    dateLabel: '14 ธ.ค. 2026',
    dayOfMonth: 14,
    totalDays: 1,
    hoursLabel: '1 วัน',
    reason: 'มีไข้หวัดและพบแพทย์ตามนัด',
    attachmentName: 'med-cert-dec14.jpg',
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
    durationType: 'full',
    durationLabel: 'เต็มวัน',
    startDate: '2026-12-18',
    endDate: '2026-12-18',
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
    durationType: 'full',
    durationLabel: 'เต็มวัน',
    startDate: '2026-12-19',
    endDate: '2026-12-19',
    dateLabel: '19 ธ.ค. 2026',
    dayOfMonth: 19,
    totalDays: 1,
    hoursLabel: '1 วัน',
    reason: 'ประชุมลูกค้าออนไลน์และจัดทำ Proposal',
    status: 'approved',
    waitingFor: 'อนุมัติครบแล้ว',
    step1By: 'ดร.อนันต์ วิสัยทัศน์ไกล (รักษาการ Consult)',
    step2By: 'ศิริพร บริหารงาน',
    officeCLevelNotified: false,
  },
];

export const INITIAL_DEMO_ATTENDANCE: DemoAttendanceItem[] = [
  {
    id: 'ATT-101',
    userId: 'EMP-IT-01',
    userName: 'กิตติพงศ์ วรโชติ (บอส)',
    department: 'IT',
    date: '2026-12-18',
    checkInTime: '08:52',
    workLocation: 'office',
  },
  {
    id: 'ATT-102',
    userId: 'EMP-HR-01',
    userName: 'ศิริพร บริหารงาน (แพรว)',
    department: 'สำนักงาน',
    date: '2026-12-18',
    checkInTime: '08:45',
    workLocation: 'office',
  },
  {
    id: 'ATT-103',
    userId: 'EMP-CON-01',
    userName: 'แอนดี้ ปรึกษา',
    department: 'Consult',
    date: '2026-12-18',
    checkInTime: '09:05',
    workLocation: 'wfh',
    note: 'https://meet.google.com/dbc-consult-sync',
  },
  {
    id: 'ATT-104',
    userId: 'EMP-IT-04',
    userName: 'ปาล์มมี่ ศรีสุข',
    department: 'IT',
    date: '2026-12-18',
    checkInTime: '09:15',
    workLocation: 'offsite',
    note: 'บูธ QSNCC Hall 2 · ไปกับ: บอส, รุจน์',
  },
];

export const INITIAL_DEMO_HOLIDAYS: DemoHolidayItem[] = [
  { id: 'HOL-1', date: '2026-12-05', dayOfMonth: 5, name: 'วันคล้ายวันพระบรมราชสมภพ ร.9' },
  { id: 'HOL-2', date: '2026-12-10', dayOfMonth: 10, name: 'วันรัฐธรรมนูญ' },
  { id: 'HOL-3', date: '2026-12-31', dayOfMonth: 31, name: 'วันสิ้นปี' },
  { id: 'HOL-4', date: '2026-04-13', name: 'วันสงกรานต์' },
  { id: 'HOL-5', date: '2026-05-01', name: 'วันแรงงานแห่งชาติ' },
];

export const DEMO_MONTHLY_CHART_12 = [
  { month: 'ม.ค.', sick: 1.5, personal: 0.5, vacation: 2, wfh: 3 },
  { month: 'ก.พ.', sick: 2, personal: 1, vacation: 1.5, wfh: 4 },
  { month: 'มี.ค.', sick: 1, personal: 0.5, vacation: 3, wfh: 3 },
  { month: 'เม.ย.', sick: 2.5, personal: 1, vacation: 6, wfh: 5 },
  { month: 'พ.ค.', sick: 1.5, personal: 0.5, vacation: 2, wfh: 4 },
  { month: 'มิ.ย.', sick: 2, personal: 1, vacation: 2.5, wfh: 3 },
  { month: 'ก.ค.', sick: 2, personal: 1, vacation: 3, wfh: 4 },
  { month: 'ส.ค.', sick: 3.5, personal: 1.5, vacation: 4, wfh: 5 },
  { month: 'ก.ย.', sick: 1.5, personal: 0.5, vacation: 2, wfh: 3 },
  { month: 'ต.ค.', sick: 2.5, personal: 2, vacation: 5, wfh: 4 },
  { month: 'พ.ย.', sick: 4, personal: 1, vacation: 3.5, wfh: 6 },
  { month: 'ธ.ค.', sick: 3, personal: 1.5, vacation: 7, wfh: 5 },
];

export const DEMO_DEPT_SUMMARY = [
  { dept: 'IT', headcount: 4, sick: 2.5, personal: 1, vacation: 4 },
  { dept: 'AE', headcount: 3, sick: 4, personal: 2, vacation: 6 },
  { dept: 'Consult', headcount: 3, sick: 3, personal: 1.5, vacation: 5 },
  { dept: 'Marketing&BD', headcount: 2, sick: 2, personal: 1, vacation: 3.5 },
  { dept: 'สำนักงาน', headcount: 2, sick: 1.5, personal: 0.5, vacation: 2 },
];
