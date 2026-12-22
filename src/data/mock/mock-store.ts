// Mock veritabanı: seed verisini tarayıcıda localStorage'a yazar,
// böylece sayfa yenilense de veri korunur ve internet yokken de çalışır. (Faz 6'da Supabase'e
// taşınacak; repository arayüzleri değişmeyecek.)
import { buildSeed, type SeedData } from "@/data/seed";
import { storageGet, storageRemove, storageSet } from "@/lib/storage";

const STORAGE_KEY = "vessel-cv:db:v20";

let memory: SeedData | null = null;

function canUseStorage() {
  return typeof window !== "undefined";
}

export function getDb(): SeedData {
  if (memory) return memory;
  if (canUseStorage()) {
    const raw = storageGet(STORAGE_KEY);
    if (raw) {
      try {
        memory = JSON.parse(raw) as SeedData;
        return memory;
      } catch {
        storageRemove(STORAGE_KEY);
      }
    }
  }
  memory = buildSeed();
  persist();
  return memory;
}

export function persist() {
  if (memory && canUseStorage()) {
    storageSet(STORAGE_KEY, JSON.stringify(memory));
  }
}

export function resetDb() {
  memory = buildSeed();
  persist();
}

/** Gerçek bir API gibi kopya döndürür. Bekleme yok: demo hızlı çalışsın (ms > 0 verilirse bekler). */
export function delay<T>(value: T, ms = 0): Promise<T> {
  if (ms <= 0) return Promise.resolve(structuredClone(value));
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
}
