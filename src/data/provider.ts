// Tek geçiş noktası: Faz 6'da burada "supabase" dalı eklenecek.
import { env } from "@/core/config/env";
import type { Repositories } from "@/data/contracts/repositories";
import { createMockRepositories } from "@/data/mock/mock-repositories";

let instance: Repositories | null = null;

export function getRepositories(): Repositories {
  if (instance) return instance;
  switch (env.dataProvider) {
    case "mock":
    default:
      instance = createMockRepositories();
  }
  return instance;
}
