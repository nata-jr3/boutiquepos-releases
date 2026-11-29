import React, { createContext, useContext, useState, useEffect } from 'react';
import { useTenant, getCleanTrialProducts } from './TenantContext';
import {
  INITIAL_PRODUCTS,
  INITIAL_SUPPLIERS,
  INITIAL_TRANSACTIONS,
  INITIAL_EXPENSES,
  INITIAL_ADJUSTMENTS
} from '../utils/demoData';
import { playAddCartSound, playSuccessChime, playWarningSound, playTapSound } from '../utils/sound';
import { syncEngine } from '../utils/syncEngine';
import { autoSave, autoLoad } from '../utils/storageEngine';
import { recordOfflineActivity, verifySubscriptionAccess } from '../utils/licenseManager';
import { enqueueOfflineAction, flushOfflineSyncQueue, getPendingSyncCount } from '../utils/syncQueue';
import { saveBackupFileNative } from '../utils/platformBridge';
import confetti from 'canvas-confetti';

const StoreContext = createContext(null);

const DEFAULT_RENT_SETTINGS = {
  rentAmount: 15000,
  rentDueDay: 25,
  autoLogRent: true,
  lastRentLoggedMonth: null
};

export function StoreProvider({ children }) {
  const { currentTenant, isPartnerView, isOwnerMode } = useTenant();
  const tenantPhone = currentTenant?.phone || '0911223344';

  // Tenant-scoped persistence key generators
  const getProductKey = (p) => `tenant_${p}_products_v1`;
  const getSupplierKey = (p) => `tenant_${p}_suppliers_v1`;
  const getTransactionKey = (p) => `tenant_${p}_transactions_v1`;
  const getExpenseKey = (p) => `tenant_${p}_expenses_v1`;
  const getAdjustmentKey = (p) => `tenant_${p}_adjustments_v1`;
  const getRentKey = (p) => `tenant_${p}_rent_v1`;
  const getModeKey = (p) => `tenant_${p}_store_mode_v1`;

  // LocalStorage + IndexedDB backed state (Strictly scoped by tenant phone)
  const [products, setProducts] = useState(() => {
    const fallback = currentTenant?.isDemoDataWiped
      ? []
      : currentTenant?.status === 'trial'
      ? getCleanTrialProducts()
      : INITIAL_PRODUCTS;
    return autoLoad(getProductKey(tenantPhone), fallback);
  });

  const [suppliers, setSuppliers] = useState(() => {
    return autoLoad(getSupplierKey(tenantPhone), INITIAL_SUPPLIERS);
  });

  const [transactions, setTransactions] = useState(() => {
    return autoLoad(getTransactionKey(tenantPhone), currentTenant?.isDemoDataWiped ? [] : INITIAL_TRANSACTIONS);
  });

  const [expenses, setExpenses] = useState(() => {
    return autoLoad(getExpenseKey(tenantPhone), currentTenant?.isDemoDataWiped ? [] : INITIAL_EXPENSES);
  });

  const [inventoryAdjustments, setInventoryAdjustments] = useState(() => {
    return autoLoad(getAdjustmentKey(tenantPhone), currentTenant?.isDemoDataWiped ? [] : INITIAL_ADJUSTMENTS);
  });

  const [rentSettings, setRentSettings] = useState(() => {
    return autoLoad(getRentKey(tenantPhone), DEFAULT_RENT_SETTINGS);
  });

  // Operating Mode: 'demo' (sample items) | 'realtime' (clean shop for actual stock)
  const [storeMode, setStoreMode] = useState(() => {
    return autoLoad(getModeKey(tenantPhone), currentTenant?.isDemoDataWiped ? 'realtime' : 'demo');
  });

  // Re-hydrate state whenever active tenant changes
  useEffect(() => {
    if (!currentTenant) return;
    const fallback = currentTenant.isDemoDataWiped
      ? []
      : currentTenant.status === 'trial'
      ? getCleanTrialProducts()
      : INITIAL_PRODUCTS;

    setProducts(autoLoad(getProductKey(tenantPhone), fallback));
    setSuppliers(autoLoad(getSupplierKey(tenantPhone), INITIAL_SUPPLIERS));
    setTransactions(autoLoad(getTransactionKey(tenantPhone), currentTenant.isDemoDataWiped ? [] : INITIAL_TRANSACTIONS));
    setExpenses(autoLoad(getExpenseKey(tenantPhone), currentTenant.isDemoDataWiped ? [] : INITIAL_EXPENSES));
    setInventoryAdjustments(autoLoad(getAdjustmentKey(tenantPhone), currentTenant.isDemoDataWiped ? [] : INITIAL_ADJUSTMENTS));
    setRentSettings(autoLoad(getRentKey(tenantPhone), DEFAULT_RENT_SETTINGS));
    setStoreMode(autoLoad(getModeKey(tenantPhone), currentTenant.isDemoDataWiped ? 'realtime' : 'demo'));
    setCart([]);
  }, [tenantPhone, currentTenant?.isDemoDataWiped, currentTenant?.status]);

  // UI state
  const [activeTab, setActiveTab] = useState(isPartnerView ? 'summary' : 'sell'); // 'sell' | 'add' | 'inventory' | 'calendar' | 'summary'
  const [summarySubTab, setSummarySubTab] = useState('summary'); // 'summary' | 'debtbook'
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [lastAutoSavedTime, setLastAutoSavedTime] = useState(
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  // Modals & View state
  const [repaymentModal, setRepaymentModal] = useState(null);
  const [returnExchangeModal, setReturnExchangeModal] = useState(null);
  const [stockCorrectionModal, setStockCorrectionModal] = useState(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [recentSalesModalOpen, setRecentSalesModalOpen] = useState(false);
  const [rentSettingsModalOpen, setRentSettingsModalOpen] = useState(false);

  // Phase 3 Additions
  const [clearanceModal, setClearanceModal] = useState(null);
  const [cloudSyncModalOpen, setCloudSyncModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState(syncEngine.status);

  // Robust Zero-Risk Device-Native Storage (IndexedDB + LocalStorage) scoped per tenant
  useEffect(() => {
    if (!tenantPhone) return;
    autoSave(getProductKey(tenantPhone), products);
    syncEngine.broadcast({ type: 'PRODUCTS_UPDATED', tenantPhone });
    setLastAutoSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }, [products, tenantPhone]);

  useEffect(() => {
    if (!tenantPhone) return;
    autoSave(getSupplierKey(tenantPhone), suppliers);
    syncEngine.broadcast({ type: 'SUPPLIERS_UPDATED', tenantPhone });
  }, [suppliers, tenantPhone]);

  useEffect(() => {
    if (!tenantPhone) return;
    autoSave(getTransactionKey(tenantPhone), transactions);
    syncEngine.broadcast({ type: 'TRANSACTIONS_UPDATED', tenantPhone });
    setLastAutoSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }, [transactions, tenantPhone]);

  useEffect(() => {
    if (!tenantPhone) return;
    autoSave(getExpenseKey(tenantPhone), expenses);
    syncEngine.broadcast({ type: 'EXPENSES_UPDATED', tenantPhone });
    setLastAutoSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }, [expenses, tenantPhone]);

  useEffect(() => {
    if (!tenantPhone) return;
    autoSave(getAdjustmentKey(tenantPhone), inventoryAdjustments);
  }, [inventoryAdjustments, tenantPhone]);

  useEffect(() => {
    if (!tenantPhone) return;
    autoSave(getRentKey(tenantPhone), rentSettings);
  }, [rentSettings, tenantPhone]);

  // Check recurring shop rent auto-logging
  useEffect(() => {
    if (rentSettings?.autoLogRent) {
      const today = new Date();
      const currentDay = today.getDate();
      const currentMonthKey = `${today.getFullYear()}-${today.getMonth() + 1}`;

      if (currentDay >= rentSettings.rentDueDay && rentSettings.lastRentLoggedMonth !== currentMonthKey) {
        const monthName = today.toLocaleString('en-US', { month: 'long', year: 'numeric' });
        const alreadyHasRent = expenses.some((e) => e.note && e.note.includes(`Shop Rent - ${monthName}`));

        if (!alreadyHasRent) {
          const rentExpense = {
            id: `exp_rent_${Date.now()}`,
            amount: Number(rentSettings.rentAmount) || 15000,
            category: 'utilities',
            note: `Monthly Shop Rent - ${monthName}`,
            paymentMethod: 'cash',
            timestamp: today.toISOString()
          };
          setExpenses((prev) => [rentExpense, ...prev]);
          setRentSettings((prev) => ({ ...prev, lastRentLoggedMonth: currentMonthKey }));
        }
      }
    }
  }, [rentSettings]);

  // Real-time Cloud Sync Engine subscription
  useEffect(() => {
    const unsubscribe = syncEngine.subscribe((msg) => {
      if (msg.type === 'STATUS_CHANGE') {
        setSyncStatus(msg.status);
      }
      if (msg.type === 'MANUAL_SYNC_TRIGGER') {
        try {
          const p = autoLoad('boutique_products_v3', null);
          if (p) setProducts(p);
          const t = autoLoad('boutique_transactions_v3', null);
          if (t) setTransactions(t);
          const e = autoLoad('boutique_expenses_v3', null);
          if (e) setExpenses(e);
        } catch {}
      }
    });
    return unsubscribe;
  }, []);

  const showToast = (message, type = 'info') => {
    setToastMessage({ message, type, id: Date.now() });
    setTimeout(() => {
      setToastMessage(prev => (prev?.id ? null : prev));
    }, 3200);
  };

  const updateRentSettings = (newSettings) => {
    setRentSettings((prev) => ({ ...prev, ...newSettings }));
  };

  // Deadstock & Aging Detection helper
  const checkIsSlowMoving = (product) => {
    const created = new Date(product.createdAt || Date.now());
    const daysSinceCreated = Math.round((Date.now() - created.getTime()) / 86400000);
    const hasNoSales = !product.lastSoldAt;

    let daysSinceLastSale = daysSinceCreated;
    if (product.lastSoldAt) {
      const lastSold = new Date(product.lastSoldAt);
      daysSinceLastSale = Math.round((Date.now() - lastSold.getTime()) / 86400000);
    }

    const isSlow = daysSinceCreated >= 45 && (hasNoSales || daysSinceLastSale >= 45);
    return {
      isSlowMoving: isSlow,
      daysAging: Math.max(daysSinceCreated, daysSinceLastSale)
    };
  };

  const applyClearancePrice = (productId, newClearancePrice) => {
    setProducts(prev =>
      prev.map(p => {
        if (p.id !== productId) return p;
        return {
          ...p,
          sellPrice: Number(newClearancePrice),
          isClearance: true,
          clearanceUpdatedAt: new Date().toISOString()
        };
      })
    );
    showToast(`Clearance price of ${newClearancePrice} ETB applied!`, 'success');
  };

  const addToCart = (productId, sizeVariant) => {
    if (isPartnerView) {
      showToast('Partner View is read-only. POS sales are disabled.', 'warning');
      return;
    }
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const availableStock = product.sizes?.[sizeVariant] || 0;
    if (availableStock <= 0) {
      playWarningSound();
      showToast(`Size ${sizeVariant} is completely out of stock!`, 'warning');
      return;
    }

    const cartKey = `${productId}___${sizeVariant}`;
    const existingIndex = cart.findIndex(item => item.id === cartKey);

    if (existingIndex > -1) {
      const currentQty = cart[existingIndex].quantity;
      if (currentQty >= availableStock) {
        playWarningSound();
        showToast(`Only ${availableStock} in stock for size ${sizeVariant}!`, 'warning');
        return;
      }

      setCart(prev => {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: next[existingIndex].quantity + 1
        };
        return next;
      });
    } else {
      const newItem = {
        id: cartKey,
        productId: product.id,
        name: product.name,
        size: sizeVariant,
        quantity: 1,
        costPrice: product.costPrice,
        originalSellPrice: product.sellPrice,
        unitPrice: product.sellPrice,
        image: product.image,
        category: product.category,
        setType: product.setType,
        sourceType: product.sourceType,
        batchTag: product.batchTag,
        supplierName: product.supplierName,
        maxStock: availableStock
      };
      setCart(prev => [...prev, newItem]);
    }

    playAddCartSound();
  };

  const removeFromCart = (cartKey) => {
    playTapSound();
    setCart(prev => prev.filter(item => item.id !== cartKey));
  };

  const updateCartQuantity = (cartKey, newQty) => {
    const item = cart.find(i => i.id === cartKey);
    if (!item) return;

    if (newQty <= 0) {
      removeFromCart(cartKey);
      return;
    }

    if (newQty > item.maxStock) {
      playWarningSound();
      showToast(`Cannot exceed current stock (${item.maxStock})`, 'warning');
      return;
    }

    playTapSound();
    setCart(prev =>
      prev.map(i => (i.id === cartKey ? { ...i, quantity: newQty } : i))
    );
  };

  const updateCartPriceOverride = (cartKey, newPrice) => {
    const priceNum = Math.max(0, Number(newPrice) || 0);
    setCart(prev =>
      prev.map(item =>
        item.id === cartKey ? { ...item, unitPrice: priceNum } : item
      )
    );
  };

  const [pendingSyncCount, setPendingSyncCount] = useState(() => {
    return getPendingSyncCount(tenantPhone);
  });

  // Silent sync flush on internet reconnection
  useEffect(() => {
    const handleOnline = () => {
      flushOfflineSyncQueue(tenantPhone, (syncedCount) => {
        setPendingSyncCount(0);
        if (syncedCount > 0) {
          showToast(`✓ Cloud Synced: ${syncedCount} offline ${syncedCount === 1 ? 'sale' : 'sales'} uploaded silently.`, 'success');
        }
      });
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [tenantPhone]);

  const clearCart = () => {
    setCart([]);
  };

  const checkout = (paymentMethod, customerDetails = {}) => {
    if (isPartnerView) {
      showToast('Partner View is read-only. POS sales cannot be placed.', 'warning');
      return false;
    }

    // 1. Clock-Tampering & Anti-Tamper Safeguard
    const tamperRes = recordOfflineActivity(tenantPhone);
    if (!tamperRes.success && tamperRes.reason === 'CLOCK_TAMPERED') {
      playWarningSound();
      showToast('Device time mismatch detected. Connect to the internet to verify subscription.', 'error');
      return false;
    }

    // 2. Subscription Access Rules (Online-Mandatory vs Offline-Permitted)
    const isOnlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const access = verifySubscriptionAccess(currentTenant, isOnlineNow);
    if (!access.canOperate) {
      playWarningSound();
      showToast(access.message || 'Subscription Expired or Offline Locked.', 'error');
      return false;
    }

    if (cart.length === 0) {
      playWarningSound();
      showToast('Cart is empty', 'warning');
      return false;
    }

    for (const item of cart) {
      const prod = products.find(p => p.id === item.productId);
      const stock = prod?.sizes?.[item.size] || 0;
      if (item.quantity > stock) {
        playWarningSound();
        showToast(
          `Cannot complete: Size ${item.size} of "${item.name}" only has ${stock} left.`,
          'error'
        );
        return false;
      }
    }

    const subtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
    const totalCost = cart.reduce((acc, item) => acc + item.costPrice * item.quantity, 0);
    const taxRate = currentTenant?.enableVatTax ? 0.15 : 0;
    const taxAmount = Math.round(subtotal * taxRate * 100) / 100;
    const totalRevenue = Math.round((subtotal + taxAmount) * 100) / 100;
    const totalProfit = subtotal - totalCost;

    let paidAmount = totalRevenue;
    let debtAmount = 0;
    let isPaid = true;
    let repayments = [];
    const downpaymentMethod = customerDetails.downpaymentMethod || 'cash';

    if (paymentMethod === 'credit') {
      const paidNow = Math.min(totalRevenue, Math.max(0, Number(customerDetails.paidNow) || 0));
      paidAmount = paidNow;
      debtAmount = totalRevenue - paidNow;
      isPaid = debtAmount === 0;

      if (paidNow > 0) {
        repayments.push({
          id: `rep_${Date.now()}`,
          amount: paidNow,
          method: downpaymentMethod,
          timestamp: new Date().toISOString(),
          note: 'Downpayment at checkout'
        });
      }
    }

    const parsedReceived = Number(customerDetails.amountReceived);
    const amountReceived =
      paymentMethod === 'credit'
        ? paidAmount
        : Number.isFinite(parsedReceived) && parsedReceived >= totalRevenue
        ? parsedReceived
        : totalRevenue;
    const changeAmount =
      paymentMethod === 'credit'
        ? 0
        : Math.max(0, Math.round((amountReceived - totalRevenue) * 100) / 100);

    const nowDate = new Date();
    const ymd = `${nowDate.getFullYear()}${String(nowDate.getMonth() + 1).padStart(2, '0')}${String(nowDate.getDate()).padStart(2, '0')}`;
    const todayPrefix = `#POS-${ymd}-`;
    const todaySeq =
      transactions.filter((t) => String(t.receiptNumber || '').startsWith(todayPrefix)).length + 1;
    const receiptNum = `${todayPrefix}${String(todaySeq).padStart(3, '0')}`;

    const activeCashierName = isOwnerMode
      ? currentTenant?.ownerName || 'Owner'
      : currentTenant?.cashierName || 'Cashier';

    const newTransaction = {
      id: `tx_${Date.now()}`,
      receiptNumber: receiptNum,
      timestamp: nowDate.toISOString(),
      storeName: currentTenant?.shopName || 'Boutique Store',
      storeLocation: currentTenant?.storeLocation || 'Addis Ababa, Ethiopia',
      storePhone: currentTenant?.phone || '',
      cashierName: activeCashierName,
      paymentMethod,
      customerName: customerDetails.name || null,
      customerPhone: customerDetails.phone || null,
      items: cart.map(item => ({
        productId: item.productId,
        productName: item.name,
        name: item.name,
        size: item.size,
        quantity: item.quantity,
        costPrice: item.costPrice,
        originalSellPrice: item.originalSellPrice,
        soldPrice: item.unitPrice,
        price: item.unitPrice,
        sourceType: item.sourceType || 'merkato',
        image: item.image
      })),
      subtotal,
      taxRate,
      taxAmount,
      totalRevenue,
      totalCost,
      totalProfit,
      amountReceived,
      changeAmount,
      paidAmount,
      debtAmount,
      downpaymentMethod: paidAmount > 0 && paymentMethod === 'credit' ? downpaymentMethod : null,
      isPaid,
      repayments,
      exchanges: [],
      returns: []
    };

    const nowIso = new Date().toISOString();
    setProducts(prevProducts => {
      return prevProducts.map(prod => {
        const cartItemsForProd = cart.filter(c => c.productId === prod.id);
        if (cartItemsForProd.length === 0) return prod;

        const updatedSizes = { ...prod.sizes };
        cartItemsForProd.forEach(cartItem => {
          const current = updatedSizes[cartItem.size] || 0;
          updatedSizes[cartItem.size] = Math.max(0, current - cartItem.quantity);
        });

        return {
          ...prod,
          sizes: updatedSizes,
          lastSoldAt: nowIso
        };
      });
    });

    setTransactions(prev => [newTransaction, ...prev]);

    // 3. Silent Data Synchronization Queueing if Offline
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'NEW_SALE', newTransaction);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }

    setCart([]);
    setIsCartOpen(false);

    playSuccessChime();
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#C06B58', '#0072CE', '#6F2C91', '#15803D', '#FBBF24']
      });
    } catch {}

    setReceiptModal(newTransaction);
    return true;
  };

  const recordRepayment = (transactionId, amount, method, note = '') => {
    const tx = transactions.find(t => t.id === transactionId);
    if (!tx) return;

    const payNum = Math.min(tx.debtAmount, Math.max(0, Number(amount) || 0));
    if (payNum <= 0) return;

    const newDebt = Math.max(0, tx.debtAmount - payNum);
    const newPaid = tx.paidAmount + payNum;
    const isNowPaid = newDebt === 0;

    const repaymentEntry = {
      id: `rep_${Date.now()}`,
      amount: payNum,
      method,
      note: note.trim() || 'Debt repayment',
      timestamp: new Date().toISOString()
    };

    recordOfflineActivity(tenantPhone);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'REPAYMENT', repaymentEntry);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }

    setTransactions(prev =>
      prev.map(t => {
        if (t.id !== transactionId) return t;
        return {
          ...t,
          paidAmount: newPaid,
          debtAmount: newDebt,
          isPaid: isNowPaid,
          settledAt: isNowPaid ? new Date().toISOString() : t.settledAt,
          repayments: [...(t.repayments || []), repaymentEntry]
        };
      })
    );

    playSuccessChime();
    showToast(
      isNowPaid
        ? `Debt of ${tx.customerName || 'Customer'} is FULLY SETTLED! 🎉`
        : `Repayment of ${payNum} ETB recorded for ${tx.customerName || 'Customer'}.`,
      'success'
    );
  };

  const processReturn = (transactionId, returnItem, refundMethod = 'cash') => {
    const tx = transactions.find(t => t.id === transactionId);
    if (!tx) return;

    const { productId, size, quantity, soldPrice, costPrice, productName } = returnItem;
    const refundTotal = soldPrice * quantity;
    const costTotal = costPrice * quantity;

    setProducts(prev =>
      prev.map(prod => {
        if (prod.id !== productId) return prod;
        const current = prod.sizes?.[size] || 0;
        return {
          ...prod,
          sizes: {
            ...prod.sizes,
            [size]: current + quantity
          }
        };
      })
    );

    const returnRecord = {
      id: `ret_${Date.now()}`,
      productName,
      size,
      quantity,
      refundAmount: refundTotal,
      refundMethod,
      timestamp: new Date().toISOString()
    };

    recordOfflineActivity(tenantPhone);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'REPAYMENT', repaymentEntry);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }

    setTransactions(prev =>
      prev.map(t => {
        if (t.id !== transactionId) return t;
        return {
          ...t,
          totalRevenue: Math.max(0, t.totalRevenue - refundTotal),
          totalProfit: t.totalProfit - (refundTotal - costTotal),
          returns: [...(t.returns || []), returnRecord]
        };
      })
    );

    playSuccessChime();
    showToast(
      `Returned ${quantity}x ${size} ${productName}. Stock re-incremented & ${refundTotal} ETB refunded.`,
      'info'
    );
  };

  const processExchange = (transactionId, exchangeData) => {
    const { productId, productName, oldSize, newSize, quantity } = exchangeData;
    const prod = products.find(p => p.id === productId);

    if (!prod) {
      showToast('Product not found', 'error');
      return false;
    }

    const availableNewStock = prod.sizes?.[newSize] || 0;
    if (availableNewStock < quantity) {
      playWarningSound();
      showToast(`Cannot exchange: Target Size ${newSize} only has ${availableNewStock} in stock.`, 'warning');
      return false;
    }

    setProducts(prev =>
      prev.map(p => {
        if (p.id !== productId) return p;
        const oldStock = p.sizes?.[oldSize] || 0;
        const newStock = p.sizes?.[newSize] || 0;
        return {
          ...p,
          sizes: {
            ...p.sizes,
            [oldSize]: oldStock + quantity,
            [newSize]: Math.max(0, newStock - quantity)
          }
        };
      })
    );

    const exchangeEntry = {
      id: `ex_${Date.now()}`,
      productName,
      oldSize,
      newSize,
      quantity,
      timestamp: new Date().toISOString()
    };

    recordOfflineActivity(tenantPhone);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'REPAYMENT', repaymentEntry);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }

    setTransactions(prev =>
      prev.map(t => {
        if (t.id !== transactionId) return t;
        return {
          ...t,
          exchanges: [...(t.exchanges || []), exchangeEntry],
          items: t.items.map(item => {
            if (item.productId === productId && item.size === oldSize) {
              return { ...item, size: newSize };
            }
            return item;
          })
        };
      })
    );

    playSuccessChime();
    showToast(`Exchanged Size ${oldSize} for Size ${newSize}! Stock rebalanced.`, 'success');
    return true;
  };

  const addExpense = (expenseData) => {
    if (isPartnerView) {
      showToast('Partner View is read-only. Logging expenses is disabled.', 'warning');
      return null;
    }
    recordOfflineActivity(tenantPhone);
    const newExp = {
      id: `exp_${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...expenseData
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'ADD_EXPENSE', newExp);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }
    setExpenses(prev => [newExp, ...prev]);
    playSuccessChime();
    showToast(`Logged ${expenseData.amount} ETB expense (${expenseData.category}).`, 'info');
    return newExp;
  };

  const deleteExpense = (expenseId) => {
    if (isPartnerView) {
      showToast('Partner View is read-only.', 'warning');
      return;
    }
    playTapSound();
    setExpenses(prev => prev.filter(e => e.id !== expenseId));
    showToast('Expense removed', 'info');
  };

  const recordStockCorrection = (productId, size, delta, reason, note = '') => {
    const prod = products.find(p => p.id === productId);
    if (!prod) return;

    const currentStock = prod.sizes?.[size] || 0;
    const newStock = Math.max(0, currentStock + delta);

    setProducts(prev =>
      prev.map(p => {
        if (p.id !== productId) return p;
        return {
          ...p,
          sizes: {
            ...p.sizes,
            [size]: newStock
          }
        };
      })
    );

    const adjustmentEntry = {
      id: `adj_${Date.now()}`,
      productId,
      productName: prod.name,
      size,
      delta,
      reason,
      note: note.trim(),
      timestamp: new Date().toISOString()
    };

    setInventoryAdjustments(prev => [adjustmentEntry, ...prev]);
    playTapSound();
    showToast(
      `Adjusted ${prod.name} (${size}) by ${delta > 0 ? `+${delta}` : delta} [${reason}].`,
      'info'
    );
  };

  const exportData = async (format = 'bpos') => {
    playTapSound();
    const dateStr = new Date().toISOString().split('T')[0];

    if (format === 'json' || format === 'bpos') {
      const ext = format === 'bpos' ? 'bpos' : 'json';
      const backupPayload = {
        app: 'Boutique Kids Visual POS & Stock ERP',
        version: '3.2.0',
        exportedAt: new Date().toISOString(),
        products,
        suppliers,
        transactions,
        expenses,
        inventoryAdjustments,
        rentSettings
      };

      const content = JSON.stringify(backupPayload, null, 2);
      const res = await saveBackupFileNative({
        filename: `boutique_pos_backup_${dateStr}.${ext}`,
        content,
        mimeType: 'application/json'
      });

      if (res?.ok) {
        showToast(`One-Tap Backup (${ext.toUpperCase()}) saved locally!`, 'success');
      }
    } else if (format === 'csv') {
      let csvContent = 'Receipt,Date,Customer,Phone,Payment,Total_ETB,Paid_ETB,Debt_ETB,Status\n';

      transactions.forEach(t => {
        const row = [
          t.receiptNumber,
          new Date(t.timestamp).toLocaleDateString(),
          `"${t.customerName || 'Walk-in'}"`,
          t.customerPhone || 'N/A',
          t.paymentMethod,
          t.totalRevenue,
          t.paidAmount || 0,
          t.debtAmount || 0,
          t.isPaid ? 'Paid' : 'Unpaid'
        ].join(',');
        csvContent += row + '\n';
      });

      const res = await saveBackupFileNative({
        filename: `boutique_sales_${dateStr}.csv`,
        content: csvContent,
        mimeType: 'text/csv'
      });

      if (res?.ok) {
        showToast('Sales CSV exported!', 'success');
      }
    }
  };

  const importData = (jsonData) => {
    try {
      const data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
      if (!data.products || !data.transactions) {
        throw new Error('Invalid backup file schema');
      }

      setProducts(data.products || INITIAL_PRODUCTS);
      setSuppliers(data.suppliers || INITIAL_SUPPLIERS);
      setTransactions(data.transactions || INITIAL_TRANSACTIONS);
      setExpenses(data.expenses || []);
      setInventoryAdjustments(data.inventoryAdjustments || []);
      if (data.rentSettings) setRentSettings(data.rentSettings);

      playSuccessChime();
      showToast('Data restored successfully from backup!', 'success');
      return true;
    } catch (e) {
      console.error(e);
      playWarningSound();
      showToast('Failed to parse backup JSON file', 'error');
      return false;
    }
  };

  const resetDemoData = () => {
    setProducts(INITIAL_PRODUCTS);
    setSuppliers(INITIAL_SUPPLIERS);
    setTransactions(INITIAL_TRANSACTIONS);
    setExpenses(INITIAL_EXPENSES);
    setInventoryAdjustments(INITIAL_ADJUSTMENTS);
    setRentSettings(DEFAULT_RENT_SETTINGS);
    setCart([]);
    setStoreMode('demo');
    autoSave(getModeKey(tenantPhone), 'demo');
    playSuccessChime();
    showToast('Reset to demo state!', 'info');
  };

  const clearDemoDataForLiveShop = () => {
    playWarningSound();
    setProducts([]);
    setTransactions([]);
    setExpenses([]);
    setInventoryAdjustments([]);
    setCart([]);
    autoSave(getProductKey(tenantPhone), []);
    autoSave(getTransactionKey(tenantPhone), []);
    autoSave(getExpenseKey(tenantPhone), []);
    autoSave(getAdjustmentKey(tenantPhone), []);
    supabaseSync.syncProducts(tenantPhone, []);
    supabaseSync.syncTransactions(tenantPhone, []);
    supabaseSync.syncExpenses(tenantPhone, []);
    showToast('Demo data cleared! Your boutique counter is ready for real stock.', 'success');
  };

  const addProduct = (productData) => {
    if (isPartnerView) {
      showToast('Partner View is read-only. Adding stock is disabled.', 'warning');
      return null;
    }
    recordOfflineActivity(tenantPhone);
    const newProduct = {
      id: `prod_${Date.now()}`,
      createdAt: new Date().toISOString(),
      lastSoldAt: null,
      ...productData
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'ADD_PRODUCT', newProduct);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }
    setProducts(prev => [newProduct, ...prev]);
    showToast(`"${productData.name}" added to stock successfully!`, 'success');
    setActiveTab('sell');
    return newProduct;
  };

  const updateStock = (productId, sizeVariant, delta) => {
    playTapSound();
    setProducts(prev =>
      prev.map(prod => {
        if (prod.id !== productId) return prod;
        const current = prod.sizes?.[sizeVariant] || 0;
        const updated = Math.max(0, current + delta);
        return {
          ...prod,
          sizes: {
            ...prod.sizes,
            [sizeVariant]: updated
          }
        };
      })
    );
  };

  const deleteProduct = (productId) => {
    if (isPartnerView) {
      showToast('Partner View is read-only.', 'warning');
      return;
    }
    playWarningSound();
    setProducts(prev => prev.filter(p => p.id !== productId));
    setCart(prev => prev.filter(item => item.productId !== productId));
    showToast('Item deleted from stock', 'info');
  };

  const addSupplier = (supplierData) => {
    const newSupplier = {
      id: `sup_${Date.now()}`,
      ...supplierData
    };
    setSuppliers(prev => [...prev, newSupplier]);
    showToast(`Supplier "${supplierData.name}" added!`, 'success');
    return newSupplier;
  };

  const voidTransaction = (transactionId) => {
    const tx = transactions.find(t => t.id === transactionId);
    if (!tx || tx.isVoided) return;

    playWarningSound();

    setProducts(prevProducts => {
      return prevProducts.map(prod => {
        const txItemsForProd = tx.items.filter(item => item.productId === prod.id);
        if (txItemsForProd.length === 0) return prod;

        const updatedSizes = { ...prod.sizes };
        txItemsForProd.forEach(item => {
          const current = updatedSizes[item.size] || 0;
          updatedSizes[item.size] = current + item.quantity;
        });

        return {
          ...prod,
          sizes: updatedSizes
        };
      });
    });

    recordOfflineActivity(tenantPhone);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction(tenantPhone, 'REPAYMENT', repaymentEntry);
      setPendingSyncCount(getPendingSyncCount(tenantPhone));
    }

    setTransactions(prev =>
      prev.map(t => (t.id === transactionId ? { ...t, isVoided: true } : t))
    );

    showToast(`Sale #${tx.receiptNumber} voided and stock restored!`, 'info');
  };

  const closeAllModals = () => {
    setIsCartOpen(false);
    setEnlargedImage(null);
    setReceiptModal(null);
    setSupplierModalOpen(false);
    setRepaymentModal(null);
    setReturnExchangeModal(null);
    setStockCorrectionModal(null);
    setExpenseModalOpen(false);
    setBackupModalOpen(false);
    setRecentSalesModalOpen(false);
    setRentSettingsModalOpen(false);
    setClearanceModal(null);
    setSettingsModalOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('boutiquepos-esc'));
    }
  };

  const cartItemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotalRevenue = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const cartTotalCost = cart.reduce((acc, item) => acc + item.costPrice * item.quantity, 0);
  const cartTotalProfit = cartTotalRevenue - cartTotalCost;

  return (
    <StoreContext.Provider
      value={{
        products,
        suppliers,
        transactions,
        expenses,
        inventoryAdjustments,
        rentSettings,
        activeTab,
        setActiveTab,
        summarySubTab,
        setSummarySubTab,
        settingsModalOpen,
        setSettingsModalOpen,
        closeAllModals,
        cart,
        cartItemCount,
        cartTotalRevenue,
        cartTotalCost,
        cartTotalProfit,
        isCartOpen,
        setIsCartOpen,
        enlargedImage,
        setEnlargedImage,
        receiptModal,
        setReceiptModal,
        supplierModalOpen,
        setSupplierModalOpen,
        toastMessage,
        showToast,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        updateCartPriceOverride,
        clearCart,
        checkout,
        addProduct,
        updateStock,
        deleteProduct,
        addSupplier,
        voidTransaction,
        repaymentModal,
        setRepaymentModal,
        returnExchangeModal,
        setReturnExchangeModal,
        stockCorrectionModal,
        setStockCorrectionModal,
        expenseModalOpen,
        setExpenseModalOpen,
        backupModalOpen,
        setBackupModalOpen,
        recentSalesModalOpen,
        setRecentSalesModalOpen,
        recordRepayment,
        processReturn,
        processExchange,
        addExpense,
        deleteExpense,
        recordStockCorrection,
        exportData,
        importData,
        resetDemoData,
        clearanceModal,
        setClearanceModal,
        applyClearancePrice,
        syncStatus,
        pendingSyncCount,
        syncToSupabaseNow: async () => true,
        checkIsSlowMoving,
        // Update feature additions
        rentSettingsModalOpen,
        setRentSettingsModalOpen,
        updateRentSettings,
        lastAutoSavedTime,
        clearDemoDataForLiveShop
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
}
