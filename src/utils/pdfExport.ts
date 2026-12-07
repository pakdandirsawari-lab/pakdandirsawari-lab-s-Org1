import { jsPDF } from 'jspdf';
import type { AgencySettings, Booking, Payment, TourPackage, TourismDatabase } from '../types';
import {
  getBookingPaidAmount,
  getBookingRemainingBalance,
  getExpenseDueAmount,
  getExpensePaidAmount,
} from './calculations';
import { amountToWordsIndian, formatDate, formatMonthLabel, getTodayISO } from './formatters';

function formatPdfAmount(amount: number, settings: AgencySettings): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const prefix = settings.currencySymbol === '₹' ? 'Rs. ' : `${settings.currencySymbol} `;
  const formatted = Math.abs(safe).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return safe < 0 ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
}

export function generateBookingVoucherPdf({
  booking,
  payments,
  settings,
  tourPackage,
}: {
  booking: Booking;
  payments: Payment[];
  settings: AgencySettings;
  tourPackage?: TourPackage;
}): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const df = settings.dateFormat || 'DD-MM-YYYY';
  const matchedPayments = payments
    .filter((p) => p.bookingId === booking.id)
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  const paidAmount = getBookingPaidAmount(booking.id, payments);
  const balanceDue = getBookingRemainingBalance(booking, payments);

  let y = 14;
  const ensureSpace = (height: number) => {
    if (y + height > 279) {
      doc.addPage();
      y = 16;
    }
  };

  doc.setFillColor(185, 28, 28);
  doc.rect(0, 0, 70, 5.5, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(70, 0, 70, 5.5, 'F');
  doc.setFillColor(22, 163, 74);
  doc.rect(140, 0, 70, 5.5, 'F');
  doc.setFillColor(139, 26, 26);
  doc.rect(0, 5.5, 210, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(settings.agencyName || 'Travel Agency', 14, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  let leftY = y + 9.5;
  if (settings.agencyTagline) {
    doc.text(settings.agencyTagline, 14, leftY);
    leftY += 4.2;
  }
  if (settings.address) {
    const addrLines = doc.splitTextToSize(settings.address, 105) as string[];
    doc.text(addrLines, 14, leftY);
    leftY += addrLines.length * 4;
  }
  const contactLine = [
    settings.phone ? `Ph: ${settings.phone}` : '',
    settings.email ? `Email: ${settings.email}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    doc.text(contactLine, 14, leftY);
    leftY += 4.2;
  }
  if (settings.gstNumber) {
    doc.text(`GSTIN: ${settings.gstNumber}`, 14, leftY);
    leftY += 4.2;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(185, 28, 28);
  doc.text('BOOKING DETAILS & VOUCHER', 196, y + 3, { align: 'right' });

  doc.setFont('courier', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(booking.id, 196, y + 9.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Booking Date: ${formatDate(booking.bookingDate, df)}`, 196, y + 14.5, {
    align: 'right',
  });

  const statusText = `STATUS: ${booking.status.toUpperCase()}`;
  const statusFills: Record<string, [number, number, number]> = {
    Confirmed: [220, 252, 231],
    Completed: [187, 247, 208],
    Pending: [254, 249, 195],
    Cancelled: [254, 226, 226],
  };
  const statusColors: Record<string, [number, number, number]> = {
    Confirmed: [21, 128, 61],
    Completed: [22, 101, 52],
    Pending: [161, 98, 7],
    Cancelled: [185, 28, 28],
  };
  const pillFill = statusFills[booking.status] || [241, 245, 249];
  const pillText = statusColors[booking.status] || [51, 65, 85];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const pillWidth = doc.getTextWidth(statusText) + 7;
  doc.setFillColor(pillFill[0], pillFill[1], pillFill[2]);
  doc.roundedRect(196 - pillWidth, y + 17.5, pillWidth, 6, 1.5, 1.5, 'F');
  doc.setTextColor(pillText[0], pillText[1], pillText[2]);
  doc.text(statusText, 196 - pillWidth / 2, y + 21.6, { align: 'center' });

  y = Math.max(leftY, y + 27) + 3;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(14, y, 196, y);
  y += 6;

  const pkgLines = doc.splitTextToSize(booking.packageName || 'Custom Itinerary', 80) as string[];
  const emailLines = booking.customerEmail
    ? (doc.splitTextToSize(booking.customerEmail, 80) as string[])
    : [];
  const guestBoxHeight = 24 + emailLines.length * 4.2;
  const tourBoxHeight = 24 + pkgLines.length * 4.5;
  const boxHeight = Math.max(guestBoxHeight, tourBoxHeight, 32);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, 88, boxHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('GUEST DETAILS', 18, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(booking.customerName || '—', 18, y + 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Customer ID: ${booking.customerId || 'WALK-IN'}`, 18, y + 17.5);
  doc.text(`Phone: ${booking.customerPhone || '—'}`, 18, y + 22);
  if (emailLines.length > 0) {
    doc.text(emailLines, 18, y + 26.5);
  }

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(108, y, 88, boxHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('TOUR SUMMARY', 112, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pkgLines, 112, y + 12.5);

  const summaryStart = y + 12.5 + pkgLines.length * 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Destination: ${booking.destination}`, 112, summaryStart + 1);
  doc.text(
    `Travel: ${formatDate(booking.travelStartDate, df)} to ${formatDate(booking.travelEndDate, df)}`,
    112,
    summaryStart + 5.5
  );
  doc.text(
    `Travellers: ${booking.adults} Adults, ${booking.children} Children · ${booking.rooms} Room(s)`,
    112,
    summaryStart + 10
  );

  y += boxHeight + 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Accommodation & Transport Allocation', 14, y);
  y += 4.5;

  const allocRows: [string, string][] = [
    ['Hotel Allocation', booking.hotelDetails || 'As per confirmed itinerary'],
    ['Vehicle Details', booking.vehicleDetails || 'Private tour transfer'],
  ];
  if (booking.specialNotes) {
    allocRows.push(['Special Notes', booking.specialNotes]);
  }
  if (tourPackage && tourPackage.includedServices.length > 0) {
    allocRows.push(['Included Services', tourPackage.includedServices.join(', ')]);
  }

  allocRows.forEach(([label, val]) => {
    const valLines = doc.splitTextToSize(val, 140) as string[];
    const rowH = Math.max(7, valLines.length * 4.3 + 3);
    ensureSpace(rowH + 2);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.rect(14, y, 182, rowH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(label, 17, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(valLines, 54, y + 5);
    y += rowH;
  });

  y += 7;
  ensureSpace(34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Financial Summary', 14, y);
  y += 4;

  const finBoxes: {
    label: string;
    value: string;
    fill: [number, number, number];
    text: [number, number, number];
  }[] = [
    {
      label: 'TOTAL TOUR COST',
      value: formatPdfAmount(booking.totalCost, settings),
      fill: [254, 242, 242],
      text: [185, 28, 28],
    },
    {
      label: 'TOTAL RECEIVED',
      value: formatPdfAmount(paidAmount, settings),
      fill: [220, 252, 231],
      text: [21, 128, 61],
    },
    {
      label: 'BALANCE DUE',
      value: formatPdfAmount(balanceDue, settings),
      fill: balanceDue > 0 ? [254, 249, 195] : [255, 255, 255],
      text: balanceDue > 0 ? [161, 98, 7] : [100, 116, 139],
    },
  ];

  finBoxes.forEach((box, idx) => {
    const x = 14 + idx * 62;
    doc.setFillColor(box.fill[0], box.fill[1], box.fill[2]);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, 58, 17, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(box.label, x + 4, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(box.text[0], box.text[1], box.text[2]);
    doc.text(box.value, x + 4, y + 12.8);
  });

  y += 21;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Total Tour Value in Words: ${amountToWordsIndian(booking.totalCost)}`, 14, y);
  y += 8;

  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Payment History (${matchedPayments.length})`, 14, y);
  y += 4;

  if (matchedPayments.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, y, 182, 10, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No payments have been recorded against this booking yet.', 18, y + 6.5);
    y += 14;
  } else {
    const colWidths = [26, 28, 30, 62, 36];
    const drawPayHeader = () => {
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, y, 182, 7.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const cols = ['Payment ID', 'Date', 'Method', 'Transaction Ref', 'Amount'];
      let cx = 14;
      cols.forEach((col, i) => {
        if (i === cols.length - 1) {
          doc.text(col, cx + colWidths[i] - 3, y + 5, { align: 'right' });
        } else {
          doc.text(col, cx + 3, y + 5);
        }
        cx += colWidths[i];
      });
      y += 7.5;
    };

    drawPayHeader();
    matchedPayments.forEach((p) => {
      if (y + 8 > 273) {
        doc.addPage();
        y = 16;
        drawPayHeader();
      }
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, y, 182, 7.5, 'FD');
      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(p.id, 17, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(formatDate(p.paymentDate, df), 14 + colWidths[0] + 3, y + 5);
      doc.text(p.method, 14 + colWidths[0] + colWidths[1] + 3, y + 5);
      const refStr = (p.transactionRef || '—').slice(0, 32);
      doc.text(refStr, 14 + colWidths[0] + colWidths[1] + colWidths[2] + 3, y + 5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(21, 128, 61);
      doc.text(formatPdfAmount(p.amount, settings), 193, y + 5, { align: 'right' });
      y += 7.5;
    });
    y += 6;
  }

  const footerTarget = Math.max(y + 10, 269);
  if (footerTarget > 279) {
    doc.addPage();
  }
  const footerY = footerTarget > 279 ? 269 : footerTarget;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, footerY, 196, footerY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on ${formatDate(new Date().toISOString().slice(0, 10), df)} · ${settings.agencyName}`, 14, footerY + 6);
  doc.text('This is a computer-generated booking confirmation & payment statement.', 14, footerY + 10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text('Authorized Signatory', 196, footerY + 10.5, { align: 'right' });

  const filename = `Booking-${booking.id.replace(/[/\\:*?"<>|]/g, '-')}.pdf`;
  doc.save(filename);
  return filename;
}

export interface MonthlyExportScope {
  includeBookings: boolean;
  includePayments: boolean;
  includeExpenses: boolean;
  includeSalaries: boolean;
  includeCustomers: boolean;
  includeActivityLogs: boolean;
  includeCancelledBookings: boolean;
}

export type MonthlyPdfScope = MonthlyExportScope;

export const DEFAULT_MONTHLY_SCOPE: MonthlyExportScope = {
  includeBookings: true,
  includePayments: true,
  includeExpenses: true,
  includeSalaries: true,
  includeCustomers: true,
  includeActivityLogs: false,
  includeCancelledBookings: true,
};

function sanitizePdfText(str?: string): string {
  if (!str) return '';
  return String(str)
    .replace(/₹/g, 'Rs. ')
    .replace(/→/g, '->')
    .replace(/[—–]/g, '-')
    .replace(/•/g, '*')
    .replace(/[^\x20-\x7E\n\r\t]/g, '');
}

function formatLandscapeCurrency(amount: number, settings: AgencySettings): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const prefix = settings.currencySymbol === '₹' ? 'Rs. ' : `${sanitizePdfText(settings.currencySymbol)} `;
  const formatted = Math.abs(safe).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return safe < 0 ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
}

function extractMonthKey(dateStr?: string): string | null {
  if (!dateStr) return null;
  const slice = dateStr.trim().slice(0, 7);
  return /^\d{4}-\d{2}$/.test(slice) ? slice : null;
}

export interface MonthlyDatasetSummary {
  monthKey: string;
  label: string;
  bookingsCount: number;
  paymentsCount: number;
  expensesCount: number;
  salaryCount: number;
  customersCount: number;
  logsCount: number;
  totalRecords: number;
  revenue: number;
  expenses: number;
  netProfit: number;
}

export function getMonthlyDataSummaries(db: TourismDatabase): MonthlyDatasetSummary[] {
  const keys = new Set<string>();
  db.bookings.forEach((b) => {
    const k = extractMonthKey(b.bookingDate);
    if (k) keys.add(k);
  });
  db.payments.forEach((p) => {
    const k = extractMonthKey(p.paymentDate);
    if (k) keys.add(k);
  });
  db.expenses.forEach((e) => {
    const k = extractMonthKey(e.expenseDate);
    if (k) keys.add(k);
  });
  db.staffPayments.forEach((sp) => {
    const k = extractMonthKey(sp.salaryMonth) || extractMonthKey(sp.paymentDate);
    if (k) keys.add(k);
  });
  db.customers.forEach((c) => {
    const k = extractMonthKey(c.createdAt);
    if (k) keys.add(k);
  });
  (db.activityLogs || []).forEach((l) => {
    const k = extractMonthKey(l.timestamp);
    if (k) keys.add(k);
  });
  keys.add(getTodayISO().slice(0, 7));

  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((monthKey) => {
      const bookings = db.bookings.filter((b) => extractMonthKey(b.bookingDate) === monthKey);
      const payments = db.payments.filter((p) => extractMonthKey(p.paymentDate) === monthKey);
      const expenses = db.expenses.filter((e) => extractMonthKey(e.expenseDate) === monthKey);
      const salaries = db.staffPayments.filter(
        (sp) => (extractMonthKey(sp.salaryMonth) || extractMonthKey(sp.paymentDate)) === monthKey
      );
      const customers = db.customers.filter((c) => extractMonthKey(c.createdAt) === monthKey);
      const logs = (db.activityLogs || []).filter((l) => extractMonthKey(l.timestamp) === monthKey);
      const rev = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const exp = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

      return {
        monthKey,
        label: formatMonthLabel(monthKey),
        bookingsCount: bookings.length,
        paymentsCount: payments.length,
        expensesCount: expenses.length,
        salaryCount: salaries.length,
        customersCount: customers.length,
        logsCount: logs.length,
        totalRecords:
          bookings.length + payments.length + expenses.length + salaries.length + customers.length,
        revenue: rev,
        expenses: exp,
        netProfit: rev - exp,
      };
    });
}

interface PdfColumn {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
}

interface KpiBox {
  label: string;
  value: string;
  sub?: string;
  fill: [number, number, number];
  accent: [number, number, number];
}

class LandscapeReportBuilder {
  pageWidth = 297;
  pageHeight = 210;
  margin = 12;
  y = 14;
  doc: jsPDF;
  contentWidth: number;
  settings: AgencySettings;
  generatedBy: string;

  constructor(settings: AgencySettings, generatedBy: string) {
    this.doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    this.contentWidth = this.pageWidth - this.margin * 2;
    this.settings = settings;
    this.generatedBy = generatedBy;
  }

  drawTricolorHeader(title: string, subtitle: string, badgeText: string) {
    const seg = this.pageWidth / 3;
    this.doc.setFillColor(185, 28, 28);
    this.doc.rect(0, 0, seg, 4.5, 'F');
    this.doc.setFillColor(250, 204, 21);
    this.doc.rect(seg, 0, seg, 4.5, 'F');
    this.doc.setFillColor(22, 163, 74);
    this.doc.rect(seg * 2, 0, seg, 4.5, 'F');
    this.doc.setFillColor(139, 26, 26);
    this.doc.rect(0, 4.5, this.pageWidth, 1, 'F');

    this.y = 11.5;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(14);
    this.doc.setTextColor(15, 23, 42);
    this.doc.text(sanitizePdfText(this.settings.agencyName || 'Travel Agency'), this.margin, this.y);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8);
    this.doc.setTextColor(100, 116, 139);
    const meta = [
      this.settings.phone ? `Ph: ${this.settings.phone}` : '',
      this.settings.email ? `Email: ${this.settings.email}` : '',
      this.settings.gstNumber ? `GSTIN: ${this.settings.gstNumber}` : '',
    ].filter(Boolean);
    if (meta.length > 0) {
      this.doc.text(sanitizePdfText(meta.join('  |  ')), this.margin, this.y + 4.8);
    }

    const rightX = this.pageWidth - this.margin;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11);
    this.doc.setTextColor(185, 28, 28);
    this.doc.text(sanitizePdfText(title), rightX, this.y, { align: 'right' });

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8);
    this.doc.setTextColor(71, 85, 105);
    this.doc.text(sanitizePdfText(subtitle), rightX, this.y + 4.8, { align: 'right' });

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    const badgeW = Math.max(36, this.doc.getTextWidth(badgeText) + 8);
    this.doc.setFillColor(254, 242, 242);
    this.doc.setDrawColor(254, 202, 202);
    this.doc.roundedRect(rightX - badgeW, this.y + 7, badgeW, 6, 1.5, 1.5, 'FD');
    this.doc.setTextColor(185, 28, 28);
    this.doc.text(sanitizePdfText(badgeText), rightX - badgeW / 2, this.y + 11, { align: 'center' });

    this.y += 16;
    this.doc.setDrawColor(226, 232, 240);
    this.doc.setLineWidth(0.35);
    this.doc.line(this.margin, this.y, rightX, this.y);
    this.y += 5;
  }

  addPageWithHeader(title: string, subtitle: string, badgeText: string) {
    this.doc.addPage();
    this.drawTricolorHeader(title, subtitle, badgeText);
  }

  ensureSpace(height: number, onNewPage?: () => void) {
    if (this.y + height > this.pageHeight - 14) {
      this.doc.addPage();
      this.y = 14;
      if (onNewPage) onNewPage();
    }
  }

  drawSectionBanner(title: string, rightText?: string) {
    this.ensureSpace(14);
    this.doc.setFillColor(241, 245, 249);
    this.doc.setDrawColor(203, 213, 225);
    this.doc.roundedRect(this.margin, this.y, this.contentWidth, 7.5, 1.5, 1.5, 'FD');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(15, 23, 42);
    this.doc.text(sanitizePdfText(title), this.margin + 3.5, this.y + 5.1);

    if (rightText) {
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8);
      this.doc.setTextColor(71, 85, 105);
      this.doc.text(sanitizePdfText(rightText), this.pageWidth - this.margin - 3.5, this.y + 5.1, {
        align: 'right',
      });
    }
    this.y += 10;
  }

  drawKpiStrip(boxes: KpiBox[]) {
    this.ensureSpace(22);
    const boxW = (this.contentWidth - 4 * (boxes.length - 1)) / boxes.length;
    boxes.forEach((box, idx) => {
      const x = this.margin + idx * (boxW + 4);
      this.doc.setFillColor(box.fill[0], box.fill[1], box.fill[2]);
      this.doc.setDrawColor(226, 232, 240);
      this.doc.roundedRect(x, this.y, boxW, 18, 2, 2, 'FD');
      this.doc.setFillColor(box.accent[0], box.accent[1], box.accent[2]);
      this.doc.rect(x, this.y, boxW, 1.4, 'F');

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.2);
      this.doc.setTextColor(100, 116, 139);
      this.doc.text(sanitizePdfText(box.label.toUpperCase()), x + 3.5, this.y + 5.8);

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(11);
      this.doc.setTextColor(box.accent[0], box.accent[1], box.accent[2]);
      this.doc.text(sanitizePdfText(box.value), x + 3.5, this.y + 11.8);

      if (box.sub) {
        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(6.8);
        this.doc.setTextColor(100, 116, 139);
        this.doc.text(sanitizePdfText(box.sub), x + 3.5, this.y + 15.8);
      }
    });
    this.y += 22;
  }

  drawTable(
    title: string,
    columns: PdfColumn[],
    rows: string[][],
    emptyMessage: string,
    totalsRow?: string[]
  ) {
    this.drawSectionBanner(title, `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`);
    if (rows.length === 0) {
      this.ensureSpace(12);
      this.doc.setFillColor(248, 250, 252);
      this.doc.setDrawColor(226, 232, 240);
      this.doc.roundedRect(this.margin, this.y, this.contentWidth, 8.5, 1.2, 1.2, 'FD');
      this.doc.setFont('helvetica', 'italic');
      this.doc.setFontSize(8);
      this.doc.setTextColor(100, 116, 139);
      this.doc.text(sanitizePdfText(emptyMessage), this.margin + 4, this.y + 5.5);
      this.y += 12;
      return;
    }

    const drawHeader = () => {
      this.doc.setFillColor(30, 41, 59);
      this.doc.setDrawColor(30, 41, 59);
      this.doc.rect(this.margin, this.y, this.contentWidth, 7, 'FD');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(255, 255, 255);
      let cx = this.margin;
      columns.forEach((col) => {
        const text = sanitizePdfText(col.header);
        if (col.align === 'right') {
          this.doc.text(text, cx + col.width - 2.5, this.y + 4.7, { align: 'right' });
        } else if (col.align === 'center') {
          this.doc.text(text, cx + col.width / 2, this.y + 4.7, { align: 'center' });
        } else {
          this.doc.text(text, cx + 2.5, this.y + 4.7);
        }
        cx += col.width;
      });
      this.y += 7;
    };

    this.ensureSpace(15);
    drawHeader();

    rows.forEach((row, rIdx) => {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.4);
      const cellLines = columns.map((col, cIdx) => {
        const text = sanitizePdfText(row[cIdx] ?? '');
        const maxW = Math.max(8, col.width - 4.5);
        return this.doc.splitTextToSize(text || '-', maxW) as string[];
      });
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowH = Math.max(6.4, maxLines * 3.6 + 2.6);

      if (this.y + rowH > this.pageHeight - 14) {
        this.doc.addPage();
        this.y = 14;
        drawHeader();
      }

      if (rIdx % 2 === 1) {
        this.doc.setFillColor(248, 250, 252);
      } else {
        this.doc.setFillColor(255, 255, 255);
      }
      this.doc.setDrawColor(226, 232, 240);
      this.doc.rect(this.margin, this.y, this.contentWidth, rowH, 'FD');

      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.4);
      this.doc.setTextColor(30, 41, 59);

      let cx = this.margin;
      columns.forEach((col, cIdx) => {
        const lines = cellLines[cIdx];
        if (col.align === 'right') {
          lines.forEach((line, lIdx) => {
            this.doc.text(line, cx + col.width - 2.5, this.y + 4.2 + lIdx * 3.6, { align: 'right' });
          });
        } else if (col.align === 'center') {
          lines.forEach((line, lIdx) => {
            this.doc.text(line, cx + col.width / 2, this.y + 4.2 + lIdx * 3.6, { align: 'center' });
          });
        } else {
          lines.forEach((line, lIdx) => {
            this.doc.text(line, cx + 2.5, this.y + 4.2 + lIdx * 3.6);
          });
        }
        cx += col.width;
      });
      this.y += rowH;
    });

    if (totalsRow) {
      this.ensureSpace(8);
      this.doc.setFillColor(241, 245, 249);
      this.doc.setDrawColor(203, 213, 225);
      this.doc.rect(this.margin, this.y, this.contentWidth, 7, 'FD');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.6);
      this.doc.setTextColor(15, 23, 42);
      let cx = this.margin;
      columns.forEach((col, cIdx) => {
        const val = sanitizePdfText(totalsRow[cIdx] ?? '');
        if (val) {
          if (col.align === 'right') {
            this.doc.text(val, cx + col.width - 2.5, this.y + 4.7, { align: 'right' });
          } else if (col.align === 'center') {
            this.doc.text(val, cx + col.width / 2, this.y + 4.7, { align: 'center' });
          } else {
            this.doc.text(val, cx + 2.5, this.y + 4.7);
          }
        }
        cx += col.width;
      });
      this.y += 7;
    }

    this.y += 5;
  }

  finalizeFooters() {
    const pageCount = this.doc.getNumberOfPages();
    const df = this.settings.dateFormat || 'DD-MM-YYYY';
    const today = formatDate(getTodayISO(), df);
    for (let i = 1; i <= pageCount; i++) {
      this.doc.setPage(i);
      const fy = this.pageHeight - 8;
      this.doc.setDrawColor(226, 232, 240);
      this.doc.setLineWidth(0.25);
      this.doc.line(this.margin, fy - 3, this.pageWidth - this.margin, fy - 3);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.2);
      this.doc.setTextColor(100, 116, 139);
      this.doc.text(
        sanitizePdfText(
          `${this.settings.agencyName || 'Tourism Management'}  |  Generated ${today} by ${this.generatedBy}`
        ),
        this.margin,
        fy
      );
      this.doc.text(`Page ${i} of ${pageCount}`, this.pageWidth - this.margin, fy, {
        align: 'right',
      });
    }
  }
}

function renderMonthSheet(
  builder: LandscapeReportBuilder,
  monthKey: string,
  db: TourismDatabase,
  scope: MonthlyExportScope
) {
  const settings = db.settings;
  const df = settings.dateFormat || 'DD-MM-YYYY';

  const bookings = db.bookings
    .filter(
      (b) =>
        extractMonthKey(b.bookingDate) === monthKey &&
        (scope.includeCancelledBookings || b.status !== 'Cancelled')
    )
    .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate));
  const payments = db.payments
    .filter((p) => extractMonthKey(p.paymentDate) === monthKey)
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  const expenses = db.expenses
    .filter((e) => extractMonthKey(e.expenseDate) === monthKey)
    .sort((a, b) => a.expenseDate.localeCompare(b.expenseDate));
  const salaries = db.staffPayments
    .filter((sp) => (extractMonthKey(sp.salaryMonth) || extractMonthKey(sp.paymentDate)) === monthKey)
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  const customers = db.customers
    .filter((c) => extractMonthKey(c.createdAt) === monthKey)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const logs = (db.activityLogs || [])
    .filter((l) => extractMonthKey(l.timestamp) === monthKey)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const activeBookings = bookings.filter((b) => b.status !== 'Cancelled');
  const bookedTotal = activeBookings.reduce((s, b) => s + (Number(b.totalCost) || 0), 0);
  const revTotal = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const expTotal = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const expPaidTotal = expenses.reduce((s, e) => s + getExpensePaidAmount(e), 0);
  const expDueTotal = expenses.reduce((s, e) => s + getExpenseDueAmount(e), 0);
  const netProfit = revTotal - expTotal;
  const receivables = activeBookings.reduce(
    (s, b) => s + getBookingRemainingBalance(b, db.payments),
    0
  );

  builder.drawKpiStrip([
    {
      label: 'Bookings',
      value: `${bookings.length} Tours`,
      sub: `Booked Value: ${formatLandscapeCurrency(bookedTotal, settings)}`,
      fill: [248, 250, 252],
      accent: [30, 41, 59],
    },
    {
      label: 'Realized Revenue',
      value: formatLandscapeCurrency(revTotal, settings),
      sub: `${payments.length} payment receipt(s)`,
      fill: [240, 253, 244],
      accent: [21, 128, 61],
    },
    {
      label: 'Business Expenses',
      value: formatLandscapeCurrency(expTotal, settings),
      sub: `Paid: ${formatLandscapeCurrency(expPaidTotal, settings)} | Due: ${formatLandscapeCurrency(expDueTotal, settings)}`,
      fill: [254, 242, 242],
      accent: [185, 28, 28],
    },
    {
      label: 'Net Profit / Loss',
      value: formatLandscapeCurrency(netProfit, settings),
      sub: `Receivables Due: ${formatLandscapeCurrency(receivables, settings)}`,
      fill: netProfit >= 0 ? [236, 253, 245] : [254, 242, 242],
      accent: netProfit >= 0 ? [22, 101, 52] : [185, 28, 28],
    },
  ]);

  if (scope.includeBookings) {
    const cols: PdfColumn[] = [
      { header: 'Booking ID', width: 25 },
      { header: 'Date', width: 21 },
      { header: 'Customer', width: 38 },
      { header: 'Destination & Package', width: 49 },
      { header: 'Travel Dates', width: 34 },
      { header: 'Pax', width: 15, align: 'center' },
      { header: 'Total Cost', width: 24, align: 'right' },
      { header: 'Paid', width: 23, align: 'right' },
      { header: 'Due', width: 23, align: 'right' },
      { header: 'Status', width: 21, align: 'center' },
    ];
    let sumTotal = 0;
    let sumPaid = 0;
    let sumDue = 0;
    const rows = bookings.map((b) => {
      const paid = getBookingPaidAmount(b.id, db.payments);
      const due = getBookingRemainingBalance(b, db.payments);
      if (b.status !== 'Cancelled') {
        sumTotal += b.totalCost;
        sumDue += due;
      }
      sumPaid += paid;
      return [
        b.id,
        formatDate(b.bookingDate, df),
        `${b.customerName}${b.customerPhone ? `\n${b.customerPhone}` : ''}`,
        `${b.destination}${b.packageName ? ` - ${b.packageName}` : ''}`,
        `${formatDate(b.travelStartDate, df)} -> ${formatDate(b.travelEndDate, df)}`,
        `${b.adults}A${b.children > 0 ? `+${b.children}C` : ''}`,
        formatLandscapeCurrency(b.totalCost, settings),
        formatLandscapeCurrency(paid, settings),
        formatLandscapeCurrency(due, settings),
        b.status,
      ];
    });
    builder.drawTable(
      `1. Bookings Register (${formatMonthLabel(monthKey)})`,
      cols,
      rows,
      `No bookings recorded in ${formatMonthLabel(monthKey)}.`,
      bookings.length > 0
        ? [
            'TOTAL (Active)',
            '',
            `${activeBookings.length} active`,
            '',
            '',
            '',
            formatLandscapeCurrency(sumTotal, settings),
            formatLandscapeCurrency(sumPaid, settings),
            formatLandscapeCurrency(sumDue, settings),
            '',
          ]
        : undefined
    );
  }

  if (scope.includePayments) {
    const cols: PdfColumn[] = [
      { header: 'Payment ID', width: 24 },
      { header: 'Date', width: 23 },
      { header: 'Booking ID', width: 28 },
      { header: 'Customer', width: 46 },
      { header: 'Method', width: 28 },
      { header: 'Reference / Notes', width: 92 },
      { header: 'Amount', width: 32, align: 'right' },
    ];
    const rows = payments.map((p) => [
      p.id,
      formatDate(p.paymentDate, df),
      p.bookingId,
      p.customerName,
      p.method,
      [p.transactionRef, p.notes].filter(Boolean).join(' - ') || '-',
      formatLandscapeCurrency(p.amount, settings),
    ]);
    builder.drawTable(
      `2. Payments Collected (${formatMonthLabel(monthKey)})`,
      cols,
      rows,
      `No payments received in ${formatMonthLabel(monthKey)}.`,
      payments.length > 0
        ? ['TOTAL', '', '', `${payments.length} receipts`, '', '', formatLandscapeCurrency(revTotal, settings)]
        : undefined
    );
  }

  if (scope.includeExpenses) {
    const cols: PdfColumn[] = [
      { header: 'Expense ID', width: 22 },
      { header: 'Date', width: 21 },
      { header: 'Category', width: 26 },
      { header: 'Vendor', width: 40 },
      { header: 'Booking', width: 24 },
      { header: 'Description & Method', width: 68 },
      { header: 'Bill Amt', width: 24, align: 'right' },
      { header: 'Paid', width: 24, align: 'right' },
      { header: 'Due', width: 24, align: 'right' },
    ];
    const rows = expenses.map((e) => [
      e.id,
      formatDate(e.expenseDate, df),
      e.category,
      e.vendorName,
      e.relatedBookingId || '-',
      `${e.description || '-'} (${e.paymentMethod})`,
      formatLandscapeCurrency(e.amount, settings),
      formatLandscapeCurrency(getExpensePaidAmount(e), settings),
      formatLandscapeCurrency(getExpenseDueAmount(e), settings),
    ]);
    builder.drawTable(
      `3. Business Expenses (${formatMonthLabel(monthKey)})`,
      cols,
      rows,
      `No business expenses logged in ${formatMonthLabel(monthKey)}.`,
      expenses.length > 0
        ? [
            'TOTAL',
            '',
            '',
            `${expenses.length} entries`,
            '',
            '',
            formatLandscapeCurrency(expTotal, settings),
            formatLandscapeCurrency(expPaidTotal, settings),
            formatLandscapeCurrency(expDueTotal, settings),
          ]
        : undefined
    );
  }

  if (scope.includeSalaries) {
    const cols: PdfColumn[] = [
      { header: 'Payout ID', width: 26 },
      { header: 'Payment Date', width: 26 },
      { header: 'Staff Member', width: 52 },
      { header: 'Salary Month', width: 28 },
      { header: 'Method', width: 32 },
      { header: 'Expense Ref / Notes', width: 77 },
      { header: 'Amount', width: 32, align: 'right' },
    ];
    const salaryTotal = salaries.reduce((s, sp) => s + (Number(sp.amount) || 0), 0);
    const rows = salaries.map((sp) => [
      sp.id,
      formatDate(sp.paymentDate, df),
      sp.staffName,
      formatMonthLabel(sp.salaryMonth),
      sp.method,
      [sp.expenseId ? `Ref: ${sp.expenseId}` : '', sp.notes].filter(Boolean).join(' - ') || '-',
      formatLandscapeCurrency(sp.amount, settings),
    ]);
    builder.drawTable(
      `4. Staff Salary Payouts (${formatMonthLabel(monthKey)})`,
      cols,
      rows,
      `No staff salary payouts recorded for ${formatMonthLabel(monthKey)}.`,
      salaries.length > 0
        ? ['TOTAL', '', `${salaries.length} payouts`, '', '', '', formatLandscapeCurrency(salaryTotal, settings)]
        : undefined
    );
  }

  if (scope.includeCustomers) {
    const cols: PdfColumn[] = [
      { header: 'Customer ID', width: 28 },
      { header: 'Full Name', width: 54 },
      { header: 'Phone', width: 34 },
      { header: 'Email', width: 58 },
      { header: 'City / State', width: 49 },
      { header: 'Notes', width: 50 },
    ];
    const rows = customers.map((c) => [
      c.id,
      c.fullName,
      c.phone || '-',
      c.email || '-',
      [c.city, c.state].filter(Boolean).join(', ') || '-',
      c.notes || '-',
    ]);
    builder.drawTable(
      `5. New Customers Added (${formatMonthLabel(monthKey)})`,
      cols,
      rows,
      `No new customers created in ${formatMonthLabel(monthKey)}.`
    );
  }

  if (scope.includeActivityLogs) {
    const cols: PdfColumn[] = [
      { header: 'Date & Time', width: 36 },
      { header: 'Action', width: 42 },
      { header: 'Module / ID', width: 38 },
      { header: 'Details', width: 117 },
      { header: 'Performed By', width: 40 },
    ];
    const rows = logs.map((l) => {
      const dt = new Date(l.timestamp);
      const timeStr = Number.isNaN(dt.getTime())
        ? ''
        : dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      return [
        `${formatDate(l.timestamp, df)} ${timeStr}`,
        l.action,
        `${l.entity}${l.entityId ? ` (${l.entityId})` : ''}`,
        l.details,
        `${l.actorName} (${l.actorRole})`,
      ];
    });
    builder.drawTable(
      `6. Administrative Activity Logs (${formatMonthLabel(monthKey)})`,
      cols,
      rows,
      `No activity log events recorded in ${formatMonthLabel(monthKey)}.`
    );
  }
}

export function generateMonthlyDataPdf({
  db,
  mode,
  monthKey,
  generatedBy = 'Administrator',
  scope = DEFAULT_MONTHLY_SCOPE,
}: {
  db: TourismDatabase;
  mode: 'single' | 'all';
  monthKey?: string;
  generatedBy?: string;
  scope?: MonthlyExportScope;
}): { filename: string; monthsCount: number } {
  const settings = db.settings;
  const builder = new LandscapeReportBuilder(settings, generatedBy);

  if (mode === 'single') {
    const targetMonth = monthKey || getTodayISO().slice(0, 7);
    const label = formatMonthLabel(targetMonth);
    builder.drawTricolorHeader(
      'MONTHLY COMPLETE DATA REPORT',
      'Bookings, Payments, Expenses, Salaries & Customer Register',
      `PERIOD: ${label.toUpperCase()} (${targetMonth})`
    );
    renderMonthSheet(builder, targetMonth, db, scope);
    builder.finalizeFooters();
    const filename = `Monthly-Data-${targetMonth}.pdf`;
    builder.doc.save(filename);
    return { filename, monthsCount: 1 };
  }

  const summaries = getMonthlyDataSummaries(db);
  const nonEmpty = summaries.filter(
    (s) => s.totalRecords > 0 || (scope.includeActivityLogs && s.logsCount > 0)
  );
  const months = nonEmpty.length > 0 ? nonEmpty : summaries.slice(0, 1);

  builder.drawTricolorHeader(
    'MONTH-WISE ALL DATA ARCHIVE (PDF)',
    'Executive Month-by-Month Summary & Complete Operational Ledgers',
    `${months.length} ${months.length === 1 ? 'MONTH' : 'MONTHS'} INCLUDED`
  );

  const totalBookings = months.reduce((s, m) => s + m.bookingsCount, 0);
  const totalRevenue = months.reduce((s, m) => s + m.revenue, 0);
  const totalExpenses = months.reduce((s, m) => s + m.expenses, 0);
  const totalProfit = totalRevenue - totalExpenses;

  builder.drawKpiStrip([
    {
      label: 'Months Covered',
      value: `${months.length} Months`,
      sub: `${totalBookings} total bookings`,
      fill: [248, 250, 252],
      accent: [30, 41, 59],
    },
    {
      label: 'Cumulative Revenue',
      value: formatLandscapeCurrency(totalRevenue, settings),
      sub: `${db.payments.length} payment receipts`,
      fill: [240, 253, 244],
      accent: [21, 128, 61],
    },
    {
      label: 'Cumulative Expenses',
      value: formatLandscapeCurrency(totalExpenses, settings),
      sub: `${db.expenses.length} expense vouchers`,
      fill: [254, 242, 242],
      accent: [185, 28, 28],
    },
    {
      label: 'Cumulative Net Profit',
      value: formatLandscapeCurrency(totalProfit, settings),
      sub: `${db.customers.length} total customers`,
      fill: totalProfit >= 0 ? [236, 253, 245] : [254, 242, 242],
      accent: totalProfit >= 0 ? [22, 101, 52] : [185, 28, 28],
    },
  ]);

  const masterCols: PdfColumn[] = [
    { header: 'Month', width: 34 },
    { header: 'Bookings', width: 24, align: 'center' },
    { header: 'Payments', width: 24, align: 'center' },
    { header: 'Expenses', width: 24, align: 'center' },
    { header: 'Salaries', width: 22, align: 'center' },
    { header: 'New Cust.', width: 23, align: 'center' },
    { header: 'Realized Revenue', width: 40, align: 'right' },
    { header: 'Total Expenses', width: 40, align: 'right' },
    { header: 'Net Profit / Loss', width: 42, align: 'right' },
  ];

  const masterRows = months.map((m) => [
    `${m.label} (${m.monthKey})`,
    String(m.bookingsCount),
    String(m.paymentsCount),
    String(m.expensesCount),
    String(m.salaryCount),
    String(m.customersCount),
    formatLandscapeCurrency(m.revenue, settings),
    formatLandscapeCurrency(m.expenses, settings),
    formatLandscapeCurrency(m.netProfit, settings),
  ]);

  builder.drawTable(
    'Master Month-wise Financial & Record Overview',
    masterCols,
    masterRows,
    'No monthly activity recorded yet.',
    [
      'GRAND TOTAL',
      String(totalBookings),
      String(months.reduce((s, m) => s + m.paymentsCount, 0)),
      String(months.reduce((s, m) => s + m.expensesCount, 0)),
      String(months.reduce((s, m) => s + m.salaryCount, 0)),
      String(months.reduce((s, m) => s + m.customersCount, 0)),
      formatLandscapeCurrency(totalRevenue, settings),
      formatLandscapeCurrency(totalExpenses, settings),
      formatLandscapeCurrency(totalProfit, settings),
    ]
  );

  months.forEach((m) => {
    builder.addPageWithHeader(
      'MONTH-WISE DETAILED DATA SHEET',
      'Bookings, Payments, Expenses, Staff Salaries & New Customers',
      `MONTH: ${m.label.toUpperCase()} (${m.monthKey})`
    );
    renderMonthSheet(builder, m.monthKey, db, scope);
  });

  builder.finalizeFooters();
  const filename = `Monthwise-All-Data-${getTodayISO()}.pdf`;
  builder.doc.save(filename);
  return { filename, monthsCount: months.length };
}
