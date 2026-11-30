import React, { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  X,
  Users,
  Search,
  UserPlus,
  Phone,
  ShoppingBag,
  Receipt,
  CheckCircle2,
  Clock,
  AlertCircle
} from 'lucide-react';
import { formatETB, PAYMENT_METHOD_CONFIG } from '../utils/constants';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';

export default function CustomerHistoryModal({ isOpen, onClose, initialCustomerId = null }) {
  const {
    customers,
    transactions,
    saveCustomer,
    selectedCustomerId,
    setSelectedCustomerId,
    setReceiptModal,
    getCustomerHistory
  } = useStore();
  const { isCashierMode } = useTenant();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCustomerId, setActiveCustomerId] = useState(initialCustomerId || selectedCustomerId);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setActiveCustomerId(initialCustomerId || selectedCustomerId || null);
    }
  }, [isOpen, initialCustomerId, selectedCustomerId]);

  // Merge saved customers + historical customers from transactions
  const mergedCustomers = useMemo(() => {
    const map = new Map();
    (customers || []).forEach((c) => {
      const key = c.phone && c.phone !== 'N/A' ? `p:${c.phone}` : `id:${c.id}`;
      map.set(key, { ...c, isSaved: true });
    });

    (transactions || []).forEach((tx) => {
      if (!tx.customerName && !tx.customerPhone) return;
      const key =
        tx.customerPhone && tx.customerPhone !== 'N/A'
          ? `p:${tx.customerPhone}`
          : `n:${(tx.customerName || '').toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          id: tx.customerId || `derived_${key}`,
          name: tx.customerName || tx.customerPhone,
          phone: tx.customerPhone || 'N/A',
          notes: '',
          isSaved: false
        });
      }
    });

    const list = Array.from(map.values()).map((c) => {
      const history = getCustomerHistory(c).filter((t) => !t.isVoided);
      const totalSpent = history.reduce((acc, t) => acc + (Number(t.totalRevenue) || 0), 0);
      const totalDebt = history.reduce((acc, t) => acc + (Number(t.debtAmount) || 0), 0);
      return {
        ...c,
        orderCount: history.length,
        totalSpent,
        totalDebt,
        history
      };
    });

    return list.sort((a, b) => b.totalSpent - a.totalSpent || b.orderCount - a.orderCount);
  }, [customers, transactions, getCustomerHistory]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mergedCustomers;
    return mergedCustomers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
    );
  }, [mergedCustomers, searchQuery]);

  const inspectedCustomer =
    mergedCustomers.find((c) => c.id === activeCustomerId) ||
    filteredCustomers[0] ||
    null;

  if (!isOpen) return null;

  const handleCreateCustomer = (e) => {
    e.preventDefault();
    if (!newName.trim() && !newPhone.trim()) {
      playWarningSound();
      return;
    }
    const created = saveCustomer({
      name: newName.trim() || newPhone.trim(),
      phone: newPhone.trim() || 'N/A',
      notes: newNotes.trim()
    });
    if (created) {
      playSuccessChime();
      setActiveCustomerId(created.id);
      setShowAddForm(false);
      setNewName('');
      setNewPhone('');
      setNewNotes('');
    }
  };

  const handleSelectForSale = (cust) => {
    playTapSound();
    if (!cust.isSaved) {
      saveCustomer({ name: cust.name, phone: cust.phone, notes: cust.notes || '' });
    } else {
      setSelectedCustomerId(cust.id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh] border border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Customer Directory &amp; Purchase History
              </h2>
              <p className="text-[11px] text-stone-500">
                {mergedCustomers.length} customers · Select for POS checkout or review past receipts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Quick Add Bar */}
        <div className="p-3.5 border-b border-stone-200 bg-white flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer name or phone..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setShowAddForm((prev) => !prev);
            }}
            className="px-3 py-2 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-extrabold flex items-center space-x-1.5 active-press transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{showAddForm ? 'Cancel' : 'Add Customer'}</span>
          </button>
        </div>

        {/* Inline Add Customer Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateCustomer}
            className="p-3.5 bg-boutique-50/70 border-b border-boutique-200 grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Customer Full Name *"
              required
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold focus:ring-2 focus:ring-boutique-500 focus:outline-none"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone (09...)"
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold focus:ring-2 focus:ring-boutique-500 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Note (optional)"
                className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs focus:ring-2 focus:ring-boutique-500 focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shrink-0"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {/* Two-Pane Customer List + Purchase History */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-stone-200">
          {/* Left: Customer List */}
          <div className="md:col-span-2 overflow-y-auto p-3 space-y-1.5 max-h-60 md:max-h-none bg-stone-50/60">
            {filteredCustomers.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                No customers found. Add a customer above or complete a sale with customer info.
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const isInspected = inspectedCustomer?.id === c.id;
                const isAttachedToCart = selectedCustomerId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setActiveCustomerId(c.id);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition ${
                      isInspected
                        ? 'bg-white border-boutique-400 ring-1 ring-boutique-300 shadow-2xs'
                        : 'bg-white/80 border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs text-stone-900 truncate">
                        {c.name}
                      </span>
                      {isAttachedToCart && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-stone-500 mt-1">
                      <span>{c.phone}</span>
                      <span className="font-bold text-stone-700">
                        {c.orderCount} {c.orderCount === 1 ? 'order' : 'orders'}
                      </span>
                    </div>
                    {c.totalDebt > 0 && (
                      <div className="mt-1 text-[10px] font-extrabold text-amber-700">
                        Unpaid Debt: {formatETB(c.totalDebt)}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Selected Customer Summary & Purchase History */}
          <div className="md:col-span-3 overflow-y-auto p-4 space-y-3 bg-white">
            {!inspectedCustomer ? (
              <div className="py-10 text-center text-xs text-stone-400">
                Select a customer to view their purchase history.
              </div>
            ) : (
              <>
                <div className="p-3 rounded-2xl bg-boutique-50/70 border border-boutique-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-black text-sm text-stone-900">
                      {inspectedCustomer.name}
                    </h3>
                    <p className="text-[11px] text-stone-600 flex items-center space-x-1">
                      <Phone className="w-3 h-3 text-boutique-600" />
                      <span>{inspectedCustomer.phone}</span>
                    </p>
                    {inspectedCustomer.notes && (
                      <p className="text-[10px] text-stone-500 mt-0.5">{inspectedCustomer.notes}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectForSale(inspectedCustomer)}
                    className="px-3 py-2 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-extrabold active-press transition flex items-center space-x-1.5 shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Attach to Current Sale</span>
                  </button>
                </div>

                {/* Lifetime Stats */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                    <span className="text-[10px] text-stone-500 block font-semibold">Orders</span>
                    <span className="text-sm font-black text-stone-900">
                      {inspectedCustomer.orderCount}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                    <span className="text-[10px] text-stone-500 block font-semibold">Total Spent</span>
                    <span className="text-xs font-black text-boutique-700">
                      {formatETB(inspectedCustomer.totalSpent)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <span className="text-[10px] text-amber-800 block font-semibold">Open Debt</span>
                    <span className="text-xs font-black text-amber-900">
                      {formatETB(inspectedCustomer.totalDebt)}
                    </span>
                  </div>
                </div>

                {/* Past Receipts */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-black text-stone-700 uppercase tracking-wider flex items-center space-x-1.5">
                    <ShoppingBag className="w-3.5 h-3.5 text-boutique-600" />
                    <span>Purchase History</span>
                  </h4>

                  {inspectedCustomer.history.length === 0 ? (
                    <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-center text-xs text-stone-500">
                      No recorded receipts yet for this customer.
                    </div>
                  ) : (
                    inspectedCustomer.history.map((tx) => {
                      const cfg = PAYMENT_METHOD_CONFIG[tx.paymentMethod] || {
                        label: tx.paymentMethod,
                        badgeClass: 'bg-stone-100 text-stone-800 border-stone-200'
                      };
                      return (
                        <div
                          key={tx.id}
                          className="p-2.5 rounded-xl border border-stone-200 hover:border-boutique-300 transition space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <span className="font-black text-xs text-stone-900">
                                {tx.receiptNumber}
                              </span>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${cfg.badgeClass}`}>
                                {cfg.label}
                              </span>
                            </div>
                            <span className="font-black text-xs text-stone-900">
                              {formatETB(tx.totalRevenue)}
                            </span>
                          </div>

                          <p className="text-[10px] text-stone-500 flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>{new Date(tx.timestamp).toLocaleString()}</span>
                            {!isCashierMode && tx.totalProfit !== undefined && (
                              <span className="text-emerald-700 font-bold ml-1">
                                (+{formatETB(tx.totalProfit)})
                              </span>
                            )}
                          </p>

                          <div className="text-[10px] text-stone-600 bg-stone-50 p-1.5 rounded-lg truncate">
                            {(tx.items || [])
                              .map((i) => `${i.productName || i.name} (${i.size}) ×${i.quantity}`)
                              .join(' • ')}
                          </div>

                          <div className="flex items-center justify-between pt-0.5">
                            {tx.debtAmount > 0 ? (
                              <span className="text-[10px] font-bold text-amber-700 flex items-center space-x-1">
                                <AlertCircle className="w-3 h-3" />
                                <span>Remaining: {formatETB(tx.debtAmount)}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-emerald-700">Settled</span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setReceiptModal(tx);
                                onClose();
                              }}
                              className="text-[10px] font-extrabold text-boutique-700 hover:underline flex items-center space-x-1"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>View Receipt</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
