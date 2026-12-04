import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HrDashboardView from '@/components/HrDashboardView';
import {
  calculateUserQuotaSummary,
  calculateUserQuotaSummaryForDateRange,
  filterLeavesByDateRange,
  generateLeavesCsv,
  generateQuotaSummaryCsv,
  getLeaveDaysByMonthKeyInDateRange,
  getLeaveDaysInDateRange,
  STANDARD_LEAVE_QUOTAS,
} from '@/lib/leave-utils';
import { Holiday, LeaveRequest, SafeUser } from '@/lib/types';

describe('HR / Admin / C-Level Dashboard Date-Range Filtering & CSV Export', () => {
  const holidays: Holiday[] = [
    { id: 'HOL-1', date: '2026-04-06', name: 'วันจักรี' },
    { id: 'HOL-2', date: '2026-04-13', name: 'วันสงกรานต์' },
  ];

  const adminUser: SafeUser = {
    id: 'EMP-ADMIN',
    name: 'รุจน์ แอดมิน',
    englishName: 'Rut Admin',
    email: 'rut@dbcgroup.asia',
    role: 'admin',
    department: 'Management (Admin)',
    position: 'System Administrator',
    startDate: '2023-01-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const cLevelUser: SafeUser = {
    id: 'EMP-CEO',
    name: 'ผู้บริหาร ซีเลเวล',
    englishName: 'CEO User',
    email: 'ceo@dbcgroup.asia',
    role: 'c_level',
    department: 'Executive (C-Level)',
    position: 'CEO',
    startDate: '',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const hrUser: SafeUser = {
    id: 'EMP-HR',
    name: 'ศิริพร เอชอาร์',
    englishName: 'Siriporn HR',
    email: 'hr@dbcgroup.asia',
    role: 'hr',
    department: 'สำนักงาน',
    position: 'HR Manager',
    startDate: '2022-01-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const empIt: SafeUser = {
    id: 'EMP-IT-1',
    name: 'นัท ไอที',
    englishName: 'Nat IT',
    email: 'nat.it@dbcgroup.asia',
    role: 'employee',
    department: 'IT',
    position: 'Developer',
    startDate: '2024-01-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  const empAe: SafeUser = {
    id: 'EMP-AE-1',
    name: 'บี เออี',
    englishName: 'Bee AE',
    email: 'bee.ae@dbcgroup.asia',
    role: 'employee',
    department: 'AE',
    position: 'Account Executive',
    startDate: '2024-01-01',
    quotas: STANDARD_LEAVE_QUOTAS,
  };

  // Cross-month leave: Mon 2026-03-30 to Fri 2026-04-03 (5 working days: 2 in March, 3 in April)
  const crossMonthVacation: LeaveRequest = {
    id: 'LV-CROSS-1',
    userId: empIt.id,
    userName: empIt.name,
    requesterRole: 'employee',
    department: empIt.department,
    leaveType: 'vacation',
    durationType: 'full',
    startDate: '2026-03-30',
    endDate: '2026-04-03',
    totalDays: 5,
    reason: 'ลาพักร้อนข้ามเดือน',
    status: 'approved',
    createdAt: '2026-03-20T09:00:00.000Z',
  };

  // April half-day sick leave (0.5 day on 2026-04-07)
  const aprilSickHalf: LeaveRequest = {
    id: 'LV-APR-SICK',
    userId: empAe.id,
    userName: empAe.name,
    requesterRole: 'employee',
    department: empAe.department,
    leaveType: 'sick',
    durationType: 'half_morning',
    startDate: '2026-04-07',
    endDate: '2026-04-07',
    totalDays: 0.5,
    reason: 'หาหมอช่วงเช้า',
    status: 'approved',
    createdAt: '2026-04-07T08:00:00.000Z',
  };

  // April pending personal hourly leave (2 hours = 0.25 day on 2026-04-08)
  const aprilPendingHourly: LeaveRequest = {
    id: 'LV-APR-PEND',
    userId: empAe.id,
    userName: empAe.name,
    requesterRole: 'employee',
    department: empAe.department,
    leaveType: 'personal',
    durationType: 'hourly',
    startDate: '2026-04-08',
    endDate: '2026-04-08',
    leaveHours: 2,
    startTime: '09:00',
    endTime: '11:00',
    totalDays: 0.25,
    reason: 'ติดต่อธนาคาร',
    status: 'pending_hr',
    createdAt: '2026-04-07T10:00:00.000Z',
  };

  // January leave (outside April range)
  const janSick: LeaveRequest = {
    id: 'LV-JAN-1',
    userId: empIt.id,
    userName: empIt.name,
    requesterRole: 'employee',
    department: empIt.department,
    leaveType: 'sick',
    durationType: 'full',
    startDate: '2026-01-15',
    endDate: '2026-01-16',
    totalDays: 2,
    reason: 'ไข้หวัดเดือนมกราคม',
    status: 'approved',
    createdAt: '2026-01-14T09:00:00.000Z',
  };

  const allLeaves = [crossMonthVacation, aprilSickHalf, aprilPendingHourly, janSick];

  it('accurately calculates partial cross-boundary leave days and month breakdown within a custom date range', () => {
    expect(
      getLeaveDaysInDateRange(crossMonthVacation, '2026-04-01', '2026-04-30', holidays)
    ).toBe(3);
    expect(
      getLeaveDaysInDateRange(crossMonthVacation, '2026-03-01', '2026-03-31', holidays)
    ).toBe(2);
    expect(
      getLeaveDaysInDateRange(janSick, '2026-04-01', '2026-04-30', holidays)
    ).toBe(0);
    expect(
      getLeaveDaysInDateRange(aprilSickHalf, '2026-04-01', '2026-04-30', holidays)
    ).toBe(0.5);
    expect(
      getLeaveDaysInDateRange(aprilPendingHourly, '2026-04-01', '2026-04-30', holidays)
    ).toBe(0.25);

    const byMonth = getLeaveDaysByMonthKeyInDateRange(
      crossMonthVacation,
      '2026-03-31',
      '2026-04-02',
      holidays
    );
    expect(byMonth.get('2026-03')).toBe(1);
    expect(byMonth.get('2026-04')).toBe(2);
  });

  it('filters leaves and exports Leaves CSV & Quota Summary CSV accurately for the selected date range', () => {
    const aprilLeaves = filterLeavesByDateRange(
      allLeaves,
      '2026-04-01',
      '2026-04-30',
      holidays
    );
    expect(aprilLeaves.map((l) => l.id)).toEqual([
      'LV-CROSS-1',
      'LV-APR-SICK',
      'LV-APR-PEND',
    ]);

    const leavesCsv = generateLeavesCsv(allLeaves, {
      startDate: '2026-04-01',
      endDate: '2026-04-30',
      holidays,
    });
    expect(leavesCsv).toContain('จำนวนวันในช่วงที่เลือก');
    expect(leavesCsv).toContain('LV-CROSS-1');
    expect(leavesCsv).toContain('LV-APR-SICK');
    expect(leavesCsv).toContain('LV-APR-PEND');
    expect(leavesCsv).not.toContain('LV-JAN-1');
    // Cross-month row must carry totalDays=5 and daysInRange=3
    const crossRow = leavesCsv
      .split('\r\n')
      .find((line) => line.startsWith('LV-CROSS-1'));
    expect(crossRow).toContain(',2026-03-30,2026-04-03,5,3,');

    // Quota summary for range keeps annual remainingDays while reporting range usedDays/pendingDays
    const baseItOverview = calculateUserQuotaSummary(empIt, allLeaves, 2026, holidays);
    // Annual: sick used 2 (rem 28), vacation used 5 (rem 1)
    expect(baseItOverview.quotas.sick.remainingDays).toBe(28);
    expect(baseItOverview.quotas.vacation.remainingDays).toBe(1);

    const aprilItOverview = calculateUserQuotaSummaryForDateRange(
      baseItOverview,
      allLeaves,
      '2026-04-01',
      '2026-04-30',
      holidays
    );
    // In April: sick used 0 (still rem 28 for the year), vacation used 3 (still rem 1 for the year)
    expect(aprilItOverview.quotas.sick.usedDays).toBe(0);
    expect(aprilItOverview.quotas.sick.remainingDays).toBe(28);
    expect(aprilItOverview.quotas.vacation.usedDays).toBe(3);
    expect(aprilItOverview.quotas.vacation.remainingDays).toBe(1);
    expect(aprilItOverview.totalUsed).toBe(3);

    const quotaCsv = generateQuotaSummaryCsv([aprilItOverview], {
      startDate: '2026-04-01',
      endDate: '2026-04-30',
    });
    expect(quotaCsv).toContain('ช่วงวันที่รายงาน');
    expect(quotaCsv).toContain('ใช้ไปในช่วง (ลาพักร้อน)');
    expect(quotaCsv).toContain('คงเหลือทั้งปี (ลาพักร้อน)');
    expect(quotaCsv).toContain('2026-04-01 ถึง 2026-04-30');
  });

  it('renders date-range picker, quick presets, and range-scoped KPIs/table on HrDashboardView for Admin, C-Level, and HR', () => {
    const allQuotas = [empIt, empAe].map((u) =>
      calculateUserQuotaSummary(u, allLeaves, 2026, holidays)
    );

    for (const viewer of [adminUser, cLevelUser, hrUser]) {
      const html = renderToStaticMarkup(
        <HrDashboardView
          currentUser={viewer}
          leaves={allLeaves}
          holidays={holidays}
          allQuotas={allQuotas}
          year={2026}
          initialStartDate="2026-04-01"
          initialEndDate="2026-04-30"
          onNavigateToApprovals={() => {}}
        />
      );

      // Date range inputs & quick presets
      expect(html).toContain('aria-label="วันที่เริ่มต้น"');
      expect(html).toContain('aria-label="วันที่สิ้นสุด"');
      expect(html).toContain('value="2026-04-01"');
      expect(html).toContain('value="2026-04-30"');
      expect(html).toContain('เดือนนี้');
      expect(html).toContain('เดือนที่แล้ว');
      expect(html).toContain('ไตรมาสนี้');
      expect(html).toContain('ทั้งปี 2026');
      expect(html).toContain('ใบลาในช่วงนี้ 3 รายการ');

      // KPI reflects ONLY April approved days: 3 (from cross-month) + 0.5 (half sick) = 3.5 days (2 items)
      expect(html).toContain('อนุมัติแล้วรวม (ช่วงที่เลือก)');
      expect(html).toContain('3.5');
      expect(html).toContain('วัน (2 รายการ)');

      // Export buttons present
      expect(html).toContain('Export สรุปโควต้า (Excel/CSV)');
      expect(html).toContain('Export ประวัติการลา (Excel/CSV)');
    }
  });
});
