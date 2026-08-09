// ============================================
// TRUST WEB APP API - Yeh code naye file me daalein
// ============================================
// 
// SETUP:
// 1. Apps Script editor me left side "+" button click karein
// 2. "Script" select karein
// 3. File ka naam rakhein: TrustAPI
// 4. Yeh code paste karein aur Save (Ctrl+S) karein
// 5. Deploy karein:
//    - "Deploy" > "New deployment"
//    - Type: "Web app"
//    - Execute as: "Me"
//    - Who has access: "Anyone"
//    - Deploy click karein
//    - URL copy karein
//
// NOTE: Purani script (onOpen, onEdit) waise hi chalti rahegi.
//       Yeh doGet() function alag file me hai, koi conflict nahi.
// ============================================

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = e.parameter.action;

    // Action 1: Saare sheet/tab names return karo (= Book Owners)
    // "Total" naam wali sheet ko skip karega
    if (action === 'getSheets') {
      var sheets = ss.getSheets();
      var names = [];
      for (var i = 0; i < sheets.length; i++) {
        var name = sheets[i].getName();
        if (name === 'Total') continue; // Total sheet skip karo
        names.push(name);
      }
      return sendJSON({ status: 'ok', sheets: names });
    }

    // Action 2: Kisi specific tab ka data return karo
    if (action === 'getData') {
      var sheetName = e.parameter.sheet;
      if (!sheetName) {
        return sendJSON({ status: 'error', message: 'sheet parameter missing' });
      }

      var sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        return sendJSON({ status: 'error', message: 'Sheet not found: ' + sheetName });
      }

      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();

      if (lastRow < 6 || lastCol < 1) {
        return sendJSON({ status: 'ok', headers: [], data: [] });
      }

      // Row 6 = Column headers
      var headers = sheet.getRange(6, 1, 1, lastCol).getValues()[0];

      // Row 7+ = Data
      var data = [];
      if (lastRow >= 7) {
        var rawData = sheet.getRange(7, 1, lastRow - 6, lastCol).getValues();
        for (var r = 0; r < rawData.length; r++) {
          var isEmpty = true;
          for (var c = 0; c < rawData[r].length; c++) {
            if (rawData[r][c] !== '' && rawData[r][c] !== null) {
              isEmpty = false;
              break;
            }
          }
          if (!isEmpty) {
            data.push(rawData[r]);
          }
        }
      }

      return sendJSON({ status: 'ok', headers: headers, data: data });
    }

    // Action 3: Saare sheets ka data ek saath (full sync)
    if (action === 'getAll') {
      var sheets = ss.getSheets();
      var allData = {};
      
      for (var i = 0; i < sheets.length; i++) {
        var sheet = sheets[i];
        var name = sheet.getName();
        if (name === 'Total') continue; // Total sheet skip karo
        
        var lastRow = sheet.getLastRow();
        var lastCol = sheet.getLastColumn();
        
        if (lastRow < 6 || lastCol < 1) {
          allData[name] = { headers: [], data: [] };
          continue;
        }
        
        var headers = sheet.getRange(6, 1, 1, lastCol).getValues()[0];
        var data = [];
        if (lastRow >= 7) {
          var rawData = sheet.getRange(7, 1, lastRow - 6, lastCol).getValues();
          for (var r = 0; r < rawData.length; r++) {
            var isEmpty = true;
            for (var c = 0; c < rawData[r].length; c++) {
              if (rawData[r][c] !== '' && rawData[r][c] !== null) {
                isEmpty = false;
                break;
              }
            }
            if (!isEmpty) {
              data.push(rawData[r]);
            }
          }
        }
        
        allData[name] = { headers: headers, data: data };
      }
      
      return sendJSON({ status: 'ok', allData: allData });
    }

    return sendJSON({ status: 'error', message: 'Invalid action' });

  } catch (err) {
    return sendJSON({ status: 'error', message: err.toString() });
  }
}

function sendJSON(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
