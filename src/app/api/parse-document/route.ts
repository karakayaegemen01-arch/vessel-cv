// Belge okuma (yapay zekâ). Varsayılan sağlayıcı Gemini (GEMINI_API_KEY); istenirse Claude (AI_PROVIDER=claude).
// Anahtar yoksa 501 döner ve tarayıcı kendi cihaz-içi okuyucusuna (PDF metni + fotoğraf OCR + kurallar) geçer.
// ?kind=document (kişisel belgeler) | ticket (uçak bileti) | receipt (masraf fişi)
import { fileProblem, type ReadKind } from "@/lib/ai/limits";
import { getAiProvider } from "@/lib/ai/server/provider";
import {
  DOCUMENT_PROMPT,
  DocumentSchema,
  mapDocument,
  mapReceipt,
  mapTicket,
  RECEIPT_PROMPT,
  ReceiptSchema,
  TICKET_PROMPT,
  TicketSchema,
} from "@/lib/ai/server/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const provider = getAiProvider();
  if (!provider) return Response.json({ error: "not_configured" }, { status: 501 });
  const kind = (new URL(req.url).searchParams.get("kind") ?? "document") as ReadKind;
  if (!["document", "ticket", "receipt"].includes(kind)) return Response.json({ error: "bad_kind" }, { status: 400 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "no_file" }, { status: 400 });
  const problem = fileProblem(file);
  if (problem) return Response.json({ error: problem }, { status: problem === "too_large" ? 413 : 415 });

  const input = {
    data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    mimeType: file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
  };
  try {
    let out: object | null = null;
    if (kind === "ticket") {
      const p = await provider.read(TicketSchema, TICKET_PROMPT, input);
      out = p && mapTicket(p);
    } else if (kind === "receipt") {
      const p = await provider.read(ReceiptSchema, RECEIPT_PROMPT, input);
      out = p && mapReceipt(p);
    } else {
      const p = await provider.read(DocumentSchema, DOCUMENT_PROMPT, input);
      out = p && mapDocument(p);
    }
    return out ? Response.json({ ...out, provider: provider.name }) : Response.json({ error: "unreadable" }, { status: 422 });
  } catch (e) {
    // Şemaya uymayan yanıt, zaman aşımı veya ağ hatası: tarayıcı cihazda okumaya geçer
    console.error(`parse-document (${provider.name})`, e);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
}
