/**
 * ============================================================================
 * วันนี้ลา by DBC — Google Sheet Standalone Security Guard (ไฟล์เดียวจบ)
 * ============================================================================
 * หน้าที่ของสคริปต์นี้ (ไม่ต้องตั้งค่าเว็บ / Vercel / ENV เพิ่มเติม):
 *   1. ล็อคสิทธิ์การเข้าถึง Google Sheet (ปิดแชร์สาธารณะ/ทั้งโดเมน ลบคนนอก Allowlist
 *      ปิดสิทธิ์แชร์ต่อ และล็อคแท็บฐานข้อมูลทั้ง 4 แท็บ)
 *   2. แจ้งเตือนทาง Email อัตโนมัติ (ผ่าน MailApp ของ Google เอง) ไปยังทุกคนที่เกี่ยวข้อง
 *      เมื่อมีคนเปิด Google Sheet เข้าไปแก้ไขข้อมูลโดยตรง
 *      (ไม่แจ้งเตือนเมื่อพนักงานใช้งานผ่านหน้าเว็บปกติ)
 *
 * วิธีใช้งานครั้งแรก (5 ขั้นตอน):
 *   1. กรอกอีเมลในส่วน CONFIG ด้านล่างให้ครบ (โดยเฉพาะ SERVICE_ACCOUNT_EMAIL)
 *   2. กด Save (Ctrl+S)
 *   3. เลือกฟังก์ชัน "setupSecurity" ด้านบน แล้วกด Run (กดยืนยันอนุญาตสิทธิ์ครั้งแรก)
 *   4. (ตัวเลือก) เลือกฟังก์ชัน "testAlertEmail" แล้วกด Run เพื่อทดสอบส่งอีเมล
 *   5. เสร็จสิ้น!
 * ============================================================================
 */

var CONFIG = {
  // 1. อีเมล Service Account ของระบบเว็บ (ดูได้จาก GOOGLE_SERVICE_ACCOUNT_EMAIL ใน .env / Vercel)
  //    *** สำคัญมาก: ต้องใส่ให้ถูกต้อง เพื่อไม่ให้ระบบล็อคเว็บออกจากฐานข้อมูล ***
  SERVICE_ACCOUNT_EMAIL: 'hr-sheets-bot@cool-phalanx-513904-f9.iam.gserviceaccount.com',

  // 2. รายชื่ออีเมลที่อนุญาตให้ "แก้ไข" Google Sheet ได้ (เจ้าของไฟล์จะถูกคงสิทธิ์ไว้ให้อัตโนมัติ)
  ALLOWED_EDITORS: [
    // 'rut.wa@digitalbusinessconsult.asia',
  ],

  // 3. รายชื่ออีเมลที่อนุญาตให้ "เปิดดูอย่างเดียว (Read-Only)"
  ALLOWED_VIEWERS: [
    // 'rutwatcha2547@gmail.com',
  ],

  // 4. อีเมลรับแจ้งเตือนความปลอดภัยเพิ่มเติม (นอกเหนือจาก Admin, HR, C-Level,
  //    เจ้าของข้อมูล และหัวหน้าฝ่าย ที่สคริปต์ดึงจากแท็บ Users ให้อัตโนมัติ)
  EXTRA_ALERT_EMAILS: [
    // 'rutwatcha2547@gmail.com',
  ],

  // 5. โหมดทดสอบ (แนะนำตอนลองแก้ไขชีตครั้งแรก):
  //    - ถ้าใส่อีเมลของคุณไว้ตรงนี้ ทุกการแจ้งเตือน (รวมถึงตอนลองแก้ช่องจริงในชีต) จะส่งเข้าเมลคุณคนเดียว ไม่ส่งกวนคนอื่น
  //    - พอทดสอบเสร็จพร้อมใช้งานจริง ให้เปลี่ยนกลับเป็น '' (ค่าว่าง) แล้วกด Save
  //    * หมายเหตุ: ฟังก์ชัน testAlertEmail() จะส่งหาคุณคนเดียวเสมออยู่แล้ว ไม่ส่งหาคนอื่นครับ *
  TEST_ONLY_EMAIL: '',

  // แท็บฐานข้อมูลหลักที่ต้องล็อคและเฝ้าระวัง
  MONITORED_TABS: ['Users', 'LeaveRequests', 'Holidays', 'Attendance'],

  // บทบาทในแท็บ Users ที่จะได้รับอีเมลแจ้งเตือนทุกครั้งที่มีการแก้ในชีตโดยตรง
  ALWAYS_NOTIFY_ROLES: ['admin', 'hr', 'c_level'],

  // ชื่อระบบสำหรับหัวข้ออีเมล
  SYSTEM_NAME: 'วันนี้ลา by DBC',
};

// ============================================================================
// ฟังก์ชันหลักสำหรับกด Run จากหน้า Apps Script
// ============================================================================

/**
 * [แนะนำ] กด Run ฟังก์ชันนี้ครั้งเดียว: ล็อคสิทธิ์ไฟล์+แท็บ และติดตั้ง Trigger แจ้งเตือนอีเมล
 */
function setupSecurity() {
  lockdownSheetAccess();
  setupAlertTriggers();
  Logger.log('=== ตั้งค่าระบบความปลอดภัย Google Sheet เสร็จสมบูรณ์ ===');
}

/**
 * ล็อคสิทธิ์ Google Drive (ปิดแชร์สาธารณะ/ลบคนนอก Allowlist) และล็อคแท็บทั้ง 4 แท็บ
 * หมายเหตุ: ควรกด Run ด้วยบัญชี "เจ้าของไฟล์ (Owner)"
 */
function lockdownSheetAccess() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var file = DriveApp.getFileById(ss.getId());

  var saEmail = normalizeEmail_(CONFIG.SERVICE_ACCOUNT_EMAIL);
  if (!saEmail || saEmail.indexOf('put_your_service_account_email_here') !== -1 || !isValidEmail_(saEmail)) {
    throw new Error(
      'กรุณากรอก CONFIG.SERVICE_ACCOUNT_EMAIL ให้ถูกต้องก่อนกด Run เพื่อป้องกันการล็อคระบบเว็บออกจากฐานข้อมูล'
    );
  }

  var ownerEmail = '';
  try {
    var owner = file.getOwner();
    if (owner) ownerEmail = normalizeEmail_(owner.getEmail());
  } catch (err) {
    // Shared Drive อาจไม่มี single owner
  }
  if (!ownerEmail) {
    ownerEmail = normalizeEmail_(Session.getEffectiveUser().getEmail());
  }

  var allowedEditors = uniqueEmails_([saEmail].concat(CONFIG.ALLOWED_EDITORS || []));
  var allowedEditorSet = toEmailSet_(allowedEditors);
  if (ownerEmail) allowedEditorSet[ownerEmail] = true;

  var allowedViewers = uniqueEmails_(CONFIG.ALLOWED_VIEWERS || []).filter(function (email) {
    return !allowedEditorSet[email];
  });
  var allowedViewerSet = toEmailSet_(allowedViewers);

  // --- ชั้นที่ 1: ปิดการแชร์สาธารณะ/ทั้งโดเมน และตัดสิทธิ์คนนอก Allowlist ---
  try {
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  } catch (err) {
    Logger.log('หมายเหตุ setSharing (อาจเป็น Shared Drive): ' + err);
  }

  try {
    file.setShareableByEditors(false);
  } catch (err) {
    Logger.log('หมายเหตุ setShareableByEditors: ' + err);
  }

  // ลบ Editor ที่ไม่อยู่ใน Allowlist (ไม่แตะ Owner และ Service Account)
  // หมายเหตุ: ทำการลบก่อน แล้วค่อยเพิ่ม ALLOWED_EDITORS ทีหลัง เพื่อรองรับกรณีอีเมลเป็น Alias
  // ของ Google Workspace (เช่น @digitalbusinessconsult.asia <-> @dbcgroup.asia)
  var currentEditorSet = {};
  var existingEditors = file.getEditors();
  for (var i = 0; i < existingEditors.length; i++) {
    var edEmail = normalizeEmail_(existingEditors[i].getEmail());
    if (!edEmail) continue;
    currentEditorSet[edEmail] = true;
    if (edEmail === ownerEmail || edEmail === saEmail) continue;
    if (!allowedEditorSet[edEmail]) {
      try {
        file.removeEditor(edEmail);
        delete currentEditorSet[edEmail];
        Logger.log('ลบสิทธิ์ Editor: ' + edEmail);
      } catch (err) {
        Logger.log('ไม่สามารถลบสิทธิ์ Editor ' + edEmail + ': ' + err);
      }
    }
  }

  // ลบ Viewer ที่ไม่อยู่ใน Allowlist
  var currentViewerSet = {};
  var existingViewers = file.getViewers();
  for (var j = 0; j < existingViewers.length; j++) {
    var vwEmail = normalizeEmail_(existingViewers[j].getEmail());
    if (!vwEmail) continue;
    currentViewerSet[vwEmail] = true;
    if (vwEmail === ownerEmail || vwEmail === saEmail) continue;
    if (!allowedViewerSet[vwEmail] && !allowedEditorSet[vwEmail]) {
      try {
        file.removeViewer(vwEmail);
        delete currentViewerSet[vwEmail];
        Logger.log('ลบสิทธิ์ Viewer: ' + vwEmail);
      } catch (err) {
        Logger.log('ไม่สามารถลบสิทธิ์ Viewer ' + vwEmail + ': ' + err);
      }
    }
  }

  // เพิ่มสิทธิ์ Editor ตาม Allowlist (เริ่มจาก Service Account ก่อนเสมอ)
  for (var k = 0; k < allowedEditors.length; k++) {
    var targetEd = allowedEditors[k];
    if (targetEd === ownerEmail || currentEditorSet[targetEd]) continue;
    try {
      file.addEditor(targetEd);
      Logger.log('เพิ่มสิทธิ์ Editor: ' + targetEd);
    } catch (err) {
      Logger.log('ไม่สามารถเพิ่มสิทธิ์ Editor ' + targetEd + ': ' + err);
    }
  }

  // เพิ่มสิทธิ์ Viewer ตาม Allowlist
  for (var m = 0; m < allowedViewers.length; m++) {
    var targetVw = allowedViewers[m];
    if (targetVw === ownerEmail || currentViewerSet[targetVw]) continue;
    try {
      file.addViewer(targetVw);
      Logger.log('เพิ่มสิทธิ์ Viewer: ' + targetVw);
    } catch (err) {
      Logger.log('ไม่สามารถเพิ่มสิทธิ์ Viewer ' + targetVw + ': ' + err);
    }
  }

  // --- ชั้นที่ 2: ล็อคทั้ง 4 แท็บหลัก (Protected Sheets - Hard Lock) ---
  for (var t = 0; t < CONFIG.MONITORED_TABS.length; t++) {
    var tabName = CONFIG.MONITORED_TABS[t];
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      Logger.log('ไม่พบแท็บ: ' + tabName + ' (ข้าม)');
      continue;
    }

    var lockDescription = 'HR-GUARD-LOCK:' + tabName;
    var protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    var protection = null;

    for (var p = 0; p < protections.length; p++) {
      if (protections[p].getDescription() === lockDescription) {
        protection = protections[p];
      } else {
        // ลบ Sheet Protection ซ้อนทับอันเก่าที่อาจค้างอยู่ (ป้องกันไม่ให้ไปบล็อคคนที่ได้รับอนุญาต)
        try {
          if (typeof protections[p].canEdit !== 'function' || protections[p].canEdit()) {
            protections[p].remove();
            Logger.log('ลบการล็อคแท็บซ้ำซ้อนอันเดิมในแท็บ: ' + tabName);
          }
        } catch (err) {
          Logger.log('หมายเหตุพบการล็อคแท็บอื่นใน ' + tabName + ': ' + err);
        }
      }
    }
    if (!protection) {
      protection = sheet.protect().setDescription(lockDescription);
    }

    protection.setWarningOnly(false);
    try {
      protection.setUnprotectedRanges([]);
    } catch (err) {
      // ignore if unsupported
    }
    if (protection.canDomainEdit()) {
      protection.setDomainEdit(false);
    }

    // 1) คงสิทธิ์ Owner และ Service Account ไว้ก่อนเสมอ (ไม่ให้ล็อคเว็บออกจากชีต)
    var coreEditors = uniqueEmails_([ownerEmail, saEmail]);
    var coreEditorSet = toEmailSet_(coreEditors);
    for (var c = 0; c < coreEditors.length; c++) {
      try {
        protection.addEditor(coreEditors[c]);
      } catch (err) {
        Logger.log('ไม่สามารถเพิ่มสิทธิ์แก้ไขแท็บ ' + tabName + ' ให้ ' + coreEditors[c] + ': ' + err);
      }
    }

    // 2) ล้างรายชื่อคนอื่นออกก่อน (ยกเว้น Owner และ Service Account)
    var existingTabEditors = protection.getEditors();
    for (var r = 0; r < existingTabEditors.length; r++) {
      var curTabEd = normalizeEmail_(existingTabEditors[r].getEmail());
      if (curTabEd && !coreEditorSet[curTabEd]) {
        try {
          protection.removeEditor(curTabEd);
        } catch (err) {
          Logger.log('ไม่สามารถลบสิทธิ์แก้ไขแท็บ ' + tabName + ' ของ ' + curTabEd + ': ' + err);
        }
      }
    }

    // 3) เพิ่ม ALLOWED_EDITORS กลับเข้าไปทีหลัง
    //    (วิธีนี้รองรับกรณีอีเมลเป็น Alias ของ Google Workspace เพราะจะไม่ถูกลบออกหลังจาก Google แปลงเป็นเมลหลัก)
    var extraAllowedEditors = uniqueEmails_(CONFIG.ALLOWED_EDITORS || []);
    for (var a = 0; a < extraAllowedEditors.length; a++) {
      if (coreEditorSet[extraAllowedEditors[a]]) continue;
      try {
        protection.addEditor(extraAllowedEditors[a]);
      } catch (err) {
        Logger.log('ไม่สามารถเพิ่มสิทธิ์แก้ไขแท็บ ' + tabName + ' ให้ ' + extraAllowedEditors[a] + ': ' + err);
      }
    }

    var finalTabEditors = protection.getEditors().map(function (u) {
      return normalizeEmail_(u.getEmail());
    });
    Logger.log('ล็อคแท็บสำเร็จ: ' + tabName + ' | ผู้มีสิทธิ์แก้ไข: ' + finalTabEditors.join(', '));
  }

  var finalDriveEditors = file.getEditors().map(function (u) {
    return normalizeEmail_(u.getEmail());
  });
  Logger.log('ผู้มีสิทธิ์แก้ไขไฟล์ (Drive Editors): ' + finalDriveEditors.join(', '));
}

/**
 * ติดตั้ง Trigger แจ้งเตือนเมื่อมีการแก้ไขใน Google Sheet โดยตรง
 */
function setupAlertTriggers() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var existing = ScriptApp.getProjectTriggers();

  for (var i = 0; i < existing.length; i++) {
    var fn = existing[i].getHandlerFunction();
    if (fn === 'onDirectSheetEdit' || fn === 'onDirectSheetChange') {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }

  ScriptApp.newTrigger('onDirectSheetEdit')
    .forSpreadsheet(ss)
    .onEdit()
    .create();

  ScriptApp.newTrigger('onDirectSheetChange')
    .forSpreadsheet(ss)
    .onChange()
    .create();

  Logger.log('ติดตั้ง Trigger (onDirectSheetEdit + onDirectSheetChange) เรียบร้อยแล้ว');
}

/**
 * ทดสอบส่งอีเมลแจ้งเตือน "ส่งหาคุณคนเดียวเท่านั้น" (ไม่ส่งกวน HR / C-Level / พนักงานคนอื่น)
 * พร้อมแนบรายชื่อคนที่ระบบจะส่งให้จริงเวลาใช้งานจริงให้ตรวจสอบในเนื้อหาอีเมล
 */
function testAlertEmail() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var directory = loadUserDirectory_(ss);
  var testerEmail = resolveTesterEmail_();

  if (!testerEmail) {
    throw new Error(
      'ไม่พบอีเมลผู้กดทดสอบ กรุณากรอกอีเมลของคุณใน CONFIG.TEST_ONLY_EMAIL ก่อนกด Run testAlertEmail'
    );
  }

  // คำนวณรายชื่อผู้รับจริงไว้แสดงในเนื้อหาอีเมลเฉยๆ (ไม่ได้ส่งจริงหาคนอื่น!)
  var previewRecipients = resolveStakeholders_(directory, 'Users', [], testerEmail, true);
  var nowThai = formatBangkokTime_(new Date());
  var subject = '[ทดสอบ — ส่งถึงคุณคนเดียว] แจ้งเตือนความปลอดภัย Google Sheet — ' + CONFIG.SYSTEM_NAME;
  var htmlBody = buildAlertHtml_({
    title: 'ทดสอบระบบแจ้งเตือนความปลอดภัย Google Sheet',
    severity: 'INFO',
    spreadsheetName: ss.getName(),
    sheetUrl: ss.getUrl(),
    editorEmail: testerEmail,
    editedAt: nowThai,
    tabName: 'ทดสอบระบบ (Test)',
    rangeA1: '-',
    summaryText:
      'อีเมลฉบับนี้ถูกส่งถึงคุณคนเดียว (' +
      testerEmail +
      ') ไม่ได้ส่งหาคนอื่น ด้านล่างคือรายชื่อผู้ที่ระบบจะส่งแจ้งเตือนจริงเมื่อมีการแก้ไขในชีต',
    rows: [],
    recipientDetails: previewRecipients.details,
    recipientsHeading:
      'รายชื่อผู้ที่จะได้รับแจ้งเตือนเมื่อใช้งานจริง (ไม่ได้ส่งในรอบทดสอบนี้ — ' +
      previewRecipients.details.length +
      ' คน):',
  });

  MailApp.sendEmail({
    to: testerEmail,
    subject: subject,
    body:
      'ทดสอบระบบแจ้งเตือนความปลอดภัย Google Sheet (' +
      CONFIG.SYSTEM_NAME +
      ')\nส่งถึงคุณคนเดียว: ' +
      testerEmail +
      ' (ไม่ได้ส่งหาคนอื่น)\nไฟล์: ' +
      ss.getName() +
      '\nเวลา: ' +
      nowThai +
      '\nรายชื่อผู้รับเมื่อใช้งานจริง: ' +
      previewRecipients.emails.join(', '),
    htmlBody: htmlBody,
  });

  Logger.log('ส่งอีเมลทดสอบสำเร็จ (ถึงคุณคนเดียว): ' + testerEmail);
}

// ============================================================================
// Installable Triggers (ทำงานเฉพาะเมื่อมีคนแก้ใน Google Sheet โดยตรง)
// ============================================================================

/**
 * Trigger ทำงานอัตโนมัติเมื่อมีคนแก้ข้อความ/ตัวเลข/วางข้อมูลในชีตโดยตรง
 */
function onDirectSheetEdit(e) {
  if (!e || !e.range) return;

  var ss = e.source || SpreadsheetApp.getActiveSpreadsheet();
  var sheet = e.range.getSheet();
  var tabName = sheet.getName();

  if (CONFIG.MONITORED_TABS.indexOf(tabName) === -1) {
    return;
  }

  var rawEditorEmail = getRawEditorEmail_(e);
  var saEmail = normalizeEmail_(CONFIG.SERVICE_ACCOUNT_EMAIL);
  if (rawEditorEmail && saEmail && rawEditorEmail === saEmail) {
    return;
  }

  var editorEmail = resolveEditorEmail_(e);
  var rangeA1 = e.range.getA1Notation();
  var startRow = e.range.getRow();
  var numRows = e.range.getNumRows();
  var startCol = e.range.getColumn();
  var numCols = e.range.getNumColumns();
  var isSingleCell = numRows === 1 && numCols === 1;

  var lastCol = Math.max(sheet.getLastColumn(), startCol + numCols - 1);
  var headers =
    lastCol > 0
      ? sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0]
      : [];

  var newValuesGrid = e.range.getDisplayValues();
  var maxRowsToInspect = Math.min(numRows, 30);
  var rowSnapshots =
    maxRowsToInspect > 0 && lastCol > 0
      ? sheet.getRange(startRow, 1, maxRowsToInspect, lastCol).getDisplayValues()
      : [];

  var changeItems = [];
  for (var r = 0; r < maxRowsToInspect; r++) {
    var rowNum = startRow + r;
    var fullRow = rowSnapshots[r] || [];
    var rowRecordId = String(fullRow[0] || '').trim();

    if (rowNum === 1) {
      changeItems.push({
        rowNumber: 1,
        columnIndex: startCol - 1,
        columnName: numCols === 1 ? String(headers[startCol - 1] || 'Header') : 'Header (' + rangeA1 + ')',
        recordId: 'HEADER',
        oldValue: isSingleCell && e.oldValue !== undefined ? String(e.oldValue) : '(แก้ไขแถวหัวตาราง)',
        newValue: isSingleCell ? String(e.value !== undefined ? e.value : '') : (newValuesGrid[r] || []).join(' | '),
        rowSnapshot: fullRow,
      });
      continue;
    }

    if (isSingleCell) {
      var colIdx = startCol - 1;
      var colName = String(headers[colIdx] || 'คอลัมน์ ' + startCol);
      changeItems.push({
        rowNumber: rowNum,
        columnIndex: colIdx,
        columnName: colName,
        recordId: rowRecordId,
        oldValue: e.oldValue !== undefined && e.oldValue !== null ? String(e.oldValue) : '(ว่าง)',
        newValue: e.value !== undefined && e.value !== null ? String(e.value) : '(ลบค่า/ว่าง)',
        rowSnapshot: fullRow,
      });
    } else {
      var editedColNames = [];
      var editedVals = [];
      for (var c = 0; c < numCols; c++) {
        editedColNames.push(String(headers[startCol - 1 + c] || 'Col ' + (startCol + c)));
        editedVals.push(String((newValuesGrid[r] && newValuesGrid[r][c]) || ''));
      }
      changeItems.push({
        rowNumber: rowNum,
        columnIndex: startCol - 1,
        columnName: editedColNames.join(', '),
        recordId: rowRecordId,
        oldValue: '(แก้ไขหลายช่องพร้อมกัน)',
        newValue: editedVals.join(' | '),
        rowSnapshot: fullRow,
      });
    }
  }

  var directory = loadUserDirectory_(ss);
  var recipients = resolveStakeholders_(directory, tabName, changeItems, editorEmail, false);
  var testOnlyEmail = getTestOnlyEmail_();
  var actualToEmails = testOnlyEmail ? [testOnlyEmail] : recipients.emails;

  if (actualToEmails.length === 0) {
    Logger.log('ไม่พบอีเมลผู้รับแจ้งเตือนสำหรับเหตุการณ์แก้ไข ' + tabName + '!' + rangeA1);
    return;
  }

  var nowThai = formatBangkokTime_(new Date());
  var directLink = ss.getUrl() + '#gid=' + sheet.getSheetId() + '&range=' + encodeURIComponent(rangeA1);
  var truncatedNote =
    numRows > maxRowsToInspect
      ? ' (แสดง ' + maxRowsToInspect + ' แถวแรก จากทั้งหมด ' + numRows + ' แถวที่ถูกแก้ไข)'
      : '';

  var subject =
    (testOnlyEmail ? '[โหมดทดสอบ — ส่งถึงคุณคนเดียว] ' : '[แจ้งเตือนความปลอดภัย] ') +
    'มีการแก้ไข Google Sheet โดยตรง: ' +
    tabName +
    ' (' +
    rangeA1 +
    ') — ' +
    CONFIG.SYSTEM_NAME;

  var htmlBody = buildAlertHtml_({
    title: 'ตรวจพบการแก้ไขข้อมูลใน Google Sheet โดยตรง',
    severity: startRow === 1 ? 'CRITICAL' : 'WARNING',
    spreadsheetName: ss.getName(),
    sheetUrl: directLink,
    editorEmail: editorEmail,
    editedAt: nowThai,
    tabName: tabName,
    rangeA1: rangeA1,
    summaryText:
      (testOnlyEmail
        ? '[โหมดทดสอบ: ส่งถึง ' + testOnlyEmail + ' คนเดียว ไม่ได้ส่งหาคนอื่น] '
        : '') +
      'มีการแก้ไขข้อมูลในแท็บ "' +
      tabName +
      '" ตำแหน่ง ' +
      rangeA1 +
      ' โดยตรงใน Google Sheet' +
      truncatedNote,
    rows: changeItems,
    recipientDetails: recipients.details,
    recipientsHeading: testOnlyEmail
      ? 'รายชื่อผู้ที่จะได้รับแจ้งเตือนจริงเมื่อปิด TEST_ONLY_EMAIL (' +
        recipients.details.length +
        ' คน):'
      : undefined,
  });

  var textLines = [
    'ตรวจพบการแก้ไขข้อมูลใน Google Sheet โดยตรง (' + CONFIG.SYSTEM_NAME + ')',
  ];
  if (testOnlyEmail) {
    textLines.push(
      '[โหมดทดสอบ: ส่งถึง ' + testOnlyEmail + ' คนเดียว ไม่ได้ส่งหาคนอื่น]'
    );
  }
  textLines.push(
    'ไฟล์: ' + ss.getName(),
    'แท็บ / ช่อง: ' + tabName + ' (' + rangeA1 + ')',
    'ผู้แก้ไข: ' + editorEmail,
    'เวลา: ' + nowThai,
    '',
    'รายละเอียดการเปลี่ยนแปลง:'
  );
  for (var idx = 0; idx < changeItems.length; idx++) {
    var item = changeItems[idx];
    textLines.push(
      '- แถว ' +
        item.rowNumber +
        ' [' +
        item.columnName +
        ']' +
        (item.recordId ? ' (ID: ' + item.recordId + ')' : '') +
        ': ' +
        truncate_(item.oldValue, 120) +
        ' -> ' +
        truncate_(item.newValue, 120)
    );
  }
  textLines.push('', 'เปิดดูชีต: ' + directLink);

  MailApp.sendEmail({
    to: actualToEmails.join(','),
    subject: subject,
    body: textLines.join('\n'),
    htmlBody: htmlBody,
  });
}

/**
 * Trigger ทำงานเมื่อมีการเปลี่ยนแปลงโครงสร้าง Google Sheet
 * หมายเหตุสำคัญ:
 *   Google Sheets API จากหน้าเว็บ (เช่น เช็กอิน, ยื่นใบลา, ลบพนักงาน/วันหยุด) จะยิง
 *   onChange ด้วย changeType = INSERT_ROW / REMOVE_ROW / OTHER โดยไม่มีอีเมลผู้ใช้ (e.user ว่าง)
 *   ดังนั้นฟังก์ชันนี้จะกรองเหตุการณ์ที่เกิดจาก API ของเว็บออก เพื่อไม่ให้แจ้งเตือนมั่วตอนใช้งานผ่านเว็บ:
 *   - แจ้งเตือนเสมอ: แท็บฐานข้อมูลหลักหายไป/ถูกเปลี่ยนชื่อ, ลบแท็บ (REMOVE_GRID), เพิ่ม/ลบคอลัมน์
 *   - แจ้งเตือนเฉพาะคนทำเอง: ลบแถว (REMOVE_ROW) ที่มีอีเมลผู้แก้ไขจริง (ไม่ใช่ API/Service Account)
 *   - ข้าม INSERT_ROW / OTHER / EDIT / FORMAT (ถ้าคนแทรกแถวแล้วพิมพ์ข้อมูล onDirectSheetEdit จะแจ้งทันที)
 */
function onDirectSheetChange(e) {
  if (!e) return;
  var changeType = String(e.changeType || 'OTHER');

  // EDIT จัดการโดย onDirectSheetEdit แล้ว และ FORMAT ไม่ใช่การแก้ข้อมูล
  if (changeType === 'EDIT' || changeType === 'FORMAT') {
    return;
  }

  var ss = e.source || SpreadsheetApp.getActiveSpreadsheet();
  var activeSheet = ss.getActiveSheet();
  var activeTabName = activeSheet ? activeSheet.getName() : '';

  // 1) ตรวจว่าแท็บฐานข้อมูลหลักถูกเปลี่ยนชื่อหรือถูกลบหายไปหรือไม่ (เว็บไม่มีทางทำสิ่งนี้ -> แจ้งเสมอ)
  var missingTabs = [];
  for (var t = 0; t < CONFIG.MONITORED_TABS.length; t++) {
    if (!ss.getSheetByName(CONFIG.MONITORED_TABS[t])) {
      missingTabs.push(CONFIG.MONITORED_TABS[t]);
    }
  }

  var isMonitoredActive = CONFIG.MONITORED_TABS.indexOf(activeTabName) !== -1;
  var rawEditorEmail = getRawEditorEmail_(e);
  var saEmail = normalizeEmail_(CONFIG.SERVICE_ACCOUNT_EMAIL);
  if (rawEditorEmail && saEmail && rawEditorEmail === saEmail) {
    return;
  }

  var hasHumanEditor = Boolean(rawEditorEmail && isValidEmail_(rawEditorEmail));
  var isCriticalTabLoss = missingTabs.length > 0 || changeType === 'REMOVE_GRID';
  var isColumnTamper =
    isMonitoredActive &&
    (changeType === 'INSERT_COLUMN' || changeType === 'REMOVE_COLUMN');
  var isHumanRowDelete =
    isMonitoredActive && changeType === 'REMOVE_ROW' && hasHumanEditor;

  // ข้าม INSERT_ROW / OTHER / API REMOVE_ROW เพื่อไม่ให้แจ้งเตือนตอนพนักงานเช็กอินหรือยื่นใบลาผ่านเว็บ
  if (!isCriticalTabLoss && !isColumnTamper && !isHumanRowDelete) {
    return;
  }

  var editorEmail = resolveEditorEmail_(e);
  var directory = loadUserDirectory_(ss);
  var includeAllManagers = missingTabs.length > 0 || activeTabName === 'Holidays';
  var recipients = resolveStakeholders_(
    directory,
    activeTabName || 'Spreadsheet',
    [],
    editorEmail,
    includeAllManagers
  );
  var testOnlyEmail = getTestOnlyEmail_();
  var actualToEmails = testOnlyEmail ? [testOnlyEmail] : recipients.emails;

  if (actualToEmails.length === 0) return;

  var nowThai = formatBangkokTime_(new Date());
  var directLink = activeSheet
    ? ss.getUrl() + '#gid=' + activeSheet.getSheetId()
    : ss.getUrl();

  var summaryText =
    (testOnlyEmail
      ? '[โหมดทดสอบ: ส่งถึง ' + testOnlyEmail + ' คนเดียว ไม่ได้ส่งหาคนอื่น] '
      : '') +
    (missingTabs.length > 0
      ? 'พบแท็บฐานข้อมูลหลักหายไป/ถูกเปลี่ยนชื่อ: ' +
        missingTabs.join(', ') +
        ' (ประเภทเหตุการณ์: ' +
        changeType +
        ') กรุณาตรวจสอบและกู้คืนทันที!'
      : 'มีการเปลี่ยนแปลงโครงสร้าง (' +
        changeType +
        ') ในแท็บ "' +
        activeTabName +
        '" เช่น การเพิ่ม/ลบแถว หรือคอลัมน์โดยตรง');

  var subject =
    (testOnlyEmail
      ? '[โหมดทดสอบ — ส่งถึงคุณคนเดียว] '
      : missingTabs.length > 0
        ? '[เร่งด่วน!] '
        : '[แจ้งเตือนความปลอดภัย] ') +
    'มีการเปลี่ยนแปลงโครงสร้าง Google Sheet (' +
    changeType +
    ') — ' +
    CONFIG.SYSTEM_NAME;

  var htmlBody = buildAlertHtml_({
    title:
      missingTabs.length > 0
        ? 'แจ้งเตือนเร่งด่วน: แท็บฐานข้อมูลหลักหายไป/ถูกเปลี่ยนชื่อ'
        : 'ตรวจพบการเปลี่ยนแปลงโครงสร้าง Google Sheet โดยตรง',
    severity: missingTabs.length > 0 ? 'CRITICAL' : 'WARNING',
    spreadsheetName: ss.getName(),
    sheetUrl: directLink,
    editorEmail: editorEmail,
    editedAt: nowThai,
    tabName: activeTabName || '-',
    rangeA1: changeType,
    summaryText: summaryText,
    rows: [],
    recipientDetails: recipients.details,
    recipientsHeading: testOnlyEmail
      ? 'รายชื่อผู้ที่จะได้รับแจ้งเตือนจริงเมื่อปิด TEST_ONLY_EMAIL (' +
        recipients.details.length +
        ' คน):'
      : undefined,
  });

  MailApp.sendEmail({
    to: actualToEmails.join(','),
    subject: subject,
    body:
      summaryText +
      '\nไฟล์: ' +
      ss.getName() +
      '\nผู้ดำเนินการ: ' +
      editorEmail +
      '\nเวลา: ' +
      nowThai +
      '\nเปิดดูชีต: ' +
      directLink,
    htmlBody: htmlBody,
  });
}

// ============================================================================
// Helper Functions: อ่านข้อมูลผู้ใช้งาน, หาทุกคนที่เกี่ยวข้อง, และสร้างอีเมล
// ============================================================================

/**
 * อ่านข้อมูลพนักงานจากแท็บ Users เพื่อหาอีเมลของทุกคนที่เกี่ยวข้อง
 * โครงสร้างคอลัมน์ Users:
 *   0:id, 1:name, 2:englishName, 3:email (รองรับหลายเมลคั่นจุลภาค),
 *   4:role, 5:department, 6:position, ..., 13:cLevelApproverId, 14:avatarUrl, 15:managedDepartments
 */
function loadUserDirectory_(ss) {
  var result = {
    all: [],
    byId: {},
  };

  var usersSheet = ss.getSheetByName('Users');
  if (!usersSheet) return result;

  var lastRow = usersSheet.getLastRow();
  var lastCol = Math.max(usersSheet.getLastColumn(), 16);
  if (lastRow < 2) return result;

  var values = usersSheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    if (!id) continue;

    var emails = parseEmailList_(row[3]);
    var role = String(row[4] || 'employee').trim().toLowerCase();
    var department = String(row[5] || '').trim();
    var managedDepts = parseDeptList_(row[15]);
    if (role === 'manager' && department) {
      managedDepts = uniqueStrings_([department].concat(managedDepts));
    }

    var user = {
      id: id,
      name: String(row[1] || id).trim(),
      emails: emails,
      role: role,
      department: department,
      cLevelApproverId: String(row[13] || '').trim(),
      managedDepartments: managedDepts,
    };

    result.all.push(user);
    result.byId[id] = user;
  }

  return result;
}

/**
 * รวบรวมรายชื่ออีเมลของ "ทุกคนที่เกี่ยวข้อง" กับการแก้ไขครั้งนี้ (ไม่ซ้ำ)
 */
function resolveStakeholders_(directory, tabName, changeItems, editorEmail, includeAllManagers) {
  var reasonMap = {}; // email -> { name, reasons: [] }

  function addEmail(rawEmail, displayName, reason) {
    var list = parseEmailList_(rawEmail);
    for (var i = 0; i < list.length; i++) {
      var email = list[i];
      if (!reasonMap[email]) {
        reasonMap[email] = { name: displayName || email, reasons: [] };
      } else if (displayName && reasonMap[email].name === email) {
        reasonMap[email].name = displayName;
      }
      if (reason && reasonMap[email].reasons.indexOf(reason) === -1) {
        reasonMap[email].reasons.push(reason);
      }
    }
  }

  function addUser(user, reason) {
    if (!user || !user.emails || user.emails.length === 0) return;
    for (var i = 0; i < user.emails.length; i++) {
      addEmail(user.emails[i], user.name, reason);
    }
  }

  function addManagersOfDepartment(deptName, reason) {
    var target = String(deptName || '').trim().toLowerCase();
    if (!target) return;
    for (var i = 0; i < directory.all.length; i++) {
      var u = directory.all[i];
      if (u.role !== 'manager' && u.role !== 'c_level') continue;
      for (var d = 0; d < u.managedDepartments.length; d++) {
        if (u.managedDepartments[d].toLowerCase() === target) {
          addUser(u, reason);
          break;
        }
      }
    }
  }

  // 1. กลุ่มผู้ดูแลระบบและฝ่ายกำกับดูแล (Admin / HR / C-Level) รับแจ้งเตือนทุกเหตุการณ์
  for (var i = 0; i < directory.all.length; i++) {
    var u = directory.all[i];
    if (CONFIG.ALWAYS_NOTIFY_ROLES.indexOf(u.role) !== -1) {
      addUser(u, 'ผู้ดูแล/กำกับดูแล (' + u.role.toUpperCase() + ')');
    }
    if ((includeAllManagers || tabName === 'Holidays') && u.role === 'manager') {
      addUser(u, 'หัวหน้าฝ่าย (' + (u.department || '-') + ')');
    }
  }

  // 2. อีเมลแจ้งเตือนเพิ่มเติมจาก CONFIG
  var extraList = CONFIG.EXTRA_ALERT_EMAILS || [];
  for (var e = 0; e < extraList.length; e++) {
    addEmail(extraList[e], extraList[e], 'อีเมลรับแจ้งเตือนความปลอดภัย');
  }

  // 3. ผู้ที่เกี่ยวข้องโดยตรงกับแถวที่ถูกแก้ไข
  for (var c = 0; c < changeItems.length; c++) {
    var item = changeItems[c];
    var snap = item.rowSnapshot || [];
    if (item.rowNumber === 1) continue;

    if (tabName === 'Users') {
      var editedUserId = String(snap[0] || '').trim();
      var editedUser = directory.byId[editedUserId];
      var editedDept = String(snap[5] || (editedUser && editedUser.department) || '').trim();
      var editedEmails = String(snap[3] || '');

      if (editedUser) {
        addUser(editedUser, 'เจ้าของข้อมูลพนักงานที่ถูกแก้ไข');
      }
      if (editedEmails) {
        addEmail(editedEmails, String(snap[1] || editedUserId), 'เจ้าของข้อมูลพนักงานที่ถูกแก้ไข');
      }
      // กรณีถูกแก้ช่อง email -> แจ้งเจ้าของอีเมลเดิมด้วย!
      if (item.columnIndex === 3 && item.oldValue) {
        addEmail(item.oldValue, String(snap[1] || editedUserId), 'เจ้าของอีเมลเดิมก่อนถูกแก้ไข');
      }
      // แจ้งหัวหน้าฝ่าย (รวมฝ่ายเดิมถ้าถูกแก้ช่อง department)
      if (editedDept) {
        addManagersOfDepartment(editedDept, 'หัวหน้าฝ่ายของพนักงานที่ถูกแก้ไข (' + editedDept + ')');
      }
      if (item.columnIndex === 5 && item.oldValue) {
        addManagersOfDepartment(item.oldValue, 'หัวหน้าฝ่ายเดิมก่อนถูกแก้ไข (' + item.oldValue + ')');
      }
      // แจ้ง C-Level ผู้อนุมัติที่ผูกไว้
      var cApproverId = String(snap[13] || (editedUser && editedUser.cLevelApproverId) || '').trim();
      if (cApproverId && directory.byId[cApproverId]) {
        addUser(directory.byId[cApproverId], 'ผู้บริหารผู้อนุมัติที่เกี่ยวข้อง');
      }
    } else if (tabName === 'LeaveRequests') {
      var leaveUserId = String(snap[1] || '').trim();
      var leaveDept = String(snap[4] || '').trim();
      var targetApproverId = String(snap[21] || '').trim();

      var leaveOwner = directory.byId[leaveUserId];
      if (leaveOwner) {
        addUser(leaveOwner, 'พนักงานเจ้าของใบลาที่ถูกแก้ไข');
        if (leaveOwner.department) {
          addManagersOfDepartment(leaveOwner.department, 'หัวหน้าฝ่ายของเจ้าของใบลา (' + leaveOwner.department + ')');
        }
      }
      if (leaveDept) {
        addManagersOfDepartment(leaveDept, 'หัวหน้าฝ่ายของใบลา (' + leaveDept + ')');
      }
      if (targetApproverId && directory.byId[targetApproverId]) {
        addUser(directory.byId[targetApproverId], 'ผู้อนุมัติใบลาที่เกี่ยวข้อง');
      }
      // กรณีถูกแก้ userId / department / targetApproverId -> แจ้งคนเดิมด้วย
      if (item.columnIndex === 1 && item.oldValue && directory.byId[item.oldValue]) {
        var oldOwner = directory.byId[item.oldValue];
        addUser(oldOwner, 'เจ้าของใบลาเดิมก่อนถูกแก้ไข');
        if (oldOwner.department) {
          addManagersOfDepartment(oldOwner.department, 'หัวหน้าฝ่ายเดิมก่อนถูกแก้ไข');
        }
      }
      if (item.columnIndex === 4 && item.oldValue) {
        addManagersOfDepartment(item.oldValue, 'หัวหน้าฝ่ายเดิมก่อนถูกแก้ไข (' + item.oldValue + ')');
      }
      if (item.columnIndex === 21 && item.oldValue && directory.byId[item.oldValue]) {
        addUser(directory.byId[item.oldValue], 'ผู้อนุมัติเดิมก่อนถูกแก้ไข');
      }
    } else if (tabName === 'Attendance') {
      var attUserId = String(snap[1] || '').trim();
      var attDept = String(snap[3] || '').trim();
      var attOwner = directory.byId[attUserId];

      if (attOwner) {
        addUser(attOwner, 'เจ้าของบันทึกเวลาเข้า-ออกงานที่ถูกแก้ไข');
        if (attOwner.department) {
          addManagersOfDepartment(attOwner.department, 'หัวหน้าฝ่ายของพนักงาน (' + attOwner.department + ')');
        }
      }
      if (attDept) {
        addManagersOfDepartment(attDept, 'หัวหน้าฝ่าย (' + attDept + ')');
      }
    }
  }

  // 4. ส่งสำเนาถึงตัวผู้แก้ไขด้วยเพื่อความโปร่งใส (Audit Accountability)
  if (editorEmail && isValidEmail_(editorEmail)) {
    addEmail(editorEmail, editorEmail, 'ผู้ดำเนินการแก้ไขในชีต');
  }

  var emails = Object.keys(reasonMap);
  var details = [];
  for (var k = 0; k < emails.length; k++) {
    details.push({
      email: emails[k],
      name: reasonMap[emails[k]].name,
      reasons: reasonMap[emails[k]].reasons,
    });
  }

  return { emails: emails, details: details };
}

function buildAlertHtml_(params) {
  var badgeBg =
    params.severity === 'CRITICAL'
      ? '#DC2626'
      : params.severity === 'INFO'
        ? '#0066FF'
        : '#D97706';
  var badgeText =
    params.severity === 'CRITICAL'
      ? 'แจ้งเตือนระดับวิกฤต'
      : params.severity === 'INFO'
        ? 'ทดสอบระบบ'
        : 'ตรวจพบการแก้ไขในชีตโดยตรง';

  var rowsHtml = '';
  if (params.rows && params.rows.length > 0) {
    rowsHtml +=
      '<table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:13px;">' +
      '<thead><tr style="background:#F8FAFC;color:#475569;text-align:left;">' +
      '<th style="padding:8px 10px;border:1px solid #E2E8F0;">แถว</th>' +
      '<th style="padding:8px 10px;border:1px solid #E2E8F0;">คอลัมน์</th>' +
      '<th style="padding:8px 10px;border:1px solid #E2E8F0;">รหัสอ้างอิง</th>' +
      '<th style="padding:8px 10px;border:1px solid #E2E8F0;">ค่าเดิม</th>' +
      '<th style="padding:8px 10px;border:1px solid #E2E8F0;">ค่าใหม่</th>' +
      '</tr></thead><tbody>';
    for (var i = 0; i < params.rows.length; i++) {
      var item = params.rows[i];
      rowsHtml +=
        '<tr>' +
        '<td style="padding:8px 10px;border:1px solid #E2E8F0;font-weight:600;">' +
        escapeHtml_(item.rowNumber) +
        '</td>' +
        '<td style="padding:8px 10px;border:1px solid #E2E8F0;">' +
        escapeHtml_(item.columnName) +
        '</td>' +
        '<td style="padding:8px 10px;border:1px solid #E2E8F0;font-family:monospace;">' +
        escapeHtml_(item.recordId || '-') +
        '</td>' +
        '<td style="padding:8px 10px;border:1px solid #E2E8F0;color:#B91C1C;background:#FEF2F2;">' +
        escapeHtml_(truncate_(item.oldValue, 160)) +
        '</td>' +
        '<td style="padding:8px 10px;border:1px solid #E2E8F0;color:#15803D;background:#F0FDF4;font-weight:600;">' +
        escapeHtml_(truncate_(item.newValue, 160)) +
        '</td>' +
        '</tr>';
    }
    rowsHtml += '</tbody></table>';
  }

  var recipientsHtml = '';
  if (params.recipientDetails && params.recipientDetails.length > 0) {
    var headingText =
      params.recipientsHeading ||
      'ผู้ที่ได้รับแจ้งเตือนในครั้งนี้ (' + params.recipientDetails.length + ' คน):';
    recipientsHtml +=
      '<div style="margin-top:16px;padding:12px 14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;font-size:12px;color:#475569;">' +
      '<div style="font-weight:700;color:#0F172A;margin-bottom:6px;">' +
      escapeHtml_(headingText) +
      '</div><ul style="margin:0;padding-left:18px;line-height:1.6;">';
    for (var r = 0; r < params.recipientDetails.length; r++) {
      var rec = params.recipientDetails[r];
      recipientsHtml +=
        '<li><strong>' +
        escapeHtml_(rec.name) +
        '</strong> (' +
        escapeHtml_(rec.email) +
        ') — ' +
        escapeHtml_(rec.reasons.join(', ')) +
        '</li>';
    }
    recipientsHtml += '</ul></div>';
  }

  return (
    '<div style="font-family:Segoe UI,Tahoma,sans-serif;max-width:680px;margin:0 auto;color:#0F172A;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;">' +
    '<div style="background:#0F172A;color:#FFFFFF;padding:18px 22px;">' +
    '<span style="display:inline-block;background:' +
    badgeBg +
    ';color:#FFFFFF;font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;margin-bottom:8px;">' +
    escapeHtml_(badgeText) +
    '</span>' +
    '<div style="font-size:17px;font-weight:700;">' +
    escapeHtml_(params.title) +
    '</div>' +
    '<div style="font-size:12px;color:#CBD5E1;margin-top:4px;">' +
    escapeHtml_(CONFIG.SYSTEM_NAME) +
    ' · ไฟล์: ' +
    escapeHtml_(params.spreadsheetName) +
    '</div>' +
    '</div>' +
    '<div style="padding:20px 22px;">' +
    '<p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">' +
    escapeHtml_(params.summaryText) +
    '</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:13px;background:#F8FAFC;border-radius:10px;">' +
    '<tr><td style="padding:8px 12px;color:#64748B;width:140px;">ผู้แก้ไข</td><td style="padding:8px 12px;font-weight:700;color:#0F172A;">' +
    escapeHtml_(params.editorEmail) +
    '</td></tr>' +
    '<tr><td style="padding:8px 12px;color:#64748B;">แท็บ / ตำแหน่ง</td><td style="padding:8px 12px;font-weight:600;color:#0F172A;">' +
    escapeHtml_(params.tabName) +
    ' (' +
    escapeHtml_(params.rangeA1) +
    ')</td></tr>' +
    '<tr><td style="padding:8px 12px;color:#64748B;">วันเวลา (ไทย)</td><td style="padding:8px 12px;color:#0F172A;">' +
    escapeHtml_(params.editedAt) +
    '</td></tr>' +
    '</table>' +
    rowsHtml +
    recipientsHtml +
    '<div style="margin-top:18px;">' +
    '<a href="' +
    escapeHtml_(params.sheetUrl) +
    '" style="display:inline-block;background:#0066FF;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:10px;">เปิดดูตำแหน่งที่แก้ไขใน Google Sheet</a>' +
    '</div>' +
    '</div>' +
    '</div>'
  );
}

function getTestOnlyEmail_() {
  var email = normalizeEmail_(CONFIG.TEST_ONLY_EMAIL);
  return isValidEmail_(email) ? email : '';
}

function resolveTesterEmail_() {
  var configured = getTestOnlyEmail_();
  if (configured) return configured;

  var active = '';
  try {
    active = normalizeEmail_(Session.getActiveUser().getEmail());
  } catch (err) {
    // ignore
  }
  if (isValidEmail_(active)) return active;

  var effective = '';
  try {
    effective = normalizeEmail_(Session.getEffectiveUser().getEmail());
  } catch (err) {
    // ignore
  }
  return isValidEmail_(effective) ? effective : '';
}

function getRawEditorEmail_(e) {
  var email = '';
  try {
    if (e && e.user && typeof e.user.getEmail === 'function') {
      email = normalizeEmail_(e.user.getEmail());
    }
  } catch (err) {
    // ignore
  }
  if (!email) {
    try {
      email = normalizeEmail_(Session.getActiveUser().getEmail());
    } catch (err) {
      // ignore
    }
  }
  return email;
}

function resolveEditorEmail_(e) {
  var email = getRawEditorEmail_(e);
  return email || 'ไม่สามารถระบุอีเมลผู้แก้ไขได้ (Google Workspace Privacy)';
}

function normalizeEmail_(raw) {
  return String(raw || '')
    .replace(/[\r\n]/g, '')
    .trim()
    .toLowerCase();
}

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parseEmailList_(raw) {
  var parts = String(raw || '').split(/[,;\n\s]+/);
  var seen = {};
  var list = [];
  for (var i = 0; i < parts.length; i++) {
    var clean = normalizeEmail_(parts[i]);
    if (clean && isValidEmail_(clean) && !seen[clean]) {
      seen[clean] = true;
      list.push(clean);
    }
  }
  return list;
}

function parseDeptList_(raw) {
  var parts = String(raw || '').split(/[,;\n]+/);
  return uniqueStrings_(parts);
}

function uniqueStrings_(arr) {
  var seen = {};
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var clean = String(arr[i] || '').trim();
    var key = clean.toLowerCase();
    if (clean && !seen[key]) {
      seen[key] = true;
      out.push(clean);
    }
  }
  return out;
}

function uniqueEmails_(arr) {
  var seen = {};
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var clean = normalizeEmail_(arr[i]);
    if (clean && isValidEmail_(clean) && !seen[clean]) {
      seen[clean] = true;
      out.push(clean);
    }
  }
  return out;
}

function toEmailSet_(arr) {
  var set = {};
  for (var i = 0; i < arr.length; i++) {
    set[arr[i]] = true;
  }
  return set;
}

function formatBangkokTime_(date) {
  try {
    return Utilities.formatDate(date, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss') + ' น.';
  } catch (err) {
    return date.toISOString();
  }
}

function truncate_(val, maxLen) {
  var s = String(val === undefined || val === null ? '' : val);
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen) + '...';
}

function escapeHtml_(raw) {
  return String(raw === undefined || raw === null ? '' : raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
