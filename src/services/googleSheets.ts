import { Transaction, GoogleSheetFile } from '../types';

const SHEET_HEADERS = [
  '交易ID',
  '日期',
  '收支類型',
  '主分類',
  '金額',
  '付款/扣款帳戶',
  '轉入帳戶',
  '商家/備註',
  '標籤',
  '記錄時間',
];

const TYPE_TRANSLATIONS: Record<string, string> = {
  expense: '支出',
  income: '收入',
  transfer: '轉帳',
};

const REVERSE_TYPE_TRANSLATIONS: Record<string, 'expense' | 'income' | 'transfer'> = {
  支出: 'expense',
  收入: 'income',
  轉帳: 'transfer',
};

/**
 * 查詢使用者 Google Drive 中的試算表清單
 */
export async function listSpreadsheets(accessToken: string): Promise<GoogleSheetFile[]> {
  try {
    const query = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=20`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || '讀取 Google Drive 試算表失敗');
    }

    const data = await res.json();
    return data.files || [];
  } catch (error: any) {
    console.error('listSpreadsheets error:', error);
    throw error;
  }
}

/**
 * 建立一個全新的記帳專用 Google Sheet
 */
export async function createBookkeepingSheet(
  accessToken: string,
  title: string = '記帳助手 - 財務紀錄簿'
): Promise<GoogleSheetFile> {
  try {
    const createBody = {
      properties: {
        title,
      },
      sheets: [
        {
          properties: {
            title: '收支明細',
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    };

    const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createBody),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || '建立 Google 試算表失敗');
    }

    const sheetData = await res.json();
    const spreadsheetId = sheetData.spreadsheetId;

    // 寫入表頭
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/收支明細!A1:J1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [SHEET_HEADERS],
        }),
      }
    );

    return {
      id: spreadsheetId,
      name: title,
      webViewLink: sheetData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    };
  } catch (error: any) {
    console.error('createBookkeepingSheet error:', error);
    throw error;
  }
}

/**
 * 從 Google Sheet 讀取所有交易資料
 */
export async function readTransactionsFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<Transaction[]> {
  try {
    // 先獲取試算表元資料以取得第一個 sheet 名稱
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!metaRes.ok) {
      const err = await metaRes.json();
      throw new Error(err.error?.message || '找不到指定的 Google 試算表');
    }

    const meta = await metaRes.json();
    const firstSheetName = meta.sheets?.[0]?.properties?.title || 'Sheet1';

    // 讀取所有資料行
    const range = encodeURIComponent(`${firstSheetName}!A2:J`);
    const valuesRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!valuesRes.ok) {
      const err = await valuesRes.json();
      throw new Error(err.error?.message || '讀取試算表資料失敗');
    }

    const valuesData = await valuesRes.json();
    const rows: string[][] = valuesData.values || [];

    const transactions: Transaction[] = [];

    for (const row of rows) {
      if (!row || row.length === 0) continue;
      const [
        id,
        date,
        typeStr,
        categoryName,
        amountStr,
        accountName,
        toAccountName,
        note,
        tagsStr,
        createdAt,
      ] = row;

      if (!id || !amountStr) continue;

      const type = REVERSE_TYPE_TRANSLATIONS[typeStr] || 'expense';
      const amount = parseFloat(amountStr.toString().replace(/[^0-9.-]+/g, '')) || 0;
      const tags = tagsStr ? tagsStr.split(',').map((t) => t.trim()).filter(Boolean) : [];

      transactions.push({
        id,
        date: date || new Date().toISOString().split('T')[0],
        type,
        categoryId: categoryName || 'other_exp',
        categoryName: categoryName || '其他',
        amount,
        accountId: accountName || 'cash',
        accountName: accountName || '現金',
        toAccountId: toAccountName,
        toAccountName: toAccountName,
        note: note || '',
        tags,
        createdAt: createdAt || new Date().toISOString(),
        syncedToSheet: true,
      });
    }

    return transactions;
  } catch (error: any) {
    console.error('readTransactionsFromSheet error:', error);
    throw error;
  }
}

/**
 * 新增單筆紀錄至 Google Sheet (Append)
 */
export async function appendTransactionToSheet(
  accessToken: string,
  spreadsheetId: string,
  t: Transaction
): Promise<boolean> {
  try {
    const row = [
      t.id,
      t.date,
      TYPE_TRANSLATIONS[t.type] || t.type,
      t.categoryName,
      t.amount,
      t.accountName,
      t.toAccountName || '',
      t.note || '',
      t.tags.join(', '),
      t.createdAt,
    ];

    const range = encodeURIComponent('收支明細!A:J');
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [row],
        }),
      }
    );

    if (!res.ok) {
      // 若工作表名稱不是「收支明細」，嘗試 fallback 到第一頁
      const fallbackRange = encodeURIComponent('A:J');
      const fallbackRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${fallbackRange}:append?valueInputOption=USER_ENTERED`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            values: [row],
          }),
        }
      );
      return fallbackRes.ok;
    }

    return true;
  } catch (error) {
    console.error('appendTransactionToSheet error:', error);
    return false;
  }
}

/**
 * 批次將所有本地交易同步覆寫回 Google Sheet
 */
export async function batchSyncTransactionsToSheet(
  accessToken: string,
  spreadsheetId: string,
  transactions: Transaction[]
): Promise<boolean> {
  try {
    // 取得第一個 sheet 名稱
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    const meta = await metaRes.json();
    const sheetTitle = meta.sheets?.[0]?.properties?.title || '收支明細';

    // 準備全部列
    const sorted = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const rows = [
      SHEET_HEADERS,
      ...sorted.map((t) => [
        t.id,
        t.date,
        TYPE_TRANSLATIONS[t.type] || t.type,
        t.categoryName,
        t.amount,
        t.accountName,
        t.toAccountName || '',
        t.note || '',
        t.tags.join(', '),
        t.createdAt,
      ]),
    ];

    // 清空現有資料
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A:J:clear`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    // 寫入全新資料集
    const writeRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A1:J${rows.length}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: rows,
        }),
      }
    );

    return writeRes.ok;
  } catch (error: any) {
    console.error('batchSyncTransactionsToSheet error:', error);
    throw error;
  }
}
