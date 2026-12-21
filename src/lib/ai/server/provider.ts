// Hangi yapay zekâ kullanılacak: AI_PROVIDER=gemini|claude. Boşsa anahtarı olan seçilir (önce Gemini).
import { claudeProvider } from "./claude";
import { geminiProvider } from "./gemini";
import type { AiProvider } from "./types";

export function getAiProvider(): AiProvider | null {
  const wanted = process.env.AI_PROVIDER?.toLowerCase();
  const hasGemini = !!process.env.GEMINI_API_KEY;
  const hasClaude = !!process.env.ANTHROPIC_API_KEY;
  if (wanted === "claude") return hasClaude ? claudeProvider() : null;
  if (wanted === "gemini") return hasGemini ? geminiProvider() : null;
  if (hasGemini) return geminiProvider();
  if (hasClaude) return claudeProvider();
  return null;
}
