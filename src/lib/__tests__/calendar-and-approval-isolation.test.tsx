import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ApprovalAndHistoryView from '@/components/ApprovalAndHistoryView';
import AttendanceAndOfficeView from '@/components/AttendanceAndOfficeView';
import HrDashboardView from '@/components/HrDashboardView';
import HrManagementView, { DepartmentDropdown } from '@/components/HrManagementView';
import LeaveCalendar from '@/components/LeaveCalendar';
import { COMPANY_DEPARTMENTS, LeaveRequest, SafeUser } from '@/lib/types';
import {
  filterLeavesForViewer,
  formatThaiDate,
  getBangkokNow,
  LEAVE_TYPE_META,
  STANDARD_LEAVE_QUOTAS,
  WORK_LOCATION_META,
} from '@/lib/leave-utils';

describe('LeaveCalendar & Departmental Approval Isolation UI Tests', () => {
  const calendarPath = path.resolve(__dirname, '../../components/LeaveCalendar.tsx');
  const calendarContent = fs.readFileSync(calendarPath, 'utf-8');

  it('completely removes the bulky top card from LeaveCalendar.tsx', () => {
    // Must NOT contain the old bulky card title and subtitle
    expect(calendarContent).not.toContain('ปฏิทินวันลา & การปฏิบัติงาน');
    expect(calendarContent).not.toContain('คลิกเลือกวันที่บนปฏิทินเพื่อดูรายชื่อผู้ลา');
    expect(calendarContent).not.not.toBe(true);
  });

  it('integrates compact controls into the calendar toolbar', () => {
    expect(calendarContent).toContain('กรองตามแผนก');
    expect(calendarContent).toContain('กรองตามสถานะใบลา');
    expect(calendarContent).toContain('+ ยื่นใบลา');
    expect(calendarContent).toContain('วันนี้');
  });

  const itManager: SafeUser = {
    id: 'EMP002',
    name: 'กิตติพงศ์ วรโชติ',
    englishName: 'Kittipong Worachot',
    email: 'kittipong.it@company.co.th',
    role: 'manager',
    department: 'IT & Digital',
    position: 'Engineering Manager',
    startDate: '2021-06-15',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const salesManager: SafeUser = {
    id: 'EMP005',
    name: 'วรพล ยอดเยี่ยม',
    englishName: 'Worapon Yodyiam',
    email: 'worapon.sales@company.co.th',
    role: 'manager',
    department: 'Sales & Marketing',
    position: 'Sales Director',
    startDate: '2021-09-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const hrUser: SafeUser = {
    id: 'EMP001',
    name: 'ศิริพร บริหารงาน',
    englishName: 'Siriporn Boriharn',
    email: 'siriporn.hr@company.co.th',
    role: 'hr',
    department: 'HR & Admin',
    position: 'HR Manager',
    startDate: '2022-03-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const cLevelUser: SafeUser = {
    id: 'EMP009',
    name: 'ดร.อนันต์ วิสัยทัศน์ไกล',
    englishName: 'Dr. Anan Wisaithatklai',
    email: 'anan.ceo@company.co.th',
    role: 'c_level',
    department: 'Executive (C-Level)',
    position: 'CEO',
    startDate: '2020-01-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const itEmployeeLeave: LeaveRequest = {
    id: 'LV-IT-001',
    userId: 'EMP003',
    userName: 'สมชาย ใจดี',
    requesterRole: 'employee',
    department: 'IT & Digital',
    leaveType: 'sick',
    durationType: 'full',
    startDate: '2026-12-10',
    endDate: '2026-12-10',
    totalDays: 1,
    reason: 'มีไข้สูง',
    status: 'pending_manager',
    createdAt: '2026-12-09T08:00:00.000Z',
  };

  const salesEmployeeLeave: LeaveRequest = {
    id: 'LV-SALES-001',
    userId: 'EMP006',
    userName: 'ณัฐพงศ์ ทองดี',
    requesterRole: 'employee',
    department: 'Sales & Marketing',
    leaveType: 'vacation',
    durationType: 'full',
    startDate: '2026-12-11',
    endDate: '2026-12-11',
    totalDays: 1,
    reason: 'พักผ่อน',
    status: 'pending_manager',
    createdAt: '2026-12-09T09:00:00.000Z',
  };

  const dummyAction = async () => ({ success: true });

  it('renders IT employee pending leave only for IT Manager, not Sales Manager', () => {
    // Render for IT Manager
    const itHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={itManager}
        leaves={[itEmployeeLeave, salesEmployeeLeave]}
        onProcessLeaveAction={dummyAction}
      />
    );
    expect(itHtml).toContain('สมชาย ใจดี');
    expect(itHtml).toContain('อนุมัติขั้นที่ 1 (Manager -&gt; HR)');
    expect(itHtml).not.toContain('ณัฐพงศ์ ทองดี');

    // Render for Sales Manager
    const salesHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={salesManager}
        leaves={[itEmployeeLeave, salesEmployeeLeave]}
        onProcessLeaveAction={dummyAction}
      />
    );
    expect(salesHtml).toContain('ณัฐพงศ์ ทองดี');
    expect(salesHtml).toContain('อนุมัติขั้นที่ 1 (Manager -&gt; HR)');
    expect(salesHtml).not.toContain('สมชาย ใจดี');
  });

  it('does NOT display employee pending_manager leaves in action queue for HR or C-Level', () => {
    // Render for HR
    const hrHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={hrUser}
        leaves={[itEmployeeLeave, salesEmployeeLeave]}
        onProcessLeaveAction={dummyAction}
      />
    );
    // HR's Action Queue is empty because both leaves are pending_manager (waiting for department managers)
    expect(hrHtml).toContain('ไม่มีรายการใบลาในหมวดหมู่นี้');
    expect(hrHtml).not.toContain('อนุมัติขั้นที่ 1');

    // Render for C-Level
    const cLevelHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={cLevelUser}
        leaves={[itEmployeeLeave, salesEmployeeLeave]}
        onProcessLeaveAction={dummyAction}
      />
    );
    // C-Level's Action Queue is empty because both leaves are pending_manager
    expect(cLevelHtml).toContain('ไม่มีรายการใบลาในหมวดหมู่นี้');
    expect(cLevelHtml).not.toContain('อนุมัติขั้นที่ 1');
  });

  it('renders LeaveCalendar cleanly without old bulky block', () => {
    const html = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={itManager}
        leaves={[itEmployeeLeave]}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    expect(html).not.toContain('ปฏิทินวันลา &amp; การปฏิบัติงาน');
    expect(html).toContain('+ ยื่นใบลา');
    expect(html).toContain('วันนี้');
  });

  it('locks department selection when adding an employee to the 5 fixed departments (AE, สำนักงาน, Consult, Marketing&BD, IT)', () => {
    expect(COMPANY_DEPARTMENTS).toEqual(['AE', 'สำนักงาน', 'Consult', 'Marketing&BD', 'IT']);
    const hrMgmtPath = path.resolve(__dirname, '../../components/HrManagementView.tsx');
    const hrMgmtContent = fs.readFileSync(hrMgmtPath, 'utf-8');
    expect(hrMgmtContent).not.toContain('hr-dept-options');
    expect(hrMgmtContent).toContain('COMPANY_DEPARTMENTS.map');
    expect(hrMgmtContent).toContain('<select');
    expect(hrMgmtContent).not.toContain('eslint-disable-next-line');

    const mgmtHtml = renderToStaticMarkup(
      <HrManagementView
        currentUser={hrUser}
        users={[hrUser, itManager]}
        holidays={[]}
        onUpsertEmployee={async () => ({ success: true })}
        onDeleteEmployee={async () => ({ success: true })}
        onUpsertHoliday={async () => ({ success: true })}
        onDeleteHoliday={async () => ({ success: true })}
      />
    );
    expect(mgmtHtml).toContain('เพิ่มพนักงานใหม่');
  });

  it('audits all components for zero <datalist> and renders DepartmentDropdown as a downward non-typing dropdown with exactly the 4 fixed departments', () => {
    // 1. Audit all components in src/components for any <datalist or list= attribute
    const componentsDir = path.resolve(__dirname, '../../components');
    const componentFiles = fs.readdirSync(componentsDir).filter((f) => f.endsWith('.tsx'));
    for (const file of componentFiles) {
      const content = fs.readFileSync(path.join(componentsDir, file), 'utf-8');
      expect(content).not.toContain('<datalist');
      expect(content).not.toMatch(/\blist=["'][^"']+["']/);
    }

    // 2. Closed empty state renders a combobox button (NO <input>, NO <datalist>) with prompt and visible helperText
    const closedEmptyHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value=""
        onChange={() => {}}
        helperText="เลือกฝ่ายจากรายการ"
      />
    );
    expect(closedEmptyHtml).not.toContain('<input');
    expect(closedEmptyHtml).not.toContain('<datalist');
    expect(closedEmptyHtml).toContain('role="combobox"');
    expect(closedEmptyHtml).toContain('aria-expanded="false"');
    expect(closedEmptyHtml).not.toContain('aria-activedescendant');
    expect(closedEmptyHtml).toContain('-- เลือกฝ่าย / แผนก --');
    expect(closedEmptyHtml).toContain('เลือกฝ่ายจากรายการ');
    expect(closedEmptyHtml).not.toContain('invisible');

    // 3. Open state drops downward (top-full) with role="listbox", aria-activedescendant, tabIndex=-1 on options, invisible helperText, and exactly 4 options
    const openAddHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value="Consult"
        onChange={() => {}}
        helperText="เลือกฝ่ายจากรายการ"
        defaultOpen={true}
      />
    );
    expect(openAddHtml).not.toContain('<input');
    expect(openAddHtml).toContain('aria-expanded="true"');
    expect(openAddHtml).toContain('aria-activedescendant="emp-department-option-2"');
    expect(openAddHtml).toContain('role="listbox"');
    expect(openAddHtml).toContain('top-full');
    expect(openAddHtml).toContain('scroll-mb-6');
    expect(openAddHtml).toContain('invisible select-none');
    const optionCount = (openAddHtml.match(/role="option"/g) || []).length;
    expect(optionCount).toBe(5);
    expect((openAddHtml.match(/tabindex="-1"/gi) || []).length).toBe(5);
    expect(openAddHtml).toContain('AE');
    expect(openAddHtml).toContain('สำนักงาน');
    expect(openAddHtml).toContain('Consult');
    expect(openAddHtml).toContain('Marketing&amp;BD');
    expect(openAddHtml).toContain('IT');
    expect(openAddHtml).not.toContain('(ฝ่ายเดิม)');
  });

  it('handles DepartmentDropdown edit mode with legacy departments, whitespace edge cases, and validation error state', () => {
    // Legacy department preserved with "(ฝ่ายเดิม)" marker alongside 5 official options
    const legacyOpenHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value="IT Officer"
        legacyDepartment="IT Officer"
        onChange={() => {}}
        defaultOpen={true}
      />
    );
    expect(legacyOpenHtml).toContain('IT Officer (ฝ่ายเดิม)');
    expect((legacyOpenHtml.match(/role="option"/g) || []).length).toBe(6);

    // Trimmed official department value matches official option with aria-selected="true"
    const paddedOfficialHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value="  AE  "
        legacyDepartment="  AE  "
        onChange={() => {}}
        defaultOpen={true}
      />
    );
    expect(paddedOfficialHtml).not.toContain('(ฝ่ายเดิม)');
    expect(paddedOfficialHtml).toContain('aria-selected="true"');
    expect((paddedOfficialHtml.match(/role="option"/g) || []).length).toBe(5);

    // Whitespace-only legacyDepartment should NOT add a blank option
    const blankLegacyHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value=""
        legacyDepartment="   "
        onChange={() => {}}
        defaultOpen={true}
      />
    );
    expect((blankLegacyHtml.match(/role="option"/g) || []).length).toBe(5);

    // Closed validation error state marks aria-invalid and renders Thai error below trigger
    const closedErrorHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value=""
        onChange={() => {}}
        error="กรุณาเลือกฝ่าย / แผนก"
        helperText="เลือกฝ่ายจากรายการ"
      />
    );
    expect(closedErrorHtml).toContain('aria-invalid="true"');
    expect(closedErrorHtml).toContain('กรุณาเลือกฝ่าย / แผนก');
    expect(closedErrorHtml).not.toContain('เลือกฝ่ายจากรายการ');

    // Open validation error state places error inside listbox rather than overlapping underneath
    const openErrorHtml = renderToStaticMarkup(
      <DepartmentDropdown
        value=""
        onChange={() => {}}
        error="กรุณาเลือกฝ่าย / แผนก"
        defaultOpen={true}
      />
    );
    expect(openErrorHtml).toContain('aria-invalid="true"');
    expect(openErrorHtml).toContain('role="listbox"');
    expect(openErrorHtml).toContain('bg-rose-50 border border-rose-100');
    expect((openErrorHtml.match(/กรุณาเลือกฝ่าย \/ แผนก/g) || []).length).toBe(1);
  });

  it('includes all 4 fixed COMPANY_DEPARTMENTS without whitespace duplicates in filter dropdowns across AttendanceAndOfficeView, LeaveCalendar, and HrDashboardView', () => {
    const paddedUser: SafeUser = { ...hrUser, id: 'EMP998', department: '  AE  ' };
    const attendanceHtml = renderToStaticMarkup(
      <AttendanceAndOfficeView
        currentUser={hrUser}
        users={[hrUser, paddedUser]}
        attendance={[]}
        leaves={[]}
        onCheckIn={async () => ({ success: true })}
        onCheckOut={async () => ({ success: true })}
      />
    );
    for (const dept of COMPANY_DEPARTMENTS) {
      expect(attendanceHtml).toContain(dept.replace('&', '&amp;'));
    }
    expect((attendanceHtml.match(/value="AE"/g) || []).length).toBe(1);

    const calendarHtml = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={hrUser}
        leaves={[{ ...itEmployeeLeave, department: '  Consult  ' }]}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    for (const dept of COMPANY_DEPARTMENTS) {
      expect(calendarHtml).toContain(dept.replace('&', '&amp;'));
    }
    expect((calendarHtml.match(/value="Consult"/g) || []).length).toBe(1);

    const dashboardHtml = renderToStaticMarkup(
      <HrDashboardView
        currentUser={hrUser}
        leaves={[]}
        holidays={[]}
        allQuotas={[]}
        year={2026}
        onNavigateToApprovals={() => {}}
      />
    );
    for (const dept of COMPANY_DEPARTMENTS) {
      expect(dashboardHtml).toContain(dept.replace('&', '&amp;'));
    }
  });

  it('removes manual English name input, unnecessary manual descriptions, and skips department & startDate for C-Level', () => {
    const hrMgmtPath = path.resolve(__dirname, '../../components/HrManagementView.tsx');
    const hrMgmtContent = fs.readFileSync(hrMgmtPath, 'utf-8');
    expect(hrMgmtContent).not.toContain('setEmpEnglishName');
    expect(hrMgmtContent).not.toContain('ชื่อภาษาอังกฤษ (Google Profile)');
    expect(hrMgmtContent).not.toContain('โควต้าวันลามาตรฐานบริษัท (กำหนดอัตโนมัติ ไม่ต้องตั้งค่าเอง)');
    expect(hrMgmtContent).toContain('isExecutiveRole');
    expect(hrMgmtContent).toContain('ไม่ต้องเลือกฝ่ายและไม่ต้องระบุวันเริ่มทำงาน');

    const approvalsPath = path.resolve(__dirname, '../../components/ApprovalAndHistoryView.tsx');
    const approvalsContent = fs.readFileSync(approvalsPath, 'utf-8');
    expect(approvalsContent).not.toContain('ผังสายการอนุมัติวันลาตามบทบาท');
  });

  it('routes Manager leave to designated C-Level approver and isolates action queue from other C-Levels', () => {
    const cLevelOther: SafeUser = {
      id: 'EMP010',
      name: 'ดร.สมเกียรติ วิสัยทัศน์กว้าง',
      englishName: 'Dr. Somkiat Wisaithatkwang',
      email: 'somkiat.coo@company.co.th',
      role: 'c_level',
      department: 'Executive (C-Level)',
      position: 'COO',
      startDate: '2020-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const adminUser: SafeUser = {
      id: 'EMP011',
      name: 'รุจน์ วัชรประดิษฐ์',
      englishName: 'Rut (Rut) Watcharapadit',
      email: 'rut.wa@digitalbusinessconsult.asia',
      role: 'admin',
      department: 'Management (Admin)',
      position: 'Admin',
      startDate: '2023-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const managerLeaveWithDesignatedCLevel: LeaveRequest = {
      id: 'LV-MGR-001',
      userId: 'EMP002', // IT Manager
      userName: 'กิตติพงศ์ วรโชติ',
      requesterRole: 'manager',
      department: 'IT & Digital',
      leaveType: 'vacation',
      durationType: 'full',
      startDate: '2026-12-25',
      endDate: '2026-12-25',
      totalDays: 1,
      reason: 'พักผ่อนวันคริสต์มาส',
      status: 'pending_c_level',
      targetApproverId: 'EMP009', // Designated to Dr. Anan
      createdAt: '2026-12-20T08:00:00.000Z',
    };

    // 1. Designated C-Level (EMP009) sees the leave in Action Queue with approval buttons
    const cLevelHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={cLevelUser}
        leaves={[managerLeaveWithDesignatedCLevel]}
        onProcessLeaveAction={dummyAction}
      />
    );
    expect(cLevelHtml).toContain('กิตติพงศ์ วรโชติ');
    expect(cLevelHtml).toContain('อนุมัติขั้นที่ 1 (C-Level -&gt; HR)');

    // 2. Other non-designated C-Level (EMP010) does NOT see it in Action Queue
    const otherCLevelHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={cLevelOther}
        leaves={[managerLeaveWithDesignatedCLevel]}
        onProcessLeaveAction={dummyAction}
      />
    );
    expect(otherCLevelHtml).toContain('ไม่มีรายการใบลาในหมวดหมู่นี้');
    expect(otherCLevelHtml).not.toContain('อนุมัติขั้นที่ 1 (C-Level -&gt; HR)');

    // 3. Super Admin (EMP011) sees it in Action Queue and can approve
    const adminHtml = renderToStaticMarkup(
      <ApprovalAndHistoryView
        currentUser={adminUser}
        leaves={[managerLeaveWithDesignatedCLevel]}
        onProcessLeaveAction={dummyAction}
      />
    );
    expect(adminHtml).toContain('กิตติพงศ์ วรโชติ');
    expect(adminHtml).toContain('อนุมัติขั้นที่ 1 (C-Level -&gt; HR)');
  });

  it('removes visual clutter, verbose helper text, and old bureaucratic policy phrases across user views', () => {
    // 1. LeaveCalendar clutter removal
    expect(calendarContent).not.toContain('จองวันลา');
    expect(calendarContent).not.toContain('คลิกเลือกวันที่บนปฏิทินเพื่อดูรายชื่อผู้ลา / WFH / WFA / ปฏิบัติงานนอกสถานที่ หรือ กดปุ่ม \'+ จองวันลา\'');
    expect(calendarContent).not.toContain('* ระบบตัดวันนี้ออกจากการคำนวณวันลาอัตโนมัติ');

    // 2. HrManagementView designated C-Level and Super Admin role options
    const hrMgmtPath = path.resolve(__dirname, '../../components/HrManagementView.tsx');
    const hrMgmtContent = fs.readFileSync(hrMgmtPath, 'utf-8');
    expect(hrMgmtContent).toContain('ผู้บริหารที่สังกัด (C-Level ผู้อนุมัติ)');
    expect(hrMgmtContent).toContain('👑 ผู้ดูแลระบบสูงสุด (Super Admin)');

    // 3. Modern friendly policy wording in LeavePolicyModal & LeaveRequestModal
    const policyPath = path.resolve(__dirname, '../../components/LeavePolicyModal.tsx');
    const policyContent = fs.readFileSync(policyPath, 'utf-8');
    expect(policyContent).toContain('ต้องได้รับการอนุมัติเป็นกรณีพิเศษจากผู้บริหาร');
    expect(policyContent).not.toContain('ต้องได้รับการอนุมัติจากผู้บังคับบัญชา');
    expect(policyContent).not.toContain('การอนุมัติจากผู้บังคับบัญชา');

    const requestPath = path.resolve(__dirname, '../../components/LeaveRequestModal.tsx');
    const requestContent = fs.readFileSync(requestPath, 'utf-8');
    expect(requestContent).toContain('ต้องได้รับการอนุมัติเป็นกรณีพิเศษจากผู้บริหาร');
    expect(requestContent).not.toContain('ต้องได้รับการอนุมัติจากผู้บังคับบัญชา');

    // 4. Scratch manual wording
    const manualPath = path.resolve(__dirname, '../../../scratch/manual.html');
    const manualContent = fs.readFileSync(manualPath, 'utf-8');
    expect(manualContent).toContain('ต้องได้รับการอนุมัติเป็นกรณีพิเศษจากผู้บริหาร');
    expect(manualContent).not.toContain('หากครบ 3 วันแล้วต้องได้รับอนุมัติเป็นกรณีๆ ไป');

    // 5. AttendanceAndOfficeView clutter removal
    const attendancePath = path.resolve(__dirname, '../../components/AttendanceAndOfficeView.tsx');
    const attendanceContent = fs.readFileSync(attendancePath, 'utf-8');
    expect(attendanceContent).not.toContain('(พิมพ์ก่อนแตะปุ่ม Check-in ด้านบน):');
    expect(attendanceContent).not.toContain('ต้องการเปลี่ยนสถานที่ หรือ แก้ไขหมายเหตุวันนี้?');
    expect(attendanceContent).not.toContain('สถานะวันนี้ของคุณ:');
    expect(attendanceContent).not.toContain('เวลาออกงาน / ปฏิบัติงาน');
    expect(attendanceContent).not.toContain('(จากพนักงานทั้งหมด');
    expect(attendanceContent).toContain('หมายเหตุ / รายละเอียดสถานที่');

    // 6. ApprovalAndHistoryView clutter removal
    const approvalPath = path.resolve(__dirname, '../../components/ApprovalAndHistoryView.tsx');
    const approvalContent = fs.readFileSync(approvalPath, 'utf-8');
    expect(approvalContent).not.toContain('สายอนุมัติ: {getApprovalFlowLabel(lv.requesterRole)}');
    expect(approvalContent).not.toContain('รายละเอียด / เหตุผลการลา &amp; สถานที่:');
    expect(approvalContent).not.toContain('เหตุผลส่วนตัว (ซ่อนข้อมูลสำหรับเพื่อนร่วมแผนกตาม PDPA)');
    expect(approvalContent).toContain('เหตุผลส่วนตัว (ซ่อนข้อมูลตาม PDPA)');
  });

  it('uses Common Era (ค.ศ.) consistently across formatThaiDate, LeaveCalendar, and HrDashboardView', () => {
    expect(formatThaiDate('2026-11-18', false)).toBe('18 พฤศจิกายน 2026');
    expect(formatThaiDate('2026-11-18', true)).toBe('18 พ.ย. 2026');
    expect(formatThaiDate('invalid-date', true)).toBe('invalid-date');

    expect(calendarContent).not.toContain('+ 543');

    const dashboardHtml = renderToStaticMarkup(
      <HrDashboardView
        currentUser={hrUser}
        leaves={[]}
        holidays={[]}
        allQuotas={[]}
        year={2026}
        onNavigateToApprovals={() => {}}
      />
    );
    expect(dashboardHtml).toContain('ประจำปี 2026');
    expect(dashboardHtml).not.toContain('2569');
  });

  it('disambiguates WFA vs Offsite, removes redundant inline attendance note input, and cleans up offsite legend/chart items', () => {
    expect(LEAVE_TYPE_META.wfa.label).toBe('Work From Anywhere (ทำงานต่างจังหวัด/ที่อื่น)');
    expect(WORK_LOCATION_META.wfa.label).toBe('Work From Anywhere (ทำงานต่างจังหวัด/ที่อื่น)');

    const attendanceHtml = renderToStaticMarkup(
      <AttendanceAndOfficeView
        currentUser={hrUser}
        users={[hrUser]}
        attendance={[]}
        leaves={[]}
        onCheckIn={async () => ({ success: true })}
        onCheckOut={async () => ({ success: true })}
      />
    );
    expect(attendanceHtml).toContain('พบลูกค้า/ออกบูธ');
    // WFA is temporarily hidden from UI
    expect(attendanceHtml).not.toContain('ทำงานต่างจังหวัด/ที่อื่น');
    expect(attendanceHtml).not.toContain('>WFA<');
    expect(attendanceHtml).not.toContain('นอกสถานที่ทำงาน');
    expect(attendanceHtml).not.toContain('id="attendance-note"');

    const legacyOffsiteLeave: LeaveRequest = {
      id: 'LV-OFFSITE-LEGACY',
      userId: 'EMP005',
      userName: 'วรพล ยอดเยี่ยม',
      requesterRole: 'manager',
      department: 'Sales & Marketing',
      leaveType: 'offsite',
      durationType: 'full',
      startDate: '2026-11-18',
      endDate: '2026-11-18',
      totalDays: 1,
      reason: 'ออกบูธลูกค้า',
      locationDetail: 'QSNCC',
      status: 'approved',
      createdAt: '2026-11-10T08:00:00.000Z',
    };

    // LeaveCalendar legend and cells should only display the 3 requestable leave types + holiday (excluding offsite, wfh, wfa)
    const calendarHtml = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={hrUser}
        leaves={[legacyOffsiteLeave]}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    expect(calendarHtml).not.toContain('bg-teal-500" /> นอกสถานที่');
    expect(calendarHtml).not.toContain('WFA');
    expect(calendarHtml).not.toContain('วรพล ยอดเยี่ยม');
    expect(calendarHtml).toContain('ไม่มีรายการวันลาในวันนี้');
    expect(calendarContent).not.toContain('เหตุผลส่วนตัว (ซ่อนข้อมูลสำหรับเพื่อนร่วมแผนกตาม PDPA)');

    // HrDashboardView chart and KPIs should show 4 requestable leave types (sick, personal, vacation, wfh) and exclude offsite/wfa from approvedDays KPI & quota table
    const dashboardHtml = renderToStaticMarkup(
      <HrDashboardView
        currentUser={hrUser}
        leaves={[itEmployeeLeave, { ...salesEmployeeLeave, status: 'approved' }, legacyOffsiteLeave]}
        holidays={[]}
        allQuotas={[]}
        year={2026}
        onNavigateToApprovals={() => {}}
      />
    );
    expect(dashboardHtml).toContain('แสดงจำนวนวันแยกตามประเภทการลาทั้ง 4 ประเภทในแต่ละเดือน');
    expect(dashboardHtml).not.toContain('แสดงจำนวนวันแยกตามประเภททั้ง 6 ประเภทในแต่ละเดือน');
    expect(dashboardHtml).not.toContain('WFA');
    expect(dashboardHtml).not.toContain('bg-teal-50/60 text-teal-800');
    expect(dashboardHtml).toContain('วัน (1 รายการ)');

    // CSS & Mobile UX checks
    const globalsCss = fs.readFileSync(
      path.resolve(__dirname, '../../app/globals.css'),
      'utf-8'
    );
    expect(globalsCss).toContain('--breakpoint-xs: 360px;');

    const pageTsx = fs.readFileSync(
      path.resolve(__dirname, '../../app/page.tsx'),
      'utf-8'
    );
    expect(pageTsx).not.toContain('py-0.2');
    expect(pageTsx).not.toContain('backdrop-blur-2xs');
    expect(pageTsx).toContain('aria-label="ยื่นใบลา"');
    expect(pageTsx).toContain('getBangkokNow().year');
  });

  it('displays linked @digitalbusinessconsult.asia and @dbcgroup.asia alias emails in HrManagementView and hides delete button for Super Admin on both domains', () => {
    const corpEmp: SafeUser = {
      id: 'EMP088',
      name: 'ธนพล ที่ปรึกษา',
      englishName: 'Thanapon Consult',
      email: 'thanapon.c@digitalbusinessconsult.asia',
      role: 'employee',
      department: 'Consult',
      position: 'Consultant',
      startDate: '2024-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const superAdminChildDomain: SafeUser = {
      id: 'EMP011',
      name: 'รุจน์ วัชรประดิษฐ์',
      englishName: 'Rut Watcharapadit',
      email: 'rut.wa@dbcgroup.asia',
      role: 'admin',
      department: 'Management (Admin)',
      position: 'System Administrator',
      startDate: '2023-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const otherAdmin: SafeUser = {
      id: 'EMP020',
      name: 'แอดมินรอง',
      englishName: 'Co Admin',
      email: 'coadmin@dbcgroup.asia',
      role: 'admin',
      department: 'Management (Admin)',
      position: 'Co-Admin',
      startDate: '2024-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const mgmtHtml = renderToStaticMarkup(
      <HrManagementView
        currentUser={otherAdmin}
        users={[otherAdmin, superAdminChildDomain, corpEmp]}
        holidays={[]}
        onUpsertEmployee={async () => ({ success: true })}
        onDeleteEmployee={async () => ({ success: true })}
        onUpsertHoliday={async () => ({ success: true })}
        onDeleteHoliday={async () => ({ success: true })}
      />
    );

    // Displays primary and auto-linked child/parent domain alias emails
    expect(mgmtHtml).toContain('thanapon.c@digitalbusinessconsult.asia');
    expect(mgmtHtml).toContain('↳ thanapon.c@dbcgroup.asia');
    expect(mgmtHtml).toContain('rut.wa@dbcgroup.asia');
    expect(mgmtHtml).toContain('↳ rut.wa@digitalbusinessconsult.asia');

    // Only corpEmp has a delete button (otherAdmin is currentUser, superAdminChildDomain is protected root Super Admin)
    const deleteButtons = mgmtHtml.match(/<span>ลบ<\/span>/g) || [];
    expect(deleteButtons).toHaveLength(1);

    // Verify HrManagementView supports editing/saving secondaryEmail in the modal
    const hrMgmtPath = path.resolve(__dirname, '../../components/HrManagementView.tsx');
    const hrMgmtContent = fs.readFileSync(hrMgmtPath, 'utf-8');
    expect(hrMgmtContent).toContain('empSecondaryEmail');
    expect(hrMgmtContent).toContain('secondaryEmail: cleanSecondaryEmail');
  });

  it('strictly restricts LeaveCalendar to own department for employee and single-dept manager (defense-in-depth + PDPA redaction)', () => {
    const today = getBangkokNow();
    // Pick a deterministic weekday in the current month so calendar cells always render badges
    const [yearNum, monthNum] = today.dateStr.split('-').map(Number);
    let weekdayStr = today.dateStr;
    for (let d = 1; d <= 10; d++) {
      const candidate = new Date(Date.UTC(yearNum, monthNum - 1, d));
      const dow = candidate.getUTCDay();
      if (dow !== 0 && dow !== 6) {
        weekdayStr = `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        break;
      }
    }

    const itEmp: SafeUser = {
      id: 'EMP-IT-1',
      name: 'นัท ไอที',
      englishName: 'Nat IT',
      email: 'nat.it@dbcgroup.asia',
      role: 'employee',
      department: 'IT',
      position: 'Software Engineer',
      startDate: '2024-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const itHead: SafeUser = {
      id: 'EMP-IT-MGR',
      name: 'บอส ไอที',
      englishName: 'Boss IT',
      email: 'boss.it@dbcgroup.asia',
      role: 'manager',
      department: 'IT',
      position: 'IT Manager',
      startDate: '2022-01-01',
      quotas: STANDARD_LEAVE_QUOTAS,
    };

    const multiDeptHead: SafeUser = {
      ...itHead,
      id: 'EMP-IT-MULTI',
      managedDepartments: ['Consult'],
    };

    const itTeammateLeave: LeaveRequest = {
      id: 'LV-CAL-IT-1',
      userId: 'EMP-IT-2',
      userName: 'ปาล์ม ไอที',
      requesterRole: 'employee',
      department: 'IT',
      leaveType: 'sick',
      durationType: 'full',
      startDate: weekdayStr,
      endDate: weekdayStr,
      totalDays: 1,
      reason: 'ผ่าตัดฟันคุดส่วนตัว',
      locationDetail: 'โรงพยาบาลเอกชนลับ',
      attachmentUrl: 'https://example.com/secret-med.pdf',
      attachmentName: 'secret-med.pdf',
      status: 'approved',
      createdAt: `${weekdayStr}T08:00:00.000Z`,
    };

    const consultLeave: LeaveRequest = {
      id: 'LV-CAL-CON-1',
      userId: 'EMP-CON-1',
      userName: 'แอน คอนซัลต์',
      requesterRole: 'employee',
      department: 'Consult',
      leaveType: 'vacation',
      durationType: 'full',
      startDate: weekdayStr,
      endDate: weekdayStr,
      totalDays: 1,
      reason: 'เที่ยวต่างประเทศ',
      status: 'approved',
      createdAt: `${weekdayStr}T08:00:00.000Z`,
    };

    const aeLeave: LeaveRequest = {
      id: 'LV-CAL-AE-1',
      userId: 'EMP-AE-1',
      userName: 'มายด์ เออี',
      requesterRole: 'employee',
      department: 'AE',
      leaveType: 'personal',
      durationType: 'full',
      startDate: weekdayStr,
      endDate: weekdayStr,
      totalDays: 1,
      reason: 'ธุระครอบครัว',
      status: 'approved',
      createdAt: `${weekdayStr}T08:00:00.000Z`,
    };

    const allLeaves = [itTeammateLeave, consultLeave, aeLeave];

    // 1. Server-side filterLeavesForViewer strips other depts AND redacts locationDetail/reason/attachment for employee
    const empServerLeaves = filterLeavesForViewer(allLeaves, itEmp);
    expect(empServerLeaves.map((l) => l.id)).toEqual(['LV-CAL-IT-1']);
    expect(empServerLeaves[0].isRedacted).toBe(true);
    expect(empServerLeaves[0].locationDetail).toBeUndefined();
    expect(empServerLeaves[0].attachmentUrl).toBeUndefined();
    expect(empServerLeaves[0].reason).not.toContain('ผ่าตัดฟันคุดส่วนตัว');

    // 2. Client-side LeaveCalendar (even given UNFILTERED leaves) isolates employee to IT only
    const empCalHtml = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={itEmp}
        leaves={allLeaves}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    expect(empCalHtml).toContain('ปาล์ม');
    expect(empCalHtml).not.toContain('แอน');
    expect(empCalHtml).not.toContain('มายด์');
    expect(empCalHtml).not.toContain('ผ่าตัดฟันคุดส่วนตัว');
    expect(empCalHtml).not.toContain('โรงพยาบาลเอกชนลับ');
    expect(empCalHtml).toContain('เฉพาะฝ่าย IT');
    expect(empCalHtml).toContain('รายการลางานในฝ่าย IT');
    expect(empCalHtml).not.toContain('aria-label="กรองตามแผนก"');

    // 3. Single-department Manager sees ONLY IT leaves (no Consult or AE), no cross-dept dropdown
    const mgrServerLeaves = filterLeavesForViewer(allLeaves, itHead);
    expect(mgrServerLeaves.map((l) => l.id)).toEqual(['LV-CAL-IT-1']);

    const mgrCalHtml = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={itHead}
        leaves={allLeaves}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    expect(mgrCalHtml).toContain('ปาล์ม');
    expect(mgrCalHtml).not.toContain('แอน');
    expect(mgrCalHtml).not.toContain('มายด์');
    expect(mgrCalHtml).toContain('เฉพาะฝ่าย IT');
    expect(mgrCalHtml).toContain('รายการลางานในฝ่าย IT');
    expect(mgrCalHtml).not.toContain('aria-label="กรองตามแผนก"');

    // 4. Multi-department Manager sees IT + Consult ONLY (never AE)
    const multiMgrCalHtml = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={multiDeptHead}
        leaves={allLeaves}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    expect(multiMgrCalHtml).toContain('ปาล์ม');
    expect(multiMgrCalHtml).toContain('แอน');
    expect(multiMgrCalHtml).not.toContain('มายด์');
    expect(multiMgrCalHtml).toContain('ทุกแผนกที่ดูแล');
    expect(multiMgrCalHtml).toContain('รายการลางานในฝ่ายที่ดูแล');

    // 5. HR still sees all departments
    const hrCalHtml = renderToStaticMarkup(
      <LeaveCalendar
        currentUser={hrUser}
        leaves={allLeaves}
        holidays={[]}
        onOpenRequestModal={() => {}}
      />
    );
    expect(hrCalHtml).toContain('ปาล์ม');
    expect(hrCalHtml).toContain('แอน');
    expect(hrCalHtml).toContain('มายด์');
  });
});
