// Mock veritabanı: seed verisini tarayıcıda localStorage'a yazar,
// böylece sayfa yenilense de veri korunur ve internet yokken de çalışır. (Faz 6'da Supabase'e
// taşınacak; repository arayüzleri değişmeyecek.)
import { buildSeed, type SeedData } from "@/data/seed";
import { storageGet, storageRemove, storageSet } from "@/lib/storage";

const STORAGE_KEY = "vessel-cv:db:v19";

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

/** Gerçek bir API'yi taklit etmek için kısa gecikme */
export function delay<T>(value: T, ms = 120): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
}
