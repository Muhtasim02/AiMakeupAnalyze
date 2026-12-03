import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Upload,
  Smartphone,
  Hash,
  Banknote,
  CheckCircle2,
  AlertCircle,
  Clock,
  MessageSquare,
  Send,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BkashTransactionItem, PlanStatusInfo, TransactionMessageItem } from '../types';
import {
  fetchMyTransactions,
  fetchTransactionMessages,
  sendTransactionMessage,
  submitBkashTransaction,
} from '../services/api';

interface BkashTransactionPageProps {
  initialPlanCode: 'premium' | 'elite';
  planStatus: PlanStatusInfo | null;
  onRefreshPlanStatus: () => void;
  onNavigate: (page: string) => void;
}

const MERCHANT_BKASH = '01309142640';

export const BkashTransactionPage: React.FC<BkashTransactionPageProps> = ({
  initialPlanCode,
  planStatus,
  onRefreshPlanStatus,
  onNavigate,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'premium' | 'elite'>(initialPlanCode);
  const [transactionId, setTransactionId] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [amount, setAmount] = useState<string>(initialPlanCode === 'elite' ? '1000' : '500');
  const [screenshotData, setScreenshotData] = useState<string>('');
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successTx, setSuccessTx] = useState<BkashTransactionItem | null>(null);

  const [myTransactions, setMyTransactions] = useState<BkashTransactionItem[]>([]);
  const [expandedTxId, setExpandedTxId] = useState<number | null>(null);
  const [txMessages, setTxMessages] = useState<Record<number, TransactionMessageItem[]>>({});
  const [messageInput, setMessageInput] = useState<Record<number, string>>({});
  const [sendingMsgTxId, setSendingMsgTxId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedPlan(initialPlanCode);
    setAmount(initialPlanCode === 'elite' ? '1000' : '500');
  }, [initialPlanCode]);

  const loadMyTransactions = async () => {
    try {
      const list = await fetchMyTransactions();
      setMyTransactions(list);
    } catch {}
  };

  useEffect(() => {
    void loadMyTransactions();
  }, []);

  const handlePlanSwitch = (code: 'premium' | 'elite') => {
    setSelectedPlan(code);
    setAmount(code === 'elite' ? '1000' : '500');
    setErrorMsg(null);
  };

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_BKASH);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg('Only PNG, JPG, JPEG, or WebP payment screenshots are allowed.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Screenshot file is too large. Maximum size is 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setScreenshotData(ev.target.result);
        setScreenshotName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessTx(null);

    if (!transactionId.trim() || !senderPhone.trim() || !amount.trim() || !screenshotData) {
      setErrorMsg('Please enter Transaction ID, Sender Phone Number, Amount, and upload your bKash payment screenshot.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await submitBkashTransaction({
        planCode: selectedPlan,
        transactionId: transactionId.trim(),
        senderPhone: senderPhone.trim(),
        amount: Number(amount),
        screenshotData,
      });

      setSuccessTx(created);
      setTransactionId('');
      setSenderPhone('');
      setScreenshotData('');
      setScreenshotName('');
      await loadMyTransactions();
      onRefreshPlanStatus();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not submit bKash transaction.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleThread = async (txId: number) => {
    if (expandedTxId === txId) {
      setExpandedTxId(null);
      return;
    }
    setExpandedTxId(txId);
    try {
      const msgs = await fetchTransactionMessages(txId);
      setTxMessages((prev) => ({ ...prev, [txId]: msgs }));
    } catch {}
  };

  const handleSendMessage = async (txId: number) => {
    const text = (messageInput[txId] || '').trim();
    if (!text) return;
    setSendingMsgTxId(txId);
    try {
      const msg = await sendTransactionMessage(txId, text);
      setTxMessages((prev) => ({
        ...prev,
        [txId]: [...(prev[txId] || myTransactions.find((t) => t.id === txId)?.messages || []), msg],
      }));
      setMessageInput((prev) => ({ ...prev, [txId]: '' }));
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not send message.');
    } finally {
      setSendingMsgTxId(null);
    }
  };

  const expectedAmount = selectedPlan === 'elite' ? 1000 : 500;

  return (
    <div className="min-h-screen bg-[#FFF5F9] text-stone-900 pb-16">
      {/* Authentic bKash Magenta Header Band */}
      <div className="bg-gradient-to-r from-[#E2136E] via-[#D12053] to-[#C20E5E] text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-4">
          <button
            type="button"
            onClick={() => onNavigate('plans')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Plans</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-widest text-pink-100">
                bKash Payment Verification
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Complete Monthly Plan Payment via bKash
              </h1>
              <p className="text-xs sm:text-sm text-pink-100 max-w-xl">
                Send Money to our official bKash merchant number below, then submit your Transaction ID, phone number, amount, and payment screenshot.
              </p>
            </div>

            <div className="bg-white text-[#E2136E] px-5 py-3.5 rounded-2xl shadow-lg shrink-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Payable Amount
              </div>
              <div className="text-2xl font-mono-nums font-extrabold">
                ৳{expectedAmount.toLocaleString()} BDT
              </div>
              <div className="text-[11px] font-semibold text-stone-600 capitalize">
                {selectedPlan} Plan · 1 Month
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left: Merchant bKash Number & Instructions */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl border border-[#F5C2D7] p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-pink-100 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E2136E]">
                    Official bKash Account
                  </div>
                  <div className="text-sm font-semibold text-stone-900 mt-0.5">
                    Send Money (Personal / Merchant)
                  </div>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#E2136E] text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
                  bKash
                </div>
              </div>

              {/* Big Copyable Number Box */}
              <div className="p-4 rounded-2xl bg-[#FFF0F6] border border-[#E2136E]/25 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                    bKash Number
                  </div>
                  <div className="text-2xl font-mono-nums font-extrabold text-[#C20E5E] tracking-wide mt-0.5">
                    {MERCHANT_BKASH}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#E2136E] hover:bg-[#c90f61] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-xs"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Plan Switcher */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-stone-700">Selected Monthly Plan</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handlePlanSwitch('premium')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedPlan === 'premium'
                        ? 'border-[#E2136E] bg-[#FFF0F6] ring-1 ring-[#E2136E]'
                        : 'border-pink-100 bg-white hover:border-pink-300'
                    }`}
                  >
                    <div className="text-xs font-bold text-stone-950">Premium</div>
                    <div className="text-sm font-mono-nums font-extrabold text-[#E2136E] mt-0.5">
                      ৳500 / mo
                    </div>
                    <div className="text-[11px] text-stone-500 mt-1">5 analyses · 1 live/day</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlanSwitch('elite')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedPlan === 'elite'
                        ? 'border-[#E2136E] bg-[#FFF0F6] ring-1 ring-[#E2136E]'
                        : 'border-pink-100 bg-white hover:border-pink-300'
                    }`}
                  >
                    <div className="text-xs font-bold text-stone-950">Elite</div>
                    <div className="text-sm font-mono-nums font-extrabold text-[#E2136E] mt-0.5">
                      ৳1,000 / mo
                    </div>
                    <div className="text-[11px] text-stone-500 mt-1">10 analyses · 3 live/day</div>
                  </button>
                </div>
              </div>

              {/* Step-by-step instructions */}
              <ol className="space-y-2.5 text-xs text-stone-600 pt-2 border-t border-pink-100">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E2136E] text-white font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Open your <strong>bKash App</strong> or dial <strong>*247#</strong> and choose <strong>Send Money</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E2136E] text-white font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Enter <strong className="font-mono-nums text-stone-900">{MERCHANT_BKASH}</strong> and send{' '}
                    <strong className="font-mono-nums text-[#E2136E]">৳{expectedAmount.toLocaleString()}</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E2136E] text-white font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Take a clear screenshot of the confirmation screen and submit your Transaction ID, Phone Number, Amount, and Picture here.
                  </span>
                </li>
              </ol>

              <div className="p-3 rounded-xl bg-pink-50/70 border border-pink-200/70 text-[11px] text-stone-600 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E2136E] shrink-0 mt-0.5" />
                <span>
                  Monthly plans last 30 days and are renewable once a month. Once Admin verifies your transaction, you will get an instant notification.
                </span>
              </div>
            </div>
          </div>

          {/* Right: bKash Verification Submission Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#F5C2D7] p-6 sm:p-8 shadow-sm space-y-5">
            <div>
              <h2 className="text-xl font-bold text-stone-950">Submit bKash Payment Proof</h2>
              <p className="text-xs text-stone-500 mt-0.5">
                All fields including your bKash receipt screenshot are required for fast verification.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successTx && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Payment Proof Submitted ({successTx.transactionId})</span>
                </div>
                <p className="text-emerald-800">
                  Admin will review your ৳{successTx.amount.toLocaleString()} bKash payment shortly. You will receive a notification as soon as it is accepted, placed on hold, or denied.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Transaction ID */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-stone-800 block">
                    bKash Transaction ID (TrxID) *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                      placeholder="e.g. BKH9X2A18P"
                      className="w-full text-xs sm:text-sm font-mono-nums bg-[#FFF9FB] border border-[#F5C2D7] rounded-xl pl-10 pr-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#E2136E]/25 focus:border-[#E2136E]"
                    />
                    <Hash className="w-4 h-4 text-[#E2136E] absolute left-3.5 top-3" />
                  </div>
                </div>

                {/* Sender Phone Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-stone-800 block">
                    Your bKash Phone Number *
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full text-xs sm:text-sm font-mono-nums bg-[#FFF9FB] border border-[#F5C2D7] rounded-xl pl-10 pr-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#E2136E]/25 focus:border-[#E2136E]"
                    />
                    <Smartphone className="w-4 h-4 text-[#E2136E] absolute left-3.5 top-3" />
                  </div>
                </div>
              </div>

              {/* Amount */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-800 block">
                  Amount Sent (BDT) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder={String(expectedAmount)}
                    className="w-full text-xs sm:text-sm font-mono-nums bg-[#FFF9FB] border border-[#F5C2D7] rounded-xl pl-10 pr-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#E2136E]/25 focus:border-[#E2136E]"
                  />
                  <Banknote className="w-4 h-4 text-[#E2136E] absolute left-3.5 top-3" />
                </div>
                <p className="text-[11px] text-stone-500">
                  Required amount for <strong className="capitalize">{selectedPlan}</strong>:{' '}
                  <span className="font-mono-nums font-semibold text-[#E2136E]">৳{expectedAmount} BDT</span>
                </p>
              </div>

              {/* Screenshot Upload */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-800 block">
                  Payment Screenshot Picture *
                </label>

                {screenshotData ? (
                  <div className="p-3.5 rounded-2xl border border-[#F5C2D7] bg-[#FFF9FB] flex items-center gap-4">
                    <img
                      src={screenshotData}
                      alt="Uploaded bKash screenshot preview"
                      className="w-20 h-20 object-cover rounded-xl border border-pink-200 shrink-0 bg-white"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-stone-900 truncate">
                        {screenshotName || 'Payment screenshot attached'}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-medium">
                        Image ready for verification
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-[11px] font-semibold text-[#E2136E] hover:underline cursor-pointer"
                      >
                        Change picture
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshotData('');
                        setScreenshotName('');
                      }}
                      className="p-1.5 text-stone-400 hover:text-stone-700 cursor-pointer"
                      title="Remove screenshot"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-8 px-4 rounded-2xl border-2 border-dashed border-[#E2136E]/40 bg-[#FFF5F9] hover:bg-[#FFF0F6] transition-colors text-center space-y-2 cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#E2136E] text-white flex items-center justify-center mx-auto shadow-xs">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-semibold text-stone-900">
                      Click to upload bKash transaction screenshot
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Supports PNG, JPG, JPEG, WebP up to 5MB
                    </div>
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || Boolean(planStatus?.openTransaction)}
                className="w-full py-3.5 px-6 bg-[#E2136E] hover:bg-[#c90f61] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting bKash Transaction...</span>
                  </>
                ) : (
                  <span>
                    {planStatus?.openTransaction
                      ? 'Pending Transaction Already Submitted'
                      : `Submit ৳${expectedAmount.toLocaleString()} bKash Payment`}
                  </span>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* User Transaction Status & Dispute Chat */}
        {myTransactions.length > 0 && (
          <div className="bg-white rounded-3xl border border-[#F5C2D7] p-6 space-y-4 shadow-xs">
            <h3 className="text-base font-bold text-stone-950">
              Your Recent bKash Submissions
            </h3>

            <div className="space-y-3">
              {myTransactions.map((tx) => {
                const isOpen = expandedTxId === tx.id;
                const messages = txMessages[tx.id] || tx.messages || [];

                return (
                  <div
                    key={tx.id}
                    className="rounded-2xl border border-pink-100 bg-[#FFF9FB] p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-950 capitalize">{tx.planCode} Plan</span>
                          <span className="text-stone-300">·</span>
                          <span className="font-mono-nums font-bold text-[#E2136E]">
                            ৳{tx.amount.toLocaleString()}
                          </span>
                          <span className="text-stone-300">·</span>
                          <span className="font-mono-nums text-stone-700">TxID: {tx.transactionId}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 font-mono-nums">
                          Phone: {tx.senderPhone} · {new Date(tx.createdAt).toLocaleString()}
                        </div>
                        {tx.adminNote && (
                          <div className="text-[11px] text-stone-700 font-medium pt-0.5">
                            Admin Note: {tx.adminNote}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider border ${
                            tx.status === 'accepted'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : tx.status === 'denied'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : tx.status === 'waiting'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-pink-50 text-[#E2136E] border-pink-200'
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
                          onClick={() => handleToggleThread(tx.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-pink-200 hover:border-[#E2136E] text-[#E2136E] rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{isOpen ? 'Close' : `Message Admin (${messages.length})`}</span>
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="bg-white rounded-xl border border-pink-100 p-3.5 space-y-2.5">
                        {messages.length === 0 ? (
                          <p className="text-xs text-stone-500">
                            Need help or think a decision is incorrect? Write to the Admin team below.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {messages.map((m) => (
                              <div
                                key={m.id}
                                className={`p-2.5 rounded-xl text-xs ${
                                  m.senderRole === 'admin'
                                    ? 'bg-[#E2136E] text-white ml-6'
                                    : 'bg-[#FFF5F9] border border-pink-100 text-stone-900 mr-6'
                                }`}
                              >
                                <div className="flex justify-between text-[10px] opacity-80 mb-0.5">
                                  <span className="font-semibold">
                                    {m.senderRole === 'admin' ? 'Admin' : 'You'}
                                  </span>
                                  <span className="font-mono-nums">
                                    {new Date(m.createdAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <p>{m.message}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={messageInput[tx.id] || ''}
                            onChange={(e) =>
                              setMessageInput((prev) => ({ ...prev, [tx.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSendMessage(tx.id);
                              }
                            }}
                            placeholder="Message admin regarding this payment..."
                            className="flex-1 text-xs bg-[#FFF9FB] border border-[#F5C2D7] rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:border-[#E2136E]"
                          />
                          <button
                            type="button"
                            disabled={sendingMsgTxId === tx.id}
                            onClick={() => handleSendMessage(tx.id)}
                            className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#E2136E] hover:bg-[#c90f61] text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
