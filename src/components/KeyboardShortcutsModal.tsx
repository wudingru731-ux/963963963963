import React from 'react';
import { X, Keyboard, Command } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const shortcuts = [
    {
      category: '快速操作',
      items: [
        { key: 'N 或 +', description: '快速新增一筆記帳' },
        { key: '/', description: '聚焦搜尋輸入框' },
        { key: 'S', description: '開啟 Google 試算表雲端同步設定' },
        { key: 'B', description: '開啟每月預算目標設定' },
        { key: 'I', description: '開啟 CSV 檔案匯入精靈' },
        { key: 'E', description: '快速匯出當前記帳明細為 CSV' },
      ],
    },
    {
      category: '分頁導覽',
      items: [
        { key: '1', description: '切換至「收支明細」' },
        { key: '2', description: '切換至「統計圖表與預算」' },
        { key: '3', description: '切換至「帳戶資產」' },
      ],
    },
    {
      category: '通用控制',
      items: [
        { key: '?', description: '打開此快捷鍵導覽' },
        { key: 'Esc', description: '關閉當前開啟的彈窗' },
      ],
    },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          className="bg-white rounded-2xl shadow-xl border border-slate-200/80 max-w-lg w-full overflow-hidden"
          id="keyboard-shortcuts-modal"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <Keyboard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">網頁版鍵盤快捷鍵</h3>
                <p className="text-xs text-slate-500">使用鍵盤快速瀏覽與管理您的記帳資料</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors"
              id="close-shortcuts-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
            {shortcuts.map((sec, idx) => (
              <div key={idx} className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {sec.category}
                </h4>
                <div className="space-y-1.5">
                  {sec.items.map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/50 transition-colors"
                    >
                      <span className="text-xs sm:text-sm text-slate-700 font-medium">
                        {item.description}
                      </span>
                      <kbd className="px-2.5 py-1 text-xs font-mono font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg shadow-2xs">
                        {item.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>在輸入框中鍵盤快捷鍵會自動暫停</span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-900 text-white rounded-xl font-semibold hover:bg-slate-800 transition-colors"
            >
              我知道了
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
