import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { PATCH as leavesPatch, POST as leavesPost } from '@/app/api/leaves/route';
import { GET as systemGet, POST as systemPost } from '@/app/api/system/route';
import ApprovalAndHistoryView from '@/components/ApprovalAndHistoryView';
import AttendanceAndOfficeView from '@/components/AttendanceAndOfficeView';
import LeaveCalendar from '@/components/LeaveCalendar';
import LeavePolicyModal from '@/components/LeavePolicyModal';
import LeaveRequestModal from '@/components/LeaveRequestModal';
import {
  escapeHtml,
  OutgoingEmailPayload,
  setEmailTransportForTest,
} from '../email';
import {
  createLeaveRequest,
  getSystemDataForUser,
  processLeaveAction,
  processLeaveReturnAction,
  recordCheckIn,
  requestLeaveReturn,
  resetDemoData,
  upsertEmployee,
} from '../hr-service';
import {
  calculateLeaveDays,
  calculateUserQuotaSummary,
  findOverlappingLeave,
  formatDaysWithHours,
  formatDurationLabel,
  getBangkokNow,
  getEffectiveWorkingDatesForLeave,
  getLeaveDaysByMonthInYear,
  getLeaveDaysInYear,
  isLeaveActiveOnDate,
  REQUESTABLE_LEAVE_TYPES,
  STANDARD_LEAVE_QUOTAS,
} from '../leave-utils';
import { INITIAL_USERS } from '../mock-data';
import { createSessionToken, SESSION_COOKIE_NAME } from '../session';
import {
  appSheetRowToLeave,
  ATTENDANCE_SHEET_HEADERS,
  getDatabaseState,
  getEffectiveEmailConfig,
  GoogleSheetsClientLike,
  HOLIDAY_SHEET_HEADERS,
  LEAVE_SHEET_HEADERS,
  leaveToAppSheetRow,
  leaveToRow,
  rowToLeave,
  saveRuntimeAppConfig,
  setGoogleSheetsClientFactoryForTest,
  USER_SHEET_HEADERS,
  userToRow,
} from '../storage';
import { LeaveRequest, SafeUser } from '../types';

function cookieFor(user: { id: string; email: string }): string {
  return `${SESSION_COOKIE_NAME}=${createSessionToken(user)}`;
}

describe('Meeting Requirements Suite: Check-in Privacy, Dual WFH, Hourly Personal Leave, Leave Return & Email/Chat Flow', () => {
  const sentEmails: OutgoingEmailPayload[] = [];
  const CHAT_1_URL =
    'https://chat.googleapis.com/v1/spaces/CHAT1/messages?key=k1&token=t1';
  const CHAT_2_URL =
    'https://chat.googleapis.com/v1/spaces/CHAT2/messages?key=k2&token=t2';

  const hrUser: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP001')!;
  const itManager: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP002')!;
  const itEmployee: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP003')!;
  const salesManager: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP005')!;
  const probationUser: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP007')!;
  const hr2User: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP008')!;
  const cLevelUser: SafeUser = INITIAL_USERS.find((u) => u.id === 'EMP009')!;
  const adminUser: SafeUser = {
    id: 'EMP011',
    name: 'รุจน์ วัชรประดิษฐ์',
    englishName: 'Rut Watcharapadit',
    email: 'rut.wa@digitalbusinessconsult.asia',
    role: 'admin',
    department: 'Management (Admin)',
    position: 'System Administrator',
    startDate: '2023-01-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  beforeEach(async () => {
    sentEmails.length = 0;
    setEmailTransportForTest(async (payload) => {
      sentEmails.push(payload);
      return { ok: true };
    });
    saveRuntimeAppConfig({
      googleChatWebhookUrl: '',
      googleChatWebhookUrl2: '',
      smtpHost: '',
      smtpUser: '',
      smtpPass: '',
      appBaseUrl: '',
    });
    await resetDemoData();
  });

  afterEach(() => {
    setEmailTransportForTest(null);
    saveRuntimeAppConfig({
      googleChatWebhookUrl: '',
      googleChatWebhookUrl2: '',
      smtpHost: '',
      smtpUser: '',
      smtpPass: '',
      appBaseUrl: '',
    });
  });

  describe('1. Check-in Page Visibility: Daily Status & On-Leave/Not-Checked-In Restricted to HR & Admin Only', () => {
    const today = getBangkokNow().dateStr;
    const sampleLeave: LeaveRequest = {
      id: 'LV-TODAY-1',
      userId: itEmployee.id,
      userName: itEmployee.name,
      requesterRole: 'employee',
      department: itEmployee.department,
      leaveType: 'sick',
      durationType: 'full',
      startDate: today,
      endDate: today,
      totalDays: 1,
      reason: 'ป่วย',
      status: 'approved',
      createdAt: `${today}T08:00:00.000Z`,
    };

    it('shows "สถานะพนักงานรายวัน" and "ลางาน & ยังไม่ลงเวลา" ONLY to HR and Admin', () => {
      for (const privileged of [hrUser, adminUser]) {
        const html = renderToStaticMarkup(
          <AttendanceAndOfficeView
            currentUser={privileged}
            users={[hrUser, itManager, itEmployee, salesManager]}
            attendance={[]}
            leaves={[sampleLeave]}
            onCheckIn={async () => ({ success: true })}
            onCheckOut={async () => ({ success: true })}
          />
        );
        expect(html, `${privileged.role} should see daily status`).toContain(
          'สถานะพนักงานรายวัน'
        );
        expect(html, `${privileged.role} should see leaves column`).toContain(
          'ลางาน &amp; ยังไม่ลงเวลา'
        );
        expect(html).toContain('xl:grid-cols-3');
        expect(html).toContain('ลา/รอ');
      }
    });

    it('completely hides "สถานะพนักงานรายวัน" and "ลางาน & ยังไม่ลงเวลา" from Employee, Manager, and C-Level with balanced 2-col layout', () => {
      for (const viewer of [itEmployee, itManager, salesManager, cLevelUser]) {
        const html = renderToStaticMarkup(
          <AttendanceAndOfficeView
            currentUser={viewer}
            users={[hrUser, itManager, itEmployee, salesManager]}
            attendance={[]}
            leaves={[sampleLeave]}
            onCheckIn={async () => ({ success: true })}
            onCheckOut={async () => ({ success: true })}
          />
        );
        expect(html, `${viewer.role} must NOT see daily status`).not.toContain(
          'สถานะพนักงานรายวัน'
        );
        expect(html, `${viewer.role} must NOT see leaves column`).not.toContain(
          'ลางาน &amp; ยังไม่ลงเวลา'
        );
        expect(html).not.toContain('ลา/รอ');
        expect(html).not.toContain('ยังไม่ Check-in');
        expect(html).toContain('xl:grid-cols-2');
        expect(html).toContain('ตารางลงเวลาเข้างาน');
      }
    });
  });

  describe('2. Dual WFH Mode (Leave Request + Emergency Check-in)', () => {
    it('allows formal WFH leave request with evidence attachment, routes Manager -> HR, keeps quota unlimited, and shows on Calendar', async () => {
      expect(REQUESTABLE_LEAVE_TYPES).toContain('wfh');

      const created = await createLeaveRequest('EMP003', {
        leaveType: 'wfh',
        durationType: 'full',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        reason: 'ขออนุญาต WFH ซ่อมแอร์ที่บ้าน (แนบใบนัดช่าง)',
        attachmentUrl: 'https://drive.google.com/file/d/evidence-wfh/view',
        attachmentName: 'ใบนัดช่างแอร์.jpg',
      });
      expect(created.success).toBe(true);
      expect(created.leave?.leaveType).toBe('wfh');
      expect(created.leave?.status).toBe('pending_manager');
      expect(created.leave?.attachmentName).toBe('ใบนัดช่างแอร์.jpg');

      // Manager -> HR approval
      const s1 = await processLeaveAction('EMP002', created.leave!.id, 'approve');
      expect(s1.success).toBe(true);
      const s2 = await processLeaveAction('EMP001', created.leave!.id, 'approve');
      expect(s2.success).toBe(true);
      expect(s2.leave?.status).toBe('approved');

      // Unlimited quota: does NOT affect sick/personal/vacation remaining days
      const sys = await getSystemDataForUser('EMP003', 2026);
      expect(sys.myQuota.quotas.wfh.isUnlimited).toBe(true);
      expect(sys.myQuota.quotas.wfh.usedDays).toBe(1);

      // Calendar includes WFH legend and renders WFH leave
      const calHtml = renderToStaticMarkup(
        <LeaveCalendar
          currentUser={itEmployee}
          leaves={[s2.leave!]}
          holidays={[]}
          onOpenRequestModal={() => {}}
        />
      );
      expect(calHtml).toContain('WFH');

      // LeavePolicyModal documents both WFH modes
      const policyHtml = renderToStaticMarkup(
        <LeavePolicyModal isOpen={true} onClose={() => {}} onlyView={true} />
      );
      expect(policyHtml).toContain('แบบยื่นใบขออนุญาต');
      expect(policyHtml).toContain('แบบกด Check-in ทันที');
    });

    it('still supports emergency WFH Check-in with Google Meet link without 119-day probation lock', async () => {
      const checkInRes = await recordCheckIn('EMP003', {
        date: '2026-12-22',
        checkInTime: '08:55',
        workLocation: 'wfh',
        meetLink: 'https://meet.google.com/car-broken-wfh',
        note: 'รถเสียกระทันหัน ขอ WFH ฉุกเฉิน',
      });
      expect(checkInRes.success).toBe(true);
      expect(checkInRes.record?.workLocation).toBe('wfh');

      // Automatic 119-day probation lock is removed (Admin manages per-employee exceptions)
      const wfhLeave = await createLeaveRequest(probationUser.id, {
        leaveType: 'wfh',
        durationType: 'full',
        startDate: '2026-11-12',
        endDate: '2026-11-12',
        reason: 'ขอ WFH',
      });
      expect(wfhLeave.success).toBe(true);

      const wfhCheckIn = await recordCheckIn(probationUser.id, {
        date: '2026-11-12',
        workLocation: 'wfh',
        meetLink: 'https://meet.google.com/abc-defg-hij',
      });
      expect(wfhCheckIn.success).toBe(true);
    });
  });

  describe('3. Hourly Personal Leave (ลากิจรายชั่วโมง 1–7 ชม.)', () => {
    it('calculates exact fractional days (1–7 hrs = 0.125–0.875 day) and formats labels clearly', () => {
      for (let h = 1; h <= 7; h++) {
        const calc = calculateLeaveDays('2026-12-16', '2026-12-16', 'hourly', [], h);
        expect(calc.isValid).toBe(true);
        expect(calc.totalDays).toBe(h / 8);
      }
      expect(formatDaysWithHours(0.5)).toBe('4 ชั่วโมง');
      expect(formatDaysWithHours(0.125)).toBe('1 ชั่วโมง');
      expect(formatDaysWithHours(2.875)).toBe('2 วัน 7 ชั่วโมง');
      expect(
        formatDurationLabel({
          durationType: 'hourly',
          leaveHours: 1,
          startTime: '09:00',
          endTime: '10:00',
          totalDays: 0.125,
        })
      ).toBe('รายชั่วโมง (1 ชม. • 09:00–10:00)');
    });

    it('validates hourly constraints strictly (personal only, 1–7 int hours, single working day, valid time range, overlap & quota)', async () => {
      // Reject hourly on sick, vacation, wfh
      for (const badType of ['sick', 'vacation', 'wfh'] as const) {
        const res = await createLeaveRequest('EMP003', {
          leaveType: badType,
          durationType: 'hourly',
          startDate: '2026-12-16',
          endDate: '2026-12-16',
          leaveHours: 1,
          reason: 'ทดสอบลารายชั่วโมง',
        });
        expect(res.success).toBe(false);
        expect(res.error).toContain('ลากิจ');
      }

      // Reject 0 hours, 8 hours, fractional 1.5 hours
      for (const badHrs of [0, 8, 1.5, -1]) {
        const res = await createLeaveRequest('EMP003', {
          leaveType: 'personal',
          durationType: 'hourly',
          startDate: '2026-12-16',
          endDate: '2026-12-16',
          leaveHours: badHrs,
          reason: 'ชั่วโมงผิดพลาด',
        });
        expect(res.success).toBe(false);
      }

      // Reject reversed time range (startTime >= endTime)
      const badTime = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-16',
        endDate: '2026-12-16',
        leaveHours: 1,
        startTime: '11:00',
        endTime: '10:00',
        reason: 'เวลาผิด',
      });
      expect(badTime.success).toBe(false);
      expect(badTime.error).toContain('เวลาสิ้นสุด');

      // Valid 1-hour personal leave (09:00 - 10:00 -> 0.125 day) via API POST /api/leaves
      const empCookie = cookieFor({ id: itEmployee.id, email: itEmployee.email });
      const apiRes = await leavesPost(
        new NextRequest('http://localhost:3000/api/leaves', {
          method: 'POST',
          headers: { cookie: empCookie },
          body: JSON.stringify({
            leaveType: 'personal',
            durationType: 'hourly',
            startDate: '2026-12-16',
            endDate: '2026-12-16',
            leaveHours: 1,
            startTime: '09:00',
            endTime: '10:00',
            reason: 'ขอเข้าสาย 1 ชั่วโมง ติดธุระธนาคาร',
          }),
        })
      );
      expect(apiRes.status).toBe(200);
      const created = (await apiRes.json()).leave as LeaveRequest;
      expect(created.totalDays).toBe(0.125);
      expect(created.leaveHours).toBe(1);
      expect(created.startTime).toBe('09:00');
      expect(created.endTime).toBe('10:00');

      // Overlapping time slot (09:30 - 10:30) is rejected
      const overlapRes = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-16',
        endDate: '2026-12-16',
        leaveHours: 1,
        startTime: '09:30',
        endTime: '10:30',
        reason: 'เวลาซ้อน',
      });
      expect(overlapRes.success).toBe(false);

      // Non-overlapping afternoon hourly slot (15:00 - 17:00 = 2 hrs = 0.25 day) succeeds
      const nonOverlapRes = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-16',
        endDate: '2026-12-16',
        leaveHours: 2,
        startTime: '15:00',
        endTime: '17:00',
        reason: 'ขอออกก่อน 2 ชั่วโมง',
      });
      expect(nonOverlapRes.success).toBe(true);
      expect(nonOverlapRes.leave?.totalDays).toBe(0.25);

      // Approve first 1-hour leave -> quota personal usedDays = 0.125, remainingDays = 2.875
      await processLeaveAction('EMP002', created.id, 'approve');
      await processLeaveAction('EMP001', created.id, 'approve');
      const sysAfter = await getSystemDataForUser('EMP003', 2026);
      expect(sysAfter.myQuota.quotas.personal.usedDays).toBe(0.125);
      expect(sysAfter.myQuota.quotas.personal.remainingDays).toBe(2.875);

      // Google Sheets & AppSheet round-trip (plus backward compatibility with legacy 22-col row)
      const roundTripped = rowToLeave(leaveToRow(created).map(String));
      expect(roundTripped.leaveHours).toBe(1);
      expect(roundTripped.startTime).toBe('09:00');
      expect(roundTripped.endTime).toBe('10:00');
      const appSheetRT = appSheetRowToLeave(leaveToAppSheetRow(created));
      expect(appSheetRT.leaveHours).toBe(1);

      const legacy22Row = leaveToRow(created).slice(0, 22).map(String);
      const parsedLegacy = rowToLeave(legacy22Row);
      expect(parsedLegacy.id).toBe(created.id);
      expect(parsedLegacy.leaveHours).toBeUndefined();
      expect(parsedLegacy.returnRequest).toBeUndefined();
    });
  });

  describe('4. Leave Return / Quota Refund Request (ขอคืนวันลา)', () => {
    it('refunds +1 quota cleanly when employee books 2 days (-2) and returns day 2 via full approval flow', async () => {
      // Book 2 days vacation (2026-12-21 to 2026-12-22)
      const created = await createLeaveRequest('EMP003', {
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-12-21',
        endDate: '2026-12-22',
        reason: 'ไปทำธุระต่างจังหวัด 2 วัน',
      });
      expect(created.success).toBe(true);
      expect(created.leave?.totalDays).toBe(2);

      // Approve leave -> quota used increases by 2
      await processLeaveAction('EMP002', created.leave!.id, 'approve');
      await processLeaveAction('EMP001', created.leave!.id, 'approve');
      const beforeReturn = await getSystemDataForUser('EMP003', 2026);
      const usedBefore = beforeReturn.myQuota.quotas.vacation.usedDays;
      const remBefore = beforeReturn.myQuota.quotas.vacation.remainingDays;

      // Employee finishes early & returns day 2 (2026-12-22) via API PATCH
      const empCookie = cookieFor({ id: itEmployee.id, email: itEmployee.email });
      const reqRetRes = await leavesPatch(
        new NextRequest('http://localhost:3000/api/leaves', {
          method: 'PATCH',
          headers: { cookie: empCookie },
          body: JSON.stringify({
            leaveId: created.leave!.id,
            action: 'request_return',
            returnDates: ['2026-12-22'],
            returnDays: 1,
            reason: 'ธุระเสร็จก่อนกำหนด วันที่ 2 กลับมาทำงานปกติ',
          }),
        })
      );
      expect(reqRetRes.status).toBe(200);
      const afterReqLeave = (await reqRetRes.json()).leave as LeaveRequest;
      expect(afterReqLeave.returnRequest?.status).toBe('pending_manager');
      expect(afterReqLeave.returnRequest?.returnDays).toBe(1);

      // Quota MUST NOT change while return request is still pending
      const whilePending = await getSystemDataForUser('EMP003', 2026);
      expect(whilePending.myQuota.quotas.vacation.usedDays).toBe(usedBefore);

      // Sales Manager (wrong department) CANNOT approve IT employee's return request!
      const wrongMgr = await processLeaveReturnAction(
        salesManager.id,
        created.leave!.id,
        'approve_return'
      );
      expect(wrongMgr.success).toBe(false);

      // IT Manager approves Step 1 -> pending_hr
      const retStep1 = await processLeaveReturnAction(
        itManager.id,
        created.leave!.id,
        'approve_return',
        'รับทราบ กลับมาทำงานแล้ว'
      );
      expect(retStep1.success).toBe(true);
      expect(retStep1.leave?.returnRequest?.status).toBe('pending_hr');

      // HR approves Step 2 -> quota +1 refunded, endDate adjusted to 2026-12-21
      const hrCookie = cookieFor({ id: hrUser.id, email: hrUser.email });
      const retStep2Res = await leavesPatch(
        new NextRequest('http://localhost:3000/api/leaves', {
          method: 'PATCH',
          headers: { cookie: hrCookie },
          body: JSON.stringify({
            leaveId: created.leave!.id,
            action: 'approve_return',
            comment: 'คืนโควต้า 1 วันเรียบร้อย',
          }),
        })
      );
      expect(retStep2Res.status).toBe(200);
      const finalLeave = (await retStep2Res.json()).leave as LeaveRequest;
      expect(finalLeave.returnRequest?.status).toBe('approved');
      expect(finalLeave.totalDays).toBe(1);
      expect(finalLeave.startDate).toBe('2026-12-21');
      expect(finalLeave.endDate).toBe('2026-12-21');

      // Quota is now usedBefore - 1 and remBefore + 1!
      const afterReturn = await getSystemDataForUser('EMP003', 2026);
      expect(afterReturn.myQuota.quotas.vacation.usedDays).toBe(usedBefore - 1);
      expect(afterReturn.myQuota.quotas.vacation.remainingDays).toBe(remBefore + 1);

      // Google Sheets round-trip preserves returnRequest JSON in column Z
      const rt = rowToLeave(leaveToRow(finalLeave).map(String));
      expect(rt.returnRequest?.status).toBe('approved');
      expect(rt.returnRequest?.returnDays).toBe(1);
      expect(rt.returnRequest?.returnDates).toEqual(['2026-12-22']);
    });

    it('enforces return guards: non-owner blocked, pending leave blocked, HR1 self-approval blocked, and full return cancels leave', async () => {
      // HR1 books 1 day personal leave -> C-Level -> HR2 approves
      const hrLeave = await createLeaveRequest(hrUser.id, {
        leaveType: 'personal',
        durationType: 'full',
        startDate: '2026-12-23',
        endDate: '2026-12-23',
        reason: 'HR1 ลากิจ',
      });
      // Cannot return while still pending
      const tooEarly = await requestLeaveReturn(hrUser.id, hrLeave.leave!.id, {
        returnDays: 1,
        reason: 'ยังไม่อนุมัติ',
      });
      expect(tooEarly.success).toBe(false);

      await processLeaveAction(cLevelUser.id, hrLeave.leave!.id, 'approve');
      await processLeaveAction(hr2User.id, hrLeave.leave!.id, 'approve');

      // Non-owner cannot submit return request
      const nonOwner = await requestLeaveReturn(itEmployee.id, hrLeave.leave!.id, {
        returnDays: 1,
        reason: 'แอบขอคืนให้คนอื่น',
      });
      expect(nonOwner.success).toBe(false);

      // HR1 requests full return (1 day) -> C-Level Step 1 -> HR1 self-approval MUST BE BLOCKED -> HR2 approves
      const retReq = await requestLeaveReturn(hrUser.id, hrLeave.leave!.id, {
        returnDays: 1,
        reason: 'เลื่อนธุระ มาทำงานเต็มวัน',
      });
      expect(retReq.success).toBe(true);
      expect(retReq.leave?.returnRequest?.status).toBe('pending_c_level');

      await processLeaveReturnAction(cLevelUser.id, hrLeave.leave!.id, 'approve_return');

      const selfApprove = await processLeaveReturnAction(
        hrUser.id,
        hrLeave.leave!.id,
        'approve_return'
      );
      expect(selfApprove.success).toBe(false);

      const hr2Approve = await processLeaveReturnAction(
        hr2User.id,
        hrLeave.leave!.id,
        'approve_return'
      );
      expect(hr2Approve.success).toBe(true);
      expect(hr2Approve.leave?.totalDays).toBe(0);
      expect(hr2Approve.leave?.status).toBe('cancelled');

      // ApprovalAndHistoryView renders "ขอคืนวันลา" button for owner's approved leave
      const sampleApproved: LeaveRequest = {
        id: 'LV-UI-RET-1',
        userId: itEmployee.id,
        userName: itEmployee.name,
        requesterRole: 'employee',
        department: itEmployee.department,
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-12-21',
        endDate: '2026-12-22',
        totalDays: 2,
        reason: 'ลาพักร้อน',
        status: 'approved',
        createdAt: '2026-12-01T08:00:00.000Z',
      };
      const uiHtml = renderToStaticMarkup(
        <ApprovalAndHistoryView
          currentUser={itEmployee}
          leaves={[sampleApproved]}
          onProcessLeaveAction={async () => ({ success: true })}
          onRequestLeaveReturn={async () => ({ success: true })}
          onProcessLeaveReturnAction={async () => ({ success: true })}
        />
      );
      expect(uiHtml).toContain('ขอคืนวันลา');
    });
  });

  describe('5. Email Notification Flow & Google Chat 1 Final-Approval-Only', () => {
    it('emails each approver with https://hr.dbcgroup.asia/, emails requester with remaining quota on final approval, and sends Chat 1 ONLY on final approval', async () => {
      saveRuntimeAppConfig({
        googleChatWebhookUrl: CHAT_1_URL,
        googleChatWebhookUrl2: CHAT_2_URL,
      });

      const originalFetch = global.fetch;
      const chatCalls: Array<{ url: string; text: string }> = [];
      global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('chat.googleapis.com')) {
          const body = JSON.parse(String(init?.body || '{}'));
          chatCalls.push({ url, text: body.text || '' });
          return new Response(JSON.stringify({ name: 'messages/ok' }), {
            status: 200,
          });
        }
        return originalFetch(input, init);
      }) as typeof fetch;

      try {
        // Step 0: Employee creates 1-hour personal leave
        const created = await createLeaveRequest('EMP003', {
          leaveType: 'personal',
          durationType: 'hourly',
          startDate: '2026-12-24',
          endDate: '2026-12-24',
          leaveHours: 1,
          startTime: '09:00',
          endTime: '10:00',
          reason: 'ขอเข้าสาย 1 ชม. <script>alert(1)</script>',
        });
        expect(created.success).toBe(true);

        // Chat MUST be silent on creation; Email MUST go to IT Manager with https://hr.dbcgroup.asia/
        expect(chatCalls).toHaveLength(0);
        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toEqual([itManager.email.toLowerCase()]);
        expect(sentEmails[0].html).toContain('https://hr.dbcgroup.asia/');
        expect(sentEmails[0].text).toContain('https://hr.dbcgroup.asia/');
        // XSS escaped in HTML email!
        expect(sentEmails[0].html).not.toContain('<script>alert(1)</script>');
        expect(sentEmails[0].html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

        // Step 1: IT Manager approves -> Email goes to HR1 & HR2 with link; Chat STILL silent!
        sentEmails.length = 0;
        const step1 = await processLeaveAction('EMP002', created.leave!.id, 'approve');
        expect(step1.success).toBe(true);
        expect(chatCalls).toHaveLength(0);
        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toContain(hrUser.email.toLowerCase());
        expect(sentEmails[0].to).toContain(hr2User.email.toLowerCase());
        expect(sentEmails[0].html).toContain('https://hr.dbcgroup.asia/');

        // Step 2 (Final): HR1 approves -> Chat 1 ONLY notified + Email back to requester with remaining quota!
        sentEmails.length = 0;
        const step2 = await processLeaveAction('EMP001', created.leave!.id, 'approve');
        expect(step2.success).toBe(true);

        expect(chatCalls).toHaveLength(1);
        expect(chatCalls[0].url).toBe(CHAT_1_URL);
        expect(chatCalls.filter((c) => c.url === CHAT_2_URL)).toHaveLength(0);

        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toEqual([itEmployee.email.toLowerCase()]);
        expect(sentEmails[0].text).toContain('ได้รับการอนุมัติเรียบร้อยแล้ว');
        expect(sentEmails[0].text).toContain('2 วัน 7 ชั่วโมง');
        expect(sentEmails[0].html).toContain('2 วัน 7 ชั่วโมง');
        expect(sentEmails[0].html).toContain('https://hr.dbcgroup.asia/');

        // Leave Return Flow Emails + Chat 1 on final return approval
        sentEmails.length = 0;
        chatCalls.length = 0;
        await requestLeaveReturn('EMP003', created.leave!.id, {
          returnHours: 1,
          reason: 'ไม่ต้องเข้าสายแล้ว มาทัน 09:00',
        });
        expect(chatCalls).toHaveLength(0);
        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toEqual([itManager.email.toLowerCase()]);
        expect(sentEmails[0].html).toContain('https://hr.dbcgroup.asia/');

        sentEmails.length = 0;
        await processLeaveReturnAction('EMP002', created.leave!.id, 'approve_return');
        expect(chatCalls).toHaveLength(0);
        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toContain(hrUser.email.toLowerCase());

        sentEmails.length = 0;
        await processLeaveReturnAction('EMP001', created.leave!.id, 'approve_return');
        expect(chatCalls).toHaveLength(1);
        expect(chatCalls[0].url).toBe(CHAT_1_URL);
        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toEqual([itEmployee.email.toLowerCase()]);
        expect(sentEmails[0].text).toContain('3 วัน'); // Full personal quota restored!
      } finally {
        global.fetch = originalFetch;
      }
    });

    it('never leaks SMTP secrets from GET /api/system?action=config and exposes emailConfigured only to Admin', async () => {
      saveRuntimeAppConfig({
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpUser: 'noreply@dbcgroup.asia',
        smtpPass: 'SUPER_SECRET_APP_PASSWORD',
      });

      const unauthRes = await systemGet(
        new NextRequest('http://localhost:3000/api/system?action=config')
      );
      const unauthJson = await unauthRes.json();
      expect(JSON.stringify(unauthJson)).not.toContain('SUPER_SECRET_APP_PASSWORD');
      expect(JSON.stringify(unauthJson)).not.toContain('noreply@dbcgroup.asia');
      expect(unauthJson.emailConfigured).toBeUndefined();

      const adminCreated = (
        await upsertEmployee('EMP001', {
          name: 'Super Admin',
          email: 'rut.wa@digitalbusinessconsult.asia',
          role: 'admin',
          department: 'Executive (C-Level)',
        })
      ).user!;
      const adminRes = await systemGet(
        new NextRequest('http://localhost:3000/api/system?action=config', {
          headers: {
            cookie: cookieFor({ id: adminCreated.id, email: adminCreated.email }),
          },
        })
      );
      const adminJson = await adminRes.json();
      expect(adminJson.emailConfigured).toBe(true);
      expect(JSON.stringify(adminJson)).not.toContain('SUPER_SECRET_APP_PASSWORD');
      expect(escapeHtml('<img src=x onerror=1>')).toBe(
        '&lt;img src=x onerror=1&gt;'
      );
    });
  });

  describe('6. Edge-Case Hardening: Partial Hourly/Half-Day/Middle-Day Returns, Time Consistency, Config Security & Sheets Header Migration', () => {
    it('preserves active date on partial hourly return (4h -> return 2h), updates endTime, keeps Calendar & overlap intact', async () => {
      const created = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        leaveHours: 4,
        startTime: '09:00',
        endTime: '13:00',
        reason: 'ลากิจ 4 ชั่วโมง',
      });
      expect(created.success).toBe(true);
      await processLeaveAction('EMP002', created.leave!.id, 'approve');
      await processLeaveAction('EMP001', created.leave!.id, 'approve');

      // Return 2 out of 4 hours
      const retReq = await requestLeaveReturn('EMP003', created.leave!.id, {
        returnHours: 2,
        reason: 'เสร็จธุระเร็ว กลับมาทำงาน 11:00',
      });
      expect(retReq.success).toBe(true);
      expect(retReq.leave?.returnRequest?.returnDates).toBeUndefined();

      await processLeaveReturnAction('EMP002', created.leave!.id, 'approve_return');
      const finalRet = await processLeaveReturnAction(
        'EMP001',
        created.leave!.id,
        'approve_return'
      );
      expect(finalRet.success).toBe(true);
      const updated = finalRet.leave!;
      expect(updated.status).toBe('approved');
      expect(updated.totalDays).toBe(0.25);
      expect(updated.leaveHours).toBe(2);
      expect(updated.startTime).toBe('09:00');
      expect(updated.endTime).toBe('11:00');

      // Active date MUST remain present for Calendar & overlap detection
      expect(getEffectiveWorkingDatesForLeave(updated, [])).toEqual(['2026-12-21']);
      expect(isLeaveActiveOnDate(updated, '2026-12-21')).toBe(true);

      // Overlapping full-day or 09:30-10:30 hourly leave MUST be blocked
      const fullBlock = await createLeaveRequest('EMP003', {
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        reason: 'ลาซ้อนเต็มวัน',
      });
      expect(fullBlock.success).toBe(false);

      const overlapHourly = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        leaveHours: 1,
        startTime: '09:30',
        endTime: '10:30',
        reason: 'ซ้อนกับช่วง 09:00-11:00',
      });
      expect(overlapHourly.success).toBe(false);

      // Non-overlapping afternoon hourly leave (14:00-16:00) MUST succeed
      const nonOverlapHourly = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        leaveHours: 2,
        startTime: '14:00',
        endTime: '16:00',
        reason: 'ลากิจบ่าย 2 ชม.',
      });
      expect(nonOverlapHourly.success).toBe(true);
    });

    it('handles half-day (0.5) return on full-day leave, cross-month/cross-year return math, and middle-day return accurately', async () => {
      // 1. Single full-day leave -> return 0.5 day
      const oneDay = await createLeaveRequest('EMP003', {
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-12-22',
        endDate: '2026-12-22',
        reason: 'ลาพักร้อน 1 วัน',
      });
      expect(oneDay.success).toBe(true);
      await processLeaveAction('EMP002', oneDay.leave!.id, 'approve');
      await processLeaveAction('EMP001', oneDay.leave!.id, 'approve');

      await requestLeaveReturn('EMP003', oneDay.leave!.id, {
        returnDays: 0.5,
        reason: 'กลับมาทำงานครึ่งบ่าย',
      });
      await processLeaveReturnAction('EMP002', oneDay.leave!.id, 'approve_return');
      const halfRet = await processLeaveReturnAction(
        'EMP001',
        oneDay.leave!.id,
        'approve_return'
      );
      expect(halfRet.success).toBe(true);
      expect(halfRet.leave?.totalDays).toBe(0.5);
      expect(formatDurationLabel(halfRet.leave!)).toBe('4 ชั่วโมง');

      // Now booking 0.5 day (half_afternoon) on 2026-12-22 is allowed, while 5 hrs (0.625) is blocked!
      expect(
        findOverlappingLeave('EMP003', '2026-12-22', '2026-12-22', 'half_afternoon', [
          halfRet.leave!,
        ])
      ).toBeNull();
      expect(
        findOverlappingLeave(
          'EMP003',
          '2026-12-22',
          '2026-12-22',
          'hourly',
          [halfRet.leave!],
          undefined,
          [],
          { leaveHours: 5, startTime: '13:00', endTime: '18:00' }
        )
      ).not.toBeNull();

      // 2. Cross-month 2-day leave (2026-08-31 to 2026-09-01) with 0.5 day returned -> Aug: 1, Sep: 0.5
      const crossMonthLeave: LeaveRequest = {
        id: 'LV-CM-1',
        userId: 'EMP003',
        userName: itEmployee.name,
        requesterRole: 'employee',
        department: itEmployee.department,
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-08-31',
        endDate: '2026-09-01',
        totalDays: 1.5,
        reason: 'ลาข้ามเดือน',
        status: 'approved',
        createdAt: '2026-08-01T08:00:00.000Z',
      };
      const byMonth = getLeaveDaysByMonthInYear(crossMonthLeave, 2026, []);
      expect(byMonth[7]).toBe(1);   // August
      expect(byMonth[8]).toBe(0.5); // September

      // 3. Cross-year leave (2026-12-30 to 2027-01-04) returning 2027-01-04 -> email reports 2027 quota
      const crossYear = await createLeaveRequest('EMP003', {
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-12-30',
        endDate: '2027-01-04',
        reason: 'ลาข้ามปี',
      });
      expect(crossYear.success).toBe(true);
      await processLeaveAction('EMP002', crossYear.leave!.id, 'approve');
      await processLeaveAction('EMP001', crossYear.leave!.id, 'approve');
      expect(getLeaveDaysInYear(crossYear.leave!, 2026, [{ id: 'H', date: '2026-12-31', name: 'NYE' }])).toBe(1);

      sentEmails.length = 0;
      await requestLeaveReturn('EMP003', crossYear.leave!.id, {
        returnDates: ['2027-01-04'],
        reason: 'กลับมาทำงานวันที่ 4 ม.ค. 2027',
      });
      await processLeaveReturnAction('EMP002', crossYear.leave!.id, 'approve_return');
      sentEmails.length = 0;
      const cyRet = await processLeaveReturnAction(
        'EMP001',
        crossYear.leave!.id,
        'approve_return'
      );
      expect(cyRet.success).toBe(true);
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].text).toContain('ประจำปี 2027');

      // 4. Middle-day return on 3-day leave (Mon-Wed, return Tue) -> Tue is free in overlap & AttendanceAndOfficeView
      const threeDay = await createLeaveRequest('EMP003', {
        leaveType: 'sick',
        durationType: 'full',
        startDate: '2026-12-14',
        endDate: '2026-12-16',
        reason: 'ลาป่วย 3 วัน',
      });
      expect(threeDay.success).toBe(true);
      await processLeaveAction('EMP002', threeDay.leave!.id, 'approve');
      await processLeaveAction('EMP001', threeDay.leave!.id, 'approve');
      await requestLeaveReturn('EMP003', threeDay.leave!.id, {
        returnDates: ['2026-12-15'],
        reason: 'วันอังคารอาการดีขึ้นจึงมาทำงาน',
      });
      await processLeaveReturnAction('EMP002', threeDay.leave!.id, 'approve_return');
      const midRet = await processLeaveReturnAction(
        'EMP001',
        threeDay.leave!.id,
        'approve_return'
      );
      expect(midRet.success).toBe(true);
      expect(midRet.leave?.totalDays).toBe(2);
      expect(midRet.leave?.startDate).toBe('2026-12-14');
      expect(midRet.leave?.endDate).toBe('2026-12-16');
      expect(isLeaveActiveOnDate(midRet.leave!, '2026-12-15')).toBe(false);
      expect(isLeaveActiveOnDate(midRet.leave!, '2026-12-14')).toBe(true);
      expect(isLeaveActiveOnDate(midRet.leave!, '2026-12-16')).toBe(true);
      expect(
        findOverlappingLeave('EMP003', '2026-12-15', '2026-12-15', 'full', [
          midRet.leave!,
        ])
      ).toBeNull();
    });

    it('enforces hourly startTime/endTime duration consistency (rejects 1hr with 09:00-17:00, allows lunch-spanning 5hr 09:00-15:00)', async () => {
      const mismatch = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-23',
        endDate: '2026-12-23',
        leaveHours: 1,
        startTime: '09:00',
        endTime: '17:00',
        reason: 'เวลาไม่ตรงจำนวนชั่วโมง',
      });
      expect(mismatch.success).toBe(false);
      expect(mismatch.error).toContain('ไม่ตรงกับจำนวนชั่วโมง');

      const withLunch = await createLeaveRequest('EMP003', {
        leaveType: 'personal',
        durationType: 'hourly',
        startDate: '2026-12-23',
        endDate: '2026-12-23',
        leaveHours: 5,
        startTime: '09:00',
        endTime: '15:00',
        reason: 'ลากิจ 5 ชม. คร่อมพักเที่ยง 12:00-13:00',
      });
      expect(withLunch.success).toBe(true);
      expect(withLunch.leave?.totalDays).toBe(0.625);
    });

    it('handles empty SMTP_SECURE with port 465, validates APP_BASE_URL, and labels WFH image attachments properly', async () => {
      const prevPort = process.env.SMTP_PORT;
      const prevSecure = process.env.SMTP_SECURE;
      const prevBaseUrl = process.env.APP_BASE_URL;
      try {
        process.env.SMTP_PORT = '465';
        process.env.SMTP_SECURE = '';
        process.env.APP_BASE_URL = 'javascript:alert(1)';
        const cfg = getEffectiveEmailConfig();
        expect(cfg.port).toBe(465);
        expect(cfg.secure).toBe(true);
        expect(cfg.appBaseUrl).toBe('https://hr.dbcgroup.asia/');
      } finally {
        if (prevPort === undefined) delete process.env.SMTP_PORT;
        else process.env.SMTP_PORT = prevPort;
        if (prevSecure === undefined) delete process.env.SMTP_SECURE;
        else process.env.SMTP_SECURE = prevSecure;
        if (prevBaseUrl === undefined) delete process.env.APP_BASE_URL;
        else process.env.APP_BASE_URL = prevBaseUrl;
      }

      // POST /api/system save_config rejects unsafe appBaseUrl
      const adminCreated = (
        await upsertEmployee('EMP001', {
          name: 'Super Admin',
          email: 'rut.wa@digitalbusinessconsult.asia',
          role: 'admin',
          department: 'Executive (C-Level)',
        })
      ).user!;
      const badBaseRes = await systemPost(
        new NextRequest('http://localhost:3000/api/system', {
          method: 'POST',
          headers: {
            cookie: cookieFor({ id: adminCreated.id, email: adminCreated.email }),
          },
          body: JSON.stringify({
            action: 'save_config',
            appBaseUrl: 'javascript:alert(1)',
          }),
        })
      );
      expect(badBaseRes.status).toBe(400);

      // WFH image attachment uses "ดูรูปหลักฐานแนบ" instead of "ดูรูปใบรับรองแพทย์"
      const wfhWithImg: LeaveRequest = {
        id: 'LV-WFH-IMG',
        userId: itEmployee.id,
        userName: itEmployee.name,
        requesterRole: 'employee',
        department: itEmployee.department,
        leaveType: 'wfh',
        durationType: 'full',
        startDate: '2026-12-23',
        endDate: '2026-12-23',
        totalDays: 1,
        reason: 'ซ่อมแอร์',
        attachmentUrl: 'data:image/png;base64,iVBORw0KGgo=',
        attachmentName: 'receipt.png',
        status: 'approved',
        createdAt: '2026-12-01T08:00:00.000Z',
      };
      const approvalHtml = renderToStaticMarkup(
        <ApprovalAndHistoryView
          currentUser={itEmployee}
          leaves={[wfhWithImg]}
          onProcessLeaveAction={async () => ({ success: true })}
        />
      );
      expect(approvalHtml).toContain('ดูรูปหลักฐานแนบ');
      expect(approvalHtml).not.toContain('ดูรูปใบรับรองแพทย์');
    });

    it('auto-patches missing trailing Google Sheets headers (W1:Z1 on legacy 22-col LeaveRequests) without touching existing rows', async () => {
      const batchUpdateCalls: Array<{ range: string; values: (string | number)[][] }> = [];
      const legacyLeaveHeaders22 = LEAVE_SHEET_HEADERS.slice(0, 22);
      const mockClient: GoogleSheetsClientLike = {
        spreadsheets: {
          get: async () => ({
            data: {
              sheets: [
                { properties: { title: 'Users', sheetId: 1 } },
                { properties: { title: 'LeaveRequests', sheetId: 2 } },
                { properties: { title: 'Holidays', sheetId: 3 } },
                { properties: { title: 'Attendance', sheetId: 4 } },
              ],
            },
          }),
          batchUpdate: async () => ({ data: {} }),
          values: {
            get: async () => ({ data: { values: [] } }),
            batchGet: async () => ({
              data: {
                valueRanges: [
                  { values: [USER_SHEET_HEADERS, userToRow(hrUser).map(String)] },
                  { values: [legacyLeaveHeaders22] },
                  { values: [HOLIDAY_SHEET_HEADERS] },
                  { values: [ATTENDANCE_SHEET_HEADERS] },
                ],
              },
            }),
            update: async () => ({ data: {} }),
            append: async () => ({ data: {} }),
            batchUpdate: async ({ requestBody }) => {
              batchUpdateCalls.push(...requestBody.data);
              return { data: {} };
            },
            batchClear: async () => ({ data: {} }),
          },
        },
      };

      try {
        saveRuntimeAppConfig({
          googleSheetId: 'legacy-sheet-id',
          googleServiceAccountEmail: 'svc@test.iam.gserviceaccount.com',
          googlePrivateKey: 'mock-key',
        });
        setGoogleSheetsClientFactoryForTest(async () => ({
          sheets: mockClient,
          spreadsheetId: 'legacy-sheet-id',
        }));

        const { state } = await getDatabaseState();
        expect(state.users).toHaveLength(1);
        expect(batchUpdateCalls).toHaveLength(1);
        expect(batchUpdateCalls[0].range).toBe('LeaveRequests!W1:Z1');
        expect(batchUpdateCalls[0].values).toEqual([
          ['leaveHours', 'startTime', 'endTime', 'returnRequestJson'],
        ]);
      } finally {
        setGoogleSheetsClientFactoryForTest(null);
        saveRuntimeAppConfig({
          googleSheetId: '',
          googleServiceAccountEmail: '',
          googlePrivateKey: '',
        });
      }
    });

    it('notifies Office C-Level (ฝ่ายสำนักงาน) via email after HR final approval for sick, personal, and vacation leaves — but NOT for WFH or non-office C-Levels', async () => {
      // 1. Add two Office C-Levels (one with department='สำนักงาน', one with managedDepartments=['สำนักงาน'])
      //    and one non-office C-Level (managedDepartments=['AE'])
      await upsertEmployee(hrUser.id, {
        id: 'EMP-CL-OFF1',
        name: 'ผู้บริหาร สำนักงานหนึ่ง',
        email: 'clevel.office1@dbcgroup.asia',
        role: 'c_level',
        department: 'สำนักงาน',
        position: 'Chief Administrative Officer',
        startDate: '',
      });
      await upsertEmployee(hrUser.id, {
        id: 'EMP-CL-OFF2',
        name: 'ผู้บริหาร สำนักงานสอง',
        email: 'clevel.office2@dbcgroup.asia',
        role: 'c_level',
        department: 'Executive (C-Level)',
        managedDepartments: ['สำนักงาน'],
        position: 'COO',
        startDate: '',
      });
      await upsertEmployee(hrUser.id, {
        id: 'EMP-CL-AE',
        name: 'ผู้บริหาร เออี',
        email: 'clevel.ae@dbcgroup.asia',
        role: 'c_level',
        department: 'Executive (C-Level)',
        managedDepartments: ['AE'],
        position: 'CCO',
        startDate: '',
      });

      // 2. Test all 3 leave types: sick, personal, vacation
      const testCases: Array<{
        leaveType: 'sick' | 'personal' | 'vacation';
        date: string;
      }> = [
        { leaveType: 'sick', date: '2026-08-03' },
        { leaveType: 'personal', date: '2026-08-04' },
        { leaveType: 'vacation', date: '2026-08-05' },
      ];

      for (const tc of testCases) {
        sentEmails.length = 0;
        const created = await createLeaveRequest(itEmployee.id, {
          leaveType: tc.leaveType,
          durationType: 'full',
          startDate: tc.date,
          endDate: tc.date,
          reason: `ทดสอบ ${tc.leaveType}`,
        });
        expect(created.success).toBe(true);

        // Step 1 (Manager approves) -> Office C-Level must NOT be emailed yet
        sentEmails.length = 0;
        const step1 = await processLeaveAction(
          itManager.id,
          created.leave!.id,
          'approve'
        );
        expect(step1.success).toBe(true);
        expect(
          sentEmails.some((m) =>
            m.to.includes('clevel.office1@dbcgroup.asia')
          )
        ).toBe(false);

        // Step 2 (HR final approves) -> Both requester AND Office C-Levels receive email; non-office C-Level does NOT
        sentEmails.length = 0;
        const step2 = await processLeaveAction(
          hrUser.id,
          created.leave!.id,
          'approve'
        );
        expect(step2.success).toBe(true);

        const requesterEmail = sentEmails.find((m) =>
          m.to.includes(itEmployee.email)
        );
        expect(requesterEmail).toBeDefined();

        const officeFyiEmail = sentEmails.find((m) =>
          m.subject.includes('แจ้งเพื่อทราบ')
        );
        expect(officeFyiEmail).toBeDefined();
        expect(officeFyiEmail!.to).toContain('clevel.office1@dbcgroup.asia');
        expect(officeFyiEmail!.to).toContain('clevel.office2@dbcgroup.asia');
        expect(officeFyiEmail!.to).not.toContain('clevel.ae@dbcgroup.asia');
        expect(officeFyiEmail!.to).not.toContain(cLevelUser.email);
        expect(officeFyiEmail!.html).toContain('C-Level ฝ่ายสำนักงาน');
      }

      // 3. WFH final approval must NOT trigger Office C-Level FYI email
      sentEmails.length = 0;
      const wfh = await createLeaveRequest(itEmployee.id, {
        leaveType: 'wfh',
        durationType: 'full',
        startDate: '2026-08-06',
        endDate: '2026-08-06',
        reason: 'ทำงานที่บ้าน',
      });
      await processLeaveAction(itManager.id, wfh.leave!.id, 'approve');
      sentEmails.length = 0;
      await processLeaveAction(hrUser.id, wfh.leave!.id, 'approve');
      expect(
        sentEmails.some((m) => m.subject.includes('แจ้งเพื่อทราบ'))
      ).toBe(false);

      // 4. Office C-Level requesting their own leave does NOT get a duplicate FYI email to themselves
      sentEmails.length = 0;
      const selfLeave = await createLeaveRequest('EMP-CL-OFF1', {
        leaveType: 'vacation',
        durationType: 'full',
        startDate: '2026-08-07',
        endDate: '2026-08-07',
        reason: 'พักผ่อน',
      });
      expect(selfLeave.success).toBe(true);
      sentEmails.length = 0;
      await processLeaveAction(hrUser.id, selfLeave.leave!.id, 'approve');
      const fyiForSelfLeave = sentEmails.find((m) =>
        m.subject.includes('แจ้งเพื่อทราบ')
      );
      expect(fyiForSelfLeave).toBeDefined();
      expect(fyiForSelfLeave!.to).not.toContain('clevel.office1@dbcgroup.asia');
      expect(fyiForSelfLeave!.to).toContain('clevel.office2@dbcgroup.asia');
    });
  });
});
