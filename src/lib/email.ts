import nodemailer from 'nodemailer';
import {
  formatDaysWithHours,
  formatDurationLabel,
  formatThaiDate,
  isValidEmailFormat,
  LEAVE_TYPE_META,
  QUOTA_TRACKED_LEAVE_TYPES,
} from './leave-utils';
import { getEffectiveEmailConfig } from './storage';
import { EmployeeQuotaOverview, LeaveRequest, SafeUser } from './types';

export interface OutgoingEmailPayload {
  to: string[];
  subject: string;
  text: string;
  html: string;
}

export interface EmailSendResult {
  sent: boolean;
  recipients: string[];
  error?: string;
}

type TestEmailTransport = (
  payload: OutgoingEmailPayload
) => Promise<{ ok: boolean; error?: string }>;

let testEmailTransport: TestEmailTransport | null = null;

export function setEmailTransportForTest(
  transport: TestEmailTransport | null
): void {
  testEmailTransport = transport;
}

export function escapeHtml(raw?: string | number | null): string {
  if (raw === undefined || raw === null) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeRecipientList(emails: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of emails) {
    const clean = (raw || '').trim().toLowerCase();
    if (!clean || !isValidEmailFormat(clean) || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

function formatDateRangeThai(startDate: string, endDate: string): string {
  if (!startDate) return '-';
  if (!endDate || startDate === endDate) {
    return formatThaiDate(startDate);
  }
  return `${formatThaiDate(startDate)} ถึง ${formatThaiDate(endDate)}`;
}

export async function sendEmail(
  payload: OutgoingEmailPayload
): Promise<EmailSendResult> {
  const recipients = normalizeRecipientList(payload.to);
  if (recipients.length === 0) {
    return { sent: false, recipients: [] };
  }

  if (testEmailTransport) {
    try {
      const res = await testEmailTransport({ ...payload, to: recipients });
      return {
        sent: Boolean(res.ok),
        recipients,
        ...(res.error ? { error: res.error } : {}),
      };
    } catch (err) {
      return {
        sent: false,
        recipients,
        error: err instanceof Error ? err.message : 'Email transport error',
      };
    }
  }

  const cfg = getEffectiveEmailConfig();
  if (!cfg.configured) {
    return { sent: false, recipients };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    await transporter.sendMail({
      from: cfg.from || cfg.user,
      to: recipients.join(', '),
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });

    return { sent: true, recipients };
  } catch (err) {
    return {
      sent: false,
      recipients,
      error: err instanceof Error ? err.message : 'SMTP send failed',
    };
  }
}

function wrapEmailHtml(title: string, badgeText: string, badgeColor: string, bodyHtml: string, appUrl: string, ctaLabel: string): string {
  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Thai',sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#0A2540 0%,#0066FF 100%);padding:22px 28px;color:#ffffff;">
              <div style="font-size:13px;font-weight:600;opacity:0.88;letter-spacing:0.3px;">วันนี้ลา by DBC</div>
              <h1 style="margin:6px 0 0;font-size:19px;font-weight:700;line-height:1.35;">${escapeHtml(title)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <div style="margin-bottom:16px;">
                <span style="display:inline-block;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;background-color:${badgeColor};color:#ffffff;">${escapeHtml(badgeText)}</span>
              </div>
              ${bodyHtml}
              <div style="margin-top:24px;text-align:center;">
                <a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#0066FF;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:10px;">
                  ${escapeHtml(ctaLabel)}
                </a>
              </div>
              <p style="margin:14px 0 0;text-align:center;font-size:12px;color:#64748b;word-break:break-all;">
                ลิงก์ระบบ: <a href="${escapeHtml(appUrl)}" style="color:#0066FF;text-decoration:underline;">${escapeHtml(appUrl)}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
              อีเมลแจ้งเตือนอัตโนมัติจากระบบ วันนี้ลา by DBC • กรุณาอย่าตอบกลับอีเมลนี้โดยตรง
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildLeaveDetailsTableHtml(leave: LeaveRequest): string {
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const durationLabel = formatDurationLabel(leave);
  const dateRange = formatDateRangeThai(leave.startDate, leave.endDate);
  const daysStr = formatDaysWithHours(leave.totalDays);

  const rows: Array<[string, string]> = [
    ['เลขที่ใบลา', `#${leave.id}`],
    ['พนักงาน', `${leave.userName} (${leave.userId})`],
    ['ฝ่าย/แผนก', leave.department || '-'],
    ['ประเภท', typeLabel],
    ['รูปแบบเวลา', durationLabel],
    ['ช่วงวันที่', `${dateRange} (รวม ${daysStr})`],
    ...(leave.locationDetail ? [['สถานที่/ลูกค้า', leave.locationDetail] as [string, string]] : []),
    ['เหตุผล/รายละเอียด', leave.reason || '-'],
    ...(leave.attachmentUrl
      ? [['เอกสารแนบ', leave.attachmentName || 'มีเอกสารประกอบแนบในระบบ'] as [string, string]]
      : []),
  ];

  const rowsHtml = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:8px 12px;font-size:13px;color:#64748b;border-bottom:1px solid #f1f5f9;width:36%;vertical-align:top;font-weight:600;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;font-size:13px;color:#0f172a;border-bottom:1px solid #f1f5f9;vertical-align:top;">${escapeHtml(val)}</td>
        </tr>`
    )
    .join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:separate;">${rowsHtml}</table>`;
}

function buildQuotaSummaryHtml(
  quotaOverview: EmployeeQuotaOverview,
  highlightType?: LeaveRequest['leaveType']
): { html: string; textLines: string[] } {
  const textLines: string[] = [
    `สรุปโควต้าวันลาคงเหลือประจำปี ${quotaOverview.year}:`,
  ];

  const rowsHtml = QUOTA_TRACKED_LEAVE_TYPES.map((t) => {
    const q = quotaOverview.quotas[t];
    const label = LEAVE_TYPE_META[t].label;
    const remStr = formatDaysWithHours(q.remainingDays);
    const usedStr = formatDaysWithHours(q.usedDays);
    const isHighlight = highlightType === t;
    textLines.push(
      `- ${label}: คงเหลือ ${remStr} / ${q.totalQuota} วัน (ใช้ไป ${usedStr})`
    );
    return `
      <tr style="${isHighlight ? 'background-color:#eff6ff;' : ''}">
        <td style="padding:9px 12px;font-size:13px;font-weight:${isHighlight ? '700' : '600'};color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(label)}</td>
        <td style="padding:9px 12px;font-size:13px;color:#475569;text-align:right;border-bottom:1px solid #e2e8f0;">ใช้ไป ${escapeHtml(usedStr)}</td>
        <td style="padding:9px 12px;font-size:13px;font-weight:700;color:#0066FF;text-align:right;border-bottom:1px solid #e2e8f0;">คงเหลือ ${escapeHtml(remStr)} / ${q.totalQuota} วัน</td>
      </tr>`;
  }).join('');

  if (highlightType === 'wfh') {
    const wfhQ = quotaOverview.quotas.wfh;
    textLines.push(
      `- Work From Home (WFH): ไม่จำกัดโควต้า (ใช้ไป ${formatDaysWithHours(wfhQ.usedDays)})`
    );
  }

  const html = `
    <div style="margin-top:18px;">
      <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:8px;">
        📊 สรุปโควต้าวันลาคงเหลือของคุณ (ประจำปี ${quotaOverview.year})
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:separate;">
        ${rowsHtml}
      </table>
    </div>`;

  return { html, textLines };
}

/**
 * 1. แจ้งเตือนผู้อนุมัติในแต่ละขั้นของใบลา (Manager / C-Level / HR)
 * พร้อมลิงก์ https://hr.dbcgroup.asia/ เพื่อกดเข้าไปอนุมัติได้ทันที
 */
export async function sendLeaveApproverNotificationEmail(
  leave: LeaveRequest,
  approvers: SafeUser[],
  stepDescription: string,
  previousActor?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const dateRange = formatDateRangeThai(leave.startDate, leave.endDate);
  const durationLabel = formatDurationLabel(leave);
  const daysStr = formatDaysWithHours(leave.totalDays);

  const subject = `[วันนี้ลา by DBC] คำขอ${typeLabel} รอพิจารณาอนุมัติ — ${leave.userName}`;

  const prevStepHtml = previousActor
    ? `<p style="margin:0 0 14px;font-size:13px;color:#047857;background-color:#ecfdf5;border:1px solid #a7f3d0;padding:10px 12px;border-radius:8px;">
         ✓ ผ่านการอนุมัติขั้นที่ 1 โดย <strong>${escapeHtml(previousActor.name)}</strong> แล้ว — ขณะนี้ส่งต่อมายังขั้นตอนของคุณ
       </p>`
    : '';

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียน ผู้อนุมัติ,<br/>
      มีคำขอ<strong>${escapeHtml(typeLabel)}</strong>จากคุณ <strong>${escapeHtml(leave.userName)}</strong> (ฝ่าย ${escapeHtml(leave.department || '-')}) กำลังรอการพิจารณาจากท่าน
    </p>
    ${prevStepHtml}
    ${buildLeaveDetailsTableHtml(leave)}
  `;

  const text = [
    `[วันนี้ลา by DBC] แจ้งเตือนคำขอ${typeLabel} รอพิจารณาอนุมัติ`,
    `สถานะ: ${stepDescription}`,
    previousActor ? `อนุมัติขั้นที่ 1 โดย: ${previousActor.name}` : '',
    `เลขที่ใบลา: #${leave.id}`,
    `พนักงาน: ${leave.userName} (${leave.userId})`,
    `ฝ่าย/แผนก: ${leave.department || '-'}`,
    `ประเภท: ${typeLabel} (${durationLabel})`,
    `ช่วงวันที่: ${dateRange} (รวม ${daysStr})`,
    `เหตุผล: ${leave.reason || '-'}`,
    '',
    `กดเข้าสู่ระบบเพื่อพิจารณาอนุมัติได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: approvers.map((a) => a.email),
    subject,
    text,
    html: wrapEmailHtml(
      `คำขอ${typeLabel} รอพิจารณาอนุมัติ`,
      stepDescription,
      '#d97706',
      bodyHtml,
      appUrl,
      'เข้าสู่ระบบเพื่อพิจารณาอนุมัติ'
    ),
  });
}

/**
 * 2. แจ้งเตือนกลับไปยังผู้ยื่นใบลาเมื่อ Flow อนุมัติสิ้นสุดสมบูรณ์
 * ระบุว่าใบลานั้นๆ ถูกอนุมัติแล้ว และแสดงโควต้าวันลาคงเหลือ
 */
export async function sendLeaveApprovedRequesterEmail(
  leave: LeaveRequest,
  requester: SafeUser,
  quotaOverview: EmployeeQuotaOverview,
  finalApprover?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const dateRange = formatDateRangeThai(leave.startDate, leave.endDate);
  const durationLabel = formatDurationLabel(leave);
  const daysStr = formatDaysWithHours(leave.totalDays);

  const typeQuota = quotaOverview.quotas[leave.leaveType];
  const remainingSummaryLine = typeQuota.isUnlimited
    ? `${typeLabel}: ไม่จำกัดโควต้า (ใช้ไปแล้ว ${formatDaysWithHours(typeQuota.usedDays)} ในปี ${quotaOverview.year})`
    : `โควต้า${typeLabel}คงเหลือของคุณ: ${formatDaysWithHours(typeQuota.remainingDays)} จากทั้งหมด ${typeQuota.totalQuota} วัน`;

  const quotaBlock = buildQuotaSummaryHtml(quotaOverview, leave.leaveType);

  const subject = `[วันนี้ลา by DBC] อนุมัติใบ${typeLabel}เรียบร้อยแล้ว (#${leave.id})`;

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียนคุณ <strong>${escapeHtml(requester.name)}</strong>,<br/>
      ใบคำขอ<strong>${escapeHtml(typeLabel)}</strong>ของคุณได้รับการ<strong>อนุมัติสมบูรณ์เรียบร้อยแล้ว</strong>${
        finalApprover ? ` โดย ${escapeHtml(finalApprover.name)}` : ''
      }
    </p>
    <div style="margin:0 0 16px;padding:12px 14px;border-radius:10px;background-color:#ecfdf5;border:1px solid #a7f3d0;font-size:13px;color:#065f46;font-weight:700;">
      ✅ ${escapeHtml(remainingSummaryLine)}
    </div>
    ${buildLeaveDetailsTableHtml(leave)}
    ${quotaBlock.html}
  `;

  const text = [
    `[วันนี้ลา by DBC] ใบ${typeLabel}ของคุณได้รับการอนุมัติเรียบร้อยแล้ว`,
    `เรียนคุณ ${requester.name}`,
    `เลขที่ใบลา: #${leave.id}`,
    `ประเภท: ${typeLabel} (${durationLabel})`,
    `ช่วงวันที่: ${dateRange} (รวม ${daysStr})`,
    finalApprover ? `ผู้อนุมัติขั้นสุดท้าย: ${finalApprover.name}` : '',
    '',
    remainingSummaryLine,
    ...quotaBlock.textLines,
    '',
    `ตรวจสอบประวัติและโควต้าวันลาได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: [requester.email],
    subject,
    text,
    html: wrapEmailHtml(
      `อนุมัติคำขอ${typeLabel}เรียบร้อยแล้ว`,
      'อนุมัติสมบูรณ์แล้ว',
      '#059669',
      bodyHtml,
      appUrl,
      'เปิดดูในระบบ วันนี้ลา by DBC'
    ),
  });
}

/**
 * 2B. แจ้งเพื่อทราบไปยังผู้บริหาร (C-Level ฝ่ายสำนักงาน) เมื่อใบลา (ลาป่วย/ลากิจ/ลาพักร้อน)
 * ผ่านการอนุมัติขั้นสุดท้ายจาก HR เรียบร้อยแล้ว
 */
export async function sendLeaveApprovedOfficeCLevelEmail(
  leave: LeaveRequest,
  recipients: SafeUser[],
  finalApprover?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const dateRange = formatDateRangeThai(leave.startDate, leave.endDate);
  const durationLabel = formatDurationLabel(leave);
  const daysStr = formatDaysWithHours(leave.totalDays);

  const step1ApproverName =
    leave.managerApproval?.approvedByName ||
    leave.cLevelApproval?.approvedByName;

  const subject = `[วันนี้ลา by DBC] แจ้งเพื่อทราบ: อนุมัติใบ${typeLabel}ของ${leave.userName} (#${leave.id})`;

  const approvalSummaryParts: string[] = [];
  if (step1ApproverName) {
    approvalSummaryParts.push(`ขั้นที่ 1 โดย ${step1ApproverName}`);
  }
  if (finalApprover?.name) {
    approvalSummaryParts.push(`ขั้นสุดท้าย (HR) โดย ${finalApprover.name}`);
  }
  const approvalSummaryHtml =
    approvalSummaryParts.length > 0
      ? `<div style="margin:0 0 14px;padding:10px 14px;border-radius:10px;background-color:#eff6ff;border:1px solid #bfdbfe;font-size:13px;color:#1e40af;">
          <strong>สายการอนุมัติ:</strong> ${escapeHtml(approvalSummaryParts.join(' → '))}
        </div>`
      : '';

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียน ผู้บริหาร (C-Level ฝ่ายสำนักงาน),<br/>
      แจ้งเพื่อทราบ ใบคำขอ<strong>${escapeHtml(typeLabel)}</strong>ของคุณ <strong>${escapeHtml(leave.userName)}</strong> (ฝ่าย ${escapeHtml(leave.department || '-')}) ได้รับการ<strong>อนุมัติครบทุกขั้นตอนเรียบร้อยแล้ว</strong>
    </p>
    ${approvalSummaryHtml}
    ${buildLeaveDetailsTableHtml(leave)}
  `;

  const text = [
    `[วันนี้ลา by DBC] แจ้งเพื่อทราบ: อนุมัติใบ${typeLabel}เรียบร้อยแล้ว`,
    'เรียน ผู้บริหาร (C-Level ฝ่ายสำนักงาน)',
    `เลขที่ใบลา: #${leave.id}`,
    `พนักงาน: ${leave.userName} (${leave.userId})`,
    `ฝ่าย/แผนก: ${leave.department || '-'}`,
    `ประเภท: ${typeLabel} (${durationLabel})`,
    `ช่วงวันที่: ${dateRange} (รวม ${daysStr})`,
    `เหตุผล: ${leave.reason || '-'}`,
    approvalSummaryParts.length > 0
      ? `สายการอนุมัติ: ${approvalSummaryParts.join(' -> ')}`
      : '',
    '',
    `ตรวจสอบรายละเอียดในระบบได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: recipients.map((r) => r.email),
    subject,
    text,
    html: wrapEmailHtml(
      `แจ้งเพื่อทราบ: อนุมัติคำขอ${typeLabel}เรียบร้อยแล้ว`,
      'แจ้งเพื่อทราบ (C-Level ฝ่ายสำนักงาน)',
      '#0066FF',
      bodyHtml,
      appUrl,
      'เปิดดูในระบบ วันนี้ลา by DBC'
    ),
  });
}

/**
 * 3. แจ้งเตือนกลับไปยังผู้ยื่นใบลาเมื่อถูกปฏิเสธ
 */
export async function sendLeaveRejectedRequesterEmail(
  leave: LeaveRequest,
  requester: SafeUser,
  rejector?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const rejectReason = leave.rejectedBy?.reason || 'ไม่อนุมัติคำขอลา';

  const subject = `[วันนี้ลา by DBC] ใบคำขอ${typeLabel}ไม่ได้รับการอนุมัติ (#${leave.id})`;

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียนคุณ <strong>${escapeHtml(requester.name)}</strong>,<br/>
      คำขอ<strong>${escapeHtml(typeLabel)}</strong>ของคุณไม่ได้รับการอนุมัติ${
        rejector ? ` โดย ${escapeHtml(rejector.name)}` : ''
      }
    </p>
    <div style="margin:0 0 16px;padding:12px 14px;border-radius:10px;background-color:#fff1f2;border:1px solid #fecdd3;font-size:13px;color:#9f1239;">
      <strong>เหตุผล:</strong> ${escapeHtml(rejectReason)}
    </div>
    ${buildLeaveDetailsTableHtml(leave)}
  `;

  const text = [
    `[วันนี้ลา by DBC] คำขอ${typeLabel}ไม่ได้รับการอนุมัติ`,
    `เลขที่ใบลา: #${leave.id}`,
    rejector ? `ผู้พิจารณา: ${rejector.name}` : '',
    `เหตุผล: ${rejectReason}`,
    '',
    `ตรวจสอบรายละเอียดได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: [requester.email],
    subject,
    text,
    html: wrapEmailHtml(
      `คำขอ${typeLabel}ไม่ได้รับการอนุมัติ`,
      'ไม่อนุมัติ',
      '#e11d48',
      bodyHtml,
      appUrl,
      'เปิดดูในระบบ วันนี้ลา by DBC'
    ),
  });
}

/**
 * 4. แจ้งเตือนผู้อนุมัติสำหรับ "คำขอคืนวันลา" (Leave Return Request)
 */
export async function sendLeaveReturnApproverNotificationEmail(
  leave: LeaveRequest,
  approvers: SafeUser[],
  stepDescription: string,
  previousActor?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const ret = leave.returnRequest;
  if (!ret) return { sent: false, recipients: [] };

  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const returnDaysStr = formatDaysWithHours(ret.returnDays);
  const returnDatesText =
    ret.returnDates && ret.returnDates.length > 0
      ? ret.returnDates.map((d) => formatThaiDate(d, true)).join(', ')
      : formatDateRangeThai(leave.startDate, leave.endDate);

  const subject = `[วันนี้ลา by DBC] คำขอคืนวันลา (+${returnDaysStr}) รออนุมัติ — ${leave.userName}`;

  const prevStepHtml = previousActor
    ? `<p style="margin:0 0 14px;font-size:13px;color:#047857;background-color:#ecfdf5;border:1px solid #a7f3d0;padding:10px 12px;border-radius:8px;">
         ✓ ผ่านการอนุมัติขั้นที่ 1 โดย <strong>${escapeHtml(previousActor.name)}</strong> แล้ว — ขณะนี้ส่งต่อมายังขั้นตอนของคุณ
       </p>`
    : '';

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียน ผู้อนุมัติ,<br/>
      คุณ <strong>${escapeHtml(leave.userName)}</strong> (ฝ่าย ${escapeHtml(leave.department || '-')}) ได้ยื่น<strong>คำขอคืนวันลา</strong>สำหรับใบลาเลขที่ <strong>#${escapeHtml(leave.id)}</strong> (${escapeHtml(typeLabel)})
    </p>
    ${prevStepHtml}
    <div style="margin:0 0 16px;padding:12px 14px;border-radius:10px;background-color:#eff6ff;border:1px solid #bfdbfe;font-size:13px;color:#1e3a8a;">
      <div><strong>จำนวนวันลาที่ขอคืนโควต้า:</strong> +${escapeHtml(returnDaysStr)} (จากเดิม ${escapeHtml(formatDaysWithHours(ret.originalTotalDays))})</div>
      <div style="margin-top:4px;"><strong>วันที่กลับมาทำงาน/ขอคืน:</strong> ${escapeHtml(returnDatesText)}</div>
      <div style="margin-top:4px;"><strong>เหตุผลการขอคืนวันลา:</strong> ${escapeHtml(ret.reason)}</div>
    </div>
    ${buildLeaveDetailsTableHtml(leave)}
  `;

  const text = [
    `[วันนี้ลา by DBC] คำขอคืนวันลา รอพิจารณาอนุมัติ`,
    `สถานะ: ${stepDescription}`,
    previousActor ? `อนุมัติขั้นที่ 1 โดย: ${previousActor.name}` : '',
    `เลขที่ใบลา: #${leave.id}`,
    `พนักงาน: ${leave.userName} (${leave.userId})`,
    `ประเภท: ${typeLabel}`,
    `จำนวนวันที่ขอคืน: +${returnDaysStr} (จากเดิม ${formatDaysWithHours(ret.originalTotalDays)})`,
    `วันที่ขอคืน: ${returnDatesText}`,
    `เหตุผลการขอคืน: ${ret.reason}`,
    '',
    `กดเข้าสู่ระบบเพื่อพิจารณาอนุมัติได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: approvers.map((a) => a.email),
    subject,
    text,
    html: wrapEmailHtml(
      `คำขอคืนวันลา (+${returnDaysStr}) รออนุมัติ`,
      stepDescription,
      '#4f46e5',
      bodyHtml,
      appUrl,
      'เข้าสู่ระบบเพื่อพิจารณาอนุมัติคืนวันลา'
    ),
  });
}

/**
 * 5. แจ้งเตือนกลับไปยังผู้ส่งเมื่อ "คำขอคืนวันลา" ได้รับการอนุมัติครบขั้นตอนแล้ว พร้อมโควต้าคงเหลือล่าสุด
 */
export async function sendLeaveReturnApprovedRequesterEmail(
  leave: LeaveRequest,
  requester: SafeUser,
  quotaOverview: EmployeeQuotaOverview,
  finalApprover?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const ret = leave.returnRequest;
  if (!ret) return { sent: false, recipients: [] };

  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const returnDaysStr = formatDaysWithHours(ret.returnDays);
  const typeQuota = quotaOverview.quotas[leave.leaveType];
  const remainingSummaryLine = typeQuota.isUnlimited
    ? `${typeLabel}: ไม่จำกัดโควต้า (ใช้ไปสุทธิ ${formatDaysWithHours(typeQuota.usedDays)} ในปี ${quotaOverview.year})`
    : `โควต้า${typeLabel}คงเหลือล่าสุด: ${formatDaysWithHours(typeQuota.remainingDays)} จากทั้งหมด ${typeQuota.totalQuota} วัน`;

  const quotaBlock = buildQuotaSummaryHtml(quotaOverview, leave.leaveType);
  const subject = `[วันนี้ลา by DBC] อนุมัติคืนวันลาเรียบร้อยแล้ว (+${returnDaysStr}) (#${leave.id})`;

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียนคุณ <strong>${escapeHtml(requester.name)}</strong>,<br/>
      คำขอคืนวันลาสำหรับใบ<strong>${escapeHtml(typeLabel)} (#${escapeHtml(leave.id)})</strong> ได้รับการอนุมัติสมบูรณ์แล้ว${
        finalApprover ? ` โดย ${escapeHtml(finalApprover.name)}` : ''
      } ระบบได้คืนโควต้าจำนวน <strong>+${escapeHtml(returnDaysStr)}</strong> ให้คุณเรียบร้อยแล้ว
    </p>
    <div style="margin:0 0 16px;padding:12px 14px;border-radius:10px;background-color:#ecfdf5;border:1px solid #a7f3d0;font-size:13px;color:#065f46;font-weight:700;">
      ✅ คืนโควต้า +${escapeHtml(returnDaysStr)} • ${escapeHtml(remainingSummaryLine)}
    </div>
    ${quotaBlock.html}
  `;

  const text = [
    `[วันนี้ลา by DBC] คำขอคืนวันลาของคุณได้รับการอนุมัติแล้ว (+${returnDaysStr})`,
    `เลขที่ใบลา: #${leave.id} (${typeLabel})`,
    finalApprover ? `ผู้อนุมัติขั้นสุดท้าย: ${finalApprover.name}` : '',
    `คืนโควต้าจำนวน: +${returnDaysStr}`,
    remainingSummaryLine,
    ...quotaBlock.textLines,
    '',
    `ตรวจสอบประวัติและโควต้าได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: [requester.email],
    subject,
    text,
    html: wrapEmailHtml(
      `อนุมัติคืนวันลาเรียบร้อยแล้ว (+${returnDaysStr})`,
      'คืนโควต้าวันลาแล้ว',
      '#059669',
      bodyHtml,
      appUrl,
      'เปิดดูโควต้าในระบบ วันนี้ลา by DBC'
    ),
  });
}

/**
 * 6. แจ้งเตือนกลับไปยังผู้ส่งเมื่อ "คำขอคืนวันลา" ไม่ได้รับการอนุมัติ
 */
export async function sendLeaveReturnRejectedRequesterEmail(
  leave: LeaveRequest,
  requester: SafeUser,
  rejector?: Pick<SafeUser, 'name'>
): Promise<EmailSendResult> {
  const ret = leave.returnRequest;
  if (!ret) return { sent: false, recipients: [] };

  const cfg = getEffectiveEmailConfig();
  const appUrl = cfg.appBaseUrl;
  const typeLabel = LEAVE_TYPE_META[leave.leaveType]?.label || leave.leaveType;
  const returnDaysStr = formatDaysWithHours(ret.returnDays);
  const rejectReason = ret.rejectedBy?.reason || 'ไม่อนุมัติคำขอคืนวันลา';

  const subject = `[วันนี้ลา by DBC] คำขอคืนวันลาไม่ได้รับการอนุมัติ (#${leave.id})`;

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      เรียนคุณ <strong>${escapeHtml(requester.name)}</strong>,<br/>
      คำขอคืนวันลา (+${escapeHtml(returnDaysStr)}) สำหรับใบ<strong>${escapeHtml(typeLabel)} (#${escapeHtml(leave.id)})</strong> ไม่ได้รับการอนุมัติ${
        rejector ? ` โดย ${escapeHtml(rejector.name)}` : ''
      }
    </p>
    <div style="margin:0 0 16px;padding:12px 14px;border-radius:10px;background-color:#fff1f2;border:1px solid #fecdd3;font-size:13px;color:#9f1239;">
      <strong>เหตุผล:</strong> ${escapeHtml(rejectReason)}
    </div>
  `;

  const text = [
    `[วันนี้ลา by DBC] คำขอคืนวันลาไม่ได้รับการอนุมัติ`,
    `เลขที่ใบลา: #${leave.id} (${typeLabel})`,
    `จำนวนวันที่ขอคืน: +${returnDaysStr}`,
    rejector ? `ผู้พิจารณา: ${rejector.name}` : '',
    `เหตุผล: ${rejectReason}`,
    '',
    `ตรวจสอบรายละเอียดได้ที่: ${appUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({
    to: [requester.email],
    subject,
    text,
    html: wrapEmailHtml(
      'คำขอคืนวันลาไม่ได้รับการอนุมัติ',
      'ไม่อนุมัติคืนวันลา',
      '#e11d48',
      bodyHtml,
      appUrl,
      'เปิดดูในระบบ วันนี้ลา by DBC'
    ),
  });
}
