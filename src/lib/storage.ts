// Güvenli tarayıcı depolaması: bazı tarayıcılar (gizli mod, StackBlitz önizleme penceresi,
// üçüncü taraf çerez engeli) localStorage'a erişimi engeller veya kota dolabilir.
// Bu durumda uygulama takılmasın diye bellekte saklamaya düşeriz.
const memory = new Map<string, string>();

function ls(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const s = window.localStorage;
    const probe = "__vcv_probe__";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function storageGet(key: string): string | null {
  try {
    return ls()?.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

export function storageSet(key: string, value: string) {
  memory.set(key, value);
  try {
    ls()?.setItem(key, value);
  } catch {
    /* kota dolu veya erişim yok: bellekteki kopya kullanılır */
  }
}

export function storageRemove(key: string) {
  memory.delete(key);
  try {
    ls()?.removeItem(key);
  } catch {
    /* yok say */
  }
}
