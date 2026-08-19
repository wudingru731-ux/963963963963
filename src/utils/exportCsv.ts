import { Transaction } from '../types';

export const exportTransactionsToCsv = (
  transactions: Transaction[],
  fileNamePrefix: string = '記帳明細備份'
) => {
  if (!transactions || transactions.length === 0) {
    alert('目前無任何記帳明細可匯出');
    return;
  }

  // CSV 標頭
  const headers = ['日期', '收支類型', '金額', '分類', '帳戶/來源', '轉入帳戶', '標籤', '備註', '建立時間'];

  const rows = transactions
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((t) => {
      const typeLabel = t.type === 'expense' ? '支出' : t.type === 'income' ? '收入' : '帳戶互轉';
      const toAcc = t.toAccountName || '';
      const tagsStr = (t.tags || []).join('; ');
      // 處理可能包含逗號或引號的字串
      const escape = (str: string) => `"${(str || '').replace(/"/g, '""')}"`;

      return [
        t.date,
        typeLabel,
        t.amount,
        escape(t.categoryName),
        escape(t.accountName),
        escape(toAcc),
        escape(tagsStr),
        escape(t.note || ''),
        t.createdAt,
      ].join(',');
    });

  // UTF-8 BOM (\uFEFF) 防止 Excel 繁體中文編碼亂碼
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const now = new Date();
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

  link.setAttribute('href', url);
  link.setAttribute('download', `${fileNamePrefix}_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
