import React, { useState } from 'react';
import {
  Bell,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  MessageSquare,
  Send,
  Check,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { TransactionMessageItem, UserNotificationItem } from '../types';
import {
  fetchTransactionMessages,
  markNotificationsRead,
  sendTransactionMessage,
} from '../services/api';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: UserNotificationItem[];
  onRefreshNotifications: () => void;
  onNavigate: (page: string) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onRefreshNotifications,
  onNavigate,
}) => {
  const [expandedTxId, setExpandedTxId] = useState<number | null>(null);
  const [txMessages, setTxMessages] = useState<Record<number, TransactionMessageItem[]>>({});
  const [loadingTxId, setLoadingTxId] = useState<number | null>(null);
  const [replyInput, setReplyInput] = useState<Record<number, string>>({});
  const [sendingTxId, setSendingTxId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead();
      onRefreshNotifications();
    } catch {}
  };

  const handleToggleThread = async (notif: UserNotificationItem) => {
    if (!notif.isRead) {
      markNotificationsRead(notif.id).then(onRefreshNotifications).catch(() => {});
    }
    if (!notif.transactionId) return;

    const txId = notif.transactionId;
    if (expandedTxId === txId) {
      setExpandedTxId(null);
      return;
    }

    setExpandedTxId(txId);
    setErrorMsg(null);
    setLoadingTxId(txId);
    try {
      const msgs = await fetchTransactionMessages(txId);
      setTxMessages((prev) => ({ ...prev, [txId]: msgs }));
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not load message thread.');
    } finally {
      setLoadingTxId(null);
    }
  };

  const handleSendDisputeMessage = async (txId: number) => {
    const text = (replyInput[txId] || '').trim();
    if (!text) return;
    setSendingTxId(txId);
    setErrorMsg(null);
    try {
      const created = await sendTransactionMessage(txId, text);
      setTxMessages((prev) => ({
        ...prev,
        [txId]: [...(prev[txId] || []), created],
      }));
      setReplyInput((prev) => ({ ...prev, [txId]: '' }));
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send message.');
    } finally {
      setSendingTxId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-950/35 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-[#FDF9F7] h-full shadow-2xl border-l border-[#FFE5D9] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#FFE5D9] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFE5D9] text-[#A8585D] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-950">Notifications & Support</h2>
              <p className="text-[11px] text-stone-500">
                {unreadCount > 0 ? `${unreadCount} unread update(s)` : 'All caught up'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-semibold text-[#A8585D] hover:underline px-2 py-1 cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3 h-3" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-[#FFE5D9]/40 cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FFE5D9]/60 text-[#A8585D] flex items-center justify-center mx-auto">
                <Bell className="w-5 h-5" />
              </div>
              <div className="text-sm font-semibold text-stone-900">No notifications yet</div>
              <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                Updates when your bKash plan payment is accepted, placed on hold, denied, or replied to by Admin will appear here.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('plans');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#241B1D] text-white rounded-xl text-xs font-semibold hover:bg-stone-800 cursor-pointer"
              >
                <span>View Membership Plans</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            notifications.map((notif) => {
              const isExpanded = notif.transactionId !== null && expandedTxId === notif.transactionId;
              const messages = notif.transactionId ? txMessages[notif.transactionId] || [] : [];

              return (
                <div
                  key={notif.id}
                  className={`rounded-2xl border p-4 transition-all space-y-2.5 ${
                    notif.isRead
                      ? 'bg-white border-[#FFE5D9]'
                      : 'bg-white border-[#E5989B] shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 shrink-0">
                        {notif.type === 'accepted' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : notif.type === 'denied' ? (
                          <AlertCircle className="w-4 h-4 text-rose-600" />
                        ) : notif.type === 'waiting' ? (
                          <Clock className="w-4 h-4 text-amber-600" />
                        ) : (
                          <MessageSquare className="w-4 h-4 text-[#A8585D]" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-950">{notif.title}</span>
                          {!notif.isRead && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#E2136E]">
                              New
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed">{notif.message}</p>
                        <div className="text-[11px] text-stone-400 font-mono-nums flex items-center gap-2">
                          <span>
                            {new Date(notif.createdAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {notif.bkashTxCode && (
                            <>
                              <span>·</span>
                              <span>TxID {notif.bkashTxCode}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dispute / Message Admin button for transaction notifications */}
                  {notif.transactionId && (
                    <div className="pt-2 border-t border-[#FFE5D9]/70 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleThread(notif)}
                        className="text-[11px] font-semibold text-[#A8585D] hover:text-[#8F4349] flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {isExpanded
                            ? 'Hide Admin Conversation'
                            : notif.type === 'denied' || notif.type === 'waiting'
                            ? 'Think this is incorrect? Message Admin'
                            : 'Open Transaction Messages'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="bg-[#FDF9F7] rounded-xl border border-[#FFE5D9] p-3 space-y-2.5">
                          {loadingTxId === notif.transactionId ? (
                            <div className="py-3 text-center text-xs text-stone-500 flex items-center justify-center gap-1.5">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Loading messages...</span>
                            </div>
                          ) : messages.length === 0 ? (
                            <p className="text-[11px] text-stone-500">
                              No messages yet. If anything looks wrong with this decision, send a note to the Admin team below.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                              {messages.map((m) => (
                                <div
                                  key={m.id}
                                  className={`p-2.5 rounded-xl text-xs space-y-0.5 ${
                                    m.senderRole === 'admin'
                                      ? 'bg-stone-900 text-white ml-4'
                                      : 'bg-white border border-[#FFE5D9] text-stone-800 mr-4'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[10px] opacity-75">
                                    <span className="font-semibold">
                                      {m.senderRole === 'admin' ? 'Admin Support' : 'You'}
                                    </span>
                                    <span className="font-mono-nums">
                                      {new Date(m.createdAt).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </span>
                                  </div>
                                  <p className="leading-relaxed">{m.message}</p>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={replyInput[notif.transactionId] || ''}
                              onChange={(e) =>
                                setReplyInput((prev) => ({
                                  ...prev,
                                  [notif.transactionId!]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSendDisputeMessage(notif.transactionId!);
                                }
                              }}
                              placeholder="Write a message to admin..."
                              className="flex-1 text-xs bg-white border border-[#FFE5D9] rounded-xl px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B]"
                            />
                            <button
                              type="button"
                              disabled={sendingTxId === notif.transactionId}
                              onClick={() => handleSendDisputeMessage(notif.transactionId!)}
                              className="p-2 bg-[#A8585D] hover:bg-[#8F4349] text-white rounded-xl cursor-pointer disabled:opacity-50"
                              title="Send message"
                            >
                              {sendingTxId === notif.transactionId ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-[#FFE5D9] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('plans');
            }}
            className="w-full py-2.5 px-4 bg-[#241B1D] hover:bg-stone-800 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Manage Plans & bKash Transactions
          </button>
        </div>
      </div>
    </div>
  );
};
