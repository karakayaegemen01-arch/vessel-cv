// Veri değiştiğinde açık ekranların kendini yenilemesi için basit tarayıcı olayı.
// Faz 6'da Supabase Realtime aboneliği aynı olayı tetikleyecek.
export const DATA_CHANGED_EVENT = "vessel-cv:data-changed";

export function notifyDataChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}
