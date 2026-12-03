import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  MessageSquare,
  Send,
  Image as ImageIcon,
  X,
  AlertCircle,
  CreditCard,
} from 'lucide-react';
import { BkashTransactionItem, TransactionMessageItem } from '../types';
import {
  fetchAdminTransactions,
  fetchTransactionMessages,
  moderateAdminTransaction,
  sendTransactionMessage,
} from '../services/api';

interface AdminTransactionsTabProps {
  onNotify?: (type: 'success' | 'error', message: string) => void;
}

export const AdminTransactionsTab: React.FC<AdminTransactionsTabProps> = ({ onNotify }) => {
  const [transactions, setTransactions] = useState<BkashTransactionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'queue' | 'pending' | 'waiting' | 'disputes'>('queue');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminNotes, setAdminNotes] = useState<Record<number, string>>({});
  const [processingTxId, setProcessingTxId] = useState<number | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<{
    src: string;
    txId: string;
    userName: string;
  } | null>(null);

  const [expandedChatTxId, setExpandedChatTxId] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<Record<number, TransactionMessageItem[]>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [sendingReplyTxId, setSendingReplyTxId] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const loadTransactions = async () => {
    setIsLoading(true);
    setLocalError(null);
    try {
      const list = await fetchAdminTransactions();
      setTransactions(list);
    } catch (err: any) {
      setLocalError(err.message || 'Could not load bKash transactions.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadTransactions();
  }, []);

  const summary = useMemo(() => {
    let pending = 0;
    let waiting = 0;
    let accepted = 0;
    let denied = 0;
    let disputes = 0;
    let totalAcceptedBdt = 0;
    for (const tx of transactions) {
      if (tx.status === 'pending') pending++;
      else if (tx.status === 'waiting') waiting++;
      else if (tx.status === 'accepted') {
        accepted++;
        totalAcceptedBdt += Number(tx.amount || 0);
      } else if (tx.status === 'denied') denied++;

      if (tx.messages && tx.messages.some((m) => m.senderRole === 'user')) {
        disputes++;
      }
    }
    return { pending, waiting, accepted, denied, disputes, totalAcceptedBdt };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (statusFilter === 'queue') {
        if (tx.status !== 'pending' && tx.status !== 'waiting') return false;
      } else if (statusFilter === 'disputes') {
        const hasUserMsg = tx.messages && tx.messages.some((m) => m.senderRole === 'user');
        if (!hasUserMsg) return false;
      } else if (tx.status !== statusFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          tx.transactionId.toLowerCase().includes(q) ||
          tx.senderPhone.toLowerCase().includes(q) ||
          tx.userName.toLowerCase().includes(q) ||
          tx.userEmail.toLowerCase().includes(q) ||
          tx.planCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, statusFilter, searchQuery]);

  const handleDecision = async (tx: BkashTransactionItem, decision: 'accepted' | 'denied' | 'waiting') => {
    setProcessingTxId(tx.id);
    setLocalError(null);
    try {
      const note = adminNotes[tx.id] ?? tx.adminNote ?? '';
      const updated = await moderateAdminTransaction(tx.id, decision, note);
      setTransactions((prev) => prev.map((item) => (item.id === tx.id ? updated : item)));
      onNotify?.(
        'success',
        `Transaction ${tx.transactionId} marked as ${decision.toUpperCase()} and user notified.`
      );
    } catch (err: any) {
      setLocalError(err.message || 'Failed to update transaction status.');
      onNotify?.('error', err.message || 'Failed to update transaction status.');
    } finally {
      setProcessingTxId(null);
    }
  };

  const handleToggleChat = async (tx: BkashTransactionItem) => {
    if (expandedChatTxId === tx.id) {
      setExpandedChatTxId(null);
      return;
    }
    setExpandedChatTxId(tx.id);
    try {
      const msgs = await fetchTransactionMessages(tx.id);
      setChatMessages((prev) => ({ ...prev, [tx.id]: msgs }));
    } catch {}
  };

  const handleSendAdminReply = async (txId: number) => {
    const text = (replyDrafts[txId] || '').trim();
    if (!text) return;
    setSendingReplyTxId(txId);
    setLocalError(null);
    try {
      const created = await sendTransactionMessage(txId, text);
      setChatMessages((prev) => ({
        ...prev,
        [txId]: [...(prev[txId] || transactions.find((t) => t.id === txId)?.messages || []), created],
      }));
      setTransactions((prev) =>
        prev.map((t) => (t.id === txId ? { ...t, messages: [...(t.messages || []), created] } : t))
      );
      setReplyDrafts((prev) => ({ ...prev, [txId]: '' }));
      onNotify?.('success', 'Reply sent and user notified.');
    } catch (err: any) {
      setLocalError(err.message || 'Could not send reply.');
    } finally {
      setSendingReplyTxId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-stone-950 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#E2136E]" />
            <span>bKash Subscription Transactions</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Verify merchant number 01309142640 payments, Accept / Deny / Wait submissions, and reply to user disputes.
          </p>
        </div>
        <button
          type="button"
          onClick={loadTransactions}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Transactions</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
          <div className="text-[11px] text-stone-500">Pending Review</div>
          <div className="text-xl font-mono-nums font-bold text-[#E2136E] mt-0.5">{summary.pending}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
          <div className="text-[11px] text-stone-500">Waiting</div>
          <div className="text-xl font-mono-nums font-bold text-amber-700 mt-0.5">{summary.waiting}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
          <div className="text-[11px] text-stone-500">Accepted</div>
          <div className="text-xl font-mono-nums font-bold text-emerald-700 mt-0.5">{summary.accepted}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
          <div className="text-[11px] text-stone-500">Denied</div>
          <div className="text-xl font-mono-nums font-bold text-rose-700 mt-0.5">{summary.denied}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-stone-500">Verified Revenue</div>
          <div className="text-xl font-mono-nums font-bold text-stone-950 mt-0.5">
            ৳{summary.totalAcceptedBdt.toLocaleString()}
          </div>
        </div>
      </div>

      {localError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{localError}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'queue' as const, label: `Active Queue (${summary.pending + summary.waiting})` },
            { id: 'pending' as const, label: `Pending (${summary.pending})` },
            { id: 'waiting' as const, label: `Waiting (${summary.waiting})` },
            { id: 'disputes' as const, label: `User Disputes (${summary.disputes})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer font-mono-nums ${
                statusFilter === tab.id
                  ? 'bg-stone-950 text-white'
                  : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search TxID, phone, user name, email..."
            className="w-full text-xs bg-white border border-stone-200 rounded-xl pl-9 pr-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-900"
          />
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Transactions List */}
      {isLoading ? (
        <div className="py-12 text-center bg-white border border-stone-200 rounded-2xl text-xs text-stone-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Loading bKash transactions...</span>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="py-12 text-center bg-white border border-stone-200 rounded-2xl text-xs text-stone-500">
          {statusFilter === 'queue'
            ? 'Queue is clear — accepted and denied transactions are automatically cleared from this view.'
            : 'No bKash transactions found matching the selected filter.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTransactions.map((tx) => {
            const messages = chatMessages[tx.id] || tx.messages || [];
            const isChatOpen = expandedChatTxId === tx.id;
            const isBusy = processingTxId === tx.id;
            const hasUserMessage = messages.some((m) => m.senderRole === 'user');

            return (
              <div
                key={tx.id}
                className="bg-white border border-stone-200 rounded-2xl p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: Member + Payment Info + Screenshot Thumbnail */}
                  <div className="flex items-start gap-4">
                    {tx.screenshotData ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewScreenshot({
                            src: tx.screenshotData!,
                            txId: tx.transactionId,
                            userName: tx.userName,
                          })
                        }
                        className="group relative w-20 h-20 rounded-xl overflow-hidden border border-stone-200 shrink-0 bg-stone-50 cursor-pointer"
                        title="Click to inspect full bKash payment screenshot"
                      >
                        <img
                          src={tx.screenshotData}
                          alt={`Screenshot for ${tx.transactionId}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-semibold">
                          View
                        </span>
                      </button>
                    ) : (
                      <div className="w-20 h-20 rounded-xl border border-dashed border-stone-200 bg-stone-50 flex flex-col items-center justify-center text-stone-400 text-[10px] shrink-0">
                        <ImageIcon className="w-4 h-4 mb-1" />
                        <span>No Image</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-stone-950">{tx.userName}</span>
                        <span className="text-xs text-stone-500 font-mono">{tx.userEmail}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                            tx.status === 'accepted'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : tx.status === 'denied'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : tx.status === 'waiting'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-pink-50 text-[#E2136E] border-pink-200'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-700">
                        <span>
                          Plan: <strong className="capitalize text-stone-950">{tx.planCode}</strong>
                        </span>
                        <span className="text-stone-300">·</span>
                        <span className="font-mono-nums font-bold text-[#E2136E]">
                          ৳{tx.amount.toLocaleString()} BDT
                        </span>
                        <span className="text-stone-300">·</span>
                        <span>
                          TxID: <strong className="font-mono-nums text-stone-950">{tx.transactionId}</strong>
                        </span>
                        <span className="text-stone-300">·</span>
                        <span>
                          Phone: <strong className="font-mono-nums text-stone-950">{tx.senderPhone}</strong>
                        </span>
                      </div>

                      <div className="text-[11px] text-stone-500 font-mono-nums">
                        Submitted: {new Date(tx.createdAt).toLocaleString()}
                        {tx.currentUserPlan ? ` · User active plan: ${tx.currentUserPlan}` : ''}
                      </div>
                    </div>
                  </div>

                  {/* Right: Admin Note + Accept / Wait / Deny Buttons */}
                  <div className="flex flex-col sm:items-end gap-2.5 lg:min-w-[340px]">
                    <input
                      type="text"
                      value={adminNotes[tx.id] ?? tx.adminNote ?? ''}
                      onChange={(e) =>
                        setAdminNotes((prev) => ({ ...prev, [tx.id]: e.target.value }))
                      }
                      placeholder="Optional admin note / reason for user..."
                      className="w-full text-xs bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-900"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(tx, 'accepted')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(tx, 'waiting')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Wait</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(tx, 'denied')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Deny</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleChat(tx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                          hasUserMessage
                            ? 'bg-[#FFF0F6] border-[#E2136E]/40 text-[#E2136E]'
                            : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Messages ({messages.length})</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Dispute Thread */}
                {isChatOpen && (
                  <div className="pt-3 border-t border-stone-100 space-y-3">
                    <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3">
                      <div className="text-xs font-semibold text-stone-900">
                        User-Admin Dispute & Verification Chat ({tx.transactionId})
                      </div>

                      {messages.length === 0 ? (
                        <p className="text-xs text-stone-500">
                          No messages from this user yet. You can still send a proactive message below.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto">
                          {messages.map((m) => (
                            <div
                              key={m.id}
                              className={`p-3 rounded-xl text-xs space-y-0.5 ${
                                m.senderRole === 'admin'
                                  ? 'bg-stone-900 text-white ml-8'
                                  : 'bg-white border border-stone-200 text-stone-900 mr-8'
                              }`}
                            >
                              <div className="flex justify-between text-[10px] opacity-75">
                                <span className="font-semibold">
                                  {m.senderRole === 'admin' ? 'Admin (You)' : m.senderName}
                                </span>
                                <span className="font-mono-nums">
                                  {new Date(m.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="leading-relaxed">{m.message}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={replyDrafts[tx.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [tx.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSendAdminReply(tx.id);
                            }
                          }}
                          placeholder="Reply to user (sends instant notification)..."
                          className="flex-1 text-xs bg-white border border-stone-200 rounded-xl px-3.5 py-2 text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                        />
                        <button
                          type="button"
                          disabled={sendingReplyTxId === tx.id}
                          onClick={() => handleSendAdminReply(tx.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-stone-950 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {sendingReplyTxId === tx.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>Reply</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Size Screenshot Lightbox Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-stone-950">
                  bKash Screenshot · {previewScreenshot.txId}
                </h3>
                <p className="text-xs text-stone-500">Submitted by {previewScreenshot.userName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto flex justify-center bg-stone-50 rounded-2xl p-2">
              <img
                src={previewScreenshot.src}
                alt={`bKash receipt ${previewScreenshot.txId}`}
                className="max-w-full max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
