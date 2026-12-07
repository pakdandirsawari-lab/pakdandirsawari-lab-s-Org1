import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, CircleAlert, Copy, MessageCircle, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import {
  buildBookingWhatsAppMessage,
  buildWhatsAppUrl,
  getBookingDepartureAlertInfo,
  getBookingPaidAmount,
  getBookingRemainingBalance,
  getBookingWhatsAppPhone,
  type WhatsAppPurpose,
} from '../utils/calculations';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Modal } from './Modal';

interface WhatsAppAlertModalProps {
  booking: Booking | null;
  onClose: () => void;
  defaultPurpose?: WhatsAppPurpose;
}

export function WhatsAppAlertModal({
  booking,
  onClose,
  defaultPurpose,
}: WhatsAppAlertModalProps) {
  const { db, showToast, recordActivityLog } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const info = useMemo(() => {
    if (!booking) return null;
    return {
      paidAmount: getBookingPaidAmount(booking.id, db.payments),
      remainingAmount: getBookingRemainingBalance(booking, db.payments),
      recipientPhone: getBookingWhatsAppPhone(booking, db.customers),
      ...getBookingDepartureAlertInfo(booking),
    };
  }, [booking, db.payments, db.customers]);

  const initialPurpose = useMemo<WhatsAppPurpose>(() => {
    if (defaultPurpose) return defaultPurpose;
    if (!info) return 'upcoming-48h';
    if (info.isUpcoming48h && info.remainingAmount > 0) return 'urgent-departure-balance';
    if (info.isUpcoming48h) return 'upcoming-48h';
    if (info.remainingAmount > 0) return 'payment-reminder';
    return 'upcoming-48h';
  }, [info, defaultPurpose]);

  const [purpose, setPurpose] = useState<WhatsAppPurpose>(initialPurpose);
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  const generatedMessage = useMemo(() => {
    if (!booking || !info) return '';
    return buildBookingWhatsAppMessage({
      booking,
      paidAmount: info.paidAmount,
      remainingAmount: info.remainingAmount,
      settings: db.settings,
      purpose,
      hoursUntilStart: info.hoursUntilStart,
    });
  }, [booking, info, db.settings, purpose]);

  useEffect(() => {
    setPurpose(initialPurpose);
  }, [booking?.id, initialPurpose]);

  useEffect(() => {
    setMessageText(generatedMessage);
  }, [generatedMessage]);

  if (!booking || !info) return null;

  const whatsappUrl = buildWhatsAppUrl(info.recipientPhone, messageText);

  return (
    <Modal
      open={!!booking}
      onClose={onClose}
      title={`WhatsApp <48h Alert Message · ${booking.id}`}
      subtitle={`Review, edit, copy, or send departure alert message to ${booking.customerName}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {booking.customerName}
              </span>
              {info.isUpcoming48h && info.departureBadgeLabel && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-red-100 text-red-800 border border-red-300 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800">
                  <CalendarClock className="w-3 h-3" />
                  <span>{info.departureBadgeLabel}</span>
                </span>
              )}
              {info.remainingAmount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold font-mono rounded-md bg-yellow-100 text-yellow-900 border border-yellow-300 dark:bg-yellow-950/70 dark:text-yellow-300 dark:border-yellow-800">
                  <CircleAlert className="w-3 h-3" />
                  <span>Due: {formatCurrency(info.remainingAmount, currency)}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Travel:{' '}
              <span className="font-mono font-medium">
                {formatDate(booking.travelStartDate, dateFormat)}
              </span>{' '}
              · Phone:{' '}
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {info.recipientPhone || 'No phone number on file'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMessageText(generatedMessage)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Template</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Select Message Template
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'urgent-departure-balance', label: '<48h Alert + Balance Due' },
                { id: 'upcoming-48h', label: '<48h Departure Alert' },
                { id: 'details', label: 'Full Booking Summary' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPurpose(opt.id)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors ${
                  purpose === opt.id
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="whatsapp-alert-message-editor"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            WhatsApp Message Preview (Editable)
          </label>
          <textarea
            id="whatsapp-alert-message-editor"
            rows={12}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full px-3.5 py-2.5 text-xs font-mono leading-relaxed rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-green-500/30"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(messageText);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
                showToast(
                  'success',
                  'WhatsApp message copied',
                  `Ready to paste for ${booking.customerName}.`
                );
              } catch {
                showToast(
                  'error',
                  'Clipboard unavailable',
                  'Please select and copy the message manually.'
                );
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-green-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? 'Copied Message' : 'Copy Message'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Close
            </button>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  recordActivityLog(
                    'Booking',
                    purpose === 'upcoming-48h' || purpose === 'urgent-departure-balance'
                      ? 'WhatsApp <48h Alert Sent'
                      : purpose === 'payment-reminder'
                        ? 'WhatsApp Payment Reminder Sent'
                        : 'WhatsApp Booking Message Sent',
                    `Opened WhatsApp message for ${booking.customerName} (${info.recipientPhone || 'No phone'}) regarding ${booking.id}.`,
                    'status',
                    booking.id
                  );
                  showToast(
                    'success',
                    'Opening WhatsApp',
                    `Pre-filled ${purpose === 'details' ? 'booking' : '<48h alert'} message ready for ${booking.customerName}.`
                  );
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Send via WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() =>
                  showToast(
                    'error',
                    'Valid phone number required',
                    `Add a valid phone/WhatsApp number for ${booking.customerName} to open WhatsApp.`
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-green-600/60 text-white hover:bg-green-700 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Send via WhatsApp</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
