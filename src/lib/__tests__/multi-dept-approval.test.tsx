import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import ApprovalAndHistoryView from '@/components/ApprovalAndHistoryView';
import HrManagementView from '@/components/HrManagementView';
import {
  createLeaveRequest,
  getSystemDataForUser,
  processLeaveAction,
  resetDemoData,
  upsertEmployee,
} from '@/lib/hr-service';
import {
  canActorManageDepartment,
  checkApprovalPermission,
  checkRejectionPermission,
  filterLeavesForViewer,
  getManagedDepartmentsForUser,
  parseManagedDepartments,
  STANDARD_LEAVE_QUOTAS,
} from '@/lib/leave-utils';
import { appSheetRowToUser, rowToUser, userToAppSheetRow, userToRow } from '@/lib/storage';
import { LeaveRequest, SafeUser } from '@/lib/types';

describe('Multi-Department Acting Approval for C-Level and Managers', () => {
  beforeEach(async () => {
    await resetDemoData();
  });

  it('parses, deduplicates, and filters executive placeholders in managedDepartments', () => {
    expect(
      parseManagedDepartments('Marketing&BD, Consult, marketing&bd, Executive (C-Level),  , AE')
    ).toEqual(['Marketing&BD', 'Consult', 'AE']);

    const ceo: SafeUser = {
      id: 'EMP099',
      name: 'CEO DBC',
      englishName: 'CEO DBC',
      email: 'ceo@dbcgroup.asia',
      role: 'c_level',
      department: 'Executive (C-Level)',
      position: 'CEO',
      startDate: '',
      quotas: { ...STANDARD_LEAVE_QUOTAS },
      managedDepartments: ['Marketing&BD', 'Consult'],
    };

    expect(getManagedDepartmentsForUser(ceo)).toEqual(['Marketing&BD', 'Consult']);
    expect(canActorManageDepartment(ceo, 'Marketing&BD')).toBe(true);
    expect(canActorManageDepartment(ceo, 'marketing&bd')).toBe(true);
    expect(canActorManageDepartment(ceo, 'Consult')).toBe(true);
    expect(canActorManageDepartment(ceo, 'AE')).toBe(false);
  });

  it('allows C-Level acting for multiple departments to approve/reject Step 1 leaves only for those departments', async () => {
    // Assign CEO (EMP009) to act as Manager for Marketing&BD and Consult
    const updateCeo = await upsertEmployee('EMP001', {
      id: 'EMP009',
      role: 'c_level',
      department: 'Executive (C-Level)',
      managedDepartments: ['Marketing&BD', 'Consult'],
    });
    expect(updateCeo.success).toBe(true);
    expect(updateCeo.user?.managedDepartments).toEqual(['Marketing&BD', 'Consult']);

    // Create Marketing&BD employee and AE employee
    const mktEmpRes = await upsertEmployee('EMP001', {
      id: 'EMP201',
      name: 'นัท การตลาด',
      email: 'nut.mkt@dbcgroup.asia',
      role: 'employee',
      department: 'Marketing&BD',
      position: 'Marketing Specialist',
      startDate: '2024-01-01',
    });
    expect(mktEmpRes.success).toBe(true);

    const aeEmpRes = await upsertEmployee('EMP001', {
      id: 'EMP202',
      name: 'บี เออี',
      email: 'bee.ae@dbcgroup.asia',
      role: 'employee',
      department: 'AE',
      position: 'Account Executive',
      startDate: '2024-01-01',
    });
    expect(aeEmpRes.success).toBe(true);

    const mktLeaveRes = await createLeaveRequest('EMP201', {
      leaveType: 'personal',
      durationType: 'full',
      startDate: '2026-07-07',
      endDate: '2026-07-07',
      reason: 'ธุระส่วนตัวฝ่ายการตลาด',
    });
    expect(mktLeaveRes.success).toBe(true);
    expect(mktLeaveRes.leave?.status).toBe('pending_manager');

    const aeLeaveRes = await createLeaveRequest('EMP202', {
      leaveType: 'personal',
      durationType: 'full',
      startDate: '2026-07-08',
      endDate: '2026-07-08',
      reason: 'ธุระส่วนตัวฝ่าย AE',
    });
    expect(aeLeaveRes.success).toBe(true);
    expect(aeLeaveRes.leave?.status).toBe('pending_manager');

    // CEO approves Marketing&BD leave -> moves to pending_hr with acting manager comment
    const approveMkt = await processLeaveAction('EMP009', mktLeaveRes.leave!.id, 'approve');
    expect(approveMkt.success).toBe(true);
    expect(approveMkt.leave?.status).toBe('pending_hr');
    expect(approveMkt.leave?.managerApproval?.approvedBy).toBe('EMP009');
    expect(approveMkt.leave?.managerApproval?.comment).toContain('ผู้บริหารรักษาการหัวหน้าแผนก');

    // CEO CANNOT approve or reject AE leave (unmanaged department)
    const approveAe = await processLeaveAction('EMP009', aeLeaveRes.leave!.id, 'approve');
    expect(approveAe.success).toBe(false);

    const rejectAe = await processLeaveAction('EMP009', aeLeaveRes.leave!.id, 'reject', 'test');
    expect(rejectAe.success).toBe(false);
  });

  it('allows a Manager assigned additional managedDepartments to view, approve, and inspect quotas across all managed departments', async () => {
    // Manager EMP002 (IT) also manages Marketing&BD
    const updateMgr = await upsertEmployee('EMP001', {
      id: 'EMP002',
      role: 'manager',
      department: 'IT',
      managedDepartments: ['Marketing&BD'],
    });
    expect(updateMgr.success).toBe(true);
    expect(updateMgr.user?.managedDepartments).toEqual(['Marketing&BD']);

    await upsertEmployee('EMP001', {
      id: 'EMP210',
      name: 'มิ้นท์ การตลาด',
      email: 'mint.mkt@dbcgroup.asia',
      role: 'employee',
      department: 'Marketing&BD',
      position: 'Content Creator',
      startDate: '2024-01-01',
    });

    const mktLeave = await createLeaveRequest('EMP210', {
      leaveType: 'sick',
      durationType: 'full',
      startDate: '2026-07-14',
      endDate: '2026-07-14',
      reason: 'ไข้หวัด',
    });
    expect(mktLeave.success).toBe(true);

    const mgrData = await getSystemDataForUser('EMP002', 2026);
    expect(mgrData.leaves.some((l) => l.id === mktLeave.leave!.id)).toBe(true);
    expect(mgrData.allQuotas.some((q) => q.user.id === 'EMP210')).toBe(true);

    const perm = checkApprovalPermission(mktLeave.leave!, mgrData.currentUser);
    expect(perm.allowed).toBe(true);
    expect(perm.step).toBe('manager');

    const rejPerm = checkRejectionPermission(mktLeave.leave!, mgrData.currentUser);
    expect(rejPerm.allowed).toBe(true);

    const approved = await processLeaveAction('EMP002', mktLeave.leave!.id, 'approve');
    expect(approved.success).toBe(true);
    expect(approved.leave?.status).toBe('pending_hr');

    // Verify preserving managedDepartments on partial edit, and clearing when demoted to employee
    const partialEdit = await upsertEmployee('EMP001', {
      id: 'EMP002',
      position: 'Head of Engineering & Marketing',
    });
    expect(partialEdit.user?.managedDepartments).toEqual(['Marketing&BD']);

    const demoted = await upsertEmployee('EMP001', {
      id: 'EMP002',
      role: 'employee',
    });
    expect(demoted.user?.managedDepartments).toBeUndefined();
  });

  it('round-trips managedDepartments cleanly via Google Sheets & AppSheet mappers and handles legacy 15-col rows', () => {
    const actingCeo: SafeUser = {
      id: 'EMP009',
      name: 'คุณวิชัย บริหาร',
      englishName: 'Wichai Executive',
      email: 'wichai@dbcgroup.asia',
      role: 'c_level',
      department: 'Executive (C-Level)',
      position: 'CEO',
      startDate: '',
      quotas: { ...STANDARD_LEAVE_QUOTAS },
      managedDepartments: ['Marketing&BD', 'AE'],
    };

    const row = userToRow(actingCeo).map(String);
    expect(row).toHaveLength(16);
    expect(row[15]).toBe('Marketing&BD, AE');

    const parsed = rowToUser(row);
    expect(parsed.managedDepartments).toEqual(['Marketing&BD', 'AE']);

    // Legacy 15-column row (before column P existed) parses cleanly without error
    const legacyParsed = rowToUser(row.slice(0, 15));
    expect(legacyParsed.managedDepartments).toBeUndefined();

    const appSheetParsed = appSheetRowToUser(userToAppSheetRow(actingCeo));
    expect(appSheetParsed.managedDepartments).toEqual(['Marketing&BD', 'AE']);
  });

  it('renders acting department leaves in C-Level Action Queue and displays badges in HrManagementView', () => {
    const actingCeo: SafeUser = {
      id: 'EMP009',
      name: 'CEO DBC',
      englishName: 'CEO DBC',
      email: 'ceo@dbcgroup.asia',
      role: 'c_level',
      department: 'Executive (C-Level)',
      position: 'CEO',
      startDate: '',
      quotas: { ...STANDARD_LEAVE_QUOTAS },
      managedDepartments: ['Marketing&BD'],
    };

    const leaves: LeaveRequest[] = [
      {
        id: 'LV-MKT-001',
        userId: 'EMP201',
        userName: 'นัท การตลาด',
        requesterRole: 'employee',
        department: 'Marketing&BD',
        leaveType: 'personal',
        durationType: 'full',
        startDate: '2026-07-07',
        endDate: '2026-07-07',
        totalDays: 1,
        reason: 'ธุระส่วนตัวการตลาด',
        status: 'pending_manager',
        createdAt: '2026-07-01T09:00:00Z',
      },
      {
        id: 'LV-AE-001',
        userId: 'EMP202',
        userName: 'บี เออี',
        requesterRole: 'employee',
        department: 'AE',
        leaveType: 'personal',
        durationType: 'full',
        startDate: '2026-07-08',
        endDate: '2026-07-08',
        totalDays: 1,
        reason: 'ธุระส่วนตัว AE',
        status: 'pending_manager',
        createdAt: '2026-07-01T09:00:00Z',
      },
    ];

    // filterLeavesForViewer + ApprovalAndHistoryView default ACTION_QUEUE
    const visibleToCeo = filterLeavesForViewer(leaves, actingCeo);
    const approvalHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={actingCeo}
        leaves={visibleToCeo}
        onProcessLeaveAction={async () => ({ success: true })}
      />
    );
    expect(approvalHtml).toContain('นัท การตลาด');
    expect(approvalHtml).not.toContain('บี เออี');

    const hrHtml = renderToStaticMarkup(
      <HrManagementView
        currentUser={{
          ...actingCeo,
          id: 'EMP001',
          role: 'hr',
          department: 'สำนักงาน',
          managedDepartments: undefined,
        }}
        users={[actingCeo]}
        holidays={[]}
        onUpsertEmployee={async () => ({ success: true })}
        onDeleteEmployee={async () => ({ success: true })}
        onUpsertHoliday={async () => ({ success: true })}
        onDeleteHoliday={async () => ({ success: true })}
      />
    );
    expect(hrHtml).toContain('รักษาการ:');
    expect(hrHtml).toContain('Marketing&amp;BD');
  });
});
