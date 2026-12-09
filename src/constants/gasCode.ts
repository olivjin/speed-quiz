export const GAS_CODE_GS = `/**
 * 키워드 스피드 퀴즈 - Google Apps Script (code.gs)
 * 구글 스프레드시트 > 확장 프로그램 > Apps Script 에 붙여넣어 사용하세요.
 */

const SHEET_NAME = '응답';
const HEADERS = ['타임스탬프', '이름', '키워드1', '키워드2', '키워드3', '키워드4', '키워드5', '세션ID'];

/**
 * 시트를 가져오거나 없으면 생성하고 헤더를 설정합니다.
 */
function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

/**
 * JSON 응답 생성 헬퍼
 */
function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET 요청 처리:
 * - ?action=ping : 연결 상태 확인
 * - ?action=list&session=default : 참가자 키워드 목록 조회
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'list';

    if (action === 'ping') {
      const sheet = getOrCreateSheet_();
      return jsonResponse_({
        ok: true,
        sheetName: sheet.getName(),
        rowCount: Math.max(0, sheet.getLastRow() - 1)
      });
    }

    const sessionFilter = (params.session || '').trim();
    const sheet = getOrCreateSheet_();
    const lastRow = sheet.getLastRow();

    if (lastRow <= 1) {
      return jsonResponse_({ ok: true, count: 0, entries: [] });
    }

    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    const entries = [];

    for (let i = 0; i < values.length; i++) {
      const row = values[i];
      const name = String(row[1] || '').trim();
      if (!name) continue;

      const rowSession = String(row[7] || 'default').trim() || 'default';
      if (sessionFilter && sessionFilter !== 'all' && rowSession !== sessionFilter) {
        continue;
      }

      const keywords = [row[2], row[3], row[4], row[5], row[6]]
        .map(function (k) { return String(k || '').trim(); })
        .filter(function (k) { return k.length > 0; });

      if (keywords.length < 3) continue;

      entries.push({
        id: 'row-' + (i + 2),
        timestamp: row[0] instanceof Date ? row[0].toISOString() : String(row[0] || ''),
        name: name,
        keywords: keywords,
        session: rowSession
      });
    }

    return jsonResponse_({
      ok: true,
      count: entries.length,
      entries: entries
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * POST 요청 처리:
 * - action: 'submit' -> 참가자 이름 + 키워드 3~5개 저장
 * - action: 'clear'  -> 특정 세션(또는 전체) 데이터 초기화
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action || 'submit';
    const sheet = getOrCreateSheet_();

    if (action === 'clear') {
      const targetSession = String(body.session || 'default').trim();
      const lastRow = sheet.getLastRow();

      if (lastRow > 1) {
        if (targetSession === 'all') {
          sheet.deleteRows(2, lastRow - 1);
        } else {
          const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
          // 아래 행부터 역순 삭제해야 인덱스가 밀리지 않습니다.
          for (let i = values.length - 1; i >= 0; i--) {
            const rowSession = String(values[i][7] || 'default').trim() || 'default';
            if (rowSession === targetSession) {
              sheet.deleteRow(i + 2);
            }
          }
        }
      }

      return jsonResponse_({ ok: true, cleared: true, session: targetSession });
    }

    // 기본: 참가자 키워드 제출 ('submit')
    const name = String(body.name || '').trim();
    const session = String(body.session || 'default').trim() || 'default';
    const rawKeywords = Array.isArray(body.keywords) ? body.keywords : [];
    const keywords = rawKeywords
      .map(function (k) { return String(k || '').trim(); })
      .filter(function (k) { return k.length > 0; })
      .slice(0, 5);

    if (!name) {
      return jsonResponse_({ ok: false, error: '이름을 입력해 주세요.' });
    }
    if (keywords.length < 3) {
      return jsonResponse_({ ok: false, error: '키워드를 최소 3개 이상 입력해 주세요.' });
    }

    const rowData = [
      new Date(),
      name,
      keywords[0] || '',
      keywords[1] || '',
      keywords[2] || '',
      keywords[3] || '',
      keywords[4] || '',
      session
    ];

    sheet.appendRow(rowData);

    return jsonResponse_({
      ok: true,
      message: '키워드가 성공적으로 등록되었습니다.',
      name: name,
      keywordCount: keywords.length
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    lock.releaseLock();
  }
}
`;

export const SAMPLE_PRACTICE_ENTRIES = [
  {
    name: '김민수',
    keywords: ['아이스 아메리카노', '주말 등산', '고양이 두 마리', '매운 떡볶이'],
  },
  {
    name: '이서연',
    keywords: ['새벽 러닝', '필름 카메라', '말차 라떼', 'MBTI ENFP', '일본 소도시 여행'],
  },
  {
    name: '박지훈',
    keywords: ['기계식 키보드', '야구 직관', '민트초코 호', '기타 독학'],
  },
  {
    name: '최수아',
    keywords: ['베이킹 취미', '재즈 플레이리스트', '제주 한 달 살기', '식물 12개 키움'],
  },
];
