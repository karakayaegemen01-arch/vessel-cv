"use client";
// Bilet okuma: önce yapay zekâ (anahtar varsa; fotoğraf ve her havayolu biçimi), yoksa cihazda PDF metni / fotoğraf OCR + kurallar.
import { aiRead, fileText, type ReadStage } from "@/lib/ai/readFile";
import { parseTicketText, type ParsedTicket } from "./ticketParser";

type CrewName = { id: string; first: string; last: string };
export type ReadTicketResult = ParsedTicket & { crewId?: string; source: "ai" | "text" };

const ascii = (s: string) =>
  s.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/Ş/g, "S").replace(/Ğ/g, "G").replace(/Ü/g, "U").replace(/Ö/g, "O").replace(/Ç/g, "C");

/** Bilet üzerindeki yolcu adından personeli bulur ("KAYA/EMRE MR" biçimi de dahil) */
export function matchPassenger(passenger: string | undefined, crew: CrewName[]) {
  if (!passenger) return undefined;
  const p = ascii(passenger);
  return crew.find((c) => p.includes(ascii(c.last)) && p.includes(ascii(c.first)));
}

export async function readTicket(file: File, crew: CrewName[], onStage?: (s: ReadStage, progress?: number) => void): Promise<ReadTicketResult | null> {
  onStage?.("ai");
  const ai = await aiRead<Omit<ParsedTicket, "found">>("ticket", file);
  if (ai) {
    const hit = matchPassenger(ai.passenger, crew);
    const r: ReadTicketResult = { ...ai, crewId: hit?.id, source: "ai", found: 0 };
    r.found = [r.pnr, r.flightNo, r.fromAirport, r.toAirport, r.departure, r.arrival, r.price, r.passenger].filter(Boolean).length;
    return r;
  }
  const text = await fileText(file, onStage);
  if (!text.trim()) return null;
  return { ...parseTicketText(text, crew), source: "text" };
}
