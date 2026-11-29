import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Client-Side 1-Page Printable Daily Balance Sheet Generator
 * Uses jsPDF and jspdf-autotable with zero external server dependencies.
 * Runs 100% offline inside the browser and mobile WebView.
 */
export function generateDailyBalanceSheetPDF({
  tenant,
  date = new Date().toISOString().split('T')[0],
  metrics,
  transactions = [],
  expenses = [],
  debts = []
}) {
  const shopName = tenant?.shopName || 'Boutique Store';
  const ownerName = tenant?.ownerName || '';
  const phone = tenant?.phone || '';
  const formattedDate = new Date(date).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const printTimestamp = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let currentY = 16;

  // --- 1. HEADER SECTION ---
  doc.setFillColor(158, 59, 41); // Terracotta brand color #9E3B29
  doc.rect(margin, currentY, pageWidth - margin * 2, 2.5, 'F');
  currentY += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(30, 30, 30);
  doc.text(shopName.toUpperCase(), margin, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text(`Proprietor: ${ownerName} | Tel: ${phone}`, margin, currentY + 5);
  doc.text(`Date: ${formattedDate} (${printTimestamp})`, pageWidth - margin, currentY + 5, { align: 'right' });

  currentY += 12;

  // Document Title Banner
  doc.setFillColor(245, 245, 245);
  doc.roundedRect(margin, currentY, pageWidth - margin * 2, 8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(158, 59, 41);
  doc.text('DAILY STORE REGISTER BALANCE SHEET (EOD FINANCIAL AUDIT)', margin + 4, currentY + 5.5);
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text('Official Closing Report', pageWidth - margin - 4, currentY + 5.5, { align: 'right' });

  currentY += 13;

  // --- 2. 4-COLUMN SUMMARY METRICS CARDS ---
  const cardWidth = (pageWidth - margin * 2 - 9) / 4;
  const cardHeight = 16;

  const summaryCards = [
    {
      title: 'TOTAL SALES (GROSS)',
      value: `${(metrics?.totalSales || 0).toLocaleString()} ETB`,
      color: [30, 30, 30],
      bg: [250, 250, 250]
    },
    {
      title: 'STORE EXPENSES',
      value: `-${(metrics?.totalExpenses || 0).toLocaleString()} ETB`,
      color: [180, 40, 40],
      bg: [255, 245, 245]
    },
    {
      title: 'NEW DEBT ISSUED',
      value: `${(metrics?.newDebt || 0).toLocaleString()} ETB`,
      color: [180, 100, 20],
      bg: [255, 250, 240]
    },
    {
      title: 'FINAL NET PROFIT',
      value: `+${(metrics?.netProfit || 0).toLocaleString()} ETB`,
      color: [20, 130, 60],
      bg: [240, 255, 245]
    }
  ];

  summaryCards.forEach((c, idx) => {
    const x = margin + idx * (cardWidth + 3);
    doc.setFillColor(...c.bg);
    doc.setDrawColor(220, 220, 220);
    doc.roundedRect(x, currentY, cardWidth, cardHeight, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(110, 110, 110);
    doc.text(c.title, x + 3, currentY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...c.color);
    doc.text(c.value, x + 3, currentY + 12);
  });

  currentY += cardHeight + 4;

  // Drawer Cash Reconciliation Strip
  doc.setFillColor(235, 245, 255);
  doc.setDrawColor(180, 210, 245);
  doc.roundedRect(margin, currentY, pageWidth - margin * 2, 7, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 80, 160);
  doc.text('EXPECTED CASH IN DRAWER (Physical Birr in register):', margin + 4, currentY + 4.8);
  doc.setFontSize(9);
  doc.text(`${(metrics?.expectedCashInDrawer || 0).toLocaleString()} ETB`, pageWidth - margin - 4, currentY + 4.8, { align: 'right' });

  currentY += 10;

  // --- 3. TABLE 1: SALES CHANNEL BREAKDOWN ---
  const channelData = [
    ['Cash Birr (Physical)', `${metrics?.cashCount || 0}`, `${(metrics?.cashSales || 0).toLocaleString()} ETB`, `${metrics?.cashShare || '0'}%`],
    ['Telebirr Mobile Pay', `${metrics?.telebirrCount || 0}`, `${(metrics?.telebirrSales || 0).toLocaleString()} ETB`, `${metrics?.telebirrShare || '0'}%`],
    ['CBE Birr Banking', `${metrics?.cbeCount || 0}`, `${(metrics?.cbeSales || 0).toLocaleString()} ETB`, `${metrics?.cbeShare || '0'}%`],
    ['Customer Credit (Idda)', `${metrics?.creditCount || 0}`, `${(metrics?.creditSales || 0).toLocaleString()} ETB`, `${metrics?.creditShare || '0'}%`],
    ['Debt Recovered Today', `${metrics?.recoveredCount || 0}`, `+${(metrics?.recoveredDebt || 0).toLocaleString()} ETB`, '-']
  ];

  autoTable(doc, {
    startY: currentY,
    head: [['Sales Channel / Payment Inflow', 'Orders', 'Amount Collected (ETB)', 'Share']],
    body: channelData,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [50, 50, 50], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 70 },
      1: { halign: 'center', cellWidth: 25 },
      2: { halign: 'right', fontStyle: 'bold' },
      3: { halign: 'center', cellWidth: 25 }
    },
    margin: { left: margin, right: margin }
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // --- 4. TABLE 2: ITEMIZED STORE EXPENSES ---
  const expenseRows = expenses.slice(0, 5).map((e) => [
    e.timestamp ? new Date(e.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-',
    e.category || 'General',
    e.note || 'Store Expense',
    e.paymentMethod || 'Cash',
    `-${(Number(e.amount) || 0).toLocaleString()} ETB`
  ]);

  if (expenseRows.length === 0) {
    expenseRows.push(['-', 'No store expenses logged today', '-', '-', '0 ETB']);
  }

  autoTable(doc, {
    startY: currentY,
    head: [['Time', 'Category', 'Expense Description / Note', 'Channel', 'Amount (ETB)']],
    body: expenseRows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [158, 59, 41], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 20, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 75 },
      3: { cellWidth: 25, halign: 'center' },
      4: { halign: 'right', fontStyle: 'bold', textColor: [180, 40, 40] }
    },
    margin: { left: margin, right: margin }
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // --- 5. TABLE 3: CUSTOMER DEBT LOG (IDDA) ---
  const debtRows = debts.slice(0, 4).map((d) => [
    d.customerName || 'Customer',
    d.customerPhone || '-',
    d.isRepayment ? 'Debt Repayment Received' : 'New Credit Sale Issued',
    d.isRepayment ? `+${(d.amount || 0).toLocaleString()} ETB` : `-${(d.amount || 0).toLocaleString()} ETB`,
    `${(d.remainingBalance || 0).toLocaleString()} ETB`
  ]);

  if (debtRows.length === 0) {
    debtRows.push(['-', '-', 'No credit sales or debt repayments logged today', '-', '0 ETB']);
  }

  autoTable(doc, {
    startY: currentY,
    head: [['Customer Name', 'Phone', 'Debt Movement Type', 'Amount (ETB)', 'Balance Due']],
    body: debtRows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [180, 100, 20], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 32 },
      2: { cellWidth: 55 },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' }
    },
    margin: { left: margin, right: margin }
  });

  currentY = doc.lastAutoTable.finalY + 12;

  // --- 6. SIGNATURE SIGN-OFF SECTION ---
  if (currentY > 260) {
    currentY = 260; // Keep within A4 297mm bounds
  }

  doc.setDrawColor(180, 180, 180);
  doc.line(margin, currentY, margin + 70, currentY);
  doc.line(pageWidth - margin - 70, currentY, pageWidth - margin, currentY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text('Cashier / Staff Signature (ካሸር ፊርማ)', margin, currentY + 4);
  doc.text('Owner / Manager Signature (ባለቤት ፊርማ)', pageWidth - margin - 70, currentY + 4);

  // Footer Note
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7);
  doc.setTextColor(140, 140, 140);
  doc.text('Generated via BoutiquePOS Cloud (boutiquepos.pro.et) • Certified True & Accurate Daily Closing Record', pageWidth / 2, 290, { align: 'center' });

  // Save the PDF
  const cleanDate = date.replace(/[^0-9-]/g, '');
  const cleanShop = shopName.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `Daily_Balance_Sheet_${cleanDate}_${cleanShop}.pdf`;

  doc.save(filename);
  return filename;
}
