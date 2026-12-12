import React, { useEffect, useState } from 'react';
import { X, Wallet, ArrowDownCircle, ArrowUpCircle, Copy, ExternalLink, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function WalletModal({ initialTab = 'deposit', onClose }) {
  const { user, refreshUser, addToast } = useAuth();
  const [tab, setTab] = useState(initialTab);
  const [links, setLinks] = useState([]);
  const [selectedLink, setSelectedLink] = useState(null);
  const [amount, setAmount] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [userNote, setUserNote] = useState('');
  const [payoutDetails, setPayoutDetails] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [linksRes, txRes, eligRes] = await Promise.all([
        apiFetch('/api/payment-links'),
        apiFetch('/api/wallet/transactions'),
        apiFetch('/api/wallet/eligibility')
      ]);
      setLinks(linksRes.links || []);
      if (linksRes.links?.length && !selectedLink) {
        setSelectedLink(linksRes.links[0]);
      }
      setTransactions(txRes.transactions || []);
      setEligibility(eligRes.eligibility || null);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDeposit = async (e) => {
    e.preventDefault();
    if (!selectedLink) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          paymentMethodId: selectedLink.id,
          referenceId,
          userNote
        })
      });
      addToast('Deposit Submitted', res.message, 'success');
      setAmount('');
      setReferenceId('');
      setUserNote('');
      loadData();
      setTab('history');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          payoutDetails,
          userNote
        })
      });
      addToast('Withdrawal Requested', res.message, 'info');
      setAmount('');
      setPayoutDetails('');
      setUserNote('');
      refreshUser();
      loadData();
      setTab('history');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = (text) => {
    navigator.clipboard?.writeText(text);
    addToast('Copied', 'Payment details copied to clipboard', 'info');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl glass-panel rounded-2xl border border-amber-500/20 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-white">Wallet & Funds</h2>
              <p className="text-xs text-slate-400">
                Available Balance: <span className="text-amber-400 font-bold">{Number(user?.coins || 0).toLocaleString()} Coins</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-6 pt-4 border-b border-slate-800/80">
          {[
            { id: 'deposit', label: 'Add Funds', icon: ArrowDownCircle },
            { id: 'withdraw', label: 'Withdraw', icon: ArrowUpCircle },
            { id: 'history', label: 'Transactions', icon: Clock }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setError(''); }}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition ${
                tab === t.id
                  ? 'border-amber-400 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm">
              {error}
            </div>
          )}

          {tab === 'deposit' && (
            <form onSubmit={handleDeposit} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2">1. Select Payment Method (Updated by Admin)</label>
                {links.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-400">
                    No active payment links configured by Admin yet.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {links.map((l) => (
                      <button
                        type="button"
                        key={l.id}
                        onClick={() => setSelectedLink(l)}
                        className={`p-3 rounded-xl border text-left transition ${
                          selectedLink?.id === l.id
                            ? 'bg-amber-500/15 border-amber-500 text-white'
                            : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs uppercase font-bold text-amber-400">{l.type}</div>
                        <div className="font-semibold text-sm truncate mt-0.5">{l.title}</div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {l.min_amount} - {l.max_amount} Coins
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedLink && (
                <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">Pay to ({selectedLink.title}):</span>
                    <div className="flex items-center gap-2">
                      {selectedLink.type === 'link' && (
                        <a
                          href={selectedLink.account_or_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-semibold hover:brightness-110"
                        >
                          Open Payment Link <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText(selectedLink.account_or_url)}
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </button>
                    </div>
                  </div>
                  <div className="font-mono text-sm text-amber-300 break-all bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                    {selectedLink.account_or_url}
                  </div>
                  {selectedLink.qr_url && (
                    <img src={selectedLink.qr_url} alt="Payment QR" className="w-36 h-36 rounded-lg border border-slate-700 object-contain bg-white p-1" />
                  )}
                  {selectedLink.instructions && (
                    <p className="text-xs text-slate-400">{selectedLink.instructions}</p>
                  )}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">2. Amount (Coins)</label>
                  <input
                    type="number"
                    required
                    min={selectedLink?.min_amount || 100}
                    max={selectedLink?.max_amount || 100000}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 1000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">3. UTR / Transaction Reference ID</label>
                  <input
                    type="text"
                    required
                    value={referenceId}
                    onChange={(e) => setReferenceId(e.target.value)}
                    placeholder="e.g. 412345678901"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Note (Optional)</label>
                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder="Any remark for admin"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedLink}
                className="w-full py-3 rounded-xl gold-gradient text-slate-950 font-bold hover:brightness-110 transition disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Deposit for Admin Approval'}
              </button>
            </form>
          )}

          {tab === 'withdraw' && (
            <form onSubmit={handleWithdraw} className="space-y-4">
              {eligibility && (
                <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Withdrawal Eligibility Checklist
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={eligibility.wagerComplete ? 'text-emerald-400' : 'text-slate-300'}>
                      1. Play full joining bonus ({eligibility.total_wagered} / {eligibility.joining_bonus_received} coins wagered)
                    </span>
                    <span className="font-bold">
                      {eligibility.wagerComplete ? '✓ Done' : `${eligibility.remaining_wager} left`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={eligibility.depositComplete ? 'text-emerald-400' : 'text-slate-300'}>
                      2. Complete 1st deposit ({eligibility.total_deposited} / {eligibility.min_first_deposit_for_withdraw} coins)
                    </span>
                    <span className="font-bold">
                      {eligibility.depositComplete ? '✓ Done' : (
                        <button type="button" onClick={() => setTab('deposit')} className="text-amber-400 underline">
                          Deposit Now
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Withdrawal Amount (Min 100 Coins)</label>
                <input
                  type="number"
                  required
                  min={100}
                  max={user?.coins || 0}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter coins to withdraw"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Payout Details (UPI ID / Bank Account / Crypto Address)</label>
                <input
                  type="text"
                  required
                  value={payoutDetails}
                  onChange={(e) => setPayoutDetails(e.target.value)}
                  placeholder="e.g. myname@okicici or Account + IFSC"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Note (Optional)</label>
                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder="Preferred payout method"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || (eligibility && !eligibility.eligible)}
                className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 transition disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : eligibility && !eligibility.eligible ? 'Complete Checklist Above to Unlock Withdraw' : 'Request Withdrawal'}
              </button>
            </form>
          )}

          {tab === 'history' && (
            <div className="space-y-2.5">
              {transactions.length === 0 ? (
                <p className="text-center text-slate-400 py-8 text-sm">No transactions yet.</p>
              ) : (
                transactions.map((tx) => (
                  <div key={tx.id} className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white capitalize">{tx.type.replace('_', ' ')}</span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${
                            tx.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : tx.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {tx.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                          {tx.status === 'rejected' && <XCircle className="w-3 h-3" />}
                          {tx.status === 'pending' && <Clock className="w-3 h-3" />}
                          {tx.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {tx.payment_method_name} • Ref: <span className="font-mono text-slate-300">{tx.reference_id}</span>
                      </div>
                      {tx.admin_note && <div className="text-[11px] text-slate-500 mt-0.5">Admin: {tx.admin_note}</div>}
                    </div>
                    <div className={`text-base font-bold ${tx.type === 'withdraw' || tx.type === 'admin_debit' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {tx.type === 'withdraw' || tx.type === 'admin_debit' ? '-' : '+'}{tx.amount}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
