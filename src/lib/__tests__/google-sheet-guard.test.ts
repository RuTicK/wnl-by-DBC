import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { describe, expect, it } from 'vitest';

const SCRIPT_PATH = path.resolve(__dirname, '../../../scripts/google-sheet-guard.gs');

interface SentMail {
  to: string;
  subject: string;
  body: string;
  htmlBody?: string;
}

function createMockAppsScriptEnv(options?: {
  saEmail?: string;
  allowedEditors?: string[];
  allowedViewers?: string[];
  extraAlerts?: string[];
  existingDriveEditors?: string[];
  existingDriveViewers?: string[];
  ownerEmail?: string;
  missingTab?: string;
  aliasMap?: Record<string, string>;
}) {
  const resolveAlias = (email: string) => options?.aliasMap?.[email] ?? email;
  const ownerEmail = options?.ownerEmail ?? 'owner@dbcgroup.asia';
  const saEmail =
    options?.saEmail ?? 'hr-bot@dbc-project.iam.gserviceaccount.com';

  const sentEmails: SentMail[] = [];
  const logs: string[] = [];
  const driveOps: string[] = [];
  const tabProtections: Record<
    string,
    {
      description: string;
      warningOnly: boolean;
      domainEdit: boolean;
      unprotectedRanges: unknown[];
      editors: Set<string>;
    }
  > = {};

  const usersRows = [
    [
      'id',
      'name',
      'englishName',
      'email',
      'role',
      'department',
      'position',
      'startDate',
      'sickQuota',
      'personalQuota',
      'vacationQuota',
      'wfhQuota',
      'wfaQuota',
      'cLevelApproverId',
      'avatarUrl',
      'managedDepartments',
    ],
    [
      'EMP-ADM',
      'รุจน์ แอดมิน',
      'Rut',
      'rut@dbcgroup.asia',
      'admin',
      'Management (Admin)',
      'Admin',
      '2022-01-01',
      '30',
      '3',
      '6',
      '0',
      '0',
      '',
      '',
      '',
    ],
    [
      'EMP-HR',
      'ศิริพร เอชอาร์',
      'Siriporn',
      'hr@dbcgroup.asia',
      'hr',
      'สำนักงาน',
      'HR Manager',
      '2022-01-01',
      '30',
      '3',
      '6',
      '0',
      '0',
      '',
      '',
      '',
    ],
    [
      'EMP-CEO',
      'อนันต์ ซีอีโอ',
      'Anan',
      'ceo@dbcgroup.asia',
      'c_level',
      'Executive (C-Level)',
      'CEO',
      '',
      '30',
      '3',
      '6',
      '0',
      '0',
      '',
      '',
      'Consult',
    ],
    [
      'EMP-MGR-IT',
      'บอส ไอที',
      'Boss IT',
      'boss.it@dbcgroup.asia',
      'manager',
      'IT',
      'IT Manager',
      '2022-01-01',
      '30',
      '3',
      '6',
      '0',
      '0',
      'EMP-CEO',
      '',
      '',
    ],
    [
      'EMP-MGR-AE',
      'หัวหน้า เออี',
      'Boss AE',
      'boss.ae@dbcgroup.asia',
      'manager',
      'AE',
      'AE Manager',
      '2022-01-01',
      '30',
      '3',
      '6',
      '0',
      '0',
      'EMP-CEO',
      '',
      '',
    ],
    [
      'EMP-IT-1',
      'นัท ไอที',
      'Nat IT',
      'nat.it@dbcgroup.asia, nat.alt@digitalbusinessconsult.asia',
      'employee',
      'IT',
      'Developer',
      '2024-01-01',
      '30',
      '3',
      '6',
      '0',
      '0',
      '',
      '',
      '',
    ],
    [
      'EMP-AE-1',
      'บี เออี',
      'Bee AE',
      'bee.ae@dbcgroup.asia',
      'employee',
      'AE',
      'AE',
      '2024-01-01',
      '30',
      '3',
      '6',
      '0',
      '0',
      '',
      '',
      '',
    ],
  ];

  const leaveRows = [
    [
      'id',
      'userId',
      'userName',
      'requesterRole',
      'department',
      'leaveType',
      'durationType',
      'startDate',
      'endDate',
      'totalDays',
      'reason',
      'locationDetail',
      'attachmentUrl',
      'attachmentName',
      'status',
      'managerApprovalJson',
      'cLevelApprovalJson',
      'hrApprovalJson',
      'cLevelNotifiedAt',
      'rejectedByJson',
      'createdAt',
      'targetApproverId',
    ],
    [
      'LV-100',
      'EMP-IT-1',
      'นัท ไอที',
      'employee',
      'IT',
      'vacation',
      'full',
      '2026-06-10',
      '2026-06-10',
      '1',
      'พักร้อน',
      '',
      '',
      '',
      'approved',
      '',
      '',
      '',
      '',
      '',
      '2026-06-01',
      '',
    ],
  ];

  const holidayRows = [
    ['id', 'date', 'name'],
    ['HOL-1', '2026-04-13', 'วันสงกรานต์'],
  ];

  const attendanceRows = [
    ['id', 'userId', 'userName', 'department', 'date', 'checkInTime', 'checkOutTime', 'workLocation', 'note'],
    ['ATT-1', 'EMP-AE-1', 'บี เออี', 'AE', '2026-06-10', '09:00', '', 'office', ''],
  ];

  const tabData: Record<string, string[][]> = {
    Users: usersRows,
    LeaveRequests: leaveRows,
    Holidays: holidayRows,
    Attendance: attendanceRows,
    ScratchTab: [['note'], ['hello']],
  };
  if (options?.missingTab) {
    delete tabData[options.missingTab];
  }

  function makeSheet(name: string, gid: number) {
    const data = tabData[name];
    return {
      getName: () => name,
      getSheetId: () => gid,
      getLastRow: () => data.length,
      getLastColumn: () => Math.max(...data.map((r) => r.length), 1),
      getRange: (row: number, col: number, numRows: number, numCols: number) => ({
        getDisplayValues: () => {
          const out: string[][] = [];
          for (let r = 0; r < numRows; r++) {
            const srcRow = data[row - 1 + r] || [];
            const line: string[] = [];
            for (let c = 0; c < numCols; c++) {
              line.push(String(srcRow[col - 1 + c] ?? ''));
            }
            out.push(line);
          }
          return out;
        },
      }),
      getProtections: () => {
        const existing = tabProtections[name];
        if (!existing) return [];
        return [makeProtectionHandle(name)];
      },
      protect: () => {
        tabProtections[name] = {
          description: '',
          warningOnly: true,
          domainEdit: true,
          unprotectedRanges: ['A1'],
          editors: new Set<string>([ownerEmail, 'rogue@evil.com']),
        };
        return makeProtectionHandle(name);
      },
    };
  }

  function makeProtectionHandle(tabName: string) {
    return {
      getDescription: () => tabProtections[tabName].description,
      setDescription: (d: string) => {
        tabProtections[tabName].description = d;
        return makeProtectionHandle(tabName);
      },
      setWarningOnly: (w: boolean) => {
        tabProtections[tabName].warningOnly = w;
      },
      setUnprotectedRanges: (r: unknown[]) => {
        tabProtections[tabName].unprotectedRanges = r;
      },
      canDomainEdit: () => true,
      setDomainEdit: (v: boolean) => {
        tabProtections[tabName].domainEdit = v;
      },
      addEditor: (email: string) => {
        tabProtections[tabName].editors.add(resolveAlias(email));
      },
      removeEditor: (email: string) => {
        tabProtections[tabName].editors.delete(email);
      },
      getEditors: () =>
        Array.from(tabProtections[tabName].editors).map((email) => ({
          getEmail: () => email,
        })),
    };
  }

  const sheetsMap: Record<string, ReturnType<typeof makeSheet>> = {};
  Object.keys(tabData).forEach((name, idx) => {
    sheetsMap[name] = makeSheet(name, idx + 1);
  });

  let activeSheetName = 'Users';

  const mockSpreadsheet = {
    getId: () => 'SHEET-ID-123',
    getName: () => 'HR Database DBC',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/SHEET-ID-123/edit',
    getSheetByName: (name: string) => sheetsMap[name] || null,
    getActiveSheet: () => sheetsMap[activeSheetName] || null,
  };

  const driveEditors = new Set<string>(
    options?.existingDriveEditors ?? [saEmail, 'rogue-editor@evil.com']
  );
  const driveViewers = new Set<string>(
    options?.existingDriveViewers ?? ['rogue-viewer@evil.com']
  );

  const mockDriveFile = {
    getOwner: () => ({ getEmail: () => ownerEmail }),
    setSharing: (access: string, perm: string) => {
      driveOps.push(`setSharing:${access}:${perm}`);
    },
    setShareableByEditors: (allowed: boolean) => {
      driveOps.push(`setShareableByEditors:${allowed}`);
    },
    getEditors: () =>
      Array.from(driveEditors).map((email) => ({ getEmail: () => email })),
    getViewers: () =>
      Array.from(driveViewers).map((email) => ({ getEmail: () => email })),
    removeEditor: (email: string) => {
      driveEditors.delete(email);
      driveOps.push(`removeEditor:${email}`);
    },
    removeViewer: (email: string) => {
      driveViewers.delete(email);
      driveOps.push(`removeViewer:${email}`);
    },
    addEditor: (email: string) => {
      driveEditors.add(resolveAlias(email));
      driveOps.push(`addEditor:${email}`);
    },
    addViewer: (email: string) => {
      driveViewers.add(email);
      driveOps.push(`addViewer:${email}`);
    },
  };

  const registeredTriggers: Array<{ fn: string; event: string }> = [
    { fn: 'onDirectSheetEdit', event: 'onEdit' },
  ];

  const sandbox: Record<string, unknown> = {
    SpreadsheetApp: {
      ProtectionType: { SHEET: 'SHEET' },
      getActiveSpreadsheet: () => mockSpreadsheet,
    },
    DriveApp: {
      Access: { PRIVATE: 'PRIVATE' },
      Permission: { NONE: 'NONE' },
      getFileById: () => mockDriveFile,
    },
    ScriptApp: {
      getProjectTriggers: () =>
        registeredTriggers.map((t, idx) => ({
          _idx: idx,
          getHandlerFunction: () => t.fn,
        })),
      deleteTrigger: (handle: { getHandlerFunction: () => string }) => {
        const fn = handle.getHandlerFunction();
        const pos = registeredTriggers.findIndex((t) => t.fn === fn);
        if (pos !== -1) registeredTriggers.splice(pos, 1);
      },
      newTrigger: (fn: string) => ({
        forSpreadsheet: () => ({
          onEdit: () => ({
            create: () => registeredTriggers.push({ fn, event: 'onEdit' }),
          }),
          onChange: () => ({
            create: () => registeredTriggers.push({ fn, event: 'onChange' }),
          }),
        }),
      }),
    },
    MailApp: {
      sendEmail: (payload: SentMail) => {
        sentEmails.push(payload);
      },
    },
    Session: {
      getEffectiveUser: () => ({ getEmail: () => ownerEmail }),
      getActiveUser: () => ({ getEmail: () => 'rut@dbcgroup.asia' }),
    },
    Utilities: {
      formatDate: () => '2026-06-10 10:30:00',
    },
    Logger: {
      log: (msg: string) => logs.push(String(msg)),
    },
    encodeURIComponent,
  };

  const scriptSource = fs.readFileSync(SCRIPT_PATH, 'utf-8');
  const ctx = vm.createContext(sandbox);
  vm.runInContext(scriptSource, ctx);

  // Configure CONFIG in sandbox
  const cfg = ctx.CONFIG as Record<string, unknown>;
  cfg.SERVICE_ACCOUNT_EMAIL = saEmail;
  cfg.ALLOWED_EDITORS = options?.allowedEditors ?? ['rut@dbcgroup.asia'];
  cfg.ALLOWED_VIEWERS = options?.allowedViewers ?? ['hr@dbcgroup.asia'];
  cfg.EXTRA_ALERT_EMAILS = options?.extraAlerts ?? ['security@dbcgroup.asia'];

  return {
    ctx,
    sentEmails,
    driveOps,
    driveEditors,
    driveViewers,
    tabProtections,
    registeredTriggers,
    sheetsMap,
    mockSpreadsheet,
    setActiveSheet: (name: string) => {
      activeSheetName = name;
    },
  };
}

describe('Standalone Google Apps Script Guard (scripts/google-sheet-guard.gs)', () => {
  it('refuses to run lockdownSheetAccess when SERVICE_ACCOUNT_EMAIL is still a placeholder', () => {
    const env = createMockAppsScriptEnv({
      saEmail: 'PUT_YOUR_SERVICE_ACCOUNT_EMAIL_HERE@your-project.iam.gserviceaccount.com',
    });
    expect(() => (env.ctx.lockdownSheetAccess as () => void)()).toThrow(
      'CONFIG.SERVICE_ACCOUNT_EMAIL'
    );
  });

  it('locks down Google Drive sharing, removes unauthorized users, protects all 4 tabs, and installs triggers via setupSecurity()', () => {
    const env = createMockAppsScriptEnv();
    (env.ctx.setupSecurity as () => void)();

    // Drive lockdown
    expect(env.driveOps).toContain('setSharing:PRIVATE:NONE');
    expect(env.driveOps).toContain('setShareableByEditors:false');
    expect(env.driveEditors.has('rogue-editor@evil.com')).toBe(false);
    expect(env.driveViewers.has('rogue-viewer@evil.com')).toBe(false);
    expect(env.driveEditors.has('hr-bot@dbc-project.iam.gserviceaccount.com')).toBe(true);
    expect(env.driveEditors.has('rut@dbcgroup.asia')).toBe(true);
    expect(env.driveViewers.has('hr@dbcgroup.asia')).toBe(true);

    // 4-tab hard lock
    for (const tab of ['Users', 'LeaveRequests', 'Holidays', 'Attendance']) {
      const p = env.tabProtections[tab];
      expect(p).toBeDefined();
      expect(p.warningOnly).toBe(false);
      expect(p.domainEdit).toBe(false);
      expect(p.unprotectedRanges).toEqual([]);
      expect(p.editors.has('hr-bot@dbc-project.iam.gserviceaccount.com')).toBe(true);
      expect(p.editors.has('rut@dbcgroup.asia')).toBe(true);
      expect(p.editors.has('rogue@evil.com')).toBe(false);
    }

    // Triggers deduplicated and registered cleanly
    expect(env.registeredTriggers).toEqual([
      { fn: 'onDirectSheetEdit', event: 'onEdit' },
      { fn: 'onDirectSheetChange', event: 'onChange' },
    ]);
  });

  it('notifies Admin, HR, C-Level, leave owner (all email aliases), department manager, and editor on LeaveRequests direct edit', () => {
    const env = createMockAppsScriptEnv();
    const leaveSheet = env.sheetsMap.LeaveRequests;

    (env.ctx.onDirectSheetEdit as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      user: { getEmail: () => 'rut@dbcgroup.asia' },
      oldValue: 'pending_hr',
      value: 'approved',
      range: {
        getSheet: () => leaveSheet,
        getA1Notation: () => 'O2',
        getRow: () => 2,
        getNumRows: () => 1,
        getColumn: () => 15,
        getNumColumns: () => 1,
        getDisplayValues: () => [['approved']],
      },
    });

    expect(env.sentEmails).toHaveLength(1);
    const recipients = env.sentEmails[0].to.split(',');
    // Relevant stakeholders notified
    expect(recipients).toContain('rut@dbcgroup.asia');
    expect(recipients).toContain('hr@dbcgroup.asia');
    expect(recipients).toContain('ceo@dbcgroup.asia');
    expect(recipients).toContain('security@dbcgroup.asia');
    expect(recipients).toContain('nat.it@dbcgroup.asia');
    expect(recipients).toContain('nat.alt@digitalbusinessconsult.asia');
    expect(recipients).toContain('boss.it@dbcgroup.asia');
    // Unrelated department employee/manager NOT spammed
    expect(recipients).not.toContain('bee.ae@dbcgroup.asia');
    expect(recipients).not.toContain('boss.ae@dbcgroup.asia');

    expect(env.sentEmails[0].subject).toContain('LeaveRequests (O2)');
    expect(env.sentEmails[0].body).toContain('pending_hr -> approved');
  });

  it('notifies original victim email when Users.email is tampered directly and ignores non-monitored scratch tabs', () => {
    const env = createMockAppsScriptEnv();

    // Scratch tab edit -> ignored
    (env.ctx.onDirectSheetEdit as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      user: { getEmail: () => 'rut@dbcgroup.asia' },
      oldValue: 'hello',
      value: 'world',
      range: {
        getSheet: () => env.sheetsMap.ScratchTab,
        getA1Notation: () => 'A2',
        getRow: () => 2,
        getNumRows: () => 1,
        getColumn: () => 1,
        getNumColumns: () => 1,
        getDisplayValues: () => [['world']],
      },
    });
    expect(env.sentEmails).toHaveLength(0);

    // Tamper Users.email (col 4) on Nat IT (row 7)
    (env.ctx.onDirectSheetEdit as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      user: { getEmail: () => 'insider@dbcgroup.asia' },
      oldValue: 'victim-old@dbcgroup.asia',
      value: 'attacker@evil.com',
      range: {
        getSheet: () => env.sheetsMap.Users,
        getA1Notation: () => 'D7',
        getRow: () => 7,
        getNumRows: () => 1,
        getColumn: () => 4,
        getNumColumns: () => 1,
        getDisplayValues: () => [['attacker@evil.com']],
      },
    });

    expect(env.sentEmails).toHaveLength(1);
    const recipients = env.sentEmails[0].to.split(',');
    expect(recipients).toContain('victim-old@dbcgroup.asia');
    expect(recipients).toContain('boss.it@dbcgroup.asia');
    expect(recipients).toContain('insider@dbcgroup.asia');
  });

  it('ignores EDIT/FORMAT in onDirectSheetChange and sends critical alert when a monitored tab is deleted', () => {
    const env = createMockAppsScriptEnv({ missingTab: 'Holidays' });

    // EDIT ignored to prevent duplicate email
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'EDIT',
    });
    expect(env.sentEmails).toHaveLength(0);

    // REMOVE_GRID with missing Holidays tab triggers critical alert to admins/HR/C-Level + all managers
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'REMOVE_GRID',
      user: { getEmail: () => 'rut@dbcgroup.asia' },
    });

    expect(env.sentEmails).toHaveLength(1);
    expect(env.sentEmails[0].subject).toContain('[เร่งด่วน!]');
    expect(env.sentEmails[0].body).toContain('Holidays');
    const recipients = env.sentEmails[0].to.split(',');
    expect(recipients).toContain('boss.it@dbcgroup.asia');
    expect(recipients).toContain('boss.ae@dbcgroup.asia');
  });

  it('sends testAlertEmail ONLY to the tester (never to HR/C-Level/Managers) and diverts live edits when TEST_ONLY_EMAIL is set', () => {
    const env = createMockAppsScriptEnv();

    // 1. testAlertEmail() with TEST_ONLY_EMAIL empty -> sends ONLY to active user (rut@dbcgroup.asia)
    (env.ctx.testAlertEmail as () => void)();
    expect(env.sentEmails).toHaveLength(1);
    expect(env.sentEmails[0].to).toBe('rut@dbcgroup.asia');
    expect(env.sentEmails[0].to).not.toContain('hr@dbcgroup.asia');
    expect(env.sentEmails[0].to).not.toContain('ceo@dbcgroup.asia');
    expect(env.sentEmails[0].to).not.toContain('boss.it@dbcgroup.asia');
    // Body still previews who WOULD receive real alerts
    expect(env.sentEmails[0].body).toContain('hr@dbcgroup.asia');
    expect(env.sentEmails[0].body).toContain('ceo@dbcgroup.asia');

    // 2. With TEST_ONLY_EMAIL set -> real cell edit sends ONLY to TEST_ONLY_EMAIL
    (env.ctx.CONFIG as Record<string, unknown>).TEST_ONLY_EMAIL = 'tester-only@dbcgroup.asia';
    (env.ctx.onDirectSheetEdit as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      user: { getEmail: () => 'rut@dbcgroup.asia' },
      oldValue: 'pending_hr',
      value: 'approved',
      range: {
        getSheet: () => env.sheetsMap.LeaveRequests,
        getA1Notation: () => 'O2',
        getRow: () => 2,
        getNumRows: () => 1,
        getColumn: () => 15,
        getNumColumns: () => 1,
        getDisplayValues: () => [['approved']],
      },
    });

    expect(env.sentEmails).toHaveLength(2);
    expect(env.sentEmails[1].to).toBe('tester-only@dbcgroup.asia');
    expect(env.sentEmails[1].subject).toContain('[โหมดทดสอบ — ส่งถึงคุณคนเดียว]');
    expect(env.sentEmails[1].htmlBody).toContain('รายชื่อผู้ที่จะได้รับแจ้งเตือนจริงเมื่อปิด TEST_ONLY_EMAIL');
  });

  it('preserves Google Workspace email alias editors in both Drive and Protected Sheets across repeated lockdownSheetAccess runs', () => {
    const env = createMockAppsScriptEnv({
      allowedEditors: ['rut.wa@digitalbusinessconsult.asia'],
      aliasMap: {
        'rut.wa@digitalbusinessconsult.asia': 'rut.wa@dbcgroup.asia',
      },
    });

    // Run lockdown twice (simulating repeated runs)
    (env.ctx.lockdownSheetAccess as () => void)();
    (env.ctx.lockdownSheetAccess as () => void)();

    // Primary account must remain an editor in Drive AND on every protected tab!
    expect(env.driveEditors.has('rut.wa@dbcgroup.asia')).toBe(true);
    for (const tab of ['Users', 'LeaveRequests', 'Holidays', 'Attendance']) {
      expect(env.tabProtections[tab].editors.has('rut.wa@dbcgroup.asia')).toBe(true);
    }
  });

  it('ignores web app API structural writes (INSERT_ROW, OTHER, anonymous REMOVE_ROW) while still alerting on column tamper, human row delete, and renamed/deleted tabs', () => {
    const env = createMockAppsScriptEnv();
    env.setActiveSheet('Attendance');

    // Simulate API call where Session.getActiveUser() returns empty string (no interactive user)
    (env.ctx.Session as { getActiveUser: () => { getEmail: () => string } }).getActiveUser = () => ({
      getEmail: () => '',
    });

    // 1. Web app Check-in (values.append -> INSERT_ROW with no user) -> MUST NOT alert!
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'INSERT_ROW',
    });
    // 2. Web app update (OTHER with all tabs intact) -> MUST NOT alert!
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'OTHER',
    });
    // 3. Web app deleteDimension (REMOVE_ROW with no human user) -> MUST NOT alert!
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'REMOVE_ROW',
    });
    expect(env.sentEmails).toHaveLength(0);

    // 4. Human manually deletes a column on Attendance -> MUST alert!
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'REMOVE_COLUMN',
    });
    expect(env.sentEmails).toHaveLength(1);
    expect(env.sentEmails[0].subject).toContain('REMOVE_COLUMN');

    // 5. Human manually deletes a row with identified human email -> MUST alert!
    (env.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: env.mockSpreadsheet,
      changeType: 'REMOVE_ROW',
      user: { getEmail: () => 'rut@dbcgroup.asia' },
    });
    expect(env.sentEmails).toHaveLength(2);
    expect(env.sentEmails[1].subject).toContain('REMOVE_ROW');

    // 6. Renaming a monitored tab fires OTHER + missing tab -> MUST trigger CRITICAL alert!
    const renamedEnv = createMockAppsScriptEnv({ missingTab: 'Users' });
    (renamedEnv.ctx.Session as { getActiveUser: () => { getEmail: () => string } }).getActiveUser = () => ({
      getEmail: () => '',
    });
    (renamedEnv.ctx.onDirectSheetChange as (e: unknown) => void)({
      source: renamedEnv.mockSpreadsheet,
      changeType: 'OTHER',
    });
    expect(renamedEnv.sentEmails).toHaveLength(1);
    expect(renamedEnv.sentEmails[0].subject).toContain('[เร่งด่วน!]');
    expect(renamedEnv.sentEmails[0].body).toContain('Users');
  });
});
