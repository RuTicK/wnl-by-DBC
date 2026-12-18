'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  FileText,
  Image as ImageIcon,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { ShimmerButton } from './TwentyFirstPrimitives';
import {
  DEMO_DEPARTMENTS,
  DEMO_LEAVE_TYPE_META,
  DEMO_ROLE_META,
  DemoLeaveItem,
  DemoLeaveType,
  DemoRole,
  DemoUser,
} from '../mock-demo-data';

type DurationOption = 'full' | 'half_morning' | 'half_afternoon' | 'hourly';

export function DemoLeaveRequestDrawer({
  open,
  darkMode,
  initialDay,
  onClose,
  onOpenPolicy,
  onSubmit,
}: {
  open: boolean;
  darkMode: boolean;
  initialDay: number;
  onClose: () => void;
  onOpenPolicy: () => void;
  onSubmit: (data: {
    leaveType: DemoLeaveType;
    durationType: DurationOption;
    hours: number;
    startDate: string;
    endDate: string;
    reason: string;
    attachmentName?: string;
  }) => void;
}) {
  const [leaveType, setLeaveType] = useState<DemoLeaveType>('sick');
  const [durationType, setDurationType] = useState<DurationOption>('full');
  const [hours, setHours] = useState(3);
  const [startTime, setStartTime] = useState('09:00');
  const [startDate, setStartDate] = useState('2026-12-28');
  const [endDate, setEndDate] = useState('2026-12-28');
  const [reason, setReason] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  useEffect(() => {
    const dd = String(initialDay).padStart(2, '0');
    setStartDate(`2026-12-${dd}`);
    setEndDate(`2026-12-${dd}`);
  }, [initialDay, open]);

  if (!open) return null;

  const endTimeHour = Math.min(18, Number(startTime.slice(0, 2)) + hours);
  const endTime = `${String(endTimeHour).padStart(2, '0')}:00`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      leaveType,
      durationType,
      hours,
      startDate,
      endDate: durationType === 'full' ? endDate : startDate,
      reason: reason.trim() || `คำขอ${DEMO_LEAVE_TYPE_META[leaveType].label} (Demo)`,
      attachmentName: attachmentName.trim() || undefined,
    });
    setReason('');
    setAttachmentName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md h-full border-l p-6 overflow-y-auto shadow-2xl ${
          darkMode
            ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between border-b pb-3.5 border-zinc-200/70 dark:border-zinc-800">
            <div>
              <h2 className="text-base font-bold">ยื่นใบลา / WFH</h2>
              <p className="text-xs text-zinc-400">
                ครบทุกฟิลด์เหมือนระบบจริง (ไม่บันทึกเข้า Google Sheet)
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenPolicy}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-500 cursor-pointer"
              >
                <BookOpen className="h-3 w-3" />
                เงื่อนไข
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Leave Types */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-400">ประเภทการลา</label>
            <div className="grid grid-cols-2 gap-2">
              {(['sick', 'personal', 'vacation', 'wfh'] as DemoLeaveType[]).map((t) => {
                const meta = DEMO_LEAVE_TYPE_META[t];
                const active = leaveType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setLeaveType(t);
                      if (t !== 'personal' && durationType === 'hourly') {
                        setDurationType('full');
                      }
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-500/10 text-blue-500'
                        : darkMode
                          ? 'border-zinc-800 bg-zinc-900 text-zinc-300'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duration Type (clean labels without parentheses) */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-400">รูปแบบช่วงเวลา</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'full', label: 'เต็มวัน' },
                  { id: 'half_morning', label: 'ครึ่งวันเช้า' },
                  { id: 'half_afternoon', label: 'ครึ่งวันบ่าย' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDurationType(d.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                    durationType === d.id
                      ? 'border-blue-500 bg-blue-500/10 text-blue-500'
                      : darkMode
                        ? 'border-zinc-800 bg-zinc-900 text-zinc-400'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {leaveType === 'personal' && (
              <button
                type="button"
                onClick={() => setDurationType('hourly')}
                className={`w-full rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                  durationType === 'hourly'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                    : darkMode
                      ? 'border-zinc-800 bg-zinc-900 text-zinc-400'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                }`}
              >
                ลากิจรายชั่วโมง (1–7 ชั่วโมง)
              </button>
            )}
          </div>

          {durationType === 'hourly' && (
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-400">
                  จำนวนชั่วโมง ({hours} ชม.)
                </label>
                <input
                  type="range"
                  min={1}
                  max={7}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="w-full accent-amber-500 mt-1"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-400">
                  ช่วงเวลา ({startTime} – {endTime})
                </label>
                <select
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className={`w-full mt-1 rounded-lg border px-2 py-1 text-xs ${
                    darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-200'
                  }`}
                >
                  {['09:00', '10:00', '11:00', '13:00', '14:00', '15:00'].map((t) => (
                    <option key={t} value={t}>
                      เริ่ม {t} น.
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Start / End Dates */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">วันที่เริ่ม</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (e.target.value > endDate) setEndDate(e.target.value);
                }}
                className={`w-full rounded-xl border px-3 py-2 text-xs tabular-nums ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">วันที่สิ้นสุด</label>
              <input
                type="date"
                value={durationType === 'full' ? endDate : startDate}
                disabled={durationType !== 'full'}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs tabular-nums disabled:opacity-50 ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              />
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-400">เหตุผล / รายละเอียด</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="ระบุเหตุผลการลา..."
              className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-hidden focus:border-blue-500 ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
          </div>

          {/* Medical Certificate / Attachment */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-400">
              {leaveType === 'sick' ? 'ใบรับรองแพทย์ (อัปโหลดรูป / ลิงก์)' : 'เอกสารประกอบ (ถ้ามี)'}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAttachmentName('medical-cert-demo.jpg')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  darkMode ? 'border-zinc-700 bg-zinc-900' : 'border-zinc-200 bg-zinc-50'
                }`}
              >
                <Upload className="h-3.5 w-3.5 text-blue-500" />
                <span>จำลองอัปโหลดรูป</span>
              </button>
              <input
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                placeholder="หรือวางลิงก์ไฟล์..."
                className={`flex-1 rounded-xl border px-3 py-2 text-xs ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              />
            </div>
          </div>

          {/* Summary Pill */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between ${
              darkMode
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                : 'bg-blue-50 border-blue-200 text-blue-700'
            }`}
          >
            <span>รวมสุทธิที่ขอลา:</span>
            <strong>
              {durationType === 'full'
                ? '1 วัน (เต็มวัน)'
                : durationType === 'hourly'
                  ? `${hours} ชั่วโมง`
                  : '4 ชั่วโมง (ครึ่งวัน)'}
            </strong>
          </div>

          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 rounded-xl border py-2.5 text-xs font-semibold cursor-pointer ${
                darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
              }`}
            >
              ยกเลิก
            </button>
            <ShimmerButton type="submit" className="flex-1 py-2.5">
              <Check className="h-4 w-4" />
              <span>ส่งใบลา</span>
            </ShimmerButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DemoPolicyModal({
  open,
  darkMode,
  onClose,
}: {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xl rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto ${
          darkMode
            ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        <div className="flex items-center justify-between border-b pb-3 border-zinc-200/70 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-blue-500" />
            <h2 className="text-base font-bold">ระเบียบและเงื่อนไขการลางาน — วันนี้ลา by DBC</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          {[
            { label: 'ลาป่วย', val: '30 วัน/ปี', sub: 'เต็มวัน / ครึ่งวัน' },
            { label: 'ลากิจ', val: '3 วัน/ปี', sub: 'รายชั่วโมง 1–7 ชม.' },
            { label: 'ลาพักร้อน', val: '6 วัน/ปี', sub: 'เต็มวัน / ครึ่งวัน' },
            { label: 'WFH', val: 'ไม่จำกัด', sub: 'ยื่นใบลาหรือเช็กอิน' },
          ].map((c) => (
            <div
              key={c.label}
              className={`rounded-xl border p-3 ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            >
              <div className="text-xs text-zinc-400">{c.label}</div>
              <div className="text-base font-bold text-blue-500 mt-0.5">{c.val}</div>
              <div className="text-[10px] text-zinc-400 mt-0.5">{c.sub}</div>
            </div>
          ))}
        </div>

        <div className="space-y-2 text-xs leading-relaxed text-zinc-400">
          <p>
            <strong className={darkMode ? 'text-zinc-100' : 'text-zinc-800'}>1. สายการอนุมัติ 2 ขั้นตอน:</strong>{' '}
            พนักงานทั่วไป → หัวหน้าฝ่าย (ขั้นที่ 1) → HR (ขั้นที่ 2) + แจ้งแชท 1 + ส่งอีเมลแจ้ง C-Level ฝ่ายสำนักงาน (สำหรับลาป่วย/ลากิจ/พักร้อน)
          </p>
          <p>
            <strong className={darkMode ? 'text-zinc-100' : 'text-zinc-800'}>2. ความเป็นส่วนตัวหน้าปฏิทิน (PDPA):</strong>{' '}
            พนักงานและหัวหน้าฝ่ายเห็นเฉพาะผู้ลาในฝ่ายตัวเอง และซ่อนเหตุผล/ใบรับรองแพทย์ของเพื่อนร่วมฝ่าย
          </p>
          <p>
            <strong className={darkMode ? 'text-zinc-100' : 'text-zinc-800'}>3. การขอคืนวันลา:</strong>{' '}
            หากใบลาอนุมัติแล้วแต่กลับมาทำงานปกติ สามารถกดปุ่ม &ldquo;ขอคืนวันลา&rdquo; เพื่อให้หัวหน้าฝ่ายและ HR อนุมัติคืนโควต้าได้
          </p>
        </div>

        <div className="flex justify-end">
          <ShimmerButton onClick={onClose}>รับทราบ</ShimmerButton>
        </div>
      </div>
    </div>
  );
}

export function DemoLeaveReturnModal({
  leave,
  darkMode,
  onClose,
  onConfirm,
}: {
  leave: DemoLeaveItem | null;
  darkMode: boolean;
  onClose: () => void;
  onConfirm: (leaveId: string, returnDays: number, reason: string) => void;
}) {
  const [returnDays, setReturnDays] = useState(1);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (leave) {
      setReturnDays(leave.totalDays);
      setReason('');
    }
  }, [leave]);

  if (!leave) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl ${
          darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-blue-500" />
            <h3 className="text-sm font-bold">ขอคืนวันลา (#{leave.id})</h3>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="text-xs text-zinc-400">
          {leave.userName} · {DEMO_LEAVE_TYPE_META[leave.leaveType].label} ({leave.dateLabel} · {leave.hoursLabel})
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-400">จำนวนวันที่ขอคืน</label>
          <select
            value={returnDays}
            onChange={(e) => setReturnDays(Number(e.target.value))}
            className={`w-full rounded-xl border px-3 py-2 text-xs ${
              darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            <option value={leave.totalDays}>คืนทั้งหมด ({leave.hoursLabel})</option>
            {leave.totalDays >= 1 && <option value={0.5}>คืนบางส่วน (4 ชั่วโมง)</option>}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-400">เหตุผลการขอคืนวันลา</label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="เช่น เสร็จธุระก่อนกำหนด กลับมาทำงานตามปกติ"
            className={`w-full rounded-xl border px-3 py-2 text-xs ${
              darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
            }`}
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
              darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
            }`}
          >
            ยกเลิก
          </button>
          <ShimmerButton
            onClick={() => {
              onConfirm(leave.id, returnDays, reason.trim() || 'กลับมาทำงานตามปกติ');
              onClose();
            }}
            className="flex-1"
          >
            ส่งคำขอคืนวันลา
          </ShimmerButton>
        </div>
      </div>
    </div>
  );
}

export function DemoEmployeeModal({
  open,
  editing,
  darkMode,
  onClose,
  onSave,
}: {
  open: boolean;
  editing: DemoUser | null;
  darkMode: boolean;
  onClose: () => void;
  onSave: (emp: DemoUser) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [secondaryEmail, setSecondaryEmail] = useState('');
  const [role, setRole] = useState<DemoRole>('employee');
  const [department, setDepartment] = useState<string>('IT');
  const [position, setPosition] = useState('');
  const [managedDepts, setManagedDepts] = useState<string[]>([]);

  useEffect(() => {
    if (editing) {
      setName(editing.name);
      setEmail(editing.email);
      setSecondaryEmail(editing.secondaryEmail || '');
      setRole(editing.role);
      setDepartment(editing.department);
      setPosition(editing.position);
      setManagedDepts(editing.managedDepartments || []);
    } else {
      setName('');
      setEmail('');
      setSecondaryEmail('');
      setRole('employee');
      setDepartment('IT');
      setPosition('Staff');
      setManagedDepts([]);
    }
  }, [editing, open]);

  if (!open) return null;

  const toggleManaged = (d: string) => {
    setManagedDepts((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto ${
          darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">
            {editing ? `แก้ไขข้อมูลพนักงาน (${editing.id})` : 'เพิ่มพนักงานใหม่'}
          </h3>
          <button type="button" onClick={onClose} className="text-zinc-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-zinc-400">ชื่อ-นามสกุล</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น สมชาย ใจดี"
              className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="font-semibold text-zinc-400">อีเมลหลัก</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@dbcgroup.asia"
                className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-400">อีเมลรอง (ถ้ามี)</label>
              <input
                value={secondaryEmail}
                onChange={(e) => setSecondaryEmail(e.target.value)}
                placeholder="name@digitalbusinessconsult.asia"
                className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-semibold text-zinc-400">บทบาท</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as DemoRole)}
                className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                {(['employee', 'manager', 'hr', 'c_level', 'admin'] as DemoRole[]).map((r) => (
                  <option key={r} value={r}>
                    {DEMO_ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-zinc-400">ฝ่าย / แผนก</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                {DEMO_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="font-semibold text-zinc-400">ตำแหน่ง</label>
            <input
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
          </div>
          {(role === 'manager' || role === 'c_level') && (
            <div>
              <label className="font-semibold text-zinc-400">
                ฝ่ายที่ดูแล / รักษาการเพิ่มเติม (Multi-Dept)
              </label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {DEMO_DEPARTMENTS.map((d) => {
                  const active = managedDepts.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleManaged(d)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'border-blue-500 bg-blue-500/15 text-blue-500'
                          : darkMode
                            ? 'border-zinc-800 text-zinc-400'
                            : 'border-zinc-200 text-zinc-500'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
              darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
            }`}
          >
            ยกเลิก
          </button>
          <ShimmerButton
            onClick={() => {
              onSave({
                id: editing?.id || `EMP-NEW-${Math.floor(10 + Math.random() * 89)}`,
                name: name.trim() || 'พนักงานใหม่ (Demo)',
                englishName: editing?.englishName || 'New Employee',
                initials: (name.trim() || 'พม').slice(0, 2),
                role,
                roleLabel: DEMO_ROLE_META[role].label,
                department: role === 'c_level' ? 'Executive (C-Level)' : department,
                managedDepartments: managedDepts.length > 0 ? managedDepts : undefined,
                position: position.trim() || 'Staff',
                email: email.trim() || 'new.staff@dbcgroup.asia',
                secondaryEmail: secondaryEmail.trim() || undefined,
                startDate: editing?.startDate || '2026-12-18',
                avatarBg: editing?.avatarBg || 'from-blue-500 to-cyan-600',
              });
              onClose();
            }}
            className="flex-1"
          >
            บันทึกข้อมูล
          </ShimmerButton>
        </div>
      </div>
    </div>
  );
}

export function DemoHolidayModal({
  open,
  darkMode,
  onClose,
  onSave,
}: {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
  onSave: (date: string, name: string) => void;
}) {
  const [date, setDate] = useState('2026-12-25');
  const [name, setName] = useState('');
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-2xl border p-6 space-y-4 shadow-2xl ${
          darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-500" />
            <h3 className="text-sm font-bold">เพิ่มวันหยุดบริษัท</h3>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-zinc-400">วันที่หยุด</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
          </div>
          <div>
            <label className="font-semibold text-zinc-400">ชื่อวันหยุด</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น วันหยุดพิเศษบริษัท"
              className={`w-full mt-1 rounded-xl border px-3 py-2 ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
              darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
            }`}
          >
            ยกเลิก
          </button>
          <ShimmerButton
            onClick={() => {
              onSave(date, name.trim() || 'วันหยุดพิเศษบริษัท');
              setName('');
              onClose();
            }}
            className="flex-1"
          >
            บันทึกวันหยุด
          </ShimmerButton>
        </div>
      </div>
    </div>
  );
}

export function DemoAttachmentModal({
  fileName,
  darkMode,
  onClose,
}: {
  fileName: string | null;
  darkMode: boolean;
  onClose: () => void;
}) {
  if (!fileName) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border p-5 space-y-3 shadow-2xl ${
          darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-bold">
            <FileText className="h-4 w-4 text-blue-500" />
            {fileName}
          </span>
          <button type="button" onClick={onClose} className="text-zinc-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div
          className={`rounded-xl border border-dashed py-12 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400 ${
            darkMode ? 'border-zinc-800 bg-zinc-900/60' : 'border-zinc-200 bg-zinc-50'
          }`}
        >
          <ImageIcon className="h-8 w-8 text-blue-500/70" />
          <span>ตัวอย่างการเปิดดูรูปใบรับรองแพทย์ (Lightbox Preview)</span>
        </div>
      </div>
    </div>
  );
}

export function DemoSystemSettingsModal({
  open,
  darkMode,
  onClose,
  onSave,
}: {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl ${
          darkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-bold">
            <Settings className="h-4 w-4 text-blue-500" />
            ตั้งค่าการเชื่อมต่อระบบ (Admin Only)
          </span>
          <button type="button" onClick={onClose} className="text-zinc-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5 text-xs">
          {[
            { name: 'Google Sheets API', val: 'เชื่อมต่อแล้ว (4 แท็บหลัก)' },
            { name: 'Google OAuth 2.0 Client ID', val: 'ตั้งค่าแล้วผ่าน ENV' },
            { name: 'SMTP Email Notification', val: 'พร้อมส่ง (hr.dbcgroup.asia)' },
            { name: 'Google Chat Webhook (แชท 1)', val: 'แจ้งเตือนเฉพาะอนุมัติขั้นสุดท้าย' },
          ].map((row) => (
            <div
              key={row.name}
              className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            >
              <span className="font-semibold">{row.name}</span>
              <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                {row.val}
              </span>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer ${
              darkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-200 text-zinc-600'
            }`}
          >
            ปิด
          </button>
          <ShimmerButton
            onClick={() => {
              onSave();
              onClose();
            }}
          >
            ทดสอบการเชื่อมต่อ
          </ShimmerButton>
        </div>
      </div>
    </div>
  );
}
