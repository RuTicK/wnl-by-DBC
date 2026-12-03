import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import ApprovalAndHistoryView from '@/components/ApprovalAndHistoryView';
import AttendanceAndOfficeView from '@/components/AttendanceAndOfficeView';
import LeavePolicyModal from '@/components/LeavePolicyModal';
import LeaveRequestModal from '@/components/LeaveRequestModal';
import {
  recordCheckIn,
  recordCheckOut,
  resetDemoData,
} from '@/lib/hr-service';
import {
  calculateUserQuotaSummary,
  DURATION_TYPE_META,
  extractOffsiteDetails,
  formatDaysWithHours,
  getPendingApproverNames,
  STANDARD_LEAVE_QUOTAS,
} from '@/lib/leave-utils';
import { INITIAL_USERS } from '@/lib/mock-data';
import {
  attendanceToRow,
  getDatabaseState,
  invalidateGoogleSheetsCache,
  rowToAttendance,
  saveRuntimeAppConfig,
  setGoogleSheetsClientFactoryForTest,
  USER_SHEET_HEADERS,
  userToRow,
  withDatabaseLock,
} from '@/lib/storage';
import { COMPANY_DEPARTMENTS, LeaveRequest, SafeUser } from '@/lib/types';

describe('Employee View & UX Updates (6 Requirements)', () => {
  beforeEach(async () => {
    await resetDemoData();
  });

  it('1. formats 0.5 day and fractional leave durations cleanly in hours (ชั่วโมง)', () => {
    expect(formatDaysWithHours(0.5)).toBe('4 ชั่วโมง');
    expect(formatDaysWithHours(0.125)).toBe('1 ชั่วโมง');
    expect(formatDaysWithHours(1.5)).toBe('1 วัน 4 ชั่วโมง');
    expect(formatDaysWithHours(2)).toBe('2 วัน');
    expect(formatDaysWithHours(0)).toBe('0 วัน');
  });

  it('2. shows exact pending approver names in ApprovalAndHistoryView (Step 1, Step 2, and Return)', () => {
    const itEmp = INITIAL_USERS.find((u) => u.id === 'EMP003')!;
    const itMgr = INITIAL_USERS.find((u) => u.id === 'EMP002')!;
    const hr1 = INITIAL_USERS.find((u) => u.id === 'EMP001')!;

    const pendingStep1Leave: LeaveRequest = {
      id: 'LV-WAIT-1',
      userId: itEmp.id,
      userName: itEmp.name,
      requesterRole: 'employee',
      department: itEmp.department,
      leaveType: 'sick',
      durationType: 'half_morning',
      startDate: '2026-07-20',
      endDate: '2026-07-20',
      totalDays: 0.5,
      reason: 'หาหมอช่วงเช้า',
      status: 'pending_manager',
      createdAt: '2026-07-19T09:00:00Z',
    };

    expect(getPendingApproverNames(pendingStep1Leave, INITIAL_USERS)).toContain(
      itMgr.name
    );

    const htmlStep1 = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={itEmp}
        users={INITIAL_USERS}
        leaves={[pendingStep1Leave]}
        onProcessLeaveAction={async () => ({ success: true })}
      />
    );
    expect(htmlStep1).toContain('รวมสุทธิ 4 ชั่วโมง');
    expect(htmlStep1).toContain(`รอจาก: ${itMgr.name}`);
    expect(htmlStep1).toContain(`รอการอนุมัติจาก: ${itMgr.name}`);

    const pendingStep2Leave: LeaveRequest = {
      ...pendingStep1Leave,
      id: 'LV-WAIT-2',
      status: 'pending_hr',
      managerApproval: {
        approvedBy: itMgr.id,
        approvedByName: itMgr.name,
        approvedAt: '2026-07-19T10:00:00Z',
      },
    };
    const htmlStep2 = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={itEmp}
        users={INITIAL_USERS}
        leaves={[pendingStep2Leave]}
        onProcessLeaveAction={async () => ({ success: true })}
      />
    );
    expect(htmlStep2).toContain(hr1.name);
    expect(htmlStep2).toContain('รอการอนุมัติจาก:');
  });

  it('3. removes 119-day probation displays from LeaveRequestModal, LeavePolicyModal, and AttendanceAndOfficeView', () => {
    const newHire: SafeUser = {
      id: 'EMP900',
      name: 'พนักงานใหม่ ทดสอบ',
      englishName: 'New Hire',
      email: 'newhire@dbcgroup.asia',
      role: 'employee',
      department: 'IT',
      position: 'Developer',
      startDate: '2026-11-25',
      quotas: { ...STANDARD_LEAVE_QUOTAS },
    };
    const quota = calculateUserQuotaSummary(newHire, [], 2026, []);

    const modalHtml = renderToStaticMarkup(
      <LeaveRequestModal
        isOpen={true}
        onClose={() => {}}
        initialDate="2026-12-03"
        currentUser={newHire}
        leaves={[]}
        holidays={[]}
        myQuota={quota}
        onSubmitLeave={async () => ({ success: true })}
      />
    );
    expect(modalHtml).not.toContain('119');
    expect(modalHtml).not.toContain('ทดลองงาน');

    const policyHtml = renderToStaticMarkup(
      <LeavePolicyModal isOpen={true} onClose={() => {}} onlyView={true} />
    );
    expect(policyHtml).not.toContain('119');

    const attHtml = renderToStaticMarkup(
      <AttendanceAndOfficeView
        currentUser={newHire}
        users={[newHire]}
        attendance={[]}
        leaves={[]}
        onCheckIn={async () => ({ success: true })}
        onCheckOut={async () => ({ success: true })}
      />
    );
    expect(attHtml).not.toContain('119');
  });

  it('4. includes IT department in COMPANY_DEPARTMENTS for isolated email testing', () => {
    expect(COMPANY_DEPARTMENTS).toContain('IT');
  });

  it('5. supports offsite/booth companions (คนที่ไปด้วย) through recordCheckIn, Google Sheets round-trip, recordCheckOut, and UI rendering', async () => {
    const res = await recordCheckIn('EMP003', {
      date: '2026-07-22',
      checkInTime: '09:00',
      workLocation: 'offsite',
      locationName: 'ศูนย์สิริกิติ์ (ออกบูธ Tech)',
      companions: ['นพดล ใจดี', 'มินตรา สายการขาย'],
      note: 'ตั้งบูธชั้น G',
    });
    expect(res.success).toBe(true);
    expect(res.record?.companions).toEqual(['นพดล ใจดี', 'มินตรา สายการขาย']);
    expect(res.record?.note).toContain('ผู้ร่วมเดินทาง: นพดล ใจดี, มินตรา สายการขาย');

    // Google Sheets round-trip preserves locationName, companions, and extraNote
    const sheetRow = attendanceToRow(res.record!);
    const parsed = rowToAttendance(sheetRow);
    expect(parsed.locationName).toBe('ศูนย์สิริกิติ์ (ออกบูธ Tech)');
    expect(parsed.companions).toEqual(['นพดล ใจดี', 'มินตรา สายการขาย']);
    const details = extractOffsiteDetails(parsed);
    expect(details.extraNote).toBe('ตั้งบูธชั้น G');

    // Check-out preserves companions
    const outRes = await recordCheckOut('EMP003', {
      date: '2026-07-22',
      checkOutTime: '18:00',
      note: 'เก็บบูธเรียบร้อย',
    });
    expect(outRes.success).toBe(true);
    expect(extractOffsiteDetails(outRes.record!).companions).toEqual([
      'นพดล ใจดี',
      'มินตรา สายการขาย',
    ]);

    // UI renders companions on both Today Card and Daily Board
    const itEmp = INITIAL_USERS.find((u) => u.id === 'EMP003')!;
    const attHtml = renderToStaticMarkup(
      <AttendanceAndOfficeView
        currentUser={itEmp}
        users={INITIAL_USERS}
        attendance={[{ ...parsed, date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }) }]}
        leaves={[]}
        onCheckIn={async () => ({ success: true })}
        onCheckOut={async () => ({ success: true })}
      />
    );
    expect(attHtml).toContain('ผู้ร่วมเดินทาง:');
    expect(attHtml).toContain('นพดล ใจดี, มินตรา สายการขาย');
  });

  it('6. removes parentheses from duration labels (เต็มวัน / ครึ่งวันเช้า / ครึ่งวันบ่าย)', () => {
    expect(DURATION_TYPE_META.full.label).toBe('เต็มวัน');
    expect(DURATION_TYPE_META.half_morning.label).toBe('ครึ่งวันเช้า');
    expect(DURATION_TYPE_META.half_afternoon.label).toBe('ครึ่งวันบ่าย');
    expect(DURATION_TYPE_META.full.label).not.toContain('(');
    expect(DURATION_TYPE_META.half_morning.label).not.toContain('(');
    expect(DURATION_TYPE_META.half_afternoon.label).not.toContain('(');
  });

  it('7. coalesces concurrent Sheets reads via 15s TTL cache, bypasses inside withDatabaseLock, and supports fresh=1 bypass', async () => {
    let batchGetCalls = 0;
    const mockSheets: any = {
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
        batchUpdate: async () => ({ data: { replies: [] } }),
        values: {
          batchGet: async () => {
            batchGetCalls += 1;
            await new Promise((r) => setTimeout(r, 20));
            return {
              data: {
                valueRanges: [
                  { values: [USER_SHEET_HEADERS, ...INITIAL_USERS.map(userToRow).map((r) => r.map(String))] },
                  { values: [['id']] },
                  { values: [['id']] },
                  { values: [['id']] },
                ],
              },
            };
          },
          batchUpdate: async () => ({ data: {} }),
          batchClear: async () => ({ data: {} }),
          get: async () => ({ data: { values: [] } }),
          update: async () => ({ data: {} }),
          append: async () => ({ data: {} }),
        },
      },
    };

    saveRuntimeAppConfig({
      googleSheetId: 'cache-test-sheet',
      googleServiceAccountEmail: 'bot@test.iam.gserviceaccount.com',
      googlePrivateKey: '-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----',
    });
    setGoogleSheetsClientFactoryForTest(async () => ({
      sheets: mockSheets,
      spreadsheetId: 'cache-test-sheet',
    }));
    invalidateGoogleSheetsCache();

    try {
      // 5 concurrent polling reads -> coalesced into 1 Google Sheets API call!
      const results = await Promise.all(
        Array.from({ length: 5 }, () => getDatabaseState({ useCacheInTest: true }))
      );
      expect(results).toHaveLength(5);
      expect(batchGetCalls).toBe(1);

      // Immediate subsequent read hits 15s TTL cache (still 1 call!)
      await getDatabaseState({ useCacheInTest: true });
      expect(batchGetCalls).toBe(1);

      // Inside withDatabaseLock (mutations) ALWAYS bypasses cache -> 2 calls
      await withDatabaseLock(async () => {
        await getDatabaseState({ useCacheInTest: true });
      });
      expect(batchGetCalls).toBe(2);

      // Explicit bypassCache: true (?fresh=1 manual refresh) -> 3 calls
      await getDatabaseState({ bypassCache: true, useCacheInTest: true });
      expect(batchGetCalls).toBe(3);
    } finally {
      setGoogleSheetsClientFactoryForTest(null);
      saveRuntimeAppConfig({
        googleSheetId: '',
        googleServiceAccountEmail: '',
        googlePrivateKey: '',
      });
      invalidateGoogleSheetsCache();
    }
  });
});
