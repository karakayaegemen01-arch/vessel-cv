import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { FlightTicket, TravelExpense } from "@/domain/types";

export async function addTicket(input: Omit<FlightTicket, "id">) {
  const repos = getRepositories();
  const ticket = await repos.travel.createTicket(input);
  const users = await repos.users.list();
  const u = users.find((x) => x.crewMemberId === input.crewId);
  if (u) {
    const when = new Date(input.departureAt).toLocaleString("tr-TR", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
    const whenEn = new Date(input.departureAt).toLocaleString("en-GB", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
    await repos.notifications.create({
      userId: u.id,
      type: "flight",
      title: { tr: "Uçak biletiniz hazır", en: "Your flight ticket is ready" },
      body: {
        tr: `${input.airline} ${input.flightNo} · ${input.fromAirport} → ${input.toAirport} · ${when} · PNR ${input.pnr}`,
        en: `${input.airline} ${input.flightNo} · ${input.fromAirport} → ${input.toAirport} · ${whenEn} · PNR ${input.pnr}`,
      },
      link: "/portal/home",
    });
  }
  notifyDataChanged();
  return ticket;
}

export async function removeTicket(id: string) {
  await getRepositories().travel.removeTicket(id);
  notifyDataChanged();
}

export async function addExpense(input: Omit<TravelExpense, "id" | "createdAt">) {
  await getRepositories().travel.createExpense(input);
  notifyDataChanged();
}

export async function removeExpense(id: string) {
  await getRepositories().travel.removeExpense(id);
  notifyDataChanged();
}
