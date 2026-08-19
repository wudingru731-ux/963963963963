import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Transaction, Account } from '../types';
import { DEFAULT_CATEGORIES } from '../constants/categories';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (imported: Transaction[], mode: 'append' | 'replace') => void;
  accounts: Account[];
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
  accounts,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Partial<Transaction>[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      processCsvFile(selected);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped && (dropped.name.endsWith('.csv') || dropped.type === 'text/csv')) {
      processCsvFile(dropped);
    } else {
      setErrorMsg('請上傳 .csv 格式檔案');
    }
  };

  const processCsvFile = (f: File) => {
    setFile(f);
    setErrorMsg(null);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) {
          throw new Error('檔案為空');
        }

        // 解析 CSV 文本
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length <= 1) {
          throw new Error('CSV 檔案缺少資料列');
        }

        // 檢查標頭
        const headerLine = lines[0].replace(/^\uFEFF/, ''); // 去除 BOM
        const headers = parseCsvLine(headerLine);

        // 簡單映射標頭索引
        const dateIdx = headers.findIndex((h) => h.includes('日') || h.toLowerCase().includes('date'));
        const typeIdx = headers.findIndex((h) => h.includes('型') || h.includes('類') || h.toLowerCase().includes('type'));
        const amountIdx = headers.findIndex((h) => h.includes('額') || h.toLowerCase().includes('amount'));
        const catIdx = headers.findIndex((h) => h.includes('分') || h.toLowerCase().includes('cat'));
        const accIdx = headers.findIndex((h) => h.includes('帳') || h.includes('來源') || h.toLowerCase().includes('acc'));
        const toAccIdx = headers.findIndex((h) => h.includes('轉入') || h.toLowerCase().includes('to'));
        const noteIdx = headers.findIndex((h) => h.includes('備註') || h.includes('項目') || h.toLowerCase().includes('note'));
        const tagsIdx = headers.findIndex((h) => h.includes('標籤') || h.toLowerCase().includes('tag'));

        const results: Partial<Transaction>[] = [];

        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (cols.length < 2) continue;

          // 提取日期
          let rawDate = (dateIdx >= 0 ? cols[dateIdx] : cols[0]) || '';
          rawDate = rawDate.replace(/\//g, '-').trim();
          if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(rawDate)) {
            // 如果只有 MM-DD 或非標準格式，預設今天
            rawDate = new Date().toISOString().split('T')[0];
          } else {
            const parts = rawDate.split('-');
            rawDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
          }

          // 提取金額
          const rawAmountStr = (amountIdx >= 0 ? cols[amountIdx] : cols[2] || cols[1] || '0')
            .replace(/[NT$,]/g, '')
            .trim();
          const rawAmount = Math.abs(parseFloat(rawAmountStr) || 0);

          if (rawAmount <= 0) continue; // 跳過 0 元項目

          // 提取類型
          const rawTypeStr = (typeIdx >= 0 ? cols[typeIdx] : cols[1]) || '';
          let transType: 'expense' | 'income' | 'transfer' = 'expense';
          if (rawTypeStr.includes('收') || rawTypeStr.toLowerCase() === 'income') {
            transType = 'income';
          } else if (rawTypeStr.includes('轉') || rawTypeStr.toLowerCase() === 'transfer') {
            transType = 'transfer';
          }

          // 提取分類
          const rawCatName = (catIdx >= 0 ? cols[catIdx] : '') || (transType === 'expense' ? '餐飲飲食' : '薪資收入');
          const matchedCat = DEFAULT_CATEGORIES.find(
            (c) => c.name.toLowerCase() === rawCatName.toLowerCase() || rawCatName.includes(c.name)
          ) || {
            id: transType === 'expense' ? 'food' : 'salary',
            name: rawCatName,
          };

          // 提取帳戶
          const rawAccName = (accIdx >= 0 ? cols[accIdx] : '') || '現金錢包';
          const matchedAcc = accounts.find(
            (a) => a.name.toLowerCase() === rawAccName.toLowerCase() || rawAccName.includes(a.name)
          ) || accounts[0] || { id: 'cash', name: '現金錢包' };

          // 轉入帳戶
          const rawToAccName = toAccIdx >= 0 ? cols[toAccIdx] : '';
          const matchedToAcc = accounts.find((a) => a.name === rawToAccName);

          // 備註與標籤
          const rawNote = (noteIdx >= 0 ? cols[noteIdx] : '') || '';
          const rawTagsStr = (tagsIdx >= 0 ? cols[tagsIdx] : '') || '';
          const tags = rawTagsStr
            ? rawTagsStr.split(/[;, ]+/).map((t) => t.trim()).filter(Boolean)
            : [];

          results.push({
            id: `import_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`,
            date: rawDate,
            type: transType,
            categoryId: matchedCat.id,
            categoryName: matchedCat.name,
            amount: rawAmount,
            accountId: matchedAcc.id,
            accountName: matchedAcc.name,
            toAccountId: matchedToAcc ? matchedToAcc.id : undefined,
            toAccountName: matchedToAcc ? matchedToAcc.name : undefined,
            note: rawNote,
            tags,
            createdAt: new Date().toISOString(),
          });
        }

        if (results.length === 0) {
          throw new Error('未在 CSV 中解析出任何有效的記帳資料');
        }

        setParsedRows(results);
      } catch (err: any) {
        setErrorMsg(`解析失敗: ${err.message}`);
        setParsedRows([]);
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsText(f);
  };

  // CSV 單行解析處理逗號與引號
  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let cur = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += char;
      }
    }
    result.push(cur.trim());
    return result;
  };

  const handleConfirmImport = () => {
    if (parsedRows.length === 0) return;
    onImport(parsedRows as Transaction[], importMode);
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          className="bg-white rounded-2xl shadow-xl border border-slate-200/80 max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]"
          id="csv-import-modal"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">匯入 CSV 記帳資料</h3>
                <p className="text-xs text-slate-500">上傳先前備份或 Excel 產生的 CSV 記帳檔案</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors"
              id="close-import-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* Upload Box */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/20 bg-slate-50/50 rounded-2xl p-6 text-center cursor-pointer transition-all"
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".csv"
                className="hidden"
              />
              <div className="w-12 h-12 bg-white rounded-2xl shadow-xs border border-slate-200 flex items-center justify-center mx-auto text-emerald-600 mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                {file ? file.name : '點擊選擇或拖曳 CSV 檔案至此處'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                支援「日期、收支類型、金額、分類、帳戶、備註」格式之 CSV 檔案
              </p>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Parsed Preview */}
            {parsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>成功讀取 {parsedRows.length} 筆明細</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <label className="flex items-center gap-1 text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        value="append"
                        checked={importMode === 'append'}
                        onChange={() => setImportMode('append')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>附加新增</span>
                    </label>
                    <label className="flex items-center gap-1 text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        value="replace"
                        checked={importMode === 'replace'}
                        onChange={() => setImportMode('replace')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-amber-700 font-medium">覆蓋現有</span>
                    </label>
                  </div>
                </div>

                {/* Table Preview */}
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/80 text-slate-600 sticky top-0 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">日期</th>
                        <th className="px-3 py-2">類型</th>
                        <th className="px-3 py-2">分類</th>
                        <th className="px-3 py-2">金額</th>
                        <th className="px-3 py-2">帳戶</th>
                        <th className="px-3 py-2">備註</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRows.slice(0, 10).map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono text-slate-700">{row.date}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`px-1.5 py-0.5 rounded-sm font-semibold text-[10px] ${
                                row.type === 'expense'
                                  ? 'bg-rose-50 text-rose-600'
                                  : row.type === 'income'
                                  ? 'bg-emerald-50 text-emerald-600'
                                  : 'bg-indigo-50 text-indigo-600'
                              }`}
                            >
                              {row.type === 'expense' ? '支出' : row.type === 'income' ? '收入' : '轉帳'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-800">{row.categoryName}</td>
                          <td className="px-3 py-2 font-bold font-mono text-slate-900">
                            NT$ {row.amount?.toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{row.accountName}</td>
                          <td className="px-3 py-2 text-slate-500 max-w-[120px] truncate">
                            {row.note || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedRows.length > 10 && (
                  <p className="text-[11px] text-slate-400 text-right">
                    還有 {parsedRows.length - 10} 筆明細未在預覽列出
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-200/50 transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleConfirmImport}
              disabled={parsedRows.length === 0 || isProcessing}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs disabled:opacity-50 transition-all"
              id="confirm-import-btn"
            >
              <span>確認匯入 {parsedRows.length} 筆資料</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
