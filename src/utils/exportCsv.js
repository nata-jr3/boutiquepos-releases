/**
 * Period-Based CSV Export Engine for Children's Boutique Retail POS & ERP
 * Generates clean, formatted CSV reports with UTF-8 BOM for Excel / Mobile compatibility.
 */

export function filterDateRange(timestamp, startDate, endDate) {
  const d = new Date(timestamp);
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);

  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  return d >= start && d <= end;
}

export function compilePeriodActivities(startDate, endDate, { transactions = [], expenses = [], inventoryAdjustments = [], products = [] }) {
  const rows = [];

  // 1. Sales & Returns
  transactions.forEach((tx) => {
    if (filterDateRange(tx.timestamp, startDate, endDate)) {
      const isVoided = tx.isVoided;
      const paymentChannel = tx.paymentMethod?.toUpperCase() || 'CASH';
      const customerNote = tx.customerName ? `${tx.customerName} (Receipt: #${tx.receiptNumber})` : `Walk-in (Receipt: #${tx.receiptNumber})`;

      // One row per sold item for granular analysis
      tx.items.forEach((item) => {
        const itemRevenue = (Number(item.soldPrice) || 0) * (Number(item.quantity) || 1);
        const itemCost = (Number(item.costPrice) || 0) * (Number(item.quantity) || 1);
        const itemProfit = itemRevenue - itemCost;

        rows.push({
          timestamp: tx.timestamp,
          type: isVoided ? 'Sale (Voided)' : 'Sale',
          itemDescription: item.productName || 'Boutique Garment',
          variantSize: item.size || 'One Size',
          quantity: item.quantity || 1,
          paymentChannel,
          revenue: isVoided ? 0 : itemRevenue,
          costExpense: itemCost,
          netProfit: isVoided ? 0 : itemProfit,
          notes: customerNote
        });
      });

      // Repayments recorded inside this date range
      if (tx.repayments && tx.repayments.length > 0) {
        tx.repayments.forEach((rep) => {
          if (filterDateRange(rep.timestamp, startDate, endDate)) {
            rows.push({
              timestamp: rep.timestamp,
              type: 'Debt Repayment',
              itemDescription: `Debt Collected on #${tx.receiptNumber}`,
              variantSize: '-',
              quantity: 1,
              paymentChannel: (rep.method || 'CASH').toUpperCase(),
              revenue: Number(rep.amount) || 0,
              costExpense: 0,
              netProfit: Number(rep.amount) || 0,
              notes: `${tx.customerName || 'Customer'} - ${rep.note || 'Repayment'}`
            });
          }
        });
      }
    }
  });

  // 2. Expenses Logged
  expenses.forEach((exp) => {
    if (filterDateRange(exp.timestamp, startDate, endDate)) {
      const expAmount = Number(exp.amount) || 0;
      rows.push({
        timestamp: exp.timestamp,
        type: 'Expense',
        itemDescription: `[${(exp.category || 'Store').toUpperCase()}] ${exp.note || 'Store Expense'}`,
        variantSize: '-',
        quantity: 1,
        paymentChannel: (exp.paymentMethod || 'CASH').toUpperCase(),
        revenue: 0,
        costExpense: expAmount,
        netProfit: -expAmount,
        notes: exp.note || 'Daily Store Expense'
      });
    }
  });

  // 3. Stock Corrections & Damage Audits
  inventoryAdjustments.forEach((adj) => {
    if (filterDateRange(adj.timestamp, startDate, endDate)) {
      rows.push({
        timestamp: adj.timestamp,
        type: 'Stock Correction',
        itemDescription: `${adj.productName} [${adj.reason}]`,
        variantSize: adj.size || '-',
        quantity: adj.delta,
        paymentChannel: 'N/A',
        revenue: 0,
        costExpense: 0,
        netProfit: 0,
        notes: adj.note || `${adj.reason} adjustment`
      });
    }
  });

  // Sort chronologically descending (newest first)
  rows.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return rows;
}

export function downloadPeriodCsv(records, filename = 'boutique_activity.csv') {
  const headers = [
    'Date & Time',
    'Type',
    'Item / Description',
    'Variant / Size',
    'Quantity',
    'Payment Channel',
    'Revenue (ETB)',
    'Cost / Expense (ETB)',
    'Net Profit (ETB)',
    'Notes / Customer Name'
  ];

  const escapeCsv = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const csvRows = [headers.join(',')];

  records.forEach((r) => {
    const formattedDate = new Date(r.timestamp).toLocaleString();
    const row = [
      escapeCsv(formattedDate),
      escapeCsv(r.type),
      escapeCsv(r.itemDescription),
      escapeCsv(r.variantSize),
      r.quantity,
      escapeCsv(r.paymentChannel),
      r.revenue,
      r.costExpense,
      r.netProfit,
      escapeCsv(r.notes)
    ];
    csvRows.push(row.join(','));
  });

  // UTF-8 BOM (\uFEFF) ensures Excel opens text and numbers properly on all devices
  const csvContent = '\uFEFF' + csvRows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
