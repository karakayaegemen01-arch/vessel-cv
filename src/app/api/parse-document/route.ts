// Belge okuma (yapay zekâ). ANTHROPIC_API_KEY tanımlıysa Claude ile okur; yoksa 501 döner ve
// tarayıcı kendi cihaz-içi okuyucusuna (PDF metni + fotoğraf OCR + kurallar) geçer.
// ?kind=document (kişisel belgeler) | ticket (uçak bileti) | receipt (masraf fişi)
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { AI_TIMEOUT_MS, fileProblem, type ReadKind } from "@/lib/ai/limits";

export const runtime = "nodejs";
export const maxDuration = 60;

const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

// ---------- Kişisel belgeler ----------
const DocumentSchema = z.object({
  type: z.enum(["passport", "seamans_book", "stcw", "coc", "medical", "residence", "unknown"]),
  title: z.string().describe("Belgenin tam adı, örn. 'STCW A-VI/1 Basic Safety Training' veya 'Pasaport / Passport'"),
  documentNo: z.string().describe("Belge / sertifika / pasaport numarası; yoksa boş"),
  issuedAt: z.string().describe("Veriliş tarihi YYYY-MM-DD; yoksa boş"),
  expiresAt: z.string().describe("Geçerlilik bitiş tarihi YYYY-MM-DD; süresizse 'none'; okunamazsa boş"),
  issuingAuthority: z.string().describe("Belgeyi veren kurum; yoksa boş"),
  surname: z.string(),
  givenNames: z.string(),
  birthDate: z.string().describe("YYYY-MM-DD veya boş"),
  nationality: z.string().describe("3 harfli ülke kodu veya boş"),
  sex: z.string().describe("M, F veya boş"),
  nationalId: z.string().describe("T.C. kimlik no (11 hane) veya boş"),
  birthPlace: z.string(),
  fatherName: z.string(),
  registryPort: z.string().describe("Gemiadamı cüzdanı sicil limanı veya boş"),
  registryNo: z.string().describe("Gemiadamı cüzdanı sicil no veya boş"),
  uncertainFields: z.array(z.string()).describe("Emin olmadığın alanların adları (şemadaki adlarla)"),
});

const DOCUMENT_PROMPT = `Bu bir gemiadamına ait belge. Türüne göre şunlara dikkat et:
- passport: alt iki satırdaki MRZ'yi oku ve kontrol hanelerini doğrula; kişisel numara T.C. kimlik no'dur.
- seamans_book (Gemiadamı Cüzdanı / Seaman's Book): cüzdan no, sicil limanı ve sicil no.
- stcw: eğitim adını STCW kuralıyla yaz (örn. 'STCW A-VI/1 Basic Safety Training'); çoğu süresizdir ya da 5 yıllıktır.
- coc (Yeterlik Belgesi): yeterlik derecesini başlığa yaz (örn. 'Uzakyol Vardiya Zabiti').
- medical (Gemiadamı Sağlık Raporu): veren hastane ve geçerlilik tarihi.
- residence (Yerleşim Yeri / İkametgah): süresizse expiresAt 'none'.
Belgede olmayan bilgiyi uydurma, boş bırak. Tarihleri YYYY-MM-DD yaz. Okunması zor ya da tahmin ettiğin alanları uncertainFields listesine yaz.`;

function mapDocument(p: z.infer<typeof DocumentSchema>) {
  const identity = Object.fromEntries(
    Object.entries({
      nationalId: opt(p.nationalId),
      birthPlace: opt(p.birthPlace),
      fatherName: opt(p.fatherName),
      registryPort: opt(p.registryPort),
      registryNo: opt(p.registryNo),
    }).filter(([, v]) => v),
  );
  return {
    source: "ai",
    type: p.type === "unknown" ? undefined : p.type,
    title: opt(p.title),
    documentNo: opt(p.documentNo),
    issuedAt: opt(p.issuedAt),
    expiresAt: p.expiresAt === "none" ? null : opt(p.expiresAt),
    issuingAuthority: opt(p.issuingAuthority),
    person: { surname: opt(p.surname), givenNames: opt(p.givenNames), birthDate: opt(p.birthDate), nationality: opt(p.nationality), sex: opt(p.sex) },
    identity: Object.keys(identity).length ? identity : undefined,
    low: p.uncertainFields,
  };
}

// ---------- Uçak bileti ----------
const TicketSchema = z.object({
  passenger: z.string().describe("Yolcu adı soyadı, biletteki gibi"),
  pnr: z.string().describe("Rezervasyon kodu (PNR), 5-8 karakter"),
  airline: z.string().describe("Havayolu adı, örn. 'Turkish Airlines'"),
  flightNo: z.string().describe("İlk uçuşun numarası, örn. 'TK1979'"),
  fromAirport: z.string().describe("Kalkış havalimanı IATA kodu (3 harf)"),
  toAirport: z.string().describe("Son varış havalimanı IATA kodu (3 harf); aktarmalıysa son nokta"),
  departure: z.string().describe("İlk uçuşun kalkışı, yerel saat, YYYY-MM-DDTHH:mm"),
  arrival: z.string().describe("Son varış, yerel saat, YYYY-MM-DDTHH:mm"),
  price: z.number().describe("Toplam bilet ücreti; yoksa 0"),
  currency: z.enum(["EUR", "USD", "TRY", "other"]),
  uncertainFields: z.array(z.string()),
});
const TICKET_PROMPT = `Bu bir uçak bileti / e-bilet / seyahat planı. Gemiadamının gemiye katılış ya da gemiden dönüş yolculuğu.
Aktarmalı ise ilk kalkış ve son varışı ver. Yıl yazmıyorsa düzenlenme tarihinden çıkar. Belgede olmayanı uydurma, boş bırak.
Emin olmadığın alanları uncertainFields listesine yaz.`;

function mapTicket(p: z.infer<typeof TicketSchema>) {
  return {
    source: "ai",
    passenger: opt(p.passenger),
    pnr: opt(p.pnr)?.toUpperCase(),
    airline: opt(p.airline),
    flightNo: opt(p.flightNo)?.replace(/\s/g, "").toUpperCase(),
    fromAirport: opt(p.fromAirport)?.toUpperCase(),
    toAirport: opt(p.toAirport)?.toUpperCase(),
    departure: opt(p.departure)?.slice(0, 16),
    arrival: opt(p.arrival)?.slice(0, 16),
    price: p.price > 0 ? p.price : undefined,
    currency: p.currency === "other" ? undefined : p.currency,
    low: p.uncertainFields,
  };
}

// ---------- Masraf fişi ----------
const ReceiptSchema = z.object({
  category: z
    .enum(["hotel", "transfer", "visa", "meal", "baggage", "other"])
    .describe("hotel: otel, transfer: taksi/transfer/tren/otobüs, visa: vize, meal: yemek, baggage: fazla bagaj"),
  date: z.string().describe("Fiş tarihi YYYY-MM-DD"),
  amount: z.number().describe("Ödenen genel toplam (KDV dahil)"),
  currency: z.enum(["EUR", "USD", "TRY", "other"]),
  vendor: z.string().describe("İşletme adı, kısa"),
  uncertainFields: z.array(z.string()),
});
const RECEIPT_PROMPT = `Bu bir gemiadamının yol masrafı fişi / faturası. Genel toplamı (KDV dahil, ödenen tutar) ve para birimini oku.
Ara toplam ya da KDV tutarını değil, ödenen toplamı yaz. Belgede olmayanı uydurma. Emin olmadığın alanları uncertainFields listesine yaz.`;

function mapReceipt(p: z.infer<typeof ReceiptSchema>) {
  return {
    source: "ai",
    category: p.category,
    date: opt(p.date),
    amount: p.amount > 0 ? p.amount : undefined,
    currency: p.currency === "other" ? undefined : p.currency,
    vendor: opt(p.vendor),
    low: p.uncertainFields,
  };
}

async function read<S extends z.ZodType>(client: Anthropic, schema: S, prompt: string, file: { data: string; isPdf: boolean; type: string }) {
  const response = await client.beta.messages.parse(
    {
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      messages: [
        {
          role: "user",
          content: [
            file.isPdf
              ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: file.data } }
              : {
                  type: "image",
                  source: { type: "base64", media_type: file.type as "image/jpeg" | "image/png" | "image/gif" | "image/webp", data: file.data },
                },
            { type: "text", text: prompt },
          ],
        },
      ],
    },
    { timeout: AI_TIMEOUT_MS },
  );
  if (response.stop_reason === "refusal") return null;
  return response.parsed_output as z.infer<S> | null;
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "not_configured" }, { status: 501 });
  const kind = (new URL(req.url).searchParams.get("kind") ?? "document") as ReadKind;
  if (!["document", "ticket", "receipt"].includes(kind)) return Response.json({ error: "bad_kind" }, { status: 400 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "no_file" }, { status: 400 });
  const problem = fileProblem(file);
  if (problem) return Response.json({ error: problem }, { status: problem === "too_large" ? 413 : 415 });

  const input = {
    data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    isPdf: file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
    type: file.type,
  };
  const client = new Anthropic();
  try {
    if (kind === "ticket") {
      const p = await read(client, TicketSchema, TICKET_PROMPT, input);
      return p ? Response.json(mapTicket(p)) : Response.json({ error: "unreadable" }, { status: 422 });
    }
    if (kind === "receipt") {
      const p = await read(client, ReceiptSchema, RECEIPT_PROMPT, input);
      return p ? Response.json(mapReceipt(p)) : Response.json({ error: "unreadable" }, { status: 422 });
    }
    const p = await read(client, DocumentSchema, DOCUMENT_PROMPT, input);
    return p ? Response.json(mapDocument(p)) : Response.json({ error: "unreadable" }, { status: 422 });
  } catch (e) {
    // Şemaya uymayan yanıt, zaman aşımı veya ağ hatası: tarayıcı cihazda okumaya geçer
    console.error("parse-document", e);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
}
