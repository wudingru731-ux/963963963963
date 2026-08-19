import { Transaction, Account, Budget } from '../types';

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
}

export interface FullBackupPayload {
  version: string;
  exportDate: string;
  transactions: Transaction[];
  accounts: Account[];
  budgets?: Record<string, Budget>;
}

/**
 * 查詢 Google 雲端硬碟中所有的記帳備份檔案 (.json)
 */
export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  try {
    const query = encodeURIComponent("name contains '記帳備份' and mimeType = 'application/json' and trashed = false");
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc&pageSize=15`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || '讀取 Google 雲端硬碟備份清單失敗');
    }

    const data = await res.json();
    return data.files || [];
  } catch (error: any) {
    console.error('listDriveBackups error:', error);
    throw error;
  }
}

/**
 * 將完整記帳資料儲存／上傳為備份檔至使用者 Google 雲端硬碟 (Google Drive)
 */
export async function uploadBackupToDrive(
  accessToken: string,
  backupPayload: FullBackupPayload,
  fileName?: string
): Promise<DriveBackupFile> {
  try {
    const defaultName = fileName || `記帳備份_${new Date().toISOString().split('T')[0]}_${Date.now().toString().slice(-4)}.json`;
    const fileContent = JSON.stringify(backupPayload, null, 2);

    const metadata = {
      name: defaultName,
      mimeType: 'application/json',
      description: '由記帳助手自動備份之財務與帳戶資料',
    };

    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const multipartRequestBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json\r\n\r\n' +
      fileContent +
      closeDelimiter;

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,webViewLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartRequestBody,
      }
    );

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || '上傳至 Google 雲端硬碟失敗');
    }

    const created = await res.json();
    return created;
  } catch (error: any) {
    console.error('uploadBackupToDrive error:', error);
    throw error;
  }
}

/**
 * 從 Google 雲端硬碟下載並讀取指定的備份檔案內容
 */
export async function downloadBackupFromDrive(
  accessToken: string,
  fileId: string
): Promise<FullBackupPayload> {
  try {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || '無法從 Google 雲端硬碟下載備份檔案');
    }

    const backupData: FullBackupPayload = await res.json();
    if (!backupData.transactions || !Array.isArray(backupData.transactions)) {
      throw new Error('此備份檔案格式不正確或損毀');
    }

    return backupData;
  } catch (error: any) {
    console.error('downloadBackupFromDrive error:', error);
    throw error;
  }
}
