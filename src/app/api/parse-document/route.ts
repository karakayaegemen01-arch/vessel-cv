// Belge okuma (yapay zekâ). ANTHROPIC_API_KEY tanımlıysa Claude ile okur; yoksa 501 döner ve
// tarayıcı kendi cihaz-içi okuyucusuna (PDF metni + OCR) geçer.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;

const Schema = z.object({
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
  uncertainFields: z.array(z.string()).describe("Emin olmadığın alanların adları"),
});

const PROMPT = `Bu bir gemiadamına ait belge (pasaport, gemiadamı cüzdanı, STCW sertifikası, yeterlik belgesi, sağlık raporu veya yerleşim yeri belgesi).
Belgedeki bilgileri oku ve şemaya göre doldur. Belgede olmayan bilgiyi uydurma, boş bırak. Tarihleri YYYY-MM-DD yaz.
Pasaportta alt iki satırdaki MRZ'yi de kontrol et. Okunması zor veya tahmin ettiğin alanları uncertainFields listesine yaz.`;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "not_configured" }, { status: 501 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "no_file" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "too_large" }, { status: 413 });

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const isPdf = file.type === "application/pdf";
  const imageType = IMAGE_TYPES.find((t) => t === file.type);
  if (!isPdf && !imageType) return Response.json({ error: "unsupported" }, { status: 415 });

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Schema) },
      messages: [
        {
          role: "user",
          content: [
            isPdf
              ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
              : { type: "image", source: { type: "base64", media_type: imageType!, data } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) return Response.json({ error: "unreadable" }, { status: 422 });
    const p = response.parsed_output;
    const opt = (v: string) => (v && v.trim() ? v.trim() : undefined);
    const identity = Object.fromEntries(
      Object.entries({
        nationalId: opt(p.nationalId),
        birthPlace: opt(p.birthPlace),
        fatherName: opt(p.fatherName),
        registryPort: opt(p.registryPort),
        registryNo: opt(p.registryNo),
      }).filter(([, v]) => v),
    );
    return Response.json({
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
    });
  } catch (e) {
    console.error("parse-document", e);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
}
