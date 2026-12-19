export const APPS_SCRIPT_CODE = `/**
 * BỬU LONG CARE — Google Apps Script Backend (Code.gs)
 * CHI HỘI NAM Y TRÚC LÂM — PHÒNG CHĂM SÓC SỨC KHỎE - CHÙA BỬU LONG
 *
 * Hướng dẫn nhanh:
 * 1. Mở Google Sheet của bạn -> Tiện ích mở rộng (Extensions) -> Apps Script
 * 2. Xóa toàn bộ code mặc định, dán toàn bộ nội dung file này vào Code.gs
 * 3. Bấm Lưu (Ctrl + S)
 * 4. Bấm Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment)
 * 5. Loại: Ứng dụng web (Web app)
 *    - Thực thi dưới dạng: Tôi (Me)
 *    - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 * 6. Copy URL kết thúc bằng /exec và dán vào Cài đặt của Bửu Long Care.
 *
 * Tài khoản Admin mặc định khi khởi tạo tab NhanVien mới:
 * - Tên đăng nhập: admin
 * - Mật khẩu:      123456
 * (Hãy đổi mật khẩu ngay sau khi đăng nhập lần đầu.)
 */

var SHEET_NAMES = {
  PATIENTS: 'BenhNhan',
  RECORDS: 'PhieuChamSoc',
  STAFF: 'NhanVien'
};

var HEADERS = {
  BenhNhan: [
    'MaBN', 'HoTen', 'GioiTinh', 'NamSinh', 'DienThoai',
    'ChieuCaoMacDinh', 'CanNangGanNhat', 'BenhLyTienSu', 'BenhLyKhac',
    'PhauThuatNhapVien', 'DiUngTrangThai', 'DiUngChiTiet',
    'NgayTao', 'CapNhatCuoi'
  ],
  PhieuChamSoc: [
    'MaPhieu', 'MaBN', 'NgayChamSoc',
    'HoTen', 'GioiTinh', 'NamSinh', 'DienThoai',
    'ChieuCao', 'CanNang', 'BMI', 'PhanLoaiBMI',
    'HuyetAp', 'NhietDo', 'SpO2',
    'GiacNgu', 'AnUong', 'TieuHoa', 'TheDucTheThao',
    'BenhLyDaMac', 'BenhLyKhac', 'PhauThuatNhapVien',
    'DiUngTrangThai', 'DiUngChiTiet',
    'TrieuChungChinh', 'ThoiDiemKhoiPhat', 'DienTien', 'TrieuChungKemTheo',
    'PhacDoChamSoc', 'DanDoTheoDoi', 'NhanVienChamSoc',
    'CreatedAt', 'UpdatedAt'
  ],
  NhanVien: [
    'MaNV', 'HoTenNV', 'VaiTro', 'DienThoai', 'TrangThai',
    'TenDangNhap', 'MatKhau', 'Quyen'
  ]
};

function bytesToHex(bytes) {
  return bytes.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function hashPassword(plain, salt) {
  var s = salt || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    s + ':' + String(plain || ''),
    Utilities.Charset.UTF_8
  );
  return 'sha256$' + s + '$' + bytesToHex(digest);
}

function constantTimeEquals(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  if (sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function verifyPassword(inputPlain, storedValue) {
  var stored = String(storedValue || '');
  var candidate = String(inputPlain || '');
  if (!stored) return { valid: false, needsUpgrade: false };
  if (stored.indexOf('sha256$') === 0) {
    var parts = stored.split('$');
    if (parts.length !== 3) return { valid: false, needsUpgrade: false };
    var computed = hashPassword(candidate, parts[1]);
    return { valid: constantTimeEquals(computed, stored), needsUpgrade: false };
  }
  // Cho phép nâng cấp tự động nếu Admin nhập mật khẩu văn bản thuần trực tiếp trên Google Sheet
  return { valid: constantTimeEquals(candidate, stored), needsUpgrade: true };
}

function sanitizeStaffList(rows) {
  return rows.map(function (row) {
    return {
      MaNV: row.MaNV || '',
      HoTenNV: row.HoTenNV || '',
      VaiTro: row.VaiTro || '',
      DienThoai: row.DienThoai || '',
      TrangThai: row.TrangThai || 'Đang hoạt động',
      TenDangNhap: row.TenDangNhap || '',
      Quyen: row.Quyen === 'Admin' ? 'Admin' : 'NhanVien'
      // Tuyệt đối không trả cột MatKhau về trình duyệt
    };
  });
}

function ensureSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    var cols = HEADERS[name];
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, cols.length).setValues([cols]);
      var headerRange = sheet.getRange(1, 1, 1, cols.length);
      headerRange.setBackground('#0F6B5D');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else if (name === SHEET_NAMES.STAFF) {
      // Nâng cấp tự động nếu tab NhanVien cũ chỉ có 5 cột
      var currentCols = sheet.getLastColumn();
      if (currentCols < cols.length) {
        var existingHeaders = sheet.getRange(1, 1, 1, currentCols).getDisplayValues()[0];
        cols.forEach(function (colName, idx) {
          if (idx >= existingHeaders.length || !existingHeaders[idx]) {
            sheet.getRange(1, idx + 1).setValue(colName);
          }
        });
        var upgradedRange = sheet.getRange(1, 1, 1, cols.length);
        upgradedRange.setBackground('#0F6B5D');
        upgradedRange.setFontColor('#FFFFFF');
        upgradedRange.setFontWeight('bold');
      }
    }
  });

  // Khởi tạo sẵn tài khoản Admin mặc định nếu tab NhanVien chưa có dòng dữ liệu nào
  var staffSheet = ss.getSheetByName(SHEET_NAMES.STAFF);
  if (staffSheet && staffSheet.getLastRow() <= 1) {
    staffSheet.appendRow([
      'NV-01',
      'Quản trị viên',
      'Quản trị hệ thống',
      '',
      'Đang hoạt động',
      'admin',
      hashPassword('123456'),
      'Admin'
    ]);
  }
  return ss;
}

function readSheetObjects(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var headers = HEADERS[sheetName];
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
  return values
    .filter(function (row) { return String(row[0] || '').trim() !== ''; })
    .map(function (row) {
      var obj = {};
      headers.forEach(function (h, i) {
        obj[h] = row[i] !== undefined && row[i] !== null ? String(row[i]) : '';
      });
      return obj;
    });
}

function upsertRow(ss, sheetName, keyField, data) {
  var sheet = ss.getSheetByName(sheetName);
  var headers = HEADERS[sheetName];
  var keyVal = String(data[keyField] || '').trim();
  if (!keyVal) return false;

  var rowValues = headers.map(function (h) {
    var v = data[h];
    return v !== undefined && v !== null ? String(v) : '';
  });

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var keys = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]).trim() === keyVal) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([rowValues]);
        return true;
      }
    }
  }
  sheet.appendRow(rowValues);
  return true;
}

function upsertStaffSecure(ss, data) {
  var sheet = ss.getSheetByName(SHEET_NAMES.STAFF);
  var headers = HEADERS[SHEET_NAMES.STAFF];
  var maNV = String(data.MaNV || '').trim();
  if (!maNV) throw new Error('Thiếu mã nhân viên (MaNV).');

  var username = String(data.TenDangNhap || '').trim().toLowerCase();
  var lastRow = sheet.getLastRow();
  var existingRowIndex = -1;
  var existingPassword = '';

  if (lastRow > 1) {
    var rows = sheet.getRange(2, 1, lastRow - 1, headers.length).getDisplayValues();
    var uIdx = headers.indexOf('TenDangNhap');
    var pIdx = headers.indexOf('MatKhau');
    for (var i = 0; i < rows.length; i++) {
      var rowKey = String(rows[i][0] || '').trim();
      var rowUser = String(rows[i][uIdx] || '').trim().toLowerCase();
      if (rowKey === maNV) {
        existingRowIndex = i + 2;
        existingPassword = String(rows[i][pIdx] || '');
      } else if (username && rowUser === username) {
        throw new Error('Tên đăng nhập "' + username + '" đã được sử dụng cho nhân viên khác.');
      }
    }
  }

  var incomingPass = String(data.MatKhau || '');
  var finalPass = existingPassword;
  if (incomingPass.trim() !== '') {
    finalPass = incomingPass.indexOf('sha256$') === 0 ? incomingPass : hashPassword(incomingPass);
  }

  var rowValues = [
    maNV,
    String(data.HoTenNV || '').trim(),
    String(data.VaiTro || '').trim(),
    String(data.DienThoai || '').trim(),
    String(data.TrangThai || 'Đang hoạt động'),
    username,
    finalPass,
    data.Quyen === 'Admin' ? 'Admin' : 'NhanVien'
  ];

  if (existingRowIndex >= 2) {
    sheet.getRange(existingRowIndex, 1, 1, headers.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
  return true;
}

function handleLogin(ss, data) {
  var username = String(data.username || '').trim().toLowerCase();
  var password = String(data.password || '');
  if (!username || !password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.' };
  }

  var sheet = ss.getSheetByName(SHEET_NAMES.STAFF);
  var headers = HEADERS[SHEET_NAMES.STAFF];
  if (!sheet || sheet.getLastRow() <= 1) {
    return { ok: false, error: 'Chưa có tài khoản nào trên hệ thống.' };
  }

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
  var uIdx = headers.indexOf('TenDangNhap');
  var pIdx = headers.indexOf('MatKhau');

  for (var i = 0; i < rows.length; i++) {
    var rowUser = String(rows[i][uIdx] || '').trim().toLowerCase();
    if (rowUser === username) {
      var check = verifyPassword(password, rows[i][pIdx]);
      if (!check.valid) {
        return { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
      }
      var status = String(rows[i][headers.indexOf('TrangThai')] || '').trim();
      if (status === 'Ngừng hoạt động' || status === 'Tạm nghỉ') {
        return {
          ok: false,
          error: 'Tài khoản này đang bị khóa hoặc ngừng hoạt động. Vui lòng liên hệ Quản trị viên.'
        };
      }
      if (check.needsUpgrade) {
        sheet.getRange(i + 2, pIdx + 1).setValue(hashPassword(password));
      }
      return {
        ok: true,
        user: {
          MaNV: String(rows[i][headers.indexOf('MaNV')] || ''),
          HoTenNV: String(rows[i][headers.indexOf('HoTenNV')] || ''),
          VaiTro: String(rows[i][headers.indexOf('VaiTro')] || ''),
          Quyen: String(rows[i][headers.indexOf('Quyen')] || '') === 'Admin' ? 'Admin' : 'NhanVien',
          TenDangNhap: String(rows[i][uIdx] || '')
        }
      };
    }
  }

  return { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
}

function handleChangePassword(ss, data) {
  var maNV = String(data.MaNV || '').trim();
  var oldPassword = String(data.oldPassword || '');
  var newPassword = String(data.newPassword || '');
  if (!maNV || !oldPassword || !newPassword) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ thông tin mật khẩu.' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' };
  }

  var sheet = ss.getSheetByName(SHEET_NAMES.STAFF);
  var headers = HEADERS[SHEET_NAMES.STAFF];
  if (!sheet || sheet.getLastRow() <= 1) {
    return { ok: false, error: 'Không tìm thấy tài khoản.' };
  }

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
  var pIdx = headers.indexOf('MatKhau');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === maNV) {
      var check = verifyPassword(oldPassword, rows[i][pIdx]);
      if (!check.valid) {
        return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
      }
      sheet.getRange(i + 2, pIdx + 1).setValue(hashPassword(newPassword));
      return { ok: true, message: 'Đổi mật khẩu thành công.' };
    }
  }
  return { ok: false, error: 'Không tìm thấy tài khoản nhân viên.' };
}

function deleteRowByKey(ss, sheetName, keyVal) {
  var sheet = ss.getSheetByName(sheetName);
  var target = String(keyVal || '').trim();
  if (!target || sheet.getLastRow() <= 1) return false;
  var keys = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  for (var i = keys.length - 1; i >= 0; i--) {
    if (String(keys[i][0]).trim() === target) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function replaceAllRows(ss, sheetName, rows) {
  var sheet = ss.getSheetByName(sheetName);
  var headers = HEADERS[sheetName];

  // Giữ lại mật khẩu đã mã hóa cũ khi đẩy toàn bộ bảng NhanVien lên Google Sheet
  var existingPasswords = {};
  if (sheetName === SHEET_NAMES.STAFF && sheet.getLastRow() > 1) {
    var oldRows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
    var pIdx = headers.indexOf('MatKhau');
    oldRows.forEach(function (r) {
      var id = String(r[0] || '').trim();
      if (id) existingPasswords[id] = String(r[pIdx] || '');
    });
  }

  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).clearContent();
  }
  if (!rows || rows.length === 0) return;

  var values = rows.map(function (obj) {
    if (sheetName === SHEET_NAMES.STAFF) {
      var id = String(obj.MaNV || '').trim();
      var incomingPass = String(obj.MatKhau || '');
      var finalPass = existingPasswords[id] || '';
      if (incomingPass.trim() !== '') {
        finalPass = incomingPass.indexOf('sha256$') === 0 ? incomingPass : hashPassword(incomingPass);
      }
      return [
        id,
        String(obj.HoTenNV || ''),
        String(obj.VaiTro || ''),
        String(obj.DienThoai || ''),
        String(obj.TrangThai || 'Đang hoạt động'),
        String(obj.TenDangNhap || '').trim().toLowerCase(),
        finalPass,
        obj.Quyen === 'Admin' ? 'Admin' : 'NhanVien'
      ];
    }
    return headers.map(function (h) {
      var v = obj[h];
      return v !== undefined && v !== null ? String(v) : '';
    });
  });
  sheet.getRange(2, 1, values.length, headers.length).setValues(values);
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var ss = ensureSheets();
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'GET_ALL';
    if (action === 'PING') {
      return jsonResponse({ ok: true, message: 'Kết nối Bửu Long Care thành công!', timestamp: new Date().toISOString() });
    }
    return jsonResponse({
      ok: true,
      patients: readSheetObjects(ss, SHEET_NAMES.PATIENTS),
      records: readSheetObjects(ss, SHEET_NAMES.RECORDS),
      staff: sanitizeStaffList(readSheetObjects(ss, SHEET_NAMES.STAFF)),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.toString() });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var ss = ensureSheets();
    var body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = body.action || '';
    var data = body.payload || {};

    switch (action) {
      case 'PING':
        return jsonResponse({ ok: true, message: 'Kết nối Bửu Long Care thành công!', timestamp: new Date().toISOString() });

      case 'LOGIN':
        return jsonResponse(handleLogin(ss, data));

      case 'CHANGE_PASSWORD':
        return jsonResponse(handleChangePassword(ss, data));

      case 'GET_ALL':
        return jsonResponse({
          ok: true,
          patients: readSheetObjects(ss, SHEET_NAMES.PATIENTS),
          records: readSheetObjects(ss, SHEET_NAMES.RECORDS),
          staff: sanitizeStaffList(readSheetObjects(ss, SHEET_NAMES.STAFF)),
          timestamp: new Date().toISOString()
        });

      case 'UPSERT_PATIENT':
        upsertRow(ss, SHEET_NAMES.PATIENTS, 'MaBN', data);
        return jsonResponse({ ok: true, action: action });

      case 'DELETE_PATIENT':
        deleteRowByKey(ss, SHEET_NAMES.PATIENTS, data.MaBN);
        return jsonResponse({ ok: true, action: action });

      case 'UPSERT_RECORD':
        upsertRow(ss, SHEET_NAMES.RECORDS, 'MaPhieu', data);
        return jsonResponse({ ok: true, action: action });

      case 'DELETE_RECORD':
        deleteRowByKey(ss, SHEET_NAMES.RECORDS, data.MaPhieu);
        return jsonResponse({ ok: true, action: action });

      case 'UPSERT_STAFF':
        upsertStaffSecure(ss, data);
        return jsonResponse({ ok: true, action: action });

      case 'DELETE_STAFF':
        deleteRowByKey(ss, SHEET_NAMES.STAFF, data.MaNV);
        return jsonResponse({ ok: true, action: action });

      case 'SYNC_BATCH':
        var items = Array.isArray(data.items) ? data.items : [];
        items.forEach(function (item) {
          if (item.action === 'UPSERT_PATIENT') upsertRow(ss, SHEET_NAMES.PATIENTS, 'MaBN', item.payload);
          if (item.action === 'DELETE_PATIENT') deleteRowByKey(ss, SHEET_NAMES.PATIENTS, item.payload.MaBN);
          if (item.action === 'UPSERT_RECORD') upsertRow(ss, SHEET_NAMES.RECORDS, 'MaPhieu', item.payload);
          if (item.action === 'DELETE_RECORD') deleteRowByKey(ss, SHEET_NAMES.RECORDS, item.payload.MaPhieu);
          if (item.action === 'UPSERT_STAFF') upsertStaffSecure(ss, item.payload);
          if (item.action === 'DELETE_STAFF') deleteRowByKey(ss, SHEET_NAMES.STAFF, item.payload.MaNV);
        });
        return jsonResponse({ ok: true, processed: items.length, timestamp: new Date().toISOString() });

      case 'PUSH_ALL':
        if (Array.isArray(data.patients)) replaceAllRows(ss, SHEET_NAMES.PATIENTS, data.patients);
        if (Array.isArray(data.records)) replaceAllRows(ss, SHEET_NAMES.RECORDS, data.records);
        if (Array.isArray(data.staff)) replaceAllRows(ss, SHEET_NAMES.STAFF, data.staff);
        return jsonResponse({ ok: true, timestamp: new Date().toISOString() });

      default:
        return jsonResponse({ ok: false, error: 'Action không hợp lệ: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: err.toString() });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
`;
