import {
  AttendanceRecord,
  EmployeeQuotaOverview,
  Holiday,
  LeaveCalculationResult,
  LeaveDuration,
  LeaveQuotas,
  LeaveRequest,
  LeaveReturnStatus,
  LeaveStatus,
  LeaveType,
  ProbationInfo,
  QuotaSummaryItem,
  Role,
  SafeUser,
  WorkLocationType,
} from './types';

export const ALL_LEAVE_TYPES: LeaveType[] = [
  'sick',
  'personal',
  'vacation',
  'wfh',
  'wfa',
  'offsite',
];

/**
 * จำนวนชั่วโมงทำงานมาตรฐานต่อวัน (ใช้คำนวณลากิจรายชั่วโมง: 1 ชม. = 1/8 = 0.125 วัน)
 */
export const WORKING_HOURS_PER_DAY = 8;

/**
 * สวิตช์เปิด-ปิดระบบ Work From Anywhere (WFA) ชั่วคราว (ยังไม่ตกลงเงื่อนไขกับผู้บริหาร)
 * คง type และคอลัมน์ในฐานข้อมูลไว้เพื่อรองรับการเปิดใช้งานในอนาคตโดยไม่กระทบข้อมูลเดิม
 */
export const ENABLE_WFA = false;

/**
 * ประเภทการลาที่มีโควต้าประจำปีชัดเจน (ใช้แสดงในแถบโควต้าและตารางสรุปโควต้า)
 */
export const QUOTA_TRACKED_LEAVE_TYPES: LeaveType[] = [
  'sick',
  'personal',
  'vacation',
];

/**
 * รายการประเภทคำขอที่สามารถยื่นขออนุมัติผ่าน LeaveRequestModal ได้
 * - ลาป่วย (sick), ลากิจ (personal — รองรับรายชั่วโมง), ลาพักร้อน (vacation)
 * - Work From Home (wfh): รองรับทั้ง 2 แบบ คือ ยื่นใบขออนุญาตล่วงหน้าพร้อมหลักฐาน และกด Check-in WFH ฉุกเฉินที่หน้าลงเวลาได้ทันที
 * - การทำงานนอกสถานที่ (offsite): รวมเข้าสู่ขั้นตอน Check-in โดยตรง
 * - WFA (Work From Anywhere): ซ่อนไว้ชั่วคราว (ENABLE_WFA = false)
 */
export const REQUESTABLE_LEAVE_TYPES: LeaveType[] = [
  'sick',
  'personal',
  'vacation',
  'wfh',
];

/**
 * รายการสถานที่ปฏิบัติงานที่แสดงในหน้า Check-in
 */
export const VISIBLE_WORK_LOCATIONS: WorkLocationType[] = ENABLE_WFA
  ? ['office', 'wfh', 'offsite', 'wfa']
  : ['office', 'wfh', 'offsite'];

/**
 * ตรวจสอบและจัดรูปแบบลิงก์ Google Meet สำหรับการ Check-in WFH
 * รองรับ:
 * - https://meet.google.com/abc-defg-hij (รวมถึง query params)
 * - meet.google.com/abc-defg-hij (เติม https:// ให้อัตโนมัติ)
 * - https://g.co/meet/room-name
 * ปฏิเสธ URL ที่ไม่ใช่ห้องประชุม Google Meet, พาธว่าง (/), /new, ช่องว่าง หรือโปรโตคอลอันตราย (javascript:, data:)
 */
export function normalizeAndValidateMeetLink(raw?: string | null): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      error:
        'กรุณาแนบลิงก์ Google Meet (เช่น https://meet.google.com/abc-defg-hij) สำหรับการ Check-in WFH',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      error: 'รูปแบบลิงก์ Google Meet ไม่ถูกต้อง (ห้ามมีช่องว่างในลิงก์)',
    };
  }

  const withProtocol =
    /^meet\.google\.com\//i.test(trimmed) || /^g\.co\/meet\//i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return {
      valid: false,
      error:
        'รูปแบบลิงก์ Google Meet ไม่ถูกต้อง กรุณากรอกลิงก์ที่ขึ้นต้นด้วย https://meet.google.com/...',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error:
        'ลิงก์ Google Meet ต้องขึ้นต้นด้วย https://meet.google.com/... เท่านั้น',
    };
  }

  if (parsed.username || parsed.password || parsed.port) {
    return {
      valid: false,
      error:
        'รูปแบบลิงก์ Google Meet ไม่ถูกต้อง กรุณาใช้ลิงก์จาก https://meet.google.com/... โดยตรง',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.replace(/\/+$/, '');
  const lowerPath = pathname.toLowerCase();

  if (host === 'meet.google.com' && lowerPath === '/new') {
    return {
      valid: false,
      error:
        'กรุณาสร้างห้องประชุม Google Meet ก่อนแล้วคัดลอกลิงก์ห้องจริงมาวาง (ไม่ใช่ meet.google.com/new)',
    };
  }

  const RESERVED_NON_ROOM_PATHS = new Set([
    '/new',
    '/lookup',
    '/landing',
    '/about',
    '/whoops',
    '/get-started',
    '/calling',
  ]);

  const isSafeRoomSlug = (slug: string): boolean =>
    /^[a-zA-Z0-9._-]{3,128}$/.test(slug) && !slug.includes('..');

  let isValidMeetRoom = false;
  if (host === 'meet.google.com' && pathname.length > 1) {
    if (!RESERVED_NON_ROOM_PATHS.has(lowerPath)) {
      if (lowerPath.startsWith('/lookup/')) {
        isValidMeetRoom = isSafeRoomSlug(pathname.slice('/lookup/'.length));
      } else if (lowerPath.startsWith('/_meet/')) {
        const rest = pathname.slice('/_meet/'.length);
        isValidMeetRoom = rest.length >= 3 && !rest.includes('..');
      } else if (!pathname.slice(1).includes('/')) {
        isValidMeetRoom = isSafeRoomSlug(pathname.slice(1));
      }
    }
  } else if (host === 'g.co' && lowerPath.startsWith('/meet/')) {
    const slug = pathname.slice('/meet/'.length);
    isValidMeetRoom = isSafeRoomSlug(slug);
  }

  if (!isValidMeetRoom) {
    return {
      valid: false,
      error:
        'กรุณากรอกลิงก์ห้องประชุม Google Meet ที่ถูกต้อง (เช่น https://meet.google.com/abc-defg-hij)',
    };
  }

  parsed.protocol = 'https:';
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
  };
}

export function isValidMeetLink(raw?: string | null): boolean {
  return normalizeAndValidateMeetLink(raw).valid;
}

/**
 * แยกลิงก์ Google Meet และหมายเหตุเพิ่มเติมออกจาก AttendanceRecord (สำหรับ WFH)
 */
export function extractWfhMeetLinkAndNote(
  record?: {
    workLocation?: WorkLocationType;
    meetLink?: string;
    note?: string;
  } | null
): { meetLink?: string; extraNote?: string } {
  if (!record) return {};
  const rawNote = (record.note || '').trim();
  if (record.workLocation && record.workLocation !== 'wfh') {
    return { meetLink: undefined, extraNote: rawNote || undefined };
  }

  const sepIdx = rawNote.indexOf(' • ');
  const firstPart = sepIdx >= 0 ? rawNote.slice(0, sepIdx).trim() : rawNote;
  const restPart = sepIdx >= 0 ? rawNote.slice(sepIdx + 3).trim() : '';
  const firstPartCheck = firstPart
    ? normalizeAndValidateMeetLink(firstPart)
    : { valid: false as const };

  const directMeet = (record.meetLink || '').trim();
  if (directMeet) {
    const check = normalizeAndValidateMeetLink(directMeet);
    const validMeet = check.valid ? check.normalizedUrl : undefined;
    let extraNote = rawNote;
    if (rawNote) {
      if (rawNote.startsWith(`${directMeet} • `)) {
        extraNote = rawNote.slice(directMeet.length + 3).trim();
      } else if (validMeet && rawNote.startsWith(`${validMeet} • `)) {
        extraNote = rawNote.slice(validMeet.length + 3).trim();
      } else if (rawNote === directMeet || (validMeet && rawNote === validMeet)) {
        extraNote = '';
      } else if (
        validMeet &&
        firstPartCheck.valid &&
        firstPartCheck.normalizedUrl === validMeet
      ) {
        extraNote = restPart;
      }
    }
    return {
      meetLink: validMeet,
      extraNote: extraNote || undefined,
    };
  }

  if (rawNote) {
    if (firstPartCheck.valid && firstPartCheck.normalizedUrl) {
      return {
        meetLink: firstPartCheck.normalizedUrl,
        extraNote: restPart || undefined,
      };
    }
    return {
      meetLink: undefined,
      extraNote: rawNote,
    };
  }

  return {};
}

/**
 * โควต้ามาตรฐานตายตัวของบริษัท (HR ไม่ต้องตั้งค่าเอง):
 * - ลาป่วย (sick): 30 วัน/ปี
 * - ลากิจ (personal): 3 วัน/ปี
 * - ลาพักร้อน (vacation): 6 วัน/ปี
 * - WFH / WFA / นอกสถานที่ (offsite): ไม่มีโควต้า (ไม่จำกัด / 0 วัน)
 */
export const STANDARD_LEAVE_QUOTAS: LeaveQuotas = {
  sick: 30,
  personal: 3,
  vacation: 6,
  wfh: 0,
  wfa: 0,
  offsite: 0,
};

export const PROBATION_DAYS_REQUIRED = 119;

/**
 * ช่วงทดลองงาน (< 119 วัน):
 * ห้ามกด "ลาพักร้อน (vacation) / Work From Home (wfh) / Work From Anywhere (wfa)"
 * แต่ยังสามารถกด "ลาป่วย (sick) / ทำงานนอกสถานที่ (offsite) / ลากิจฉุกเฉิน (personal)" ได้
 */
export const PROBATION_RESTRICTED_TYPES: LeaveType[] = [
  'vacation',
  'wfh',
  'wfa',
];

/**
 * โดเมนอีเมลของบริษัท (โดเมนหลัก @digitalbusinessconsult.asia และโดเมนลูก @dbcgroup.asia)
 * พนักงาน 1 คนสามารถเข้าสู่ระบบได้จากทั้ง 2 โดเมนโดยใช้ชื่อผู้ใช้ (local-part) เดียวกัน
 * หรือผูกอีเมลที่สอง (secondaryEmail) เข้ากับบัญชีเดียวกันได้
 */
export const COMPANY_EMAIL_DOMAINS = [
  'digitalbusinessconsult.asia',
  'dbcgroup.asia',
] as const;

export const SUPER_ADMIN_EMAIL = 'rut.wa@digitalbusinessconsult.asia';
export const SUPER_ADMIN_ALT_EMAIL = 'rut.wa@dbcgroup.asia';
export const SUPER_ADMIN_EMAILS = [
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_ALT_EMAIL,
] as const;

/**
 * แยกสตริงอีเมล (รองรับกรณีคั่นด้วยจุลภาค อัฒภาค เครื่องหมายทับ หรือช่องว่าง) เป็นรายการอีเมลตัวพิมพ์เล็ก
 */
export function parseEmailList(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s/]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * ตรวจสอบรูปแบบอีเมลว่าถูกต้องตามโครงสร้าง local-part@domain.tld หรือไม่
 */
export function isValidEmailFormat(email?: string | null): boolean {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx !== trimmed.lastIndexOf('@')) return false;
  const localPart = trimmed.slice(0, atIdx).trim();
  const domain = trimmed.slice(atIdx + 1).trim();
  if (!localPart || !domain) return false;
  if (/\s/.test(localPart) || /\s/.test(domain)) return false;
  if (
    !domain.includes('.') ||
    domain.startsWith('.') ||
    domain.endsWith('.') ||
    domain.includes('..')
  ) {
    return false;
  }
  return true;
}

/**
 * คืนค่าอีเมลคู่ขนานของโดเมนบริษัท (เช่น name@digitalbusinessconsult.asia <-> name@dbcgroup.asia)
 * หากไม่ใช่อีเมลภายใต้โดเมนบริษัท จะคืนค่า null
 */
export function getCompanyAliasEmail(email?: string | null): string | null {
  const list = parseEmailList(email);
  if (list.length === 0) return null;
  const primary = list[0];
  const atIdx = primary.indexOf('@');
  if (atIdx <= 0 || atIdx !== primary.lastIndexOf('@')) return null;

  const localPart = primary.slice(0, atIdx).trim();
  const domain = primary.slice(atIdx + 1).trim();
  if (!localPart || !domain) return null;

  if (domain === 'digitalbusinessconsult.asia') {
    return `${localPart}@dbcgroup.asia`;
  }
  if (domain === 'dbcgroup.asia') {
    return `${localPart}@digitalbusinessconsult.asia`;
  }
  return null;
}

/**
 * คืนค่ารายการอีเมลทั้งหมดที่เทียบเท่ากับอีเมลที่ระบุ (รวมทั้งโดเมนหลักและโดเมนลูกของบริษัท)
 */
export function getEquivalentEmails(rawEmail?: string | null): string[] {
  const list = parseEmailList(rawEmail);
  const result: string[] = [];
  const add = (e: string) => {
    if (e && !result.includes(e)) {
      result.push(e);
    }
  };

  for (const item of list) {
    add(item);
    const atIdx = item.indexOf('@');
    if (atIdx > 0 && atIdx === item.lastIndexOf('@')) {
      const localPart = item.slice(0, atIdx).trim();
      const domain = item.slice(atIdx + 1).trim();
      if (
        localPart &&
        domain &&
        (COMPANY_EMAIL_DOMAINS as readonly string[]).includes(domain)
      ) {
        for (const corpDomain of COMPANY_EMAIL_DOMAINS) {
          add(`${localPart}@${corpDomain}`);
        }
      }
    }
  }

  return result;
}

/**
 * คืนค่ารายการอีเมลทั้งหมดที่พนักงานคนนี้สามารถใช้เข้าสู่ระบบได้
 * (รวม email หลัก, secondaryEmail และอีเมลคู่ขนาน @digitalbusinessconsult.asia / @dbcgroup.asia)
 */
export function getUserEmails(
  user?: {
    email?: string | null;
    secondaryEmail?: string | null;
    aliasEmails?: string[] | null;
  } | null
): string[] {
  if (!user) return [];
  const result: string[] = [];
  const addAll = (raw?: string | null) => {
    for (const e of getEquivalentEmails(raw)) {
      if (!result.includes(e)) {
        result.push(e);
      }
    }
  };

  addAll(user.email);
  addAll(user.secondaryEmail);
  if (Array.isArray(user.aliasEmails)) {
    for (const alias of user.aliasEmails) {
      addAll(alias);
    }
  }
  return result;
}

/**
 * คืนค่ารายการอีเมลเพิ่มเติมของพนักงาน (นอกเหนือจากอีเมลหลักตัวแรก) สำหรับแสดงผลบน UI
 */
export function getAdditionalUserEmails(
  user?: {
    email?: string | null;
    secondaryEmail?: string | null;
    aliasEmails?: string[] | null;
  } | null
): string[] {
  if (!user) return [];
  const primary = parseEmailList(user.email)[0] || '';
  return getUserEmails(user).filter((e) => e !== primary);
}

/**
 * ตรวจสอบว่าอีเมล 2 ค่าเป็นอีเมลเดียวกันหรือเป็นอีเมลคู่ขนานภายใต้โดเมนบริษัทเดียวกันหรือไม่
 */
export function areEmailsEquivalent(
  emailA?: string | null,
  emailB?: string | null
): boolean {
  const setA = getEquivalentEmails(emailA);
  const setB = getEquivalentEmails(emailB);
  if (setA.length === 0 || setB.length === 0) return false;
  return setA.some((a) => setB.includes(a));
}

/**
 * ตรวจสอบว่าพนักงานคนนี้เป็นเจ้าของอีเมลที่ระบุหรือไม่ (รองรับทั้ง 2 โดเมนบริษัทและ secondaryEmail)
 */
export function doesUserMatchEmail(
  user?: {
    email?: string | null;
    secondaryEmail?: string | null;
    aliasEmails?: string[] | null;
  } | null,
  candidateEmail?: string | null
): boolean {
  const userEmails = getUserEmails(user);
  const candidateSet = getEquivalentEmails(candidateEmail);
  if (userEmails.length === 0 || candidateSet.length === 0) return false;
  return userEmails.some((e) => candidateSet.includes(e));
}

/**
 * ตรวจสอบว่าเป็นอีเมลของผู้ดูแลระบบสูงสุด (Super Admin) หรือไม่
 * รองรับทั้ง rut.wa@digitalbusinessconsult.asia และ rut.wa@dbcgroup.asia
 */
export function isSuperAdminEmail(email?: string | null): boolean {
  return areEmailsEquivalent(email, SUPER_ADMIN_EMAIL);
}

/**
 * ตรวจสอบว่าบัญชีผู้ใช้นี้เป็นผู้ดูแลระบบสูงสุด (Super Admin) จากอีเมลหลักหรืออีเมลรองหรือไม่
 */
export function isSuperAdminUser(
  user?: {
    email?: string | null;
    secondaryEmail?: string | null;
    aliasEmails?: string[] | null;
  } | null
): boolean {
  return Boolean(user && doesUserMatchEmail(user, SUPER_ADMIN_EMAIL));
}

/**
 * คำนวณรหัสพนักงานใหม่ถัดไปโดยอัตโนมัติ (เช่น EMP012 จาก EMP011)
 */
export function getNextEmployeeId(users: { id: string }[]): string {
  let maxNum = 0;
  for (const u of users) {
    const match = u.id.match(/^EMP(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  let candidate = maxNum + 1;
  while (
    users.some(
      (u) => u.id.toLowerCase() === `emp${String(candidate).padStart(3, '0')}`
    )
  ) {
    candidate += 1;
  }
  return `EMP${String(candidate).padStart(3, '0')}`;
}

export const LEAVE_TYPE_META: Record<
  LeaveType,
  {
    label: string;
    shortLabel: string;
    category: 'leave' | 'remote_or_offsite';
    requiresLocationDetail?: boolean;
    color: string;
    bgLight: string;
    textColor: string;
    borderColor: string;
    badgeClass: string;
  }
> = {
  sick: {
    label: 'ลาป่วย',
    shortLabel: 'ป่วย',
    category: 'leave',
    color: '#ef4444',
    bgLight: 'bg-rose-50/70',
    textColor: 'text-rose-700',
    borderColor: 'border-rose-200/80',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  personal: {
    label: 'ลากิจ',
    shortLabel: 'กิจ',
    category: 'leave',
    color: '#f59e0b',
    bgLight: 'bg-amber-50/70',
    textColor: 'text-amber-700',
    borderColor: 'border-amber-200/80',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  vacation: {
    label: 'ลาพักร้อน',
    shortLabel: 'พักร้อน',
    category: 'leave',
    color: '#0ea5e9',
    bgLight: 'bg-sky-50/70',
    textColor: 'text-sky-700',
    borderColor: 'border-sky-200/80',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
  wfh: {
    label: 'Work From Home (ทำงานที่บ้าน)',
    shortLabel: 'WFH',
    category: 'remote_or_offsite',
    color: '#0066ff',
    bgLight: 'bg-blue-50/70',
    textColor: 'text-blue-700',
    borderColor: 'border-blue-200/80',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  wfa: {
    label: 'Work From Anywhere (ทำงานต่างจังหวัด/ที่อื่น)',
    shortLabel: 'WFA',
    category: 'remote_or_offsite',
    color: '#8b5cf6',
    bgLight: 'bg-violet-50/70',
    textColor: 'text-violet-700',
    borderColor: 'border-violet-200/80',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200/80',
  },
  offsite: {
    label: 'ทำงานนอกสถานที่ (พบลูกค้า/ประชุม/ออกบูธ)',
    shortLabel: 'นอกสถานที่',
    category: 'remote_or_offsite',
    requiresLocationDetail: true,
    color: '#0d9488',
    bgLight: 'bg-teal-50/70',
    textColor: 'text-teal-700',
    borderColor: 'border-teal-200/80',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200/80',
  },
};

export const WORK_LOCATION_META: Record<
  WorkLocationType,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
    color: string;
  }
> = {
  office: {
    label: 'เข้า Office (สำนักงาน)',
    shortLabel: 'เข้า Office',
    description: 'ปฏิบัติงานประจำที่ออฟฟิศบริษัท',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    color: '#10b981',
  },
  wfh: {
    label: 'Work From Home (ทำงานที่บ้าน)',
    shortLabel: 'WFH',
    description: 'ปฏิบัติงานออนไลน์จากที่บ้าน',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
    color: '#0066ff',
  },
  wfa: {
    label: 'Work From Anywhere (ทำงานต่างจังหวัด/ที่อื่น)',
    shortLabel: 'WFA',
    description: 'ปฏิบัติงานออนไลน์จากต่างจังหวัดหรือสถานที่อื่น',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200/80',
    color: '#8b5cf6',
  },
  offsite: {
    label: 'ทำงานนอกสถานที่ (พบลูกค้า/ประชุม/ออกบูธ)',
    shortLabel: 'พบลูกค้า/ออกบูธ',
    description: 'ไปหาลูกค้า ประชุมนอกสถานที่ หรือไปออกบูธ',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200/80',
    color: '#0d9488',
  },
};

export const DURATION_TYPE_META: Record<
  LeaveDuration,
  { label: string; shortLabel: string; daysWeight: number }
> = {
  full: {
    label: 'เต็มวัน',
    shortLabel: 'เต็มวัน',
    daysWeight: 1,
  },
  half_morning: {
    label: 'ครึ่งวันเช้า',
    shortLabel: 'ครึ่งวันเช้า',
    daysWeight: 0.5,
  },
  half_afternoon: {
    label: 'ครึ่งวันบ่าย',
    shortLabel: 'ครึ่งวันบ่าย',
    daysWeight: 0.5,
  },
  hourly: {
    label: 'รายชั่วโมง',
    shortLabel: 'รายชั่วโมง',
    daysWeight: 1 / WORKING_HOURS_PER_DAY,
  },
};

export const RETURN_STATUS_META: Record<
  LeaveReturnStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
  }
> = {
  pending_manager: {
    label: 'รอหัวหน้าอนุมัติคืนวันลา (ขั้น 1/2)',
    shortLabel: 'รอหัวหน้าคืนวันลา',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  pending_c_level: {
    label: 'รอ C-Level อนุมัติคืนวันลา (ขั้น 1/2)',
    shortLabel: 'รอ C-Level คืนวันลา',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  pending_hr: {
    label: 'รอ HR อนุมัติคืนวันลา (ขั้น 2/2)',
    shortLabel: 'รอ HR คืนวันลา',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  approved: {
    label: 'อนุมัติคืนโควต้าวันลาแล้ว',
    shortLabel: 'คืนวันลาแล้ว',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  rejected: {
    label: 'ไม่อนุมัติคำขอคืนวันลา',
    shortLabel: 'ไม่อนุมัติคืนวันลา',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
};

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTimeHHmm(raw?: string | null): boolean {
  if (!raw) return false;
  return TIME_HHMM_REGEX.test(raw.trim());
}

export function timeToMinutes(raw?: string | null): number | null {
  if (!raw || !isValidTimeHHmm(raw)) return null;
  const [h, m] = raw.trim().split(':').map(Number);
  return h * 60 + m;
}

export function addHoursToTime(startTime: string, hours: number): string {
  const mins = timeToMinutes(startTime);
  if (mins === null) return '';
  const total = Math.min(23 * 60 + 59, mins + Math.round(hours * 60));
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * ตรวจสอบความสอดคล้องระหว่างจำนวนชั่วโมงลา (1-7 ชม.) กับช่วงเวลา startTime–endTime
 * รองรับทั้งช่วงเวลาตรงตามชั่วโมงเป๊ะ และกรณีคร่อมพักเที่ยง 12:00–13:00 (+1 ชม. พักกลางวัน)
 */
export function validateHourlyTimeRange(
  leaveHours: number,
  startTime?: string | null,
  endTime?: string | null
): { valid: boolean; startTime?: string; endTime?: string; error?: string } {
  const rawStart = (startTime || '').trim();
  const rawEnd = (endTime || '').trim();
  if (!rawStart && !rawEnd) {
    return { valid: true };
  }
  if (!isValidTimeHHmm(rawStart) || !isValidTimeHHmm(rawEnd)) {
    return {
      valid: false,
      error: 'รูปแบบเวลาไม่ถูกต้อง (กรุณาระบุเวลาเป็น HH:mm เช่น 09:00)',
    };
  }
  const sMin = timeToMinutes(rawStart)!;
  const eMin = timeToMinutes(rawEnd)!;
  if (sMin >= eMin) {
    return {
      valid: false,
      error: 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น',
    };
  }
  const spanMin = eMin - sMin;
  const expectedMin = Math.round(leaveHours * 60);
  const crossesLunch = sMin <= 12 * 60 && eMin >= 13 * 60;
  if (spanMin !== expectedMin && !(crossesLunch && spanMin === expectedMin + 60)) {
    return {
      valid: false,
      error: `ช่วงเวลา ${rawStart}–${rawEnd} ไม่ตรงกับจำนวนชั่วโมงลากิจที่เลือก (${leaveHours} ชม.) กรุณาปรับเวลาให้สอดคล้องกัน`,
    };
  }
  return { valid: true, startTime: rawStart, endTime: rawEnd };
}

export function roundLeaveDays(days: number): number {
  if (!Number.isFinite(days)) return 0;
  return Math.round(days * 1000) / 1000;
}

/**
 * จัดรูปแบบตัวเลขวันลาให้กระชับ เช่น 2 -> "2", 0.5 -> "0.5", 0.125 -> "0.125"
 */
export function formatLeaveDaysNumber(days: number): string {
  const rounded = roundLeaveDays(days);
  return String(rounded);
}

/**
 * แปลงจำนวนวันที่มีเศษชั่วโมงเป็นข้อความอ่านง่าย เช่น
 * 2 -> "2 วัน", 0.5 -> "0.5 วัน", 0.125 -> "0.125 วัน (1 ชม.)", 2.875 -> "2.875 วัน (2 วัน 7 ชม.)"
 */
export function formatDaysWithHours(days: number): string {
  const rounded = roundLeaveDays(Math.max(0, days));
  const wholeDays = Math.floor(rounded);
  const remHours = Math.round((rounded - wholeDays) * WORKING_HOURS_PER_DAY);
  if (remHours === WORKING_HOURS_PER_DAY) {
    return `${wholeDays + 1} วัน`;
  }
  if (remHours === 0) {
    return `${wholeDays} วัน`;
  }
  if (wholeDays === 0) {
    return `${remHours} ชั่วโมง`;
  }
  return `${wholeDays} วัน ${remHours} ชั่วโมง`;
}

/**
 * แสดงคำอธิบายช่วงเวลาของใบลา เช่น
 * - full -> "เต็มวัน"
 * - half_morning -> "ครึ่งวันเช้า"
 * - hourly -> "รายชั่วโมง (1 ชม. • 09:00–10:00)" หรือ "รายชั่วโมง (2 ชม.)"
 */
export function formatDurationLabel(
  req: Pick<LeaveRequest, 'durationType' | 'leaveHours' | 'startTime' | 'endTime' | 'totalDays'>,
  short = false
): string {
  if (req.durationType === 'hourly') {
    const hrs =
      req.leaveHours && req.leaveHours > 0
        ? req.leaveHours
        : Math.max(1, Math.round((req.totalDays || 0.125) * WORKING_HOURS_PER_DAY));
    const timeRange =
      req.startTime && req.endTime ? `${req.startTime}–${req.endTime}` : '';
    if (short) {
      return timeRange ? `${hrs} ชม. (${timeRange})` : `${hrs} ชม.`;
    }
    return timeRange
      ? `รายชั่วโมง (${hrs} ชม. • ${timeRange})`
      : `รายชั่วโมง (${hrs} ชม.)`;
  }
  if (req.durationType === 'full' && req.totalDays > 0 && req.totalDays < 1) {
    return formatDaysWithHours(req.totalDays);
  }
  const meta = DURATION_TYPE_META[req.durationType] || DURATION_TYPE_META.full;
  return short ? meta.shortLabel : meta.label;
}

export const STATUS_META: Record<
  LeaveStatus,
  {
    label: string;
    shortLabel: string;
    stepBadge: string;
    badgeClass: string;
  }
> = {
  pending_manager: {
    label: 'รอหัวหน้าแผนกอนุมัติ (ขั้นที่ 1/2)',
    shortLabel: 'รอหัวหน้า (1/2)',
    stepBadge: 'ขั้นที่ 1/2 (Manager)',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  pending_c_level: {
    label: 'รอผู้บริหาร C-Level อนุมัติ (ขั้นที่ 1/2)',
    shortLabel: 'รอ C-Level (1/2)',
    stepBadge: 'ขั้นที่ 1/2 (C-Level)',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  pending_hr: {
    label: 'รอ HR อนุมัติ (ขั้นที่ 2/2)',
    shortLabel: 'รอ HR (2/2)',
    stepBadge: 'ขั้นที่ 2/2 (HR)',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  approved: {
    label: 'อนุมัติสมบูรณ์ (ตัดโควต้า & แจ้ง C-Level แล้ว)',
    shortLabel: 'อนุมัติแล้ว',
    stepBadge: 'สำเร็จ',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  rejected: {
    label: 'ไม่อนุมัติ',
    shortLabel: 'ไม่อนุมัติ',
    stepBadge: 'ถูกปฏิเสธ',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  cancelled: {
    label: 'ยกเลิกแล้ว',
    shortLabel: 'ยกเลิก',
    stepBadge: 'ยกเลิก',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200/80',
  },
};

export const ROLE_META: Record<
  Role,
  { label: string; description: string; badgeClass: string }
> = {
  employee: {
    label: 'พนักงานทั่วไป (Employee)',
    description: 'สายอนุมัติ: Employee > Manager > HR (แจ้งเตือน C-Level)',
    badgeClass: 'bg-slate-100/90 text-slate-700 border-slate-200/80',
  },
  manager: {
    label: 'หัวหน้าแผนก (Manager)',
    description: 'อนุมัติลูกทีมขั้นที่ 1 • สายการลาตัวเอง: Manager > C-Level > HR',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  hr: {
    label: 'ฝ่ายบุคคล (HR)',
    description: 'อนุมัติขั้นที่ 2 (ตัดโควต้า) • สายการลาตัวเอง: HR1 > C-Level > HR2 สำรอง',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  c_level: {
    label: 'ผู้บริหารระดับสูง (C-Level)',
    description: 'อนุมัติขั้นที่ 1 ให้ Manager และ HR • รับแจ้งเตือนการลาทั้งบริษัท',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  admin: {
    label: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
    description: 'สิทธิ์สูงสุดเข้าถึงทุกหน้าและจัดการทั้งระบบ • เฉพาะคุณรุจน์',
    badgeClass: 'bg-slate-900 text-amber-300 border-slate-800 font-semibold',
  },
};

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * แปลงสตริง YYYY-MM-DD เป็น UTC Date เพื่อป้องกันปัญหา Timezone คลาดเคลื่อน
 */
export function parseDateUTC(dateStr: string): Date | null {
  if (!DATE_REGEX.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatThaiDate(dateStr: string, short = false): string {
  const dt = parseDateUTC(dateStr);
  if (!dt) return dateStr;
  const thaiMonthsShort = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  const thaiMonthsFull = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ];
  const day = dt.getUTCDate();
  const month = short
    ? thaiMonthsShort[dt.getUTCMonth()]
    : thaiMonthsFull[dt.getUTCMonth()];
  const year = dt.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * ดึงวันและเวลาปัจจุบันตามโซนเวลาประเทศไทย (Asia/Bangkok, UTC+7)
 * เพื่อป้องกันปัญหาเวลาคลาดเคลื่อนเมื่อรันบน Serverless / Vercel (UTC)
 */
export function getBangkokNow(): {
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
  year: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date());
  let year = '';
  let month = '';
  let day = '';
  let hour = '';
  let minute = '';
  for (const p of parts) {
    if (p.type === 'year') year = p.value;
    else if (p.type === 'month') month = p.value;
    else if (p.type === 'day') day = p.value;
    else if (p.type === 'hour') hour = p.value;
    else if (p.type === 'minute') minute = p.value;
  }
  if (hour === '24') hour = '00';

  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hour}:${minute}`,
    year: parseInt(year, 10),
  };
}

/**
 * คำนวณสถานะการผ่านทดลองงาน 119 วัน จากวันที่เริ่มงาน (startDate)
 */
export function getProbationInfo(
  startDateStr?: string,
  referenceDateStr?: string
): ProbationInfo {
  const fallbackStart = '2023-01-01';
  const cleanStart = startDateStr && parseDateUTC(startDateStr) ? startDateStr : fallbackStart;
  const startDt = parseDateUTC(cleanStart)!;

  const defaultRef = getBangkokNow().dateStr;
  const refDt =
    (referenceDateStr && parseDateUTC(referenceDateStr)) ||
    parseDateUTC(defaultRef)!;

  const diffDays = Math.floor(
    (refDt.getTime() - startDt.getTime()) / (1000 * 60 * 60 * 24)
  );
  const daysWorked = Math.max(0, diffDays);

  const passDt = new Date(startDt.getTime());
  passDt.setUTCDate(passDt.getUTCDate() + PROBATION_DAYS_REQUIRED);
  const passDate = formatDateUTC(passDt);

  const passed = diffDays >= PROBATION_DAYS_REQUIRED;
  const daysRemaining = passed
    ? 0
    : Math.max(0, PROBATION_DAYS_REQUIRED - Math.max(0, diffDays));

  return {
    startDate: cleanStart,
    daysWorked,
    probationDaysRequired: PROBATION_DAYS_REQUIRED,
    daysRemaining,
    passed,
    passDate,
  };
}

/**
 * ตรวจสอบว่าพนักงานที่อยู่ในช่วงทดลองงาน (< 119 วัน) มีสิทธิ์ขอลาประเภทที่เลือกหรือไม่
 */
export function checkProbationLeaveEligibility(
  userStartDate: string | undefined,
  leaveType: LeaveType,
  leaveStartDate: string
): {
  allowed: boolean;
  probation: ProbationInfo;
  error?: string;
} {
  const probation = getProbationInfo(userStartDate, leaveStartDate);
  if (probation.passed) {
    return { allowed: true, probation };
  }

  if (PROBATION_RESTRICTED_TYPES.includes(leaveType)) {
    return {
      allowed: false,
      probation,
      error: `พนักงานอยู่ในช่วงทดลองงานยังไม่ครบ ${PROBATION_DAYS_REQUIRED} วัน (เริ่มงาน ${probation.startDate} • ครบกำหนดผ่านโปร ${probation.passDate}) ยังไม่สามารถขอ "${LEAVE_TYPE_META[leaveType].label}" ได้ (สามารถขอลาป่วย หรือ ทำงานนอกสถานที่ได้)`,
    };
  }

  return { allowed: true, probation };
}

/**
 * คืนค่าสถานะเริ่มต้นของใบลาตามบทบาทของผู้ยื่น:
 * - Employee -> pending_manager (Employee > Manager > HR แจ้งเตือน C-Level)
 * - Manager  -> pending_c_level (Manager > C-Level > HR แจ้งเตือน C-Level)
 * - HR       -> pending_c_level (HR1 > C-Level > HR2 สำรอง)
 * - C-Level  -> pending_hr      (C-Level > HR รับทราบ/บันทึก)
 */
export function getInitialLeaveStatus(requesterRole: Role): LeaveStatus {
  if (requesterRole === 'manager' || requesterRole === 'hr') {
    return 'pending_c_level';
  }
  if (requesterRole === 'c_level' || requesterRole === 'admin') {
    return 'pending_hr';
  }
  return 'pending_manager';
}

export function getApprovalFlowLabel(requesterRole: Role = 'employee'): string {
  switch (requesterRole) {
    case 'admin':
      return 'Admin > HR บันทึกข้อมูล';
    case 'manager':
      return 'Manager > C-Level (ขั้นที่ 1) > HR (ขั้นที่ 2) + แจ้งเตือน C-Level';
    case 'hr':
      return 'HR 1 > C-Level (ขั้นที่ 1) > HR 2 สำรอง (ขั้นที่ 2)';
    case 'c_level':
      return 'C-Level > HR บันทึกข้อมูล';
    default:
      return 'Employee > Manager (ขั้นที่ 1) > HR (ขั้นที่ 2) + แจ้งเตือน C-Level';
  }
}

/**
 * คำนวณจำนวนวันลาสุทธิ โดยตัดวันเสาร์-อาทิตย์ และวันหยุดนักขัตฤกษ์ออกอัตโนมัติ
 * รองรับการลารายชั่วโมง (1–7 ชม. = 0.125–0.875 วัน) สำหรับลากิจ
 */
export function calculateLeaveDays(
  startDate: string,
  endDate: string,
  durationType: LeaveDuration,
  holidays: Holiday[],
  leaveHours?: number
): LeaveCalculationResult {
  const start = parseDateUTC(startDate);
  const end = parseDateUTC(endDate);

  if (!start || !end) {
    return {
      totalDays: 0,
      calendarDays: 0,
      workingDates: [],
      skippedWeekendDates: [],
      skippedHolidayDates: [],
      isValid: false,
      error: 'รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)',
    };
  }

  if (start.getTime() > end.getTime()) {
    return {
      totalDays: 0,
      calendarDays: 0,
      workingDates: [],
      skippedWeekendDates: [],
      skippedHolidayDates: [],
      isValid: false,
      error: 'วันสิ้นสุดการลาต้องไม่ก่อนวันเริ่มต้นการลา',
    };
  }

  const diffCalendarDays =
    Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  if (diffCalendarDays > 366) {
    return {
      totalDays: 0,
      calendarDays: diffCalendarDays,
      workingDates: [],
      skippedWeekendDates: [],
      skippedHolidayDates: [],
      isValid: false,
      error: 'ช่วงวันลาต้องไม่เกิน 1 ปีต่อครั้ง',
    };
  }

  if (
    (durationType === 'half_morning' || durationType === 'half_afternoon') &&
    startDate !== endDate
  ) {
    return {
      totalDays: 0,
      calendarDays: diffCalendarDays,
      workingDates: [],
      skippedWeekendDates: [],
      skippedHolidayDates: [],
      isValid: false,
      error: 'การลาครึ่งวัน (เช้า/บ่าย) สามารถเลือกได้เฉพาะวันเดียวเท่านั้น',
    };
  }

  if (durationType === 'hourly') {
    if (startDate !== endDate) {
      return {
        totalDays: 0,
        calendarDays: diffCalendarDays,
        workingDates: [],
        skippedWeekendDates: [],
        skippedHolidayDates: [],
        isValid: false,
        error: 'การลาเป็นรายชั่วโมงสามารถเลือกได้เฉพาะวันเดียวเท่านั้น',
      };
    }
    const hrs = Number(leaveHours);
    if (!Number.isInteger(hrs) || hrs < 1 || hrs > 7) {
      return {
        totalDays: 0,
        calendarDays: diffCalendarDays,
        workingDates: [],
        skippedWeekendDates: [],
        skippedHolidayDates: [],
        isValid: false,
        error: 'กรุณาระบุจำนวนชั่วโมงลาตั้งแต่ 1 ถึง 7 ชั่วโมง (หากลา 8 ชั่วโมงให้เลือกแบบเต็มวัน)',
      };
    }
  }

  const holidayMap = new Map<string, string>();
  for (const h of holidays) {
    holidayMap.set(h.date, h.name);
  }

  const workingDates: string[] = [];
  const skippedWeekendDates: string[] = [];
  const skippedHolidayDates: { date: string; name: string }[] = [];

  const cursor = new Date(start.getTime());
  while (cursor.getTime() <= end.getTime()) {
    const curStr = formatDateUTC(cursor);
    const dayOfWeek = cursor.getUTCDay(); // 0 = Sunday, 6 = Saturday
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      skippedWeekendDates.push(curStr);
    } else if (holidayMap.has(curStr)) {
      skippedHolidayDates.push({
        date: curStr,
        name: holidayMap.get(curStr) || 'วันหยุดบริษัท',
      });
    } else {
      workingDates.push(curStr);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  if (workingDates.length === 0) {
    return {
      totalDays: 0,
      calendarDays: diffCalendarDays,
      workingDates,
      skippedWeekendDates,
      skippedHolidayDates,
      isValid: false,
      error:
        'วันที่เลือกตรงกับวันหยุดเสาร์-อาทิตย์ หรือวันหยุดนักขัตฤกษ์ทั้งหมด (0 วันทำการ)',
    };
  }

  let totalDays: number;
  if (durationType === 'full') {
    totalDays = workingDates.length;
  } else if (durationType === 'hourly') {
    totalDays = roundLeaveDays((Number(leaveHours) || 1) / WORKING_HOURS_PER_DAY);
  } else {
    totalDays = 0.5;
  }

  return {
    totalDays,
    calendarDays: diffCalendarDays,
    workingDates,
    skippedWeekendDates,
    skippedHolidayDates,
    isValid: true,
  };
}

/**
 * คืนค่ารายการวันทำการจริงที่ใบลานี้ยังคงมีผลอยู่ (ตัดวันหยุด และตัดวันที่ได้รับอนุมัติคืนวันลาออกแล้ว)
 */
export function getEffectiveWorkingDatesForLeave(
  req: LeaveRequest,
  holidays: Holiday[] = []
): string[] {
  if (req.status === 'cancelled' || req.status === 'rejected') {
    return [];
  }
  if (Number(req.totalDays) <= 0) {
    return [];
  }
  const calc = calculateLeaveDays(
    req.startDate,
    req.endDate,
    req.durationType,
    holidays,
    req.leaveHours
  );
  const baseDates = calc.isValid ? calc.workingDates : [req.startDate];
  // กรณีลารายชั่วโมงที่ยังมีชั่วโมงลาคงเหลืออยู่ (เช่น คืนแค่บางชั่วโมง) วันนั้นยังคงมีผลอยู่
  if (req.durationType === 'hourly') {
    return baseDates;
  }
  const approvedReturned =
    req.returnRequest?.status === 'approved' &&
    Array.isArray(req.returnRequest.returnDates)
      ? new Set(req.returnRequest.returnDates)
      : null;
  if (!approvedReturned || approvedReturned.size === 0) {
    return baseDates;
  }
  return baseDates.filter((d) => !approvedReturned.has(d));
}

/**
 * ตรวจสอบว่าใบลานี้ยังคงมีผลอยู่ในวันที่ระบุหรือไม่ (ใช้ร่วมกันทั้งหน้าปฏิทินและหน้า Check-in)
 */
export function isLeaveActiveOnDate(
  req: LeaveRequest,
  dateStr: string,
  holidays: Holiday[] = []
): boolean {
  if (req.status === 'rejected' || req.status === 'cancelled') return false;
  if (Number(req.totalDays) <= 0) return false;
  if (req.startDate > dateStr || req.endDate < dateStr) return false;
  // สำหรับใบลาหลายวัน ไม่ถือว่าลาในวันเสาร์-อาทิตย์หรือวันหยุดนักขัตฤกษ์ที่คั่นกลาง
  if (req.startDate !== req.endDate) {
    const dt = parseDateUTC(dateStr);
    if (dt) {
      const dow = dt.getUTCDay();
      if (dow === 0 || dow === 6) return false;
    }
    if (holidays.some((h) => h.date === dateStr)) return false;
  }
  if (
    req.durationType !== 'hourly' &&
    req.returnRequest?.status === 'approved' &&
    Array.isArray(req.returnRequest.returnDates) &&
    req.returnRequest.returnDates.includes(dateStr)
  ) {
    return false;
  }
  return true;
}

/**
 * แจกแจงน้ำหนักจำนวนวันลาจริงในแต่ละวันทำการ (ผลรวมทุกวันเท่ากับ totalDays เสมอ รวมถึงกรณีคืนวันลา 0.5 วัน)
 */
export function getEffectiveDateWeightsForLeave(
  req: LeaveRequest,
  holidays: Holiday[] = []
): Map<string, number> {
  const weights = new Map<string, number>();
  const targetTotal = roundLeaveDays(Number(req.totalDays));
  if (targetTotal <= 0) return weights;

  const effectiveDates = getEffectiveWorkingDatesForLeave(req, holidays);
  if (effectiveDates.length === 0) return weights;

  if (req.durationType === 'hourly') {
    weights.set(effectiveDates[0], targetTotal);
    return weights;
  }

  if (
    req.durationType === 'half_morning' ||
    req.durationType === 'half_afternoon'
  ) {
    weights.set(effectiveDates[0], Math.min(0.5, targetTotal));
    return weights;
  }

  // กรณีเต็มวัน (full): เริ่มต้นวันละ 1 วัน แล้วปรับลดจากวันท้ายสุดหากมีการคืนวันลาบางส่วน (เช่น คืน 0.5 วัน)
  const dayWeights = effectiveDates.map(() => 1);
  let excess = roundLeaveDays(effectiveDates.length - targetTotal);
  for (let i = dayWeights.length - 1; i >= 0 && excess > 0; i--) {
    const deduction = Math.min(dayWeights[i], excess);
    dayWeights[i] = roundLeaveDays(dayWeights[i] - deduction);
    excess = roundLeaveDays(excess - deduction);
  }

  effectiveDates.forEach((d, idx) => {
    if (dayWeights[idx] > 0) {
      weights.set(d, dayWeights[idx]);
    }
  });
  return weights;
}

function getLeaveTimeIntervalMinutes(
  durationType: LeaveDuration,
  startTime?: string,
  endTime?: string
): { start: number; end: number } | null {
  if (durationType === 'half_morning') {
    return { start: 9 * 60, end: 13 * 60 };
  }
  if (durationType === 'half_afternoon') {
    return { start: 13 * 60, end: 18 * 60 };
  }
  if (durationType === 'hourly') {
    const s = timeToMinutes(startTime);
    const e = timeToMinutes(endTime);
    if (s !== null && e !== null && s < e) {
      return { start: s, end: e };
    }
  }
  return null;
}

/**
 * ตรวจสอบว่าใบลาที่กำลังจะยื่น ชนกับใบลาเดิมของพนักงานคนเดียวกันหรือไม่
 */
export function findOverlappingLeave(
  userId: string,
  startDate: string,
  endDate: string,
  durationType: LeaveDuration,
  existingLeaves: LeaveRequest[],
  excludeLeaveId?: string,
  holidays: Holiday[] = [],
  options?: { leaveHours?: number; startTime?: string; endTime?: string }
): LeaveRequest | null {
  const activeStatuses: LeaveStatus[] = [
    'pending_manager',
    'pending_c_level',
    'pending_hr',
    'approved',
  ];

  const newCalc = calculateLeaveDays(
    startDate,
    endDate,
    durationType,
    holidays,
    options?.leaveHours
  );
  const newWorkingSet = new Set(
    newCalc.isValid ? newCalc.workingDates : [startDate, endDate]
  );

  // สะสมจำนวนวันลาเดิมในแต่ละวันเพื่อป้องกันการลารายชั่วโมง/ครึ่งวันรวมกันเกิน 1 วันทำการในวันเดียว
  const existingWeightByDate = new Map<string, number>();

  for (const req of existingLeaves) {
    if (req.userId !== userId) continue;
    if (excludeLeaveId && req.id === excludeLeaveId) continue;
    if (!activeStatuses.includes(req.status)) continue;

    const isDateOverlap =
      startDate <= req.endDate && endDate >= req.startDate;
    if (!isDateOverlap) continue;

    const reqDateWeights = getEffectiveDateWeightsForLeave(req, holidays);
    const sharedWorkingDates = Array.from(reqDateWeights.keys()).filter((d) =>
      newWorkingSet.has(d)
    );
    if (sharedWorkingDates.length === 0) {
      continue;
    }

    if (sharedWorkingDates.length === 1 && durationType !== 'full') {
      const targetDate = sharedWorkingDates[0];
      const reqWeightOnDate = reqDateWeights.get(targetDate) || 0;
      const newWeight = newCalc.isValid ? newCalc.totalDays : 0.5;

      if (reqWeightOnDate < 1) {
        const existingDailyWeight = roundLeaveDays(
          (existingWeightByDate.get(targetDate) || 0) + reqWeightOnDate
        );
        existingWeightByDate.set(targetDate, existingDailyWeight);

        if (roundLeaveDays(existingDailyWeight + newWeight) > 1) {
          return req;
        }

        // กรณีใบลาเดิมเป็นเต็มวันแต่คืนวันลาเหลือ 0.5 วัน (ไม่ระบุช่วงเช้า/บ่าย) -> อนุญาตหากรวมไม่เกิน 1 วัน
        if (req.durationType === 'full') {
          continue;
        }

        const isComplementaryHalfDay =
          (durationType === 'half_morning' &&
            req.durationType === 'half_afternoon') ||
          (durationType === 'half_afternoon' &&
            req.durationType === 'half_morning');

        if (isComplementaryHalfDay) {
          continue;
        }

        // กรณีอย่างน้อยหนึ่งใบเป็นรายชั่วโมง ให้ตรวจสอบช่วงเวลาถ้ามีข้อมูลครบ
        if (durationType === 'hourly' || req.durationType === 'hourly') {
          const newInterval = getLeaveTimeIntervalMinutes(
            durationType,
            options?.startTime,
            options?.endTime
          );
          const reqInterval = getLeaveTimeIntervalMinutes(
            req.durationType,
            req.startTime,
            req.endTime
          );
          if (
            newInterval &&
            reqInterval &&
            (newInterval.end <= reqInterval.start ||
              reqInterval.end <= newInterval.start)
          ) {
            continue;
          }
        }
      }
    }

    return req;
  }

  return null;
}

/**
 * คำนวณจำนวนวันลาของใบลาที่ตกอยู่ในปีที่ระบุ (รองรับกรณีลาข้ามปีและกรณีคืนวันลาบางส่วน)
 */
export function getLeaveDaysInYear(
  req: LeaveRequest,
  year: number,
  holidays: Holiday[] = []
): number {
  const yearPrefix = `${year}-`;
  const startYear = req.startDate.slice(0, 4);
  const endYear = req.endDate.slice(0, 4);

  if (startYear === endYear) {
    return req.startDate.startsWith(yearPrefix)
      ? roundLeaveDays(Number(req.totalDays))
      : 0;
  }

  if (String(year) < startYear || String(year) > endYear) {
    return 0;
  }

  const weights = getEffectiveDateWeightsForLeave(req, holidays);
  let sum = 0;
  for (const [d, w] of weights.entries()) {
    if (d.startsWith(yearPrefix)) {
      sum = roundLeaveDays(sum + w);
    }
  }
  return sum;
}

/**
 * แยกจำนวนวันลาของใบลาลงในแต่ละเดือน (0..11) ของปีที่ระบุ
 */
export function getLeaveDaysByMonthInYear(
  req: LeaveRequest,
  year: number,
  holidays: Holiday[] = []
): number[] {
  const monthDays = Array(12).fill(0);
  const yearPrefix = `${year}-`;
  const startYear = req.startDate.slice(0, 4);
  const endYear = req.endDate.slice(0, 4);

  if (String(year) < startYear || String(year) > endYear) {
    return monthDays;
  }

  if (
    startYear === endYear &&
    req.startDate.slice(0, 7) === req.endDate.slice(0, 7)
  ) {
    if (req.startDate.startsWith(yearPrefix)) {
      const m = Number(req.startDate.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) {
        monthDays[m] = roundLeaveDays(Number(req.totalDays));
      }
    }
    return monthDays;
  }

  const weights = getEffectiveDateWeightsForLeave(req, holidays);
  for (const [d, w] of weights.entries()) {
    if (d.startsWith(yearPrefix)) {
      const m = Number(d.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) {
        monthDays[m] = roundLeaveDays(monthDays[m] + w);
      }
    }
  }
  return monthDays;
}

/**
 * คำนวณจำนวนวันลาของใบลาที่ตกอยู่ในช่วงวันที่ระบุ [rangeStart, rangeEnd] (inclusive, YYYY-MM-DD)
 * รองรับกรณีลาข้ามเดือน/ข้ามปี วันหยุดนักขัตฤกษ์ ลารายชั่วโมง ครึ่งวัน และกรณีคืนวันลาบางส่วน
 */
export function getLeaveDaysInDateRange(
  req: LeaveRequest,
  rangeStart: string,
  rangeEnd: string,
  holidays: Holiday[] = []
): number {
  if (!rangeStart || !rangeEnd || rangeStart > rangeEnd) return 0;
  if (!req.startDate || !req.endDate) return 0;
  if (req.endDate < rangeStart || req.startDate > rangeEnd) return 0;

  if (req.startDate >= rangeStart && req.endDate <= rangeEnd) {
    return roundLeaveDays(Number(req.totalDays));
  }

  const weights = getEffectiveDateWeightsForLeave(req, holidays);
  let sum = 0;
  for (const [d, w] of weights.entries()) {
    if (d >= rangeStart && d <= rangeEnd) {
      sum = roundLeaveDays(sum + w);
    }
  }
  return sum;
}

/**
 * แยกจำนวนวันลาของใบลาลงในแต่ละเดือน ('YYYY-MM') เฉพาะวันที่ตกอยู่ในช่วง [rangeStart, rangeEnd]
 */
export function getLeaveDaysByMonthKeyInDateRange(
  req: LeaveRequest,
  rangeStart: string,
  rangeEnd: string,
  holidays: Holiday[] = []
): Map<string, number> {
  const map = new Map<string, number>();
  if (!rangeStart || !rangeEnd || rangeStart > rangeEnd) return map;
  if (!req.startDate || !req.endDate) return map;
  if (req.endDate < rangeStart || req.startDate > rangeEnd) return map;

  if (
    req.startDate >= rangeStart &&
    req.endDate <= rangeEnd &&
    req.startDate.slice(0, 7) === req.endDate.slice(0, 7)
  ) {
    const total = roundLeaveDays(Number(req.totalDays));
    if (total > 0) {
      map.set(req.startDate.slice(0, 7), total);
    }
    return map;
  }

  const weights = getEffectiveDateWeightsForLeave(req, holidays);
  for (const [d, w] of weights.entries()) {
    if (d >= rangeStart && d <= rangeEnd && w > 0) {
      const monthKey = d.slice(0, 7);
      map.set(monthKey, roundLeaveDays((map.get(monthKey) || 0) + w));
    }
  }
  return map;
}

/**
 * กรองรายการใบลาให้เหลือเฉพาะรายการที่ตกอยู่ในช่วงวันที่ระบุ [rangeStart, rangeEnd]
 */
export function filterLeavesByDateRange(
  leaves: LeaveRequest[],
  rangeStart: string,
  rangeEnd: string,
  holidays: Holiday[] = []
): LeaveRequest[] {
  if (!rangeStart || !rangeEnd || rangeStart > rangeEnd) return [];
  return leaves.filter((l) => {
    if (!l.startDate || !l.endDate) return false;
    if (l.endDate < rangeStart || l.startDate > rangeEnd) return false;
    if (l.status !== 'rejected' && l.status !== 'cancelled') {
      return getLeaveDaysInDateRange(l, rangeStart, rangeEnd, holidays) > 0;
    }
    return true;
  });
}

/**
 * คำนวณสรุปวันลาที่ใช้ไปและรออนุมัติของพนักงานในช่วงวันที่ระบุ [rangeStart, rangeEnd]
 * โดยยังคงค่าโควต้ามาตรฐานและโควต้าคงเหลือประจำปีจาก baseOverview ไว้อย่างถูกต้อง
 */
export function calculateUserQuotaSummaryForDateRange(
  baseOverview: EmployeeQuotaOverview,
  leaveRequests: LeaveRequest[],
  rangeStart: string,
  rangeEnd: string,
  holidays: Holiday[] = []
): EmployeeQuotaOverview {
  const quotas = {} as Record<LeaveType, QuotaSummaryItem>;
  let totalUsed = 0;
  let totalPending = 0;

  for (const t of ALL_LEAVE_TYPES) {
    const baseItem = baseOverview.quotas[t];
    let usedDays = 0;
    let pendingDays = 0;

    for (const req of leaveRequests) {
      if (req.userId !== baseOverview.user.id) continue;
      if (req.leaveType !== t) continue;

      const daysInRange = getLeaveDaysInDateRange(
        req,
        rangeStart,
        rangeEnd,
        holidays
      );
      if (daysInRange <= 0) continue;

      if (req.status === 'approved') {
        usedDays = roundLeaveDays(usedDays + daysInRange);
      } else if (
        req.status === 'pending_manager' ||
        req.status === 'pending_c_level' ||
        req.status === 'pending_hr'
      ) {
        pendingDays = roundLeaveDays(pendingDays + daysInRange);
      }
    }

    quotas[t] = {
      ...baseItem,
      usedDays,
      pendingDays,
    };

    totalUsed = roundLeaveDays(totalUsed + usedDays);
    totalPending = roundLeaveDays(totalPending + pendingDays);
  }

  return {
    ...baseOverview,
    quotas,
    totalUsed,
    totalPending,
  };
}

/**
 * คำนวณโควต้าวันลาและสถานะผ่านโปรของพนักงานรายคนในปีที่ระบุ
 * - สำหรับ 'offsite' (ทำงานนอกสถานที่) หรือ 'wfh'/'wfa' ที่ตั้งค่าโควต้าเป็น 0 จะถือเป็น "ไม่จำกัดโควต้า (isUnlimited = true)"
 */
export function calculateUserQuotaSummary(
  user: SafeUser,
  leaveRequests: LeaveRequest[],
  year: number,
  holidays: Holiday[] = []
): EmployeeQuotaOverview {
  const quotas = {} as Record<LeaveType, QuotaSummaryItem>;
  let totalUsed = 0;
  let totalPending = 0;
  let totalRemaining = 0;

  for (const t of ALL_LEAVE_TYPES) {
    const isUnlimited = t === 'offsite' || t === 'wfh' || t === 'wfa';
    const standardLimit = STANDARD_LEAVE_QUOTAS[t] ?? 0;
    // โควต้ามาตรฐานตายตัวของบริษัท (ป่วย 30 วัน, กิจ 3 วัน, พักร้อน 6 วัน, WFH/WFA/Offsite ไม่จำกัด)
    const totalQuota = isUnlimited ? 0 : standardLimit;

    let usedDays = 0;
    let pendingDays = 0;

    for (const req of leaveRequests) {
      if (req.userId !== user.id) continue;
      if (req.leaveType !== t) continue;

      const daysInTargetYear = getLeaveDaysInYear(req, year, holidays);
      if (daysInTargetYear <= 0) continue;

      if (req.status === 'approved') {
        usedDays = roundLeaveDays(usedDays + daysInTargetYear);
      } else if (
        req.status === 'pending_manager' ||
        req.status === 'pending_c_level' ||
        req.status === 'pending_hr'
      ) {
        pendingDays = roundLeaveDays(pendingDays + daysInTargetYear);
      }
    }

    const remainingDays = isUnlimited
      ? 999
      : roundLeaveDays(Math.max(0, totalQuota - usedDays));
    const availableAfterPending = isUnlimited
      ? 999
      : roundLeaveDays(Math.max(0, totalQuota - usedDays - pendingDays));

    quotas[t] = {
      leaveType: t,
      label: LEAVE_TYPE_META[t].label,
      totalQuota,
      isUnlimited,
      usedDays,
      pendingDays,
      remainingDays,
      availableAfterPending,
    };

    totalUsed = roundLeaveDays(totalUsed + usedDays);
    totalPending = roundLeaveDays(totalPending + pendingDays);
    if (!isUnlimited) {
      totalRemaining = roundLeaveDays(totalRemaining + remainingDays);
    }
  }

  return {
    user,
    year,
    probation: getProbationInfo(user.startDate),
    quotas,
    totalUsed,
    totalPending,
    totalRemaining,
  };
}

const GENERAL_EXECUTIVE_DEPARTMENTS = new Set([
  'executive (c-level)',
  'executive',
  'ผู้บริหาร (c-level)',
  'executive (admin)',
]);

export function isGeneralExecutiveDepartment(
  department?: string | null
): boolean {
  const clean = (department || '').trim().toLowerCase();
  return !clean || GENERAL_EXECUTIVE_DEPARTMENTS.has(clean);
}

/**
 * แปลงและจัดระเบียบรายชื่อแผนกที่ดูแล/รักษาการแทน (รองรับทั้ง string คั่นด้วยคอมมา และ array)
 */
export function parseManagedDepartments(
  raw?: string | string[] | null
): string[] {
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[,;\n]/)
      : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const clean = String(item ?? '').trim();
    if (!clean || isGeneralExecutiveDepartment(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * คืนค่ารายชื่อแผนกทั้งหมดที่ผู้ใช้งาน (Manager / C-Level) มีสิทธิ์ดูแลและอนุมัติใบลาขั้นที่ 1 แทนหัวหน้าแผนกได้
 * - รวมแผนกหลักของตนเอง (ยกเว้นชื่อแผนกผู้บริหารภาพรวม เช่น Executive (C-Level))
 * - รวมแผนกเพิ่มเติมที่ตั้งค่าไว้ใน managedDepartments (เช่น CEO รักษาการแผนก Marketing&BD, Consult ฯลฯ)
 */
export function getManagedDepartmentsForUser(
  actor: Pick<SafeUser, 'role' | 'department' | 'managedDepartments'>
): string[] {
  if (actor.role !== 'manager' && actor.role !== 'c_level') {
    return [];
  }
  const combined: string[] = [];
  const primaryDept = (actor.department || '').trim();
  if (primaryDept && !isGeneralExecutiveDepartment(primaryDept)) {
    combined.push(primaryDept);
  }
  if (Array.isArray(actor.managedDepartments)) {
    combined.push(...actor.managedDepartments);
  }
  return parseManagedDepartments(combined);
}

/**
 * ตรวจสอบว่าผู้ใช้งานมีสิทธิ์ดูแล/อนุมัติขั้นที่ 1 แทนหัวหน้าแผนกของแผนกที่ระบุหรือไม่
 */
export function canActorManageDepartment(
  actor: Pick<SafeUser, 'role' | 'department' | 'managedDepartments'>,
  targetDepartment?: string | null
): boolean {
  const target = (targetDepartment || '').trim().toLowerCase();
  if (!target) return false;
  return getManagedDepartmentsForUser(actor).some(
    (dept) => dept.toLowerCase() === target
  );
}

/**
 * กรองและซ่อนข้อมูลใบลาตามบทบาทของผู้ใช้งาน (PDPA Privacy & Visibility Rules):
 * - C-Level & HR: เห็นทั้งบริษัท + เห็นรายละเอียดทั้งหมด
 * - Manager: เห็นทั้งแผนกของตัวเองและแผนกที่ดูแลเพิ่มเติม (managedDepartments) + เห็นรายละเอียดของลูกทีมในแผนก
 * - Employee: เห็นของตัวเอง (ครบ) + เห็นเพื่อนในแผนกเดียวกัน (ซ่อนเหตุผลส่วนตัวและไฟล์แนบตาม PDPA)
 */
export function filterLeavesForViewer(
  leaves: LeaveRequest[],
  viewer: SafeUser
): LeaveRequest[] {
  if (viewer.role === 'admin' || viewer.role === 'hr') {
    return leaves.map((l) => ({ ...l, isRedacted: false }));
  }

  if (viewer.role === 'c_level') {
    return leaves
      .filter((l) => {
        if (l.userId === viewer.id) return true;
        if (l.status === 'pending_c_level' && l.targetApproverId) {
          return viewer.id === l.targetApproverId;
        }
        return true;
      })
      .map((l) => ({ ...l, isRedacted: false }));
  }

  if (viewer.role === 'manager') {
    return leaves
      .filter((l) => {
        if (l.userId === viewer.id) return true;
        return canActorManageDepartment(viewer, l.department);
      })
      .map((l) => ({ ...l, isRedacted: false }));
  }

  // กรณีพนักงานทั่วไป (employee)
  const viewerDept = (viewer.department || '').trim().toLowerCase();
  return leaves
    .filter((l) => {
      if (l.userId === viewer.id) return true;
      const isActive =
        l.status === 'approved' ||
        l.status === 'pending_manager' ||
        l.status === 'pending_c_level' ||
        l.status === 'pending_hr';
      const leaveDept = (l.department || '').trim().toLowerCase();
      return (
        Boolean(viewerDept && leaveDept && viewerDept === leaveDept) && isActive
      );
    })
    .map((l) => {
      if (l.userId === viewer.id) {
        return { ...l, isRedacted: false };
      }
      return {
        ...l,
        reason: 'เหตุผลส่วนตัว (ซ่อนข้อมูล)',
        attachmentUrl: undefined,
        attachmentName: undefined,
        locationDetail: undefined,
        returnRequest: l.returnRequest
          ? {
              ...l.returnRequest,
              reason: 'เหตุผลส่วนตัว (ซ่อนข้อมูล)',
            }
          : undefined,
        isRedacted: true,
      };
    });
}

/**
 * ตรวจสอบสิทธิ์ในการกดอนุมัติใบลาตามสายการอนุมัติ 4 บทบาท:
 * 1. ถ้าพนักงานลา: Employee > Manager (ขั้นที่ 1) > HR (ขั้นที่ 2) แจ้งเตือน C-Level
 * 2. ถ้า Manager ลา: Manager > C-Level (ขั้นที่ 1) > HR (ขั้นที่ 2) แจ้งเตือน C-Level
 * 3. ถ้า HR ลา: HR 1 > C-Level (ขั้นที่ 1) > HR 2 สำรอง (ขั้นที่ 2 ห้ามอนุมัติตัวเอง)
 */
export function checkApprovalPermission(
  leave: LeaveRequest,
  actor: SafeUser
): {
  allowed: boolean;
  nextStatus?: LeaveStatus;
  step?: 'manager' | 'c_level' | 'hr';
  error?: string;
} {
  // สิทธิ์สูงสุดสำหรับ Super Admin (คุณรุจน์): สามารถอนุมัติได้ทุกขั้นตอน
  if (actor.role === 'admin') {
    if (leave.status === 'pending_manager') {
      return { allowed: true, nextStatus: 'pending_hr', step: 'manager' };
    }
    if (leave.status === 'pending_c_level') {
      return { allowed: true, nextStatus: 'pending_hr', step: 'c_level' };
    }
    if (leave.status === 'pending_hr') {
      return { allowed: true, nextStatus: 'approved', step: 'hr' };
    }
  }

  // ขั้นที่ 1 สำหรับ Employee: รอหัวหน้าแผนก (pending_manager)
  if (leave.status === 'pending_manager') {
    const managedDepts = getManagedDepartmentsForUser(actor);
    if (managedDepts.length > 0) {
      if (actor.id === leave.userId) {
        return {
          allowed: false,
          error: 'ผู้ยื่นใบลาไม่สามารถกดอนุมัติใบลาของตนเองได้',
        };
      }
      if (!canActorManageDepartment(actor, leave.department)) {
        return {
          allowed: false,
          error: `เฉพาะหัวหน้าแผนกในสังกัดเท่านั้นที่สามารถอนุมัติขั้นที่ 1 ได้ (หัวหน้าแผนก ${managedDepts.join(', ')} ไม่สามารถอนุมัติใบลาของแผนก ${leave.department || '-'})`,
        };
      }
      return {
        allowed: true,
        nextStatus: 'pending_hr',
        step: 'manager',
      };
    }
    return {
      allowed: false,
      error: 'เฉพาะหัวหน้าแผนกในสังกัดเท่านั้นที่สามารถอนุมัติขั้นที่ 1 ได้ (ระบบจะส่งต่อให้ HR ในขั้นที่ 2 หลังจากหัวหน้าแผนกอนุมัติแล้ว)',
    };
  }

  // ขั้นที่ 1 สำหรับ Manager และ HR: รอ C-Level (pending_c_level)
  if (leave.status === 'pending_c_level') {
    if (actor.role === 'c_level' && actor.id !== leave.userId) {
      if (leave.targetApproverId && actor.id !== leave.targetApproverId) {
        return {
          allowed: false,
          error:
            'ใบลาของหัวหน้าฝ่ายท่านนี้ถูกกำหนดให้ผู้บริหารระดับสูงที่สังกัดเป็นผู้อนุมัติเท่านั้น',
        };
      }
      return {
        allowed: true,
        nextStatus: 'pending_hr',
        step: 'c_level',
      };
    }
    return {
      allowed: false,
      error:
        'ใบลาของหัวหน้าแผนก (Manager) และฝ่ายบุคคล (HR) ต้องได้รับการอนุมัติขั้นที่ 1 จากผู้บริหาร (C-Level) เท่านั้น',
    };
  }

  // ขั้นที่ 2 สำหรับทุกคน: รอ HR (pending_hr)
  if (leave.status === 'pending_hr') {
    if (actor.role === 'hr') {
      // กฎเหล็ก: ถ้า HR1 เป็นคนยื่นลา ต้องให้ HR2 (HR สำรองอีกคน) เป็นคนกดอนุมัติขั้นที่ 2 เท่านั้น!
      if (actor.id === leave.userId) {
        return {
          allowed: false,
          error:
            'ตามขั้นตอน HR1 > C-Level > HR2 ผู้ยื่นใบลาไม่สามารถกดอนุมัติขั้นที่ 2 ให้ตนเองได้ ต้องให้ HR สำรองอีกท่านเป็นผู้กดอนุมัติ',
        };
      }
      return {
        allowed: true,
        nextStatus: 'approved',
        step: 'hr',
      };
    }
    return {
      allowed: false,
      error:
        'ใบลานี้ผ่านการอนุมัติขั้นที่ 1 แล้ว ต้องรอฝ่ายบุคคล (HR) อนุมัติขั้นที่ 2 เท่านั้น',
    };
  }

  return {
    allowed: false,
    error: `ไม่สามารถอนุมัติใบลาที่มีสถานะ "${STATUS_META[leave.status]?.label || leave.status}" ได้`,
  };
}

/**
 * ตรวจสอบสิทธิ์ในการไม่อนุมัติ (Reject) ใบลา
 */
export function checkRejectionPermission(
  leave: LeaveRequest,
  actor: SafeUser
): { allowed: boolean; error?: string } {
  if (leave.userId === actor.id) {
    return {
      allowed: false,
      error: 'ผู้ยื่นใบลาสามารถกดยกเลิกใบลาของตนเองได้โดยตรง',
    };
  }

  // Super Admin (คุณรุจน์) สามารถปฏิเสธใบลาที่ค้างอยู่ได้ทุกใบ
  if (actor.role === 'admin') {
    if (
      leave.status === 'pending_manager' ||
      leave.status === 'pending_c_level' ||
      leave.status === 'pending_hr'
    ) {
      return { allowed: true };
    }
  }

  if (leave.status === 'pending_manager') {
    const managedDepts = getManagedDepartmentsForUser(actor);
    if (managedDepts.length > 0) {
      if (canActorManageDepartment(actor, leave.department)) {
        return { allowed: true };
      }
      return {
        allowed: false,
        error: `คุณไม่มีสิทธิ์ปฏิเสธใบลานี้ (หัวหน้าแผนก ${managedDepts.join(', ')} ไม่สามารถปฏิเสธใบลาของแผนก ${leave.department || '-'})`,
      };
    }
    return {
      allowed: false,
      error: 'เฉพาะหัวหน้าแผนกในสังกัดเท่านั้นที่สามารถปฏิเสธคำขอในขั้นที่ 1 ได้',
    };
  }

  if (leave.status === 'pending_c_level') {
    if (actor.role === 'c_level') {
      if (leave.targetApproverId && actor.id !== leave.targetApproverId) {
        return {
          allowed: false,
          error:
            'ใบลาของหัวหน้าฝ่ายท่านนี้ถูกกำหนดให้ผู้บริหารระดับสูงที่สังกัดเป็นผู้พิจารณาเท่านั้น',
        };
      }
      return { allowed: true };
    }
    return {
      allowed: false,
      error: 'เฉพาะผู้บริหาร (C-Level) เท่านั้นที่สามารถปฏิเสธใบลานี้ในขั้นที่ 1 ได้',
    };
  }

  if (leave.status === 'pending_hr') {
    if (actor.role === 'hr' || actor.role === 'c_level') {
      return { allowed: true };
    }
    return {
      allowed: false,
      error: 'เฉพาะฝ่ายบุคคล (HR) เท่านั้นที่สามารถปฏิเสธใบลาในขั้นที่ 2 ได้',
    };
  }

  return {
    allowed: false,
    error: 'ใบลานี้ไม่ได้อยู่ในสถานะรออนุมัติ',
  };
}

/**
 * ตรวจสอบว่าใบลานี้มีคำขอคืนวันลาที่กำลังอยู่ระหว่างรออนุมัติหรือไม่
 */
export function hasPendingReturnRequest(leave: LeaveRequest): boolean {
  const st = leave.returnRequest?.status;
  return (
    st === 'pending_manager' ||
    st === 'pending_c_level' ||
    st === 'pending_hr'
  );
}

/**
 * ตรวจสอบสิทธิ์ในการอนุมัติ "คำขอคืนวันลา" (ใช้สายอนุมัติและกฎการแยกแผนก/HR2 เดียวกับใบลาปกติ)
 */
export function checkReturnApprovalPermission(
  leave: LeaveRequest,
  actor: SafeUser
): {
  allowed: boolean;
  nextStatus?: LeaveReturnStatus;
  step?: 'manager' | 'c_level' | 'hr';
  error?: string;
} {
  if (!leave.returnRequest || !hasPendingReturnRequest(leave)) {
    return {
      allowed: false,
      error: 'ใบลานี้ไม่มีคำขอคืนวันลาที่กำลังรออนุมัติ',
    };
  }
  const virtualLeave: LeaveRequest = {
    ...leave,
    status: leave.returnRequest.status as LeaveStatus,
  };
  const basePerm = checkApprovalPermission(virtualLeave, actor);
  if (!basePerm.allowed || !basePerm.nextStatus || !basePerm.step) {
    return {
      allowed: false,
      error: basePerm.error || 'คุณไม่มีสิทธิ์อนุมัติคำขอคืนวันลานี้',
    };
  }
  return {
    allowed: true,
    nextStatus: basePerm.nextStatus as LeaveReturnStatus,
    step: basePerm.step,
  };
}

/**
 * ตรวจสอบสิทธิ์ในการไม่อนุมัติ "คำขอคืนวันลา"
 */
export function checkReturnRejectionPermission(
  leave: LeaveRequest,
  actor: SafeUser
): { allowed: boolean; error?: string } {
  if (!leave.returnRequest || !hasPendingReturnRequest(leave)) {
    return {
      allowed: false,
      error: 'ใบลานี้ไม่มีคำขอคืนวันลาที่กำลังรออนุมัติ',
    };
  }
  const virtualLeave: LeaveRequest = {
    ...leave,
    status: leave.returnRequest.status as LeaveStatus,
  };
  return checkRejectionPermission(virtualLeave, actor);
}

/**
 * คืนค่ารายชื่อผู้อนุมัติในขั้นถัดไปของใบลาตามสถานะปัจจุบัน (สำหรับส่งอีเมลแจ้งเตือน)
 */
export function getNextApproversForLeave(
  leave: LeaveRequest,
  allUsers: SafeUser[]
): SafeUser[] {
  const candidates = allUsers.filter((u) => {
    if (!u.email?.trim() || u.id === leave.userId) return false;
    if (leave.status === 'pending_manager') {
      return (
        (u.role === 'manager' || u.role === 'c_level') &&
        canActorManageDepartment(u, leave.department)
      );
    }
    if (leave.status === 'pending_c_level') {
      if (u.role !== 'c_level') return false;
      if (leave.targetApproverId) {
        return u.id === leave.targetApproverId;
      }
      return true;
    }
    if (leave.status === 'pending_hr') {
      return u.role === 'hr';
    }
    return false;
  });

  // Fallback หากไม่มีหัวหน้าแผนก/ผู้ดูแลในขั้นนั้น ให้แจ้ง Admin เพื่อไม่ให้ใบลาค้างเงียบ
  if (
    candidates.length === 0 &&
    (leave.status === 'pending_manager' ||
      leave.status === 'pending_c_level' ||
      leave.status === 'pending_hr')
  ) {
    return allUsers.filter(
      (u) => u.role === 'admin' && u.id !== leave.userId && Boolean(u.email?.trim())
    );
  }

  return candidates;
}

/**
 * ค้นหาผู้บริหารระดับสูง (C-Level) ที่สังกัดหรือดูแลฝ่าย "สำนักงาน"
 * เพื่อส่งอีเมลแจ้งเพื่อทราบเมื่อใบลา (ลาป่วย / ลากิจ / ลาพักร้อน) ได้รับการอนุมัติครบขั้นตอนจาก HR แล้ว
 */
export function getOfficeCLevelRecipientsForLeave(
  leave: LeaveRequest,
  allUsers: SafeUser[]
): SafeUser[] {
  if (!QUOTA_TRACKED_LEAVE_TYPES.includes(leave.leaveType)) {
    return [];
  }
  return allUsers.filter((u) => {
    if (u.role !== 'c_level') return false;
    if (!u.email?.trim()) return false;
    if (u.id === leave.userId) return false;
    const primaryDept = (u.department || '').trim().toLowerCase();
    return (
      primaryDept === 'สำนักงาน' || canActorManageDepartment(u, 'สำนักงาน')
    );
  });
}

/**
 * คืนค่ารายชื่อผู้อนุมัติในขั้นถัดไปของ "คำขอคืนวันลา"
 */
export function getNextApproversForReturn(
  leave: LeaveRequest,
  allUsers: SafeUser[]
): SafeUser[] {
  if (!leave.returnRequest || !hasPendingReturnRequest(leave)) return [];
  const virtualLeave: LeaveRequest = {
    ...leave,
    status: leave.returnRequest.status as LeaveStatus,
  };
  return getNextApproversForLeave(virtualLeave, allUsers);
}

/**
 * แปลงค่าข้อความให้อยู่ในรูปแบบ CSV cell ที่ปลอดภัย (ป้องกัน CSV Injection)
 */
export function escapeCsvCell(value: string | number | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const sanitized = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (
    sanitized.includes(',') ||
    sanitized.includes('"') ||
    sanitized.includes('\n') ||
    sanitized.includes('\r')
  ) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

/**
 * สร้างเนื้อหาไฟล์ CSV ประวัติการลาทั้งหมด (รองรับการกรองและคำนวณวันลาตามช่วงวันที่เลือก)
 */
export function generateLeavesCsv(
  leaves: LeaveRequest[],
  options?: {
    startDate?: string;
    endDate?: string;
    holidays?: Holiday[];
  }
): string {
  const hasRange = Boolean(
    options?.startDate &&
      options?.endDate &&
      options.startDate <= options.endDate
  );
  const targetLeaves = hasRange
    ? filterLeavesByDateRange(
        leaves,
        options!.startDate!,
        options!.endDate!,
        options?.holidays || []
      )
    : leaves;

  const headers = [
    'รหัสใบลา',
    'รหัสพนักงาน',
    'ชื่อ-นามสกุล',
    'แผนก',
    'ประเภทการลา/ปฏิบัติงาน',
    'รูปแบบช่วงเวลา',
    'วันที่เริ่ม',
    'วันที่สิ้นสุด',
    'จำนวนวันสุทธิ',
    ...(hasRange ? ['จำนวนวันในช่วงที่เลือก'] : []),
    'สถานะ',
    'สถานที่/ลูกค้า (ถ้ามี)',
    'เหตุผล/รายละเอียด',
    'ผู้อนุมัติขั้นที่ 1 (Manager/C-Level)',
    'ผู้อนุมัติขั้นที่ 2 (HR)',
    'แจ้งเตือน C-Level เมื่อ',
    'วันที่ยื่นรายการ',
  ];

  const rows = targetLeaves.map((l) => [
    l.id,
    l.userId,
    l.userName,
    l.department,
    LEAVE_TYPE_META[l.leaveType]?.label || l.leaveType,
    formatDurationLabel(l),
    l.startDate,
    l.endDate,
    l.totalDays,
    ...(hasRange
      ? [
          l.status === 'rejected' || l.status === 'cancelled'
            ? 0
            : getLeaveDaysInDateRange(
                l,
                options!.startDate!,
                options!.endDate!,
                options?.holidays || []
              ),
        ]
      : []),
    STATUS_META[l.status]?.label || l.status,
    l.locationDetail || '-',
    l.reason,
    l.cLevelApproval?.approvedByName ||
      l.managerApproval?.approvedByName ||
      '-',
    l.hrApproval?.approvedByName || '-',
    l.cLevelNotifiedAt ? l.cLevelNotifiedAt.slice(0, 10) : '-',
    l.createdAt.slice(0, 10),
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  return '\uFEFF' + lines.join('\r\n');
}

/**
 * สร้างเนื้อหาไฟล์ CSV สรุปโควต้าวันลาคงเหลือรายบุคคล (รองรับรายงานตามช่วงวันที่เลือก)
 */
export function generateQuotaSummaryCsv(
  overviews: EmployeeQuotaOverview[],
  options?: {
    startDate?: string;
    endDate?: string;
  }
): string {
  const hasRange = Boolean(
    options?.startDate &&
      options?.endDate &&
      options.startDate <= options.endDate
  );
  const periodLabel = hasRange
    ? `${options!.startDate} ถึง ${options!.endDate}`
    : null;

  const headers = [
    'รหัสพนักงาน',
    'ชื่อภาษาไทย',
    'ชื่อภาษาอังกฤษ',
    'อีเมล (Google Login)',
    'แผนก',
    'ตำแหน่ง',
    'วันที่เริ่มงาน',
    hasRange ? 'ช่วงวันที่รายงาน' : 'ปี',
    'โควต้าลาป่วย',
    hasRange ? 'ใช้ไปในช่วง (ลาป่วย)' : 'ใช้ไป (ลาป่วย)',
    hasRange ? 'คงเหลือทั้งปี (ลาป่วย)' : 'คงเหลือ (ลาป่วย)',
    'โควต้าลากิจ',
    hasRange ? 'ใช้ไปในช่วง (ลากิจ)' : 'ใช้ไป (ลากิจ)',
    hasRange ? 'คงเหลือทั้งปี (ลากิจ)' : 'คงเหลือ (ลากิจ)',
    'โควต้าลาพักร้อน',
    hasRange ? 'ใช้ไปในช่วง (ลาพักร้อน)' : 'ใช้ไป (ลาพักร้อน)',
    hasRange ? 'คงเหลือทั้งปี (ลาพักร้อน)' : 'คงเหลือ (ลาพักร้อน)',
    hasRange ? 'ใช้ไปในช่วง (WFH)' : 'ใช้ไป (WFH)',
    ...(ENABLE_WFA
      ? [hasRange ? 'ใช้ไปในช่วง (WFA)' : 'ใช้ไป (WFA)']
      : []),
    hasRange ? 'ใช้ไปในช่วง (ทำงานนอกสถานที่)' : 'ใช้ไป (ทำงานนอกสถานที่)',
    hasRange
      ? 'รวมวันลา/ปฏิบัติงานในช่วงที่เลือก'
      : 'รวมวันลา/ปฏิบัติงานนอกสถานที่ทั้งหมด',
    hasRange ? 'รวมรออนุมัติในช่วงที่เลือก' : 'รวมรออนุมัติ',
  ];

  const rows = overviews.map((o) => [
    o.user.id,
    o.user.name,
    o.user.englishName,
    o.user.email,
    o.user.department,
    o.user.position,
    o.user.startDate,
    periodLabel ?? o.year,
    o.quotas.sick.totalQuota,
    o.quotas.sick.usedDays,
    o.quotas.sick.remainingDays,
    o.quotas.personal.totalQuota,
    o.quotas.personal.usedDays,
    o.quotas.personal.remainingDays,
    o.quotas.vacation.totalQuota,
    o.quotas.vacation.usedDays,
    o.quotas.vacation.remainingDays,
    o.quotas.wfh.usedDays,
    ...(ENABLE_WFA ? [o.quotas.wfa.usedDays] : []),
    o.quotas.offsite.usedDays,
    o.totalUsed,
    o.totalPending,
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  return '\uFEFF' + lines.join('\r\n');
}

/**
 * สร้างเนื้อหาไฟล์ CSV ประวัติการ Check-in / Check-out (PDPA Compliant)
 */
export function generateAttendanceCsv(records: AttendanceRecord[]): string {
  const headers = [
    'รหัสลงเวลา',
    'วันที่',
    'รหัสพนักงาน',
    'ชื่อ-นามสกุล',
    'แผนก',
    'เวลา Check-in',
    'เวลา Check-out',
    'สถานที่ปฏิบัติงาน',
    'หมายเหตุ / ลิงก์ Meet / รายละเอียดลูกค้า',
  ];

  const rows = records.map((r) => {
    let detail = r.note || r.locationName || '-';
    if (r.workLocation === 'wfh') {
      const { meetLink, extraNote } = extractWfhMeetLinkAndNote(r);
      detail = [meetLink, extraNote].filter(Boolean).join(' • ') || '-';
    } else if (r.workLocation === 'offsite') {
      const { locationName, companions, extraNote } = extractOffsiteDetails(r);
      detail = formatOffsiteCombinedNote(locationName, companions, extraNote) || '-';
    }
    return [
      r.id,
      r.date,
      r.userId,
      r.userName,
      r.department,
      r.checkInTime,
      r.checkOutTime || '-',
      WORK_LOCATION_META[r.workLocation]?.label || r.workLocation,
      detail,
    ];
  });

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  return '\uFEFF' + lines.join('\r\n');
}

export const OFFSITE_COMPANIONS_PREFIX = 'ผู้ร่วมเดินทาง:';

/**
 * แปลงและตัดรายชื่อซ้ำของผู้ร่วมเดินทาง (คนที่ไปออกบูธ/นอกสถานที่ด้วยกัน)
 */
export function parseOffsiteCompanions(
  raw?: string | string[] | null
): string[] {
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[,;\n]/)
      : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const clean = String(item ?? '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * สร้างข้อความ note รวมสำหรับ Check-in นอกสถานที่/ออกบูธ โดยเก็บชื่อสถานที่, ผู้ร่วมเดินทาง และหมายเหตุ
 */
export function formatOffsiteCombinedNote(
  locationName?: string,
  companions?: string[],
  extraNote?: string
): string | undefined {
  const cleanLoc = (locationName || '').trim();
  const cleanCompanions = parseOffsiteCompanions(companions);
  const cleanExtra = (extraNote || '').trim();
  const parts: string[] = [];
  if (cleanLoc) parts.push(cleanLoc);
  if (cleanCompanions.length > 0) {
    parts.push(`${OFFSITE_COMPANIONS_PREFIX} ${cleanCompanions.join(', ')}`);
  }
  if (cleanExtra) parts.push(cleanExtra);
  return parts.length > 0 ? parts.join(' • ') : undefined;
}

/**
 * แยกชื่อสถานที่, รายชื่อผู้ร่วมเดินทาง (คนที่ไปด้วย) และหมายเหตุเพิ่มเติมออกจาก AttendanceRecord นอกสถานที่
 */
export function extractOffsiteDetails(
  record: Pick<AttendanceRecord, 'locationName' | 'companions' | 'note'>
): { locationName: string; companions: string[]; extraNote: string } {
  const rawNote = (record.note || '').trim();
  const segments = rawNote
    ? rawNote
        .split(' • ')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  let locationName = (record.locationName || '').trim();
  let companions = parseOffsiteCompanions(record.companions);
  const extraParts: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.startsWith(OFFSITE_COMPANIONS_PREFIX)) {
      const parsedFromNote = parseOffsiteCompanions(
        seg.slice(OFFSITE_COMPANIONS_PREFIX.length)
      );
      if (companions.length === 0 && parsedFromNote.length > 0) {
        companions = parsedFromNote;
      }
      continue;
    }
    if (!locationName && i === 0) {
      locationName = seg;
      continue;
    }
    if (locationName && seg === locationName && extraParts.length === 0) {
      continue;
    }
    extraParts.push(seg);
  }

  return {
    locationName,
    companions,
    extraNote: extraParts.join(' • '),
  };
}

/**
 * คืนรายชื่อผู้อนุมัติที่ใบลาหรือคำขอคืนวันลากำลังรอการอนุมัติอยู่จริงตามสายบังคับบัญชา
 * (เช่น รายชื่อหัวหน้าแผนก / ผู้บริหารที่รักษาการ / C-Level / ฝ่ายบุคคล HR)
 */
export function getPendingApproverNames(
  leave: LeaveRequest,
  users: SafeUser[],
  options?: { forStep?: 'step1' | 'step2'; forReturn?: boolean }
): string[] {
  if (!Array.isArray(users) || users.length === 0) return [];

  if (options?.forReturn) {
    if (!leave.returnRequest) return [];
    const primary = users.filter(
      (u) =>
        u.role !== 'admin' &&
        checkReturnApprovalPermission(leave, u).allowed
    );
    const chosen =
      primary.length > 0
        ? primary
        : users.filter((u) => checkReturnApprovalPermission(leave, u).allowed);
    return chosen.map((u) => u.name).filter(Boolean);
  }

  let simulatedLeave = leave;
  if (options?.forStep === 'step1') {
    const step1Status: LeaveStatus =
      leave.requesterRole === 'manager' || leave.requesterRole === 'hr'
        ? 'pending_c_level'
        : 'pending_manager';
    simulatedLeave = { ...leave, status: step1Status };
  } else if (options?.forStep === 'step2') {
    simulatedLeave = { ...leave, status: 'pending_hr' };
  }

  const primary = users.filter(
    (u) =>
      u.role !== 'admin' &&
      checkApprovalPermission(simulatedLeave, u).allowed
  );
  const chosen =
    primary.length > 0
      ? primary
      : users.filter((u) => checkApprovalPermission(simulatedLeave, u).allowed);
  return chosen.map((u) => u.name).filter(Boolean);
}
