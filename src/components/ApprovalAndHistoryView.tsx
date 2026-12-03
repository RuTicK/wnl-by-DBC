'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock,
  EyeOff,
  FileText,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  canActorManageDepartment,
  checkApprovalPermission,
  checkRejectionPermission,
  checkReturnApprovalPermission,
  checkReturnRejectionPermission,
  formatDaysWithHours,
  formatDurationLabel,
  formatThaiDate,
  getEffectiveWorkingDatesForLeave,
  getManagedDepartmentsForUser,
  getPendingApproverNames,
  hasPendingReturnRequest,
  LEAVE_TYPE_META,
  RETURN_STATUS_META,
  roundLeaveDays,
  STATUS_META,
  WORKING_HOURS_PER_DAY,
} from '@/lib/leave-utils';
import { Holiday, LeaveRequest, SafeUser } from '@/lib/types';

interface ApprovalAndHistoryViewProps {
  currentUser: SafeUser;
  users?: SafeUser[];
  leaves: LeaveRequest[];
  holidays?: Holiday[];
  onProcessLeaveAction: (
    leaveId: string,
    action: 'approve' | 'reject' | 'cancel',
    comment?: string
  ) => Promise<{ success: boolean; error?: string }>;
  onRequestLeaveReturn?: (
    leaveId: string,
    payload: {
      returnDays?: number;
      returnHours?: number;
      returnDates?: string[];
      reason: string;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  onProcessLeaveReturnAction?: (
    leaveId: string,
    action: 'approve_return' | 'reject_return',
    comment?: string
  ) => Promise<{ success: boolean; error?: string }>;
}

export default function ApprovalAndHistoryView({
  currentUser,
  users = [],
  leaves,
  holidays = [],
  onProcessLeaveAction,
  onRequestLeaveReturn,
  onProcessLeaveReturnAction,
}: ApprovalAndHistoryViewProps) {
  const [subTab, setSubTab] = useState<'ACTION_QUEUE' | 'MY_LEAVES' | 'ALL'>(
    currentUser.role === 'employee' ? 'MY_LEAVES' : 'ACTION_QUEUE'
  );
  const [comments, setComments] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [returnModalLeave, setReturnModalLeave] = useState<LeaveRequest | null>(
    null
  );
  const [returnSelectedDates, setReturnSelectedDates] = useState<string[]>([]);
  const [returnDaysInput, setReturnDaysInput] = useState<number>(1);
  const [returnHoursInput, setReturnHoursInput] = useState<number>(1);
  const [returnReason, setReturnReason] = useState<string>('');
  const [returnError, setReturnError] = useState<string | null>(null);

  useEffect(() => {
    if (!previewAttachment && !returnModalLeave) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewAttachment(null);
        if (!processingId) setReturnModalLeave(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewAttachment, returnModalLeave, processingId]);

  // รายการที่รอให้ผู้ใช้งานคนนี้กดอนุมัติตามสายบังคับบัญชา (รวมทั้งใบลาใหม่และคำขอคืนวันลา)
  const actionQueueLeaves = useMemo(() => {
    return leaves.filter(
      (l) =>
        checkApprovalPermission(l, currentUser).allowed ||
        checkReturnApprovalPermission(l, currentUser).allowed
    );
  }, [leaves, currentUser]);

  const myLeaves = useMemo(() => {
    return leaves.filter((l) => l.userId === currentUser.id);
  }, [leaves, currentUser]);

  const deptLeaves = useMemo(() => {
    if (
      currentUser.role === 'admin' ||
      currentUser.role === 'hr' ||
      currentUser.role === 'c_level'
    ) {
      return leaves;
    }
    if (currentUser.role === 'manager') {
      return leaves.filter(
        (l) =>
          canActorManageDepartment(currentUser, l.department) ||
          l.userId === currentUser.id
      );
    }
    const userDept = (currentUser.department || '').trim().toLowerCase();
    return leaves.filter((l) => {
      const leaveDept = (l.department || '').trim().toLowerCase();
      return (
        Boolean(userDept && leaveDept && userDept === leaveDept) ||
        l.userId === currentUser.id
      );
    });
  }, [leaves, currentUser]);

  const displayedLeaves = useMemo(() => {
    if (currentUser.role === 'employee') return myLeaves;
    if (subTab === 'ACTION_QUEUE') return actionQueueLeaves;
    if (subTab === 'MY_LEAVES') return myLeaves;
    return deptLeaves;
  }, [currentUser.role, subTab, actionQueueLeaves, myLeaves, deptLeaves]);

  const handleAction = async (
    leaveId: string,
    action: 'approve' | 'reject' | 'cancel'
  ) => {
    if (currentUser.role === 'employee' && action !== 'cancel') {
      setFeedback({
        type: 'error',
        message: 'พนักงานไม่มีสิทธิ์อนุมัติหรือปฏิเสธใบลา (เฉพาะ Manager, HR หรือ C-Level เท่านั้น)',
      });
      return;
    }
    const targetLeave = leaves.find((l) => l.id === leaveId);
    if (
      currentUser.role === 'manager' &&
      action !== 'cancel' &&
      targetLeave
    ) {
      if (!canActorManageDepartment(currentUser, targetLeave.department)) {
        const managedList = getManagedDepartmentsForUser(currentUser);
        setFeedback({
          type: 'error',
          message: `หัวหน้าแผนก (${managedList.join(', ') || currentUser.department}) ไม่มีสิทธิ์ดำเนินการกับใบลาของแผนกอื่น (${targetLeave.department})`,
        });
        return;
      }
    }
    if (action === 'approve' && targetLeave) {
      const perm = checkApprovalPermission(targetLeave, currentUser);
      if (!perm.allowed) {
        setFeedback({
          type: 'error',
          message: perm.error || 'คุณไม่มีสิทธิ์อนุมัติใบลานี้',
        });
        return;
      }
    }
    if (action === 'reject' && targetLeave) {
      const perm = checkRejectionPermission(targetLeave, currentUser);
      if (!perm.allowed) {
        setFeedback({
          type: 'error',
          message: perm.error || 'คุณไม่มีสิทธิ์ปฏิเสธใบลานี้',
        });
        return;
      }
    }
    setFeedback(null);
    setProcessingId(leaveId);
    try {
      const comment = comments[leaveId] || '';
      const res = await onProcessLeaveAction(leaveId, action, comment);
      if (!res.success) {
        setFeedback({
          type: 'error',
          message: res.error || 'ไม่สามารถดำเนินการได้',
        });
      } else {
        const msg =
          action === 'approve'
            ? 'อนุมัติคำขอเรียบร้อยแล้ว'
            : action === 'reject'
              ? 'ปฏิเสธคำขอเรียบร้อยแล้ว'
              : 'ยกเลิกคำขอเรียบร้อยแล้ว';
        setFeedback({ type: 'success', message: msg });
        setComments((prev) => ({ ...prev, [leaveId]: '' }));
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenReturnModal = (leave: LeaveRequest) => {
    setReturnError(null);
    setReturnReason('');
    if (leave.durationType === 'hourly') {
      const currentHrs =
        leave.leaveHours && leave.leaveHours > 0
          ? leave.leaveHours
          : Math.max(1, Math.round(leave.totalDays * WORKING_HOURS_PER_DAY));
      setReturnHoursInput(currentHrs);
      setReturnDaysInput(leave.totalDays);
      setReturnSelectedDates([leave.startDate]);
    } else if (
      leave.durationType === 'half_morning' ||
      leave.durationType === 'half_afternoon'
    ) {
      setReturnDaysInput(0.5);
      setReturnSelectedDates([leave.startDate]);
    } else {
      const workingDates = getEffectiveWorkingDatesForLeave(leave, holidays);
      if (workingDates.length > 1) {
        // ค่าเริ่มต้นเลือกวันสุดท้าย (กรณีตัวอย่าง จอง 2 วัน ธุระเสร็จก่อนวันที่ 2 มาทำงาน -> คืน 1 วัน)
        setReturnSelectedDates([workingDates[workingDates.length - 1]]);
        setReturnDaysInput(1);
      } else {
        setReturnSelectedDates(workingDates);
        setReturnDaysInput(leave.totalDays >= 1 ? 1 : leave.totalDays);
      }
    }
    setReturnModalLeave(leave);
  };

  const handleSubmitReturnRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalLeave || !onRequestLeaveReturn) return;
    if (!returnReason.trim()) {
      setReturnError(
        'กรุณาระบุเหตุผลการขอคืนวันลา (เช่น ธุระเสร็จก่อนกำหนด กลับมาทำงานตามปกติ)'
      );
      return;
    }

    const workingDates = getEffectiveWorkingDatesForLeave(
      returnModalLeave,
      holidays
    );
    let payload: {
      returnDays?: number;
      returnHours?: number;
      returnDates?: string[];
      reason: string;
    };

    if (returnModalLeave.durationType === 'hourly') {
      const maxHrs =
        returnModalLeave.leaveHours && returnModalLeave.leaveHours > 0
          ? returnModalLeave.leaveHours
          : Math.max(
              1,
              Math.round(returnModalLeave.totalDays * WORKING_HOURS_PER_DAY)
            );
      payload = {
        returnHours: returnHoursInput,
        returnDays: roundLeaveDays(returnHoursInput / WORKING_HOURS_PER_DAY),
        ...(returnHoursInput === maxHrs
          ? { returnDates: [returnModalLeave.startDate] }
          : {}),
        reason: returnReason.trim(),
      };
    } else if (
      returnModalLeave.durationType === 'half_morning' ||
      returnModalLeave.durationType === 'half_afternoon'
    ) {
      payload = {
        returnDays: 0.5,
        returnDates: [returnModalLeave.startDate],
        reason: returnReason.trim(),
      };
    } else if (workingDates.length > 1) {
      if (returnSelectedDates.length === 0) {
        setReturnError('กรุณาเลือกอย่างน้อย 1 วันที่ต้องการขอคืนวันลา');
        return;
      }
      payload = {
        returnDates: [...returnSelectedDates].sort(),
        returnDays: returnSelectedDates.length,
        reason: returnReason.trim(),
      };
    } else {
      payload = {
        returnDays: returnDaysInput,
        ...(returnDaysInput >= 1 && workingDates.length === 1
          ? { returnDates: workingDates }
          : {}),
        reason: returnReason.trim(),
      };
    }

    setProcessingId(returnModalLeave.id);
    setReturnError(null);
    try {
      const res = await onRequestLeaveReturn(returnModalLeave.id, payload);
      if (!res.success) {
        setReturnError(res.error || 'ไม่สามารถยื่นคำขอคืนวันลาได้');
      } else {
        setReturnModalLeave(null);
        setFeedback({
          type: 'success',
          message:
            'ยื่นคำขอคืนวันลาเรียบร้อยแล้ว ระบบได้ส่งอีเมลแจ้งผู้อนุมัติเพื่อพิจารณาคืนโควต้าให้คุณแล้ว',
        });
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleReturnDecision = async (
    leaveId: string,
    action: 'approve_return' | 'reject_return'
  ) => {
    if (!onProcessLeaveReturnAction) return;
    setFeedback(null);
    setProcessingId(leaveId);
    try {
      const comment = comments[leaveId] || '';
      const res = await onProcessLeaveReturnAction(leaveId, action, comment);
      if (!res.success) {
        setFeedback({
          type: 'error',
          message: res.error || 'ไม่สามารถดำเนินการกับคำขอคืนวันลาได้',
        });
      } else {
        setFeedback({
          type: 'success',
          message:
            action === 'approve_return'
              ? 'อนุมัติคำขอคืนวันลาเรียบร้อยแล้ว'
              : 'ไม่อนุมัติคำขอคืนวันลาเรียบร้อยแล้ว',
        });
        setComments((prev) => ({ ...prev, [leaveId]: '' }));
      }
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Segmented Tabs */}
      {currentUser.role === 'employee' ? (
        <div className="flex items-center justify-between border-b border-slate-200/75 pb-3.5">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Clock className="h-4.5 w-4.5 text-[#0066FF]" />
            <span>ประวัติการลาของฉัน</span>
            <span className="rounded-full bg-slate-100 border border-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
              {myLeaves.length}
            </span>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto no-scrollbar momentum-scroll pb-1">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/60 p-1">
            <button
              type="button"
              onClick={() => setSubTab('ACTION_QUEUE')}
              className={`rounded-lg px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition flex items-center gap-2 cursor-pointer min-h-[38px] shrink-0 ${
                subTab === 'ACTION_QUEUE'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <ShieldCheck
                className={`h-4 w-4 ${
                  subTab === 'ACTION_QUEUE' ? 'text-[#0066FF]' : 'text-slate-400'
                }`}
              />
              <span>รอฉันอนุมัติ</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  subTab === 'ACTION_QUEUE'
                    ? actionQueueLeaves.length > 0
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                    : actionQueueLeaves.length > 0
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200/80 text-slate-500'
                }`}
              >
                {actionQueueLeaves.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('MY_LEAVES')}
              className={`rounded-lg px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition flex items-center gap-2 cursor-pointer min-h-[38px] shrink-0 ${
                subTab === 'MY_LEAVES'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Clock
                className={`h-4 w-4 ${
                  subTab === 'MY_LEAVES' ? 'text-[#0066FF]' : 'text-slate-400'
                }`}
              />
              <span>ประวัติการลาของฉัน ({myLeaves.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('ALL')}
              className={`rounded-lg px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition flex items-center gap-2 cursor-pointer min-h-[38px] shrink-0 ${
                subTab === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <UserCheck
                className={`h-4 w-4 ${
                  subTab === 'ALL' ? 'text-[#0066FF]' : 'text-slate-400'
                }`}
              />
              <span>
                {currentUser.role === 'admin' ||
                currentUser.role === 'hr' ||
                currentUser.role === 'c_level'
                  ? `ทั้งหมด (${leaves.length})`
                  : `แผนก ${currentUser.department} (${deptLeaves.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 animate-ui-slide-up ${
            feedback.type === 'success'
              ? 'border-emerald-200/80 bg-emerald-50/80 text-emerald-800'
              : 'border-rose-200/80 bg-rose-50/80 text-rose-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-75 hover:opacity-100 ml-4 cursor-pointer shrink-0"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Leave Cards List */}
      {displayedLeaves.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200/75 p-12 text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 border border-slate-200/70 text-slate-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-slate-500">
            ไม่มีรายการใบลาในหมวดหมู่นี้
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedLeaves.map((lv) => {
            const typeMeta =
              LEAVE_TYPE_META[lv.leaveType] || LEAVE_TYPE_META.vacation;
            const statusMeta =
              STATUS_META[lv.status] || STATUS_META.pending_manager;
            const approvePerm = checkApprovalPermission(lv, currentUser);
            const rejectPerm = checkRejectionPermission(lv, currentUser);
            const returnApprovePerm = checkReturnApprovalPermission(
              lv,
              currentUser
            );
            const returnRejectPerm = checkReturnRejectionPermission(
              lv,
              currentUser
            );
            const canCancel =
              lv.userId === currentUser.id &&
              (lv.status === 'pending_manager' ||
                lv.status === 'pending_c_level' ||
                lv.status === 'pending_hr');
            const canRequestReturn =
              Boolean(onRequestLeaveReturn) &&
              lv.userId === currentUser.id &&
              lv.status === 'approved' &&
              lv.totalDays > 0 &&
              !hasPendingReturnRequest(lv) &&
              lv.returnRequest?.status !== 'approved';

            const isCLevelStep1Workflow =
              lv.requesterRole === 'manager' ||
              lv.requesterRole === 'hr' ||
              lv.status === 'pending_c_level' ||
              Boolean(lv.cLevelApproval);
            const step1Approval = lv.cLevelApproval || lv.managerApproval;

            return (
              <div
                key={lv.id}
                className="rounded-2xl bg-white border border-slate-200/75 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300/80 transition space-y-4"
              >
                {/* Top Row: Requester Info, Dates, and Status Pill */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3 min-w-0">
                    <span
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold self-start sm:shrink-0 sm:mt-0.5 leading-snug ${typeMeta.badgeClass}`}
                    >
                      {typeMeta.label}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-base sm:text-lg text-slate-900 tracking-tight">
                          {lv.userName}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          แผนก {lv.department}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          #{lv.id}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600 mt-1 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                        <span>
                          <strong className="text-slate-800 font-semibold">
                            {formatThaiDate(lv.startDate)}
                            {lv.endDate !== lv.startDate
                              ? ` – ${formatThaiDate(lv.endDate)}`
                              : ''}
                          </strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <span>{formatDurationLabel(lv)}</span>
                        <span className="text-slate-300">·</span>
                        <strong className="text-[#0066FF] font-bold tabular-nums">
                          รวมสุทธิ {formatDaysWithHours(lv.totalDays)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1.5 self-start shrink-0">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    {(lv.status === 'pending_manager' ||
                      lv.status === 'pending_c_level' ||
                      lv.status === 'pending_hr') &&
                      (() => {
                        const waitingNames = getPendingApproverNames(lv, users);
                        if (waitingNames.length === 0) return null;
                        return (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                            <UserCheck className="h-3 w-3 text-[#0066FF] shrink-0" />
                            รอจาก: {waitingNames.join(', ')}
                          </span>
                        );
                      })()}
                    {lv.cLevelNotifiedAt && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                        <BellRing className="h-3 w-3 text-amber-600" />
                        แจ้งเตือน C-Level แล้ว
                      </span>
                    )}
                  </div>
                </div>

                {/* Middle Row: Reason & Clean 2-Step Approval Stepper */}
                {(() => {
                  const step1Approved = Boolean(step1Approval);
                  const skipsStep1 =
                    !step1Approved &&
                    (lv.requesterRole === 'c_level' ||
                      lv.requesterRole === 'admin');
                  const isStep1Pending =
                    !step1Approved &&
                    !skipsStep1 &&
                    (lv.status === 'pending_manager' ||
                      lv.status === 'pending_c_level');
                  const isStep1Rejected =
                    !step1Approved && !skipsStep1 && lv.status === 'rejected';
                  const isStep1Cancelled =
                    !step1Approved && !skipsStep1 && lv.status === 'cancelled';

                  const step2Approved = Boolean(lv.hrApproval);
                  const isStep2Pending =
                    !step2Approved && lv.status === 'pending_hr';
                  const isStep2Rejected =
                    !step2Approved &&
                    lv.status === 'rejected' &&
                    (step1Approved || skipsStep1);
                  const isStep2StoppedAtStep1 =
                    !step2Approved &&
                    lv.status === 'rejected' &&
                    !step1Approved &&
                    !skipsStep1;
                  const isStep2Cancelled =
                    !step2Approved && lv.status === 'cancelled';

                  return (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch text-xs sm:text-sm">
                      {/* Left: Reason & Location */}
                      <div className="xl:col-span-5 space-y-2.5 rounded-xl bg-slate-50/75 p-4 border border-slate-200/60 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="font-semibold text-slate-400 text-[11px] uppercase tracking-wider">
                            เหตุผลการลา
                          </div>

                          {lv.locationDetail && (
                            <div className="flex items-center gap-2 rounded-lg bg-teal-50/80 border border-teal-200/70 px-3 py-2 text-teal-900 font-medium text-xs">
                              <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                              <span>สถานที่/ลูกค้า: {lv.locationDetail}</span>
                            </div>
                          )}

                          {lv.isRedacted ? (
                            <div className="flex items-center gap-1.5 text-slate-400 italic text-xs sm:text-sm">
                              <EyeOff className="h-4 w-4 shrink-0" />
                              <span>
                                เหตุผลส่วนตัว (ซ่อนข้อมูลตาม PDPA)
                              </span>
                            </div>
                          ) : (
                            <p className="text-slate-700 leading-relaxed">
                              {lv.reason}
                            </p>
                          )}
                        </div>

                        {!lv.isRedacted && lv.attachmentUrl && (
                          <div className="pt-2.5 border-t border-slate-200/60 flex items-center gap-3">
                            {lv.attachmentUrl.startsWith('data:image/') ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewAttachment({
                                    url: lv.attachmentUrl!,
                                    name: lv.attachmentName || 'ใบรับรองแพทย์',
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200/70 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/80 transition cursor-pointer"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>
                                  {lv.leaveType === 'sick'
                                    ? 'ดูรูปใบรับรองแพทย์'
                                    : 'ดูรูปหลักฐานแนบ'}
                                </span>
                              </button>
                            ) : (
                              <a
                                href={lv.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200/70 px-3 py-1.5 text-xs font-semibold text-[#0066FF] hover:bg-blue-100/80 transition"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>ดูเอกสารแนบ</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Right: Clean Visual 2-Step Approval Stepper */}
                      <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Step 1 Box */}
                        <div
                          className={`rounded-xl border p-4 flex flex-col justify-between transition ${
                            step1Approved
                              ? 'border-emerald-200/80 bg-emerald-50/35'
                              : isStep1Pending
                                ? 'border-amber-200/90 bg-amber-50/40'
                                : isStep1Rejected
                                  ? 'border-rose-200/80 bg-rose-50/35'
                                  : 'border-slate-200/70 bg-slate-50/60'
                          }`}
                        >
                          <div className="space-y-2.5">
                            <div className="font-semibold text-slate-900 flex items-center justify-between gap-2 text-xs">
                              <span className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold shrink-0 ${
                                    step1Approved
                                      ? 'bg-emerald-600 text-white'
                                      : isStep1Pending
                                        ? 'bg-amber-500 text-white'
                                        : isStep1Rejected
                                          ? 'bg-rose-500 text-white'
                                          : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  1
                                </span>
                                <span className="truncate">
                                  {isCLevelStep1Workflow
                                    ? 'ขั้น 1: ผู้บริหาร (C-Level)'
                                    : 'ขั้น 1: หัวหน้าแผนก'}
                                </span>
                              </span>
                              {step1Approved ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px] bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  <CheckCircle2 className="h-3 w-3" /> อนุมัติแล้ว
                                </span>
                              ) : skipsStep1 ? (
                                <span className="inline-flex items-center gap-1 text-slate-500 font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  ข้ามขั้น 1
                                </span>
                              ) : isStep1Rejected ? (
                                <span className="inline-flex items-center gap-1 text-rose-700 font-semibold text-[11px] bg-rose-50 border border-rose-200/70 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  <XCircle className="h-3 w-3" /> ไม่อนุมัติ
                                </span>
                              ) : isStep1Cancelled ? (
                                <span className="inline-flex items-center gap-1 text-slate-500 font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  ยกเลิกแล้ว
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-800 font-semibold text-[11px] bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  <Clock className="h-3 w-3" /> รออนุมัติ
                                </span>
                              )}
                            </div>

                            {step1Approval ? (
                              <div className="text-xs text-slate-600 space-y-1.5">
                                <div>
                                  อนุมัติโดย:{' '}
                                  <strong className="text-slate-900 font-semibold">
                                    {step1Approval.approvedByName}
                                  </strong>
                                </div>
                                {step1Approval.comment && (
                                  <div className="text-xs text-slate-600 bg-white rounded-lg p-2 border border-slate-200/60">
                                    &ldquo;{step1Approval.comment}&rdquo;
                                  </div>
                                )}
                              </div>
                            ) : skipsStep1 ? (
                              <div className="text-xs text-slate-500">
                                ส่งตรงให้ฝ่ายบุคคล (HR) รับทราบ/บันทึกข้อมูล
                              </div>
                            ) : isStep1Rejected ? (
                              <div className="text-xs text-rose-700">
                                คำขอไม่ได้รับการอนุมัติในขั้นที่ 1
                              </div>
                            ) : isStep1Cancelled ? (
                              <div className="text-xs text-slate-500">
                                ผู้ยื่นคำขอได้ยกเลิกใบลาแล้ว
                              </div>
                            ) : (
                              <div className="text-xs text-amber-900/85 space-y-1">
                                <div>
                                  {isCLevelStep1Workflow
                                    ? 'รอ C-Level อนุมัติ'
                                    : `รอหัวหน้าฝ่าย ${lv.department} อนุมัติ`}
                                </div>
                                {(() => {
                                  const step1Names = getPendingApproverNames(lv, users, {
                                    forStep: 'step1',
                                  });
                                  if (step1Names.length === 0) return null;
                                  return (
                                    <div className="font-semibold text-amber-950">
                                      รอการอนุมัติจาก: {step1Names.join(', ')}
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Step 2 Box */}
                        <div
                          className={`rounded-xl border p-4 flex flex-col justify-between transition ${
                            step2Approved
                              ? 'border-emerald-200/80 bg-emerald-50/35'
                              : isStep2Pending
                                ? 'border-blue-200/90 bg-blue-50/40'
                                : isStep2Rejected
                                  ? 'border-rose-200/80 bg-rose-50/35'
                                  : 'border-slate-200/70 bg-slate-50/60'
                          }`}
                        >
                          <div className="space-y-2.5">
                            <div className="font-semibold text-slate-900 flex items-center justify-between gap-2 text-xs">
                              <span className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold shrink-0 ${
                                    step2Approved
                                      ? 'bg-emerald-600 text-white'
                                      : isStep2Pending
                                        ? 'bg-[#0066FF] text-white'
                                        : isStep2Rejected
                                          ? 'bg-rose-500 text-white'
                                          : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  2
                                </span>
                                <span className="truncate">
                                  {lv.requesterRole === 'hr'
                                    ? 'ขั้น 2: HR สำรอง'
                                    : 'ขั้น 2: ฝ่ายบุคคล (HR)'}
                                </span>
                              </span>
                              {step2Approved ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px] bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  <CheckCircle2 className="h-3 w-3" /> อนุมัติแล้ว
                                </span>
                              ) : isStep2Pending ? (
                                <span className="inline-flex items-center gap-1 text-blue-700 font-semibold text-[11px] bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  <Clock className="h-3 w-3" /> รออนุมัติ
                                </span>
                              ) : isStep2Cancelled ? (
                                <span className="inline-flex items-center gap-1 text-slate-500 font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  ยกเลิกแล้ว
                                </span>
                              ) : isStep2Rejected ? (
                                <span className="inline-flex items-center gap-1 text-rose-700 font-semibold text-[11px] bg-rose-50 border border-rose-200/70 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  <XCircle className="h-3 w-3" /> ไม่อนุมัติ
                                </span>
                              ) : isStep2StoppedAtStep1 ? (
                                <span className="inline-flex items-center gap-1 text-slate-500 font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  สิ้นสุดขั้น 1
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-slate-400 font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                  รอขั้น 1
                                </span>
                              )}
                            </div>

                            {lv.hrApproval ? (
                              <div className="text-xs text-slate-600 space-y-1.5">
                                <div>
                                  อนุมัติโดย:{' '}
                                  <strong className="text-slate-900 font-semibold">
                                    {lv.hrApproval.approvedByName}
                                  </strong>
                                </div>
                                {lv.hrApproval.comment && (
                                  <div className="text-xs text-slate-600 bg-white rounded-lg p-2 border border-slate-200/60">
                                    &ldquo;{lv.hrApproval.comment}&rdquo;
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div
                                className={`text-xs space-y-1 ${
                                  isStep2Rejected ? 'text-rose-700' : 'text-slate-500'
                                }`}
                              >
                                <div>
                                  {isStep2Pending
                                    ? lv.requesterRole === 'hr'
                                      ? 'รอ HR สำรองอนุมัติ'
                                      : 'รอ HR อนุมัติ'
                                    : isStep2Cancelled
                                      ? 'คำขอถูกยกเลิกแล้ว'
                                      : isStep2Rejected
                                        ? 'คำขอไม่ได้รับการอนุมัติในขั้นที่ 2'
                                        : isStep2StoppedAtStep1
                                          ? 'คำขอสิ้นสุดที่ขั้นที่ 1 (ไม่ถึงขั้นตอน HR)'
                                          : 'รอขั้น 1'}
                                </div>
                                {isStep2Pending &&
                                  (() => {
                                    const step2Names = getPendingApproverNames(lv, users, {
                                      forStep: 'step2',
                                    });
                                    if (step2Names.length === 0) return null;
                                    return (
                                      <div className="font-semibold text-blue-900">
                                        รอการอนุมัติจาก: {step2Names.join(', ')}
                                      </div>
                                    );
                                  })()}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {lv.rejectedBy && (
                  <div className="rounded-xl bg-rose-50/80 border border-rose-200/80 p-3.5 text-xs sm:text-sm text-rose-900">
                    <strong className="font-semibold text-rose-950">
                      ไม่อนุมัติโดย {lv.rejectedBy.userName}:
                    </strong>{' '}
                    {lv.rejectedBy.reason}
                  </div>
                )}

                {/* Leave Return / Quota Refund Section (คำขอคืนวันลา) */}
                {lv.returnRequest && (
                  <div
                    className={`rounded-xl border p-4 space-y-2.5 text-xs sm:text-sm ${
                      lv.returnRequest.status === 'approved'
                        ? 'border-emerald-200/80 bg-emerald-50/45'
                        : lv.returnRequest.status === 'rejected'
                          ? 'border-rose-200/80 bg-rose-50/45'
                          : 'border-indigo-200/80 bg-indigo-50/45'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <RotateCcw className="h-4 w-4 text-indigo-600 shrink-0" />
                        <span>
                          คำขอคืนวันลา (+{formatDaysWithHours(lv.returnRequest.returnDays)})
                        </span>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          RETURN_STATUS_META[lv.returnRequest.status].badgeClass
                        }`}
                      >
                        {RETURN_STATUS_META[lv.returnRequest.status].label}
                      </span>
                    </div>

                    <div className="text-xs text-slate-700 space-y-1">
                      {lv.returnRequest.returnDates &&
                        lv.returnRequest.returnDates.length > 0 && (
                          <div>
                            <span className="font-semibold text-slate-800">
                              วันที่กลับมาทำงาน/ขอคืน:
                            </span>{' '}
                            {lv.returnRequest.returnDates
                              .map((d) => formatThaiDate(d, true))
                              .join(', ')}
                          </div>
                        )}
                      <div>
                        <span className="font-semibold text-slate-800">
                          เหตุผลขอคืนวันลา:
                        </span>{' '}
                        {lv.returnRequest.reason}
                      </div>
                      {hasPendingReturnRequest(lv) &&
                        (() => {
                          const returnApproverNames = getPendingApproverNames(lv, users, {
                            forReturn: true,
                          });
                          if (returnApproverNames.length === 0) return null;
                          return (
                            <div className="font-semibold text-indigo-800">
                              รอการอนุมัติคืนวันลาจาก: {returnApproverNames.join(', ')}
                            </div>
                          );
                        })()}
                      {(lv.returnRequest.managerApproval ||
                        lv.returnRequest.cLevelApproval) && (
                        <div className="text-emerald-700">
                          ✓ อนุมัติคืนวันลาขั้น 1 โดย{' '}
                          <strong>
                            {lv.returnRequest.cLevelApproval?.approvedByName ||
                              lv.returnRequest.managerApproval?.approvedByName}
                          </strong>
                        </div>
                      )}
                      {lv.returnRequest.hrApproval && (
                        <div className="text-emerald-700">
                          ✓ อนุมัติคืนโควต้าขั้น 2 โดย{' '}
                          <strong>{lv.returnRequest.hrApproval.approvedByName}</strong>
                        </div>
                      )}
                      {lv.returnRequest.rejectedBy && (
                        <div className="text-rose-700">
                          ✕ ไม่อนุมัติโดย{' '}
                          <strong>{lv.returnRequest.rejectedBy.userName}</strong>:{' '}
                          {lv.returnRequest.rejectedBy.reason}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Bottom Action Controls (Approve / Reject / Return / Cancel) */}
                {((currentUser.role !== 'employee' &&
                  (approvePerm.allowed ||
                    rejectPerm.allowed ||
                    returnApprovePerm.allowed ||
                    returnRejectPerm.allowed)) ||
                  canCancel ||
                  canRequestReturn) && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-3.5 border-t border-slate-100">
                    {currentUser.role !== 'employee' &&
                    (approvePerm.allowed || rejectPerm.allowed) ? (
                      <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={comments[lv.id] || ''}
                          onChange={(e) =>
                            setComments((prev) => ({
                              ...prev,
                              [lv.id]: e.target.value,
                            }))
                          }
                          placeholder="หมายเหตุการอนุมัติ / เหตุผลที่ไม่อนุมัติ (ถ้ามี)..."
                          className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0066FF] focus:bg-white focus:outline-hidden min-h-[42px] transition"
                        />

                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                          {approvePerm.allowed && (
                            <button
                              type="button"
                              disabled={processingId === lv.id}
                              onClick={() => {
                                if (window.confirm('ยืนยันการอนุมัติคำขอใบลาของ ' + lv.userName + ' ใช่หรือไม่?')) {
                                  handleAction(lv.id, 'approve');
                                }
                              }}
                              className="w-full sm:w-auto rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-white disabled:opacity-50 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs min-h-[42px]"
                            >
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <span className="sm:hidden truncate">
                                {approvePerm.step === 'manager' || approvePerm.step === 'c_level'
                                  ? 'อนุมัติ (ขั้น 1)'
                                  : 'อนุมัติ (ขั้น 2)'}
                              </span>
                              <span className="hidden sm:inline truncate">
                                {approvePerm.step === 'manager'
                                  ? 'อนุมัติขั้นที่ 1 (Manager -> HR)'
                                  : approvePerm.step === 'c_level'
                                    ? 'อนุมัติขั้นที่ 1 (C-Level -> HR)'
                                    : 'อนุมัติขั้นที่ 2 (ตัดโควต้า)'}
                              </span>
                            </button>
                          )}

                          {rejectPerm.allowed && (
                            <button
                              type="button"
                              disabled={processingId === lv.id}
                              onClick={() => {
                                if (window.confirm('ยืนยันการไม่อนุมัติคำขอนี้ใช่หรือไม่?')) {
                                  handleAction(lv.id, 'reject');
                                }
                              }}
                              className="w-full sm:w-auto rounded-xl border border-rose-200 bg-white hover:bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-rose-600 disabled:opacity-50 transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] active:scale-[0.98]"
                            >
                              <XCircle className="h-4 w-4 shrink-0" />
                              <span>ไม่อนุมัติ</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : currentUser.role !== 'employee' &&
                      (returnApprovePerm.allowed || returnRejectPerm.allowed) &&
                      onProcessLeaveReturnAction ? (
                      <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={comments[lv.id] || ''}
                          onChange={(e) =>
                            setComments((prev) => ({
                              ...prev,
                              [lv.id]: e.target.value,
                            }))
                          }
                          placeholder="หมายเหตุการอนุมัติคืนวันลา / เหตุผลที่ไม่อนุมัติ (ถ้ามี)..."
                          className="flex-1 rounded-xl border border-indigo-200 bg-indigo-50/40 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 hover:border-indigo-300 focus:border-[#0066FF] focus:bg-white focus:outline-hidden min-h-[42px] transition"
                        />

                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                          {returnApprovePerm.allowed && (
                            <button
                              type="button"
                              disabled={processingId === lv.id}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `ยืนยันอนุมัติคำขอคืนวันลาของ ${lv.userName} (+${formatDaysWithHours(lv.returnRequest?.returnDays || 0)}) ใช่หรือไม่?`
                                  )
                                ) {
                                  handleReturnDecision(lv.id, 'approve_return');
                                }
                              }}
                              className="w-full sm:w-auto rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-white disabled:opacity-50 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs min-h-[42px]"
                            >
                              <RotateCcw className="h-4 w-4 shrink-0" />
                              <span className="truncate">
                                {returnApprovePerm.step === 'hr'
                                  ? 'อนุมัติคืนวันลา (คืนโควต้า)'
                                  : 'อนุมัติคืนวันลา (ขั้น 1)'}
                              </span>
                            </button>
                          )}

                          {returnRejectPerm.allowed && (
                            <button
                              type="button"
                              disabled={processingId === lv.id}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    'ยืนยันไม่อนุมัติคำขอคืนวันลานี้ใช่หรือไม่?'
                                  )
                                ) {
                                  handleReturnDecision(lv.id, 'reject_return');
                                }
                              }}
                              className="w-full sm:w-auto rounded-xl border border-rose-200 bg-white hover:bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-rose-600 disabled:opacity-50 transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] active:scale-[0.98]"
                            >
                              <XCircle className="h-4 w-4 shrink-0" />
                              <span>ไม่อนุมัติคืนวันลา</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div />
                    )}

                    <div className="flex items-center gap-2 shrink-0">
                      {canRequestReturn && (
                        <button
                          type="button"
                          disabled={processingId === lv.id}
                          onClick={() => handleOpenReturnModal(lv)}
                          className="w-full sm:w-auto rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100/80 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-indigo-700 transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0 min-h-[42px]"
                        >
                          <RotateCcw className="h-4 w-4 shrink-0" />
                          <span>ขอคืนวันลา</span>
                        </button>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          disabled={processingId === lv.id}
                          onClick={() => {
                            if (window.confirm('คุณต้องการยกเลิกคำขอใบลาของตนเองใช่หรือไม่?')) {
                              handleAction(lv.id, 'cancel');
                            }
                          }}
                          className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0 min-h-[42px]"
                        >
                          <Trash2 className="h-4 w-4 shrink-0" />
                          <span>ยกเลิกใบลาของฉัน</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: ยื่นคำขอคืนวันลา (Leave Return / Quota Refund) */}
      {returnModalLeave && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ยื่นคำขอคืนวันลา"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4 animate-ui-fade"
          onClick={(e) => {
            if (e.target === e.currentTarget && !processingId) {
              setReturnModalLeave(null);
            }
          }}
        >
          <div className="relative flex h-auto max-h-[92dvh] sm:max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200/80 animate-ui-modal">
            <div className="shrink-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 shrink-0">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 tracking-tight truncate">
                    ยื่นคำขอคืนวันลา
                  </h3>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    กลับมาทำงานก่อนกำหนด เพื่อขอคืนโควต้าวันลาที่ไม่ได้ใช้จริง
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !processingId && setReturnModalLeave(null)}
                className="rounded-xl p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0 min-h-[38px] min-w-[38px] flex items-center justify-center"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitReturnRequest}
              className="flex-1 overflow-y-auto momentum-scroll p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] space-y-4 text-sm"
            >
              {returnError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200/80 p-3.5 text-xs sm:text-sm text-rose-700 font-medium"
                >
                  <AlertCircle className="h-4.5 w-4.5 text-rose-500 shrink-0 mt-0.5" />
                  <span>{returnError}</span>
                </div>
              )}

              {/* Original Leave Summary */}
              <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {LEAVE_TYPE_META[returnModalLeave.leaveType]?.label} (#{returnModalLeave.id})
                  </span>
                  <span className="font-semibold text-[#0066FF] tabular-nums">
                    ลาเดิม {formatDaysWithHours(returnModalLeave.totalDays)}
                  </span>
                </div>
                <div className="text-slate-500">
                  ช่วงวันที่เดิม: {formatThaiDate(returnModalLeave.startDate)}
                  {returnModalLeave.endDate !== returnModalLeave.startDate
                    ? ` – ${formatThaiDate(returnModalLeave.endDate)}`
                    : ''}{' '}
                  ({formatDurationLabel(returnModalLeave)})
                </div>
              </div>

              {/* Dynamic Selector based on Leave Duration Type */}
              {(() => {
                const workingDates = getEffectiveWorkingDatesForLeave(
                  returnModalLeave,
                  holidays
                );
                if (returnModalLeave.durationType === 'hourly') {
                  const maxHrs =
                    returnModalLeave.leaveHours && returnModalLeave.leaveHours > 0
                      ? returnModalLeave.leaveHours
                      : Math.max(
                          1,
                          Math.round(
                            returnModalLeave.totalDays * WORKING_HOURS_PER_DAY
                          )
                        );
                  return (
                    <div className="space-y-2">
                      <label className="block text-xs sm:text-sm font-semibold text-slate-700">
                        จำนวนชั่วโมงที่ต้องการขอคืน (สูงสุด {maxHrs} ชม.)
                      </label>
                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                        {Array.from({ length: maxHrs }, (_, i) => i + 1).map(
                          (hr) => (
                            <button
                              key={hr}
                              type="button"
                              onClick={() => {
                                setReturnHoursInput(hr);
                                setReturnDaysInput(
                                  roundLeaveDays(hr / WORKING_HOURS_PER_DAY)
                                );
                              }}
                              className={`rounded-lg border py-2 text-xs font-bold transition cursor-pointer tabular-nums ${
                                returnHoursInput === hr
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                              }`}
                            >
                              {hr} ชม.
                            </button>
                          )
                        )}
                      </div>
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200/75 px-3 py-2 text-xs font-semibold text-emerald-800">
                        โควต้าที่จะได้รับคืน: +{formatDaysWithHours(roundLeaveDays(returnHoursInput / WORKING_HOURS_PER_DAY))}
                      </div>
                    </div>
                  );
                }

                if (
                  returnModalLeave.durationType === 'half_morning' ||
                  returnModalLeave.durationType === 'half_afternoon'
                ) {
                  return (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200/75 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                      ขอคืนวันลาครึ่งวันเต็มจำนวน: +0.5 วัน ({formatThaiDate(returnModalLeave.startDate, true)})
                    </div>
                  );
                }

                if (workingDates.length > 1) {
                  return (
                    <div className="space-y-2">
                      <label className="block text-xs sm:text-sm font-semibold text-slate-700">
                        เลือกวันที่กลับมาทำงาน / ไม่ได้ลาจริง{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {workingDates.map((d) => {
                          const checked = returnSelectedDates.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() => {
                                setReturnSelectedDates((prev) =>
                                  prev.includes(d)
                                    ? prev.filter((item) => item !== d)
                                    : [...prev, d].sort()
                                );
                              }}
                              className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer flex items-center justify-between gap-2 ${
                                checked
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/15'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span>{formatThaiDate(d, true)}</span>
                              <span
                                className={`h-4 w-4 rounded-md border flex items-center justify-center text-[10px] ${
                                  checked
                                    ? 'bg-indigo-600 border-indigo-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {checked ? '✓' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200/75 px-3 py-2 text-xs font-semibold text-emerald-800">
                        โควต้าที่จะได้รับคืน: +{returnSelectedDates.length} วัน (เหลือใช้วันลาจริง{' '}
                        {Math.max(
                          0,
                          roundLeaveDays(
                            returnModalLeave.totalDays -
                              returnSelectedDates.length
                          )
                        )}{' '}
                        วัน)
                      </div>
                    </div>
                  );
                }

                // Single full day leave: return 1 day or 0.5 day
                return (
                  <div className="space-y-2">
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700">
                      จำนวนวันลาที่ต้องการขอคืน
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[0.5, 1]
                        .filter((v) => v <= returnModalLeave.totalDays)
                        .map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setReturnDaysInput(val)}
                            className={`rounded-xl border py-2.5 px-3 text-xs font-semibold transition cursor-pointer ${
                              returnDaysInput === val
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/15'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {val === 1
                              ? 'คืนเต็มวัน (+1 วัน)'
                              : 'คืนครึ่งวัน (+0.5 วัน)'}
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })()}

              {/* Reason */}
              <div className="space-y-1.5">
                <label
                  htmlFor="return-leave-reason"
                  className="block text-xs sm:text-sm font-semibold text-slate-700"
                >
                  เหตุผลการขอคืนวันลา <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="return-leave-reason"
                  rows={3}
                  value={returnReason}
                  onChange={(e) => {
                    setReturnReason(e.target.value);
                    if (returnError) setReturnError(null);
                  }}
                  placeholder="เช่น เสร็จธุระก่อนกำหนด วันที่ 2 จึงกลับมาปฏิบัติงานตามปกติ"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/10 focus:outline-hidden resize-none transition"
                  required
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={Boolean(processingId)}
                  onClick={() => setReturnModalLeave(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer min-h-[42px]"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={Boolean(processingId)}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer shadow-xs disabled:opacity-50 min-h-[42px] flex items-center justify-center gap-2"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>
                    {processingId ? 'กำลังส่งคำขอ...' : 'ยืนยันส่งคำขอคืนวันลา'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Preview Modal for Uploaded Medical Certificates */}
      {previewAttachment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ดูเอกสารแนบ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4 animate-ui-fade"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="max-w-2xl w-full rounded-2xl bg-white p-5 shadow-2xl border border-slate-200/80 space-y-3 animate-ui-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-semibold text-sm text-slate-900 truncate">
                เอกสารแนบ / ใบรับรองแพทย์: {previewAttachment.name}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition cursor-pointer shrink-0"
              >
                ปิด
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto flex justify-center bg-slate-50 rounded-xl p-2 border border-slate-200/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewAttachment.url}
                alt={previewAttachment.name}
                className="max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
