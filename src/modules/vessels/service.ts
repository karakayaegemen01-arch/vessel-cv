// Filo gemileri: gemi ekleme, düzenleme, filodan çıkarma ve kadro (crew list) tanımı.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { Vessel } from "@/domain/types";

export type VesselInput = Omit<Vessel, "id" | "archived">;
export type ManningRow = { rankId: string; requiredCount: number };

export async function saveVessel(id: string | null, input: VesselInput, manning: ManningRow[]) {
  const repos = getRepositories();
  const vessel = id ? await repos.vessels.update(id, input) : await repos.vessels.create(input);
  await repos.vessels.setSafeManning(vessel.id, manning);
  notifyDataChanged();
  return vessel;
}

export type RemoveResult = "removed" | "archived" | "has_active_crew";

/**
 * Gemide ya da katılması planlanan personel varsa çıkarılamaz.
 * Geçmiş kaydı (görev / kontrat) olan gemi silinmez, "filodan çıkarıldı" olarak arşivlenir; hiç kaydı yoksa tamamen silinir.
 */
export async function removeVessel(id: string): Promise<RemoveResult> {
  const repos = getRepositories();
  const [assignments, contracts] = await Promise.all([repos.assignments.list({ vesselId: id }), repos.contracts.list({ vesselId: id })]);
  if (assignments.some((a) => a.status === "onboard" || a.status === "planned")) return "has_active_crew";
  if (assignments.length > 0 || contracts.length > 0) {
    await repos.vessels.update(id, { archived: true });
    notifyDataChanged();
    return "archived";
  }
  await repos.vessels.remove(id);
  notifyDataChanged();
  return "removed";
}

export async function restoreVessel(id: string) {
  await getRepositories().vessels.update(id, { archived: false });
  notifyDataChanged();
}

/** Seçilen fotoğrafı tarayıcıda küçültüp (en fazla 1000 px) JPEG olarak döndürür */
export function resizeImage(file: File, max = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("image"));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function defaultImageFor(type: Vessel["type"]) {
  return type.includes("tanker") || type === "lpg_carrier" ? "/vessels/chemical-tanker.svg" : "/vessels/bulk-carrier.svg";
}
