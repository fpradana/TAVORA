// React Native SQLite bridge & reactive store for TAVORA Standalone QA Simulation (CP11-CP15).
// Strictly gated behind standaloneProfile(); never imported or executed in production bundles.

import { useCallback, useEffect, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { standaloneProfile } from './standalone-profile';
import { RestaurantSimEngine, type SimSnapshot } from './sim-engine';

let enginePromise: Promise<RestaurantSimEngine> | null = null;
let cachedSnapshot: SimSnapshot | null = null;
const listeners = new Set<() => void>();

function assertStandalone(): void {
  if (!standaloneProfile()) throw Error('STANDALONE_QA_ONLY');
}

export function getSimEngine(): Promise<RestaurantSimEngine> {
  assertStandalone();
  if (!enginePromise) {
    enginePromise = (async () => {
      const raw = await SQLite.openDatabaseAsync('tavora-sim-alpha-v1.db', { useNewConnection: true });
      await raw.execAsync('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;');
      const engine = new RestaurantSimEngine({
        db: {
          execAsync: sql => raw.execAsync(sql),
          runAsync: (sql, ...params) => raw.runAsync(sql, ...params),
          getFirstAsync: (sql, ...params) => raw.getFirstAsync(sql, ...params),
          getAllAsync: (sql, ...params) => raw.getAllAsync(sql, ...params),
          closeAsync: () => raw.closeAsync(),
        },
        id: () => Crypto.randomUUID(),
        hash: value => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value),
        guard: assertStandalone,
      });
      await engine.init();
      return engine;
    })();
  }
  return enginePromise;
}

function notify(): void {
  for (const fn of listeners) fn();
}

export async function refreshSimSnapshot(): Promise<SimSnapshot> {
  const engine = await getSimEngine();
  const snap = await engine.snapshot();
  cachedSnapshot = snap;
  notify();
  return snap;
}

export async function runSimAction<T>(work: (engine: RestaurantSimEngine) => Promise<T>): Promise<T> {
  const engine = await getSimEngine();
  const result = await work(engine);
  cachedSnapshot = await engine.snapshot();
  notify();
  return result;
}

export function useSimStore(): {
  snapshot: SimSnapshot | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  act: <T>(work: (engine: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
} {
  const [snapshot, setSnapshot] = useState<SimSnapshot | null>(cachedSnapshot);
  const [loading, setLoading] = useState<boolean>(!cachedSnapshot);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    const onUpdate = () => {
      if (mounted) setSnapshot(cachedSnapshot);
    };
    listeners.add(onUpdate);
    if (!cachedSnapshot) {
      refreshSimSnapshot()
        .then(snap => {
          if (mounted) {
            setSnapshot(snap);
            setError('');
            setLoading(false);
          }
        })
        .catch(err => {
          if (mounted) {
            setError(err instanceof Error ? err.message : 'Gagal memuat simulasi.');
            setLoading(false);
          }
        });
    } else {
      setLoading(false);
    }
    return () => {
      mounted = false;
      listeners.delete(onUpdate);
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await refreshSimSnapshot();
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ulang.');
    } finally {
      setLoading(false);
    }
  }, []);

  const act = useCallback(async <T,>(work: (engine: RestaurantSimEngine) => Promise<T>): Promise<T | null> => {
    setError('');
    try {
      return await runSimAction(work);
    } catch (err) {
      const msg = translateSimError(err);
      setError(msg);
      return null;
    }
  }, []);

  return { snapshot, loading, error, refresh, act };
}

export function translateSimError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.startsWith('FORBIDDEN_ROLE')) return 'Aksi ini tidak diizinkan untuk peran Anda.';
  switch (raw) {
    case 'SHIFT_NOT_OPEN':
      return 'Shift kasir belum dibuka. Buka shift terlebih dahulu di menu Kasir.';
    case 'SHIFT_ALREADY_OPEN':
      return 'Shift masih terbuka. Tutup shift aktif sebelum membuka shift baru.';
    case 'OPEN_ORDERS_EXIST':
      return 'Masih ada pesanan yang belum dibayar atau dibatalkan. Selesaikan terlebih dahulu sebelum menutup shift.';
    case 'HELD_CARTS_EXIST':
      return 'Masih ada keranjang tertahan. Panggil atau hapus sebelum menutup shift.';
    case 'CLOSE_REASON_REQUIRED':
      return 'Catatan penutupan shift minimal 3 karakter.';
    case 'CANCEL_REASON_REQUIRED':
      return 'Alasan pembatalan minimal 3 karakter.';
    case 'ORDER_ALREADY_PAID':
      return 'Pesanan ini sudah dibayar.';
    case 'ORDER_CANCELLED':
      return 'Pesanan ini sudah dibatalkan.';
    case 'INSUFFICIENT_CASH':
      return 'Uang diterima kurang dari total tagihan.';
    case 'TABLE_REQUIRED':
      return 'Pilih meja terlebih dahulu.';
    case 'INVALID_HOLD_LABEL':
      return 'Nama referensi keranjang tertahan minimal 2 karakter.';
    case 'KITCHEN_ITEMS_INCOMPLETE':
      return 'Tandai semua item pada tiket sebagai Siap terlebih dahulu sebelum menyelesaikan tiket.';
    case 'VARIANCE_REASON_REQUIRED':
      return 'Selisih kas tidak nol wajib disertai catatan alasan minimal 5 karakter.';
    case 'CUSTOMER_SESSION_MISMATCH':
      return 'Sesi pelanggan tidak cocok dengan pemilik pesanan ini.';
    case 'CLOSED_SHIFT_IMMUTABLE':
      return 'Shift yang sudah ditutup bersifat permanen dan tidak dapat diubah.';
    case 'PAYMENT_IMMUTABLE':
      return 'Catatan pembayaran bersifat permanen dan tidak dapat diubah.';
    case 'SELF_APPROVAL_FORBIDDEN':
      return 'Persetujuan tidak dapat diberikan oleh peran yang mengajukan.';
    case 'VOID_REQUIRES_APPROVAL':
      return 'Pesanan yang sudah masuk dapur/layanan memerlukan persetujuan Manajer untuk dibatalkan.';
    case 'CUSTOMER_SESSION_STALE':
      return 'Sesi tamu ini sudah berakhir. Muat ulang untuk melanjutkan dengan sesi aktif.';
    case 'IDEMPOTENCY_PAYLOAD_MISMATCH':
      return 'Perintah ulang tidak sama dengan perintah awal. Muat ulang lalu coba lagi.';
    case 'APPROVAL_STALE':
      return 'Pesanan telah berubah. Tolak permintaan ini dan buat permintaan baru.';
    case 'APPROVAL_ALREADY_PENDING':
      return 'Permintaan persetujuan untuk pesanan ini masih menunggu keputusan Manajer.';
    case 'APPROVAL_ALREADY_DECIDED':
      return 'Permintaan persetujuan ini sudah diputuskan.';
    case 'INVALID_APPROVAL_AMOUNT':
      return 'Nominal persetujuan tidak valid.';
    case 'ORDER_LOCKED':
      return 'Pesanan sudah lunas atau dibatalkan sehingga tidak dapat diubah lagi.';
    case 'INVALID_BILL_REQUEST':
      return 'Tagihan hanya dapat diminta untuk pesanan aktif yang sudah dikonfirmasi.';
    default:
      return raw || 'Operasi tidak dapat diproses.';
  }
}
