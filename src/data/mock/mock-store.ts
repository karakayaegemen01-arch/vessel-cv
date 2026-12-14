// Mock veritabanı: seed verisini tarayıcıda localStorage'a yazar,
// böylece sayfa yenilense de veri korunur. (Offline senkron katmanı Faz 5'te
// IndexedDB'ye taşınacak; repository arayüzleri değişmeyecek.)
import { buildSeed, type SeedData } from "@/data/seed";

const STORAGE_KEY = "vessel-cv:db:v10";

let memory: SeedData | null = null;

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getDb(): SeedData {
  if (memory) return memory;
  if (canUseStorage()) {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        memory = JSON.parse(raw) as SeedData;
        return memory;
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
  }
  memory = buildSeed();
  persist();
  return memory;
}

export function persist() {
  if (memory && canUseStorage()) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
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
