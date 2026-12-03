import React, { useState, useEffect } from 'react';
import {
  Check,
  Sparkles,
  Camera,
  Video,
  Crown,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Send,
  RefreshCw,
  CreditCard,
} from 'lucide-react';
import {
  BkashTransactionItem,
  PlanCode,
  PlanStatusInfo,
  TransactionMessageItem,
} from '../types';
import {
  fetchMyPlanStatus,
  fetchMyTransactions,
  fetchTransactionMessages,
  sendTransactionMessage,
} from '../services/api';

interface PlansPageProps {
  planStatus: PlanStatusInfo | null;
  onRefreshPlanStatus: () => void;
  onSelectPaidPlan: (planCode: 'premium' | 'elite') => void;
  onNavigate: (page: string) => void;
  isPostSignUp?: boolean;
}

export const PlansPage: React.FC<PlansPageProps> = ({
  planStatus: externalPlanStatus,
  onRefreshPlanStatus,
  onSelectPaidPlan,
  onNavigate,
  isPostSignUp = false,
}) => {
  const [localStatus, setLocalStatus] = useState<PlanStatusInfo | null>(externalPlanStatus);
  const [transactions, setTransactions] = useState<BkashTransactionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedTxId, setExpandedTxId] = useState<number | null>(null);
  const [txMessages, setTxMessages] = useState<Record<number, TransactionMessageItem[]>>({});
  const [messageDrafts, setMessageDrafts] = useState<Record<number, string>>({});
  const [sendingTxId, setSendingTxId] = useState<number | null>(null);
  const [msgError, setMsgError] = useState<string | null>(null);

  useEffect(() => {
    setLocalStatus(externalPlanStatus);
  }, [externalPlanStatus]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [statusData, txList] = await Promise.all([
        fetchMyPlanStatus(),
        fetchMyTransactions(),
      ]);
      setLocalStatus(statusData);
      setTransactions(txList);
      onRefreshPlanStatus();
    } catch (err) {
      console.warn('Could not load plan details:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleToggleMessages = async (tx: BkashTransactionItem) => {
    if (expandedTxId === tx.id) {
      setExpandedTxId(null);
      return;
    }
    setExpandedTxId(tx.id);
    setMsgError(null);
    if (!txMessages[tx.id]) {
      try {
        const msgs = await fetchTransactionMessages(tx.id);
        setTxMessages((prev) => ({ ...prev, [tx.id]: msgs }));
      } catch (err: any) {
        setMsgError(err.message || 'Unable to load conversation.');
      }
    }
  };

  const handleSendMessage = async (txId: number) => {
    const text = (messageDrafts[txId] || '').trim();
    if (!text) return;
    setSendingTxId(txId);
    setMsgError(null);
    try {
      const created = await sendTransactionMessage(txId, text);
      setTxMessages((prev) => ({
        ...prev,
        [txId]: [...(prev[txId] || transactions.find((t) => t.id === txId)?.messages || []), created],
      }));
      setMessageDrafts((prev) => ({ ...prev, [txId]: '' }));
    } catch (err: any) {
      setMsgError(err.message || 'Could not send message.');
    } finally {
      setSendingTxId(null);
    }
  };

  const currentPlanCode: PlanCode = localStatus?.planCode || 'normal';
  const expiresLabel = localStatus?.planExpiresAt
    ? new Date(localStatus.planExpiresAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  const tiers = [
    {
      code: 'normal' as PlanCode,
      name: 'Normal',
      priceLabel: '৳0',
      cycle: '/month',
      analyses: 2,
      liveCamera: 0,
      tagline: 'Essential shade analysis for getting started',
      features: [
        '2 AI skin analyses per day',
        '0 live camera scans per day',
        'Personalized product & shade matrix',
        'No payment required · Free forever',
      ],
      accent: 'border-[#FFE5D9] bg-white',
    },
    {
      code: 'premium' as PlanCode,
      name: 'Premium',
      priceLabel: '৳500',
      cycle: '/month',
      analyses: 5,
      liveCamera: 1,
      tagline: 'Balanced daily skin diagnostics + live camera',
      features: [
        '5 AI skin analyses per day',
        '1 live camera face scan per day',
        '30-day monthly bKash renewal',
        'Full undertone & shade hex precision',
      ],
      accent: 'border-[#E5989B] bg-white shadow-sm',
      recommended: true,
    },
    {
      code: 'elite' as PlanCode,
      name: 'Elite',
      priceLabel: '৳1,000',
      cycle: '/month',
      analyses: 10,
      liveCamera: 3,
      tagline: 'Maximum daily capacity for beauty enthusiasts',
      features: [
        '10 AI skin analyses per day',
        '3 live camera face scans per day',
        '30-day monthly bKash renewal',
        'Multi-angle lighting & shape diagnostics',
      ],
      accent: 'border-[#241B1D] bg-[#241B1D] text-white shadow-lg',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#FFE5D9] pb-8">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" />
            <span>{isPostSignUp ? 'Step 2 · Choose Your Membership Plan' : 'Monthly Membership Plans'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif-display font-bold text-stone-950 tracking-tight">
            Select Your Skin Analysis Plan
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            Every account starts on the free Normal tier. Upgrade or renew once a month via bKash to unlock higher daily AI analyses and Live Camera face scanning.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-4 py-2.5 text-xs font-semibold text-stone-700 bg-white border border-[#FFE5D9] hover:border-[#E5989B] rounded-xl cursor-pointer transition-colors"
          >
            {isPostSignUp ? 'Continue with Normal Plan' : 'Back to Home'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bkash-checkout')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#E2136E] hover:bg-[#c90f61] rounded-xl cursor-pointer shadow-xs transition-colors"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>bKash Payment Portal</span>
          </button>
        </div>
      </div>

      {/* Active Subscription & Daily Quota Summary */}
      {localStatus && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#FFE5D9] p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-stone-500 font-medium">Active Plan</div>
              <div className="text-2xl font-serif-display font-bold text-stone-950 mt-0.5">
                {localStatus.planName}
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                {expiresLabel
                  ? `Valid until ${expiresLabel}`
                  : 'Free monthly tier · Upgrade anytime'}
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFE5D9] text-[#A8585D] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#FFE5D9] p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-stone-500 font-medium">Daily Skin Analyses Left</div>
              <div className="text-2xl font-mono-nums font-bold text-stone-950 mt-0.5">
                {localStatus.isAdmin
                  ? 'Unlimited'
                  : `${localStatus.remainingAnalyses} / ${localStatus.dailyAnalysisLimit}`}
              </div>
              <div className="text-[11px] text-stone-500 mt-1 font-mono-nums">
                Used today: {localStatus.analysesUsedToday} · Resets daily
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FAD2E1]/60 text-[#A8585D] flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#FFE5D9] p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-stone-500 font-medium">Daily Live Camera Left</div>
              <div className="text-2xl font-mono-nums font-bold text-stone-950 mt-0.5">
                {localStatus.isAdmin
                  ? 'Unlimited'
                  : `${localStatus.remainingLiveCamera} / ${localStatus.dailyLiveLimit}`}
              </div>
              <div className="text-[11px] text-stone-500 mt-1 font-mono-nums">
                Used today: {localStatus.liveUsedToday} · Real-time scanner
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFE5D9] text-[#A8585D] flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
          </div>
        </div>
      )}

      {/* Open transaction notice if user already submitted */}
      {localStatus?.openTransaction && (
        <div className="p-4 rounded-2xl bg-[#FFF0F6] border border-[#E2136E]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-stone-800">
            <Clock className="w-4 h-4 text-[#E2136E] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-stone-950">
                bKash Payment Pending Review ({localStatus.openTransaction.transaction_id}):
              </span>{' '}
              <span>
                Your submission for the{' '}
                <strong className="capitalize">{localStatus.openTransaction.plan_code}</strong> plan is currently{' '}
                <strong className="uppercase">{localStatus.openTransaction.status}</strong>. You will receive a notification once Admin accepts or reviews it.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpandedTxId(localStatus.openTransaction!.id)}
            className="text-xs font-semibold text-[#E2136E] hover:underline shrink-0 cursor-pointer"
          >
            View Status & Messages
          </button>
        </div>
      )}

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {tiers.map((tier) => {
          const isCurrent = currentPlanCode === tier.code;
          const isDark = tier.code === 'elite';
          const isPaid = tier.code !== 'normal';
          const blockedByMonthlyCycle =
            isCurrent && isPaid && localStatus && !localStatus.canRenewSamePlan;
          const hasOpenTx = Boolean(localStatus?.openTransaction);

          return (
            <div
              key={tier.code}
              className={`rounded-3xl border p-7 flex flex-col justify-between transition-all ${tier.accent}`}
            >
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isDark ? 'text-[#FFB4A2]' : 'text-[#A8585D]'
                      }`}
                    >
                      {tier.recommended ? 'Most Popular' : tier.code === 'elite' ? 'Full Access' : 'Starter Tier'}
                    </div>
                    <h2
                      className={`text-2xl font-serif-display font-bold mt-1 ${
                        isDark ? 'text-white' : 'text-stone-950'
                      }`}
                    >
                      {tier.name}
                    </h2>
                  </div>

                  {isCurrent && (
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg border ${
                        isDark
                          ? 'bg-white/10 text-[#FFE5D9] border-white/20'
                          : 'bg-[#FFE5D9] text-[#A8585D] border-[#E5989B]/40'
                      }`}
                    >
                      Active
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-4xl font-mono-nums font-bold ${
                      isDark ? 'text-white' : 'text-stone-950'
                    }`}
                  >
                    {tier.priceLabel}
                  </span>
                  <span className={`text-xs ${isDark ? 'text-stone-300' : 'text-stone-500'}`}>
                    BDT {tier.cycle}
                  </span>
                </div>

                <p className={`text-xs leading-relaxed ${isDark ? 'text-stone-300' : 'text-stone-600'}`}>
                  {tier.tagline}
                </p>

                {/* Daily Limits Summary */}
                <div
                  className={`grid grid-cols-2 gap-3 p-3.5 rounded-2xl border ${
                    isDark
                      ? 'bg-white/5 border-white/15'
                      : 'bg-[#FDF9F7] border-[#FFE5D9]'
                  }`}
                >
                  <div>
                    <div className={`text-[11px] ${isDark ? 'text-stone-400' : 'text-stone-500'}`}>
                      Daily Analyses
                    </div>
                    <div
                      className={`text-lg font-mono-nums font-bold ${
                        isDark ? 'text-white' : 'text-stone-950'
                      }`}
                    >
                      {tier.analyses} / day
                    </div>
                  </div>
                  <div>
                    <div className={`text-[11px] ${isDark ? 'text-stone-400' : 'text-stone-500'}`}>
                      Live Camera
                    </div>
                    <div
                      className={`text-lg font-mono-nums font-bold ${
                        isDark ? 'text-white' : 'text-stone-950'
                      }`}
                    >
                      {tier.liveCamera} / day
                    </div>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs">
                  {tier.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isDark ? 'text-[#FFB4A2]' : 'text-[#A8585D]'
                        }`}
                      />
                      <span className={isDark ? 'text-stone-200' : 'text-stone-700'}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-7">
                {tier.code === 'normal' ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('analyze-selfie')}
                    className="w-full py-3.5 px-5 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[#FFE5D9]/70 hover:bg-[#FFE5D9] text-[#8F4349] transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>{isCurrent ? 'Start Analysis (Free Plan)' : 'Continue with Normal'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(blockedByMonthlyCycle) || hasOpenTx}
                    onClick={() => onSelectPaidPlan(tier.code as 'premium' | 'elite')}
                    className={`w-full py-3.5 px-5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                      isDark
                        ? 'bg-gradient-to-r from-[#E5989B] to-[#FFB4A2] text-stone-950 font-bold hover:opacity-95 shadow-md'
                        : 'bg-[#E2136E] hover:bg-[#c90f61] text-white shadow-sm'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>
                      {hasOpenTx
                        ? 'Transaction Under Review'
                        : blockedByMonthlyCycle
                        ? 'Active This Month'
                        : isCurrent
                        ? `Renew ${tier.name} via bKash`
                        : `Get ${tier.name} via bKash`}
                    </span>
                  </button>
                )}

                {blockedByMonthlyCycle && localStatus?.nextRenewalAvailableAt && (
                  <p className={`text-[11px] text-center mt-2 ${isDark ? 'text-stone-400' : 'text-stone-500'}`}>
                    Monthly renewal opens{' '}
                    {new Date(localStatus.nextRenewalAvailableAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* User's bKash Transaction History & Admin Dispute Messaging */}
      <div className="bg-white rounded-3xl border border-[#FFE5D9] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-serif-display font-bold text-stone-950">
              My bKash Transactions & Support Messages
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Track your payment verification status or message Admin if an accepted/denied decision looks incorrect.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDF9F7] border border-[#FFE5D9] hover:border-[#E5989B] rounded-xl text-xs font-semibold text-stone-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {msgError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
            {msgError}
          </div>
        )}

        {transactions.length === 0 ? (
          <div className="py-10 text-center text-xs text-stone-500 border border-dashed border-[#FFE5D9] rounded-2xl bg-[#FDF9F7]">
            No bKash payment transactions submitted yet. Select Premium or Elite above to submit a payment to{' '}
            <strong className="font-mono-nums text-stone-800">01309142640</strong>.
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((tx) => {
              const isOpen = expandedTxId === tx.id;
              const messages = txMessages[tx.id] || tx.messages || [];

              return (
                <div
                  key={tx.id}
                  className="rounded-2xl border border-[#FFE5D9] bg-[#FDF9F7]/50 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-stone-950 capitalize">{tx.planCode} Plan</span>
                        <span className="text-stone-400">·</span>
                        <span className="font-mono-nums font-bold text-[#E2136E]">
                          ৳{tx.amount.toLocaleString()}
                        </span>
                        <span className="text-stone-400">·</span>
                        <span className="font-mono-nums text-stone-700">TxID: {tx.transactionId}</span>
                        <span className="text-stone-400">·</span>
                        <span className="font-mono-nums text-stone-600">From {tx.senderPhone}</span>
                      </div>

                      <div className="text-[11px] text-stone-500 flex items-center gap-2">
                        <span>
                          Submitted{' '}
                          {new Date(tx.createdAt).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {tx.adminNote && (
                          <>
                            <span>·</span>
                            <span className="text-stone-700 font-medium">Admin note: {tx.adminNote}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider border ${
                          tx.status === 'accepted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : tx.status === 'denied'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : tx.status === 'waiting'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-stone-100 text-stone-700 border-stone-200'
                        }`}
                      >
                        {tx.status === 'accepted' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : tx.status === 'denied' ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>{tx.status}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => handleToggleMessages(tx)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#FFE5D9] hover:border-[#E5989B] rounded-xl text-xs font-semibold text-[#A8585D] cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {isOpen
                            ? 'Close Chat'
                            : `Message Admin${messages.length > 0 ? ` (${messages.length})` : ''}`}
                        </span>
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="bg-white rounded-xl border border-[#FFE5D9] p-4 space-y-3">
                      <div className="text-xs font-semibold text-stone-800">
                        Transaction Clarification & Dispute Thread
                      </div>

                      {messages.length === 0 ? (
                        <p className="text-xs text-stone-500">
                          If your payment was denied, waiting, or seems incorrect, write a message to the Admin team below.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto">
                          {messages.map((m) => (
                            <div
                              key={m.id}
                              className={`p-3 rounded-xl text-xs space-y-1 ${
                                m.senderRole === 'admin'
                                  ? 'bg-[#241B1D] text-white ml-6'
                                  : 'bg-[#FDF9F7] border border-[#FFE5D9] text-stone-800 mr-6'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] opacity-75">
                                <span className="font-semibold">
                                  {m.senderRole === 'admin' ? 'Admin Support' : 'You'}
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

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={messageDrafts[tx.id] || ''}
                          onChange={(e) =>
                            setMessageDrafts((prev) => ({ ...prev, [tx.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSendMessage(tx.id);
                            }
                          }}
                          placeholder="Explain your issue or share TxID details with admin..."
                          className="flex-1 text-xs bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl px-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B]"
                        />
                        <button
                          type="button"
                          disabled={sendingTxId === tx.id}
                          onClick={() => handleSendMessage(tx.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#A8585D] hover:bg-[#8F4349] text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {sendingTxId === tx.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>Send</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
