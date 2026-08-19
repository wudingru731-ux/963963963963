import React, { useState } from 'react';
import {
  Users,
  Copy,
  Check,
  Share2,
  ExternalLink,
  Plus,
  ArrowRight,
  Sparkles,
  Lock,
  Globe,
  Radio,
  X,
  Send,
  Zap,
  Activity,
} from 'lucide-react';
import { sendRoomPing } from '../services/firestoreSync';

interface ShareRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRoomId: string | null;
  currentRoomName?: string;
  transactionCount?: number;
  lastLiveSyncTime?: string | null;
  onSwitchToRoom: (roomId: string, roomName?: string) => void;
  onSwitchToPersonal: () => void;
}

export const ShareRoomModal: React.FC<ShareRoomModalProps> = ({
  isOpen,
  onClose,
  currentRoomId,
  currentRoomName,
  transactionCount = 0,
  lastLiveSyncTime,
  onSwitchToRoom,
  onSwitchToPersonal,
}) => {
  const [copied, setCopied] = useState(false);
  const [newRoomIdInput, setNewRoomIdInput] = useState('');
  const [newRoomNameInput, setNewRoomNameInput] = useState('');
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [activeTab, setActiveTab] = useState<'current' | 'create' | 'join'>('current');
  const [isSendingPing, setIsSendingPing] = useState(false);
  const [pingSuccessMsg, setPingSuccessMsg] = useState(false);

  if (!isOpen) return null;

  // 產生目前的完整共編分享網址
  const currentShareUrl = currentRoomId
    ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(currentRoomId)}`
    : '';

  const handleCopyLink = () => {
    if (!currentShareUrl) return;
    navigator.clipboard.writeText(currentShareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestPing = async () => {
    if (!currentRoomId) return;
    setIsSendingPing(true);
    const devType = /Mobi|Android/i.test(navigator.userAgent) ? '手機裝置' : '電腦裝置';
    const ok = await sendRoomPing(currentRoomId, devType);
    setIsSendingPing(false);
    if (ok) {
      setPingSuccessMsg(true);
      setTimeout(() => setPingSuccessMsg(false), 3000);
    }
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    let finalId = newRoomIdInput.trim();
    if (!finalId) {
      // 隨機產生 6 位英文數字代碼
      finalId = 'room-' + Math.random().toString(36).substring(2, 8);
    } else {
      // 轉換成安全網址代碼
      finalId = finalId.replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]/g, '_');
    }
    const finalName = newRoomNameInput.trim() || `共編帳本 (${finalId})`;
    onSwitchToRoom(finalId, finalName);
    onClose();
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    let code = joinRoomInput.trim();
    if (!code) return;

    // 若使用者貼上的是完整網址，自動提取 ?room= 或 ?ledger=
    if (code.includes('?')) {
      try {
        const url = new URL(code);
        code = url.searchParams.get('room') || url.searchParams.get('ledger') || code;
      } catch {
        const match = code.match(/[?&](?:room|ledger)=([^&#]+)/);
        if (match) code = decodeURIComponent(match[1]);
      }
    }
    onSwitchToRoom(code);
    onClose();
  };

  return (
    <div
      id="share-room-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="share-room-modal-container"
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white backdrop-blur-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">多人即時共編記帳</h2>
              <p className="text-xs text-emerald-100">將專屬網址分享給他人，即可跨設備即時共同記帳</p>
            </div>
          </div>
          <button
            id="btn-close-share-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab 標籤切換 */}
        <div className="flex border-b border-slate-100 bg-slate-50/70 p-1.5 gap-1 text-sm font-medium">
          <button
            id="tab-room-current"
            onClick={() => setActiveTab('current')}
            className={`flex-1 py-2 rounded-lg text-center transition-all ${
              activeTab === 'current'
                ? 'bg-white text-emerald-700 font-semibold shadow-xs border border-slate-200/60'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            目前連線狀態
          </button>
          <button
            id="tab-room-create"
            onClick={() => setActiveTab('create')}
            className={`flex-1 py-2 rounded-lg text-center transition-all ${
              activeTab === 'create'
                ? 'bg-white text-emerald-700 font-semibold shadow-xs border border-slate-200/60'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            建立新共編帳本
          </button>
          <button
            id="tab-room-join"
            onClick={() => setActiveTab('join')}
            className={`flex-1 py-2 rounded-lg text-center transition-all ${
              activeTab === 'join'
                ? 'bg-white text-emerald-700 font-semibold shadow-xs border border-slate-200/60'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            輸入代碼加入
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {activeTab === 'current' && (
            <div className="space-y-5">
              {currentRoomId ? (
                <>
                  <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200/70 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                        </span>
                        <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                          即時雲端連線中
                        </span>
                      </div>
                      <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-medium">
                        房號：{currentRoomId}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-800">
                        {currentRoomName || `共編房間 (${currentRoomId})`}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        目前帳本共有 <strong className="text-emerald-700 font-bold">{transactionCount} 筆</strong> 記帳紀錄。任何裝置在此帳本新增、修改或刪除，所有開啟此網址的裝置將會在 0.5 秒內同步！
                      </p>
                    </div>

                    <div className="pt-1">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        專屬共編網址（請傳送給另一台手機或電腦開啟）：
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="input-current-share-url"
                          type="text"
                          readOnly
                          value={currentShareUrl}
                          className="flex-1 px-3 py-2 text-xs bg-white border border-emerald-300 rounded-lg text-slate-700 select-all font-mono"
                        />
                        <button
                          id="btn-copy-share-url"
                          onClick={handleCopyLink}
                          className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all shadow-xs shrink-0 ${
                            copied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> 已複製網址
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> 複製連結
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Instant Realtime Connection Test */}
                    <div className="pt-2 border-t border-emerald-200/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="text-[11px] text-emerald-800">
                        {lastLiveSyncTime ? `上次同步時間：${lastLiveSyncTime}` : '雲端頻道已準備就緒'}
                      </div>
                      <button
                        onClick={handleTestPing}
                        disabled={isSendingPing}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all disabled:opacity-50"
                      >
                        <Zap className={`w-3.5 h-3.5 ${isSendingPing ? 'animate-bounce' : ''}`} />
                        {isSendingPing ? '傳送中...' : '🧪 傳送連線測試信號'}
                      </button>
                    </div>

                    {pingSuccessMsg && (
                      <div className="p-2 bg-emerald-100 text-emerald-900 rounded-lg text-xs font-medium animate-fadeIn text-center">
                        ✅ 測試信號已發送！另一台裝置螢幕將會立即跳出同步通知。
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <button
                      id="btn-switch-to-personal"
                      onClick={() => {
                        onSwitchToPersonal();
                        onClose();
                      }}
                      className="px-3 py-2 text-xs text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                      切換回個人私密本機帳本
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center py-6 space-y-4">
                  <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-500">
                    <Lock className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">目前為「個人本機帳本」</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                      此模式僅儲存在您這台裝置上。若想與家人、室友或伴侶共同記帳，請建立或加入一個共編帳本！
                    </p>
                  </div>
                  <div className="flex justify-center gap-3 pt-2">
                    <button
                      id="btn-quick-create-room"
                      onClick={() => setActiveTab('create')}
                      className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors shadow-sm flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> 建立新共編帳本
                    </button>
                    <button
                      id="btn-quick-join-room"
                      onClick={() => setActiveTab('join')}
                      className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 transition-colors"
                    >
                      輸入代碼加入
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'create' && (
            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  帳本自訂名稱（例如：家庭公費、日本旅行團、室友生活費）
                </label>
                <input
                  id="input-new-room-name"
                  type="text"
                  placeholder="例如：家庭共同記帳本"
                  value={newRoomNameInput}
                  onChange={(e) => setNewRoomNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  自訂專屬房號代碼（可留空自動隨機產生）
                </label>
                <input
                  id="input-new-room-id"
                  type="text"
                  placeholder="例如：family-2025 或 trip-tokyo"
                  value={newRoomIdInput}
                  onChange={(e) => setNewRoomIdInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-mono"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  💡 代碼將作為專屬分享網址（例如：<code>?room=family-2025</code>）
                </p>
              </div>

              <div className="pt-2">
                <button
                  id="btn-submit-create-room"
                  type="submit"
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" /> 立即建立並切換至此共編帳本
                </button>
              </div>
            </form>
          )}

          {activeTab === 'join' && (
            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  輸入房號代碼或完整共編連結
                </label>
                <input
                  id="input-join-room-code"
                  type="text"
                  required
                  placeholder="例如：family-2025 或貼上完整網址"
                  value={joinRoomInput}
                  onChange={(e) => setJoinRoomInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-mono"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  💡 只要知道該帳本的代碼或打開好友傳來的網址，就能加入共同編輯。
                </p>
              </div>

              <div className="pt-2">
                <button
                  id="btn-submit-join-room"
                  type="submit"
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <ArrowRight className="w-4 h-4" /> 加入此共編帳本
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
