import { createDemoDatabase } from '../data/demoData';
import type { TourismDatabase } from '../types';
import { generateMonthlyBookingId, parseBookingMonthPrefix } from './formatters';

export const DB_STORAGE_KEY = 'yatraledger_tourism_db_v1';
export const SESSION_STORAGE_KEY = 'yatraledger_auth_session_v1';
export const BOOKING_HIGHWATER_STORAGE_KEY = 'yatraledger_booking_highwater_v1';

const MONTHLY_BOOKING_ID_REGEX = /^([A-Z]{3}\/\d{4}-)(\d+)$/;

export function loadBookingIdHighWater(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BOOKING_HIGHWATER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        clean[key] = val;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function recordBookingIdsToHighWater(ids: (string | undefined | null)[]): void {
  try {
    const current = loadBookingIdHighWater();
    let dirty = false;
    for (const rawId of ids) {
      if (!rawId) continue;
      const match = rawId.trim().match(MONTHLY_BOOKING_ID_REGEX);
      if (!match) continue;
      const prefix = match[1];
      const num = parseInt(match[2], 10);
      if (num > (current[prefix] || 0)) {
        current[prefix] = num;
        dirty = true;
      }
    }
    if (dirty) {
      localStorage.setItem(BOOKING_HIGHWATER_STORAGE_KEY, JSON.stringify(current));
    }
  } catch {
    // ignore storage errors
  }
}

export function extractDbBookingIds(db: TourismDatabase): string[] {
  const ids: string[] = [];
  for (const b of db.bookings) {
    if (b.id) ids.push(b.id);
  }
  for (const p of db.payments) {
    if (p.bookingId) ids.push(p.bookingId);
  }
  for (const e of db.expenses) {
    if (e.relatedBookingId) ids.push(e.relatedBookingId);
  }
  for (const l of db.activityLogs || []) {
    if (l.entity === 'Booking' && l.entityId) {
      ids.push(l.entityId);
    }
  }
  return ids;
}

export function getKnownBookingIdsForSequence(db: TourismDatabase): string[] {
  const highWater = loadBookingIdHighWater();
  const highWaterIds = Object.entries(highWater).map(
    ([prefix, num]) => `${prefix}${String(num).padStart(3, '0')}`
  );
  return [...extractDbBookingIds(db), ...highWaterIds];
}

const BOOKING_ID_RENAMES: Record<string, string> = {
  'DEC/2026-002': 'DEC/2026-020',
};

export function migrateLegacyBookingIds(db: TourismDatabase): {
  db: TourismDatabase;
  changed: boolean;
  idMap: Map<string, string>;
} {
  const legacyPrefix = /^BK-/;
  const legacyPattern = /^BK-([A-Z]{3}\/\d{4}-\d+)$/;
  const existingSet = new Set(db.bookings.map((b) => b.id));

  const hasLegacy = db.bookings.some((b) => legacyPrefix.test(b.id));
  const hasExplicitRename = db.bookings.some((b) => {
    const target = BOOKING_ID_RENAMES[b.id];
    return !!target && !existingSet.has(target);
  });

  if (!hasLegacy && !hasExplicitRename) {
    return { db, changed: false, idMap: new Map() };
  }

  const idMap = new Map<string, string>();
  const usedIds = db.bookings
    .filter((b) => !legacyPrefix.test(b.id) && !BOOKING_ID_RENAMES[b.id])
    .map((b) => b.id);
  const sorted = [...db.bookings].sort((a, b) => (a.bookingDate || '').localeCompare(b.bookingDate || ''));

  for (const booking of sorted) {
    const isBlankRow =
      !booking.bookingDate?.trim() &&
      !booking.customerName?.trim() &&
      !booking.destination?.trim();
    if (isBlankRow) {
      continue;
    }
    const explicitTarget = BOOKING_ID_RENAMES[booking.id];
    if (explicitTarget && !existingSet.has(explicitTarget)) {
      usedIds.push(explicitTarget);
      existingSet.add(explicitTarget);
      idMap.set(booking.id, explicitTarget);
    } else if (legacyPrefix.test(booking.id)) {
      const match = booking.id.match(legacyPattern);
      const extracted = match ? match[1] : null;
      const newId =
        extracted && !usedIds.includes(extracted)
          ? extracted
          : parseBookingMonthPrefix(booking.bookingDate)
            ? generateMonthlyBookingId(booking.bookingDate, usedIds, 3)
            : '';
      if (newId) {
        usedIds.push(newId);
        idMap.set(booking.id, newId);
      }
    }
  }

  if (idMap.size === 0) {
    return { db, changed: false, idMap };
  }

  return {
    db: {
      ...db,
      bookings: db.bookings.map((b) => ({ ...b, id: idMap.get(b.id) || b.id })),
      payments: db.payments.map((p) => {
        const mapped = idMap.get(p.bookingId);
        if (!mapped) return p;
        const updatedRef =
          p.transactionRef === `ADV-${p.bookingId}` ? `ADV-${mapped}` : p.transactionRef;
        return { ...p, bookingId: mapped, transactionRef: updatedRef };
      }),
      expenses: db.expenses.map((e) => {
        const mapped = e.relatedBookingId ? idMap.get(e.relatedBookingId) : undefined;
        return mapped ? { ...e, relatedBookingId: mapped } : e;
      }),
      activityLogs: (db.activityLogs || []).map((l) => {
        let updated = l;
        if (l.entityId && idMap.has(l.entityId)) {
          updated = { ...updated, entityId: idMap.get(l.entityId) };
        }
        for (const [oldId, newId] of idMap.entries()) {
          if (updated.details.includes(oldId)) {
            updated = { ...updated, details: updated.details.split(oldId).join(newId) };
          }
        }
        return updated;
      }),
    },
    changed: true,
    idMap,
  };
}

class LocalDbStore {
  mode = 'localStorage';

  load(): TourismDatabase {
    try {
      const raw = localStorage.getItem(DB_STORAGE_KEY);
      if (!raw) {
        const demo = createDemoDatabase();
        this.save(demo);
        return demo;
      }
      const parsed = JSON.parse(raw) as Partial<TourismDatabase>;
      const demo = createDemoDatabase();
      const { db, changed } = migrateLegacyBookingIds({
        users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : demo.users,
        customers: Array.isArray(parsed.customers) ? parsed.customers : demo.customers,
        packages: Array.isArray(parsed.packages) ? parsed.packages : demo.packages,
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : demo.bookings,
        payments: Array.isArray(parsed.payments) ? parsed.payments : demo.payments,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : demo.expenses,
        staff: Array.isArray(parsed.staff) ? parsed.staff : demo.staff,
        staffPayments: Array.isArray(parsed.staffPayments) ? parsed.staffPayments : demo.staffPayments,
        partners: Array.isArray(parsed.partners) ? parsed.partners : demo.partners,
        settings: { ...demo.settings, ...(parsed.settings || {}) },
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : demo.activityLogs,
      });
      if (changed) {
        this.save(db);
      } else {
        recordBookingIdsToHighWater(extractDbBookingIds(db));
      }
      return db;
    } catch {
      const demo = createDemoDatabase();
      this.save(demo);
      return demo;
    }
  }

  save(db: TourismDatabase): void {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
      recordBookingIdsToHighWater(extractDbBookingIds(db));
    } catch (err) {
      console.error('Failed to save data to localStorage:', err);
    }
  }

  resetToDemo(): TourismDatabase {
    try {
      localStorage.removeItem(BOOKING_HIGHWATER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    const demo = createDemoDatabase();
    this.save(demo);
    return demo;
  }

  clearDemoRecords(db: TourismDatabase): TourismDatabase {
    const cleaned: TourismDatabase = {
      ...db,
      customers: db.customers.filter((c) => !c.isDemo),
      packages: db.packages.filter((p) => !p.isDemo),
      bookings: db.bookings.filter((b) => !b.isDemo),
      payments: db.payments.filter((p) => !p.isDemo),
      expenses: db.expenses.filter((e) => !e.isDemo),
      staff: db.staff.filter((s) => !s.isDemo),
      staffPayments: db.staffPayments.filter((sp) => !sp.isDemo),
      partners: db.partners.filter((p) => !p.isDemo),
      activityLogs: (db.activityLogs || []).filter((l) => !l.isDemo),
    };
    this.save(cleaned);
    return cleaned;
  }

  exportJson(db: TourismDatabase): string {
    const counts = {
      bookings: db.bookings.length,
      customers: db.customers.length,
      payments: db.payments.length,
      expenses: db.expenses.length,
      packages: db.packages.length,
      staff: db.staff.length,
      staffPayments: db.staffPayments.length,
      partners: db.partners.length,
      users: db.users.length,
      activityLogs: (db.activityLogs || []).length,
    };
    const totalRecords = Object.values(counts).reduce((sum, count) => sum + count, 0);
    return JSON.stringify(
      {
        app: 'YatraLedger',
        agencyName: db.settings.agencyName,
        exportedAt: new Date().toISOString(),
        schemaVersion: 1,
        storageMode: 'localStorage',
        summary: {
          ...counts,
          totalRecords,
        },
        data: db,
      },
      null,
      2
    );
  }

  importJson(jsonStr: string): TourismDatabase {
    const parsed = JSON.parse(jsonStr);
    const data = parsed && typeof parsed === 'object' && 'data' in parsed && parsed.data ? parsed.data : parsed;
    if (
      !data ||
      !Array.isArray(data.customers) ||
      !Array.isArray(data.bookings) ||
      !Array.isArray(data.payments) ||
      !Array.isArray(data.expenses)
    ) {
      throw new Error('Invalid backup file format. Required tourism collections are missing.');
    }
    const demo = createDemoDatabase();
    const { db } = migrateLegacyBookingIds({
      users: Array.isArray(data.users) && data.users.length > 0 ? data.users : demo.users,
      customers: data.customers,
      packages: Array.isArray(data.packages) ? data.packages : [],
      bookings: data.bookings,
      payments: data.payments,
      expenses: data.expenses,
      staff: Array.isArray(data.staff) ? data.staff : [],
      staffPayments: Array.isArray(data.staffPayments) ? data.staffPayments : [],
      partners: Array.isArray(data.partners) ? data.partners : [],
      settings: { ...demo.settings, ...(data.settings || {}) },
      activityLogs: Array.isArray(data.activityLogs) ? data.activityLogs : [],
    });
    this.save(db);
    return db;
  }
}

export const dbStore = new LocalDbStore();

export function getSavedSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(SESSION_STORAGE_KEY, userId);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
