export type DataProvider = "mock" | "supabase";

export const env = {
  dataProvider: (process.env.NEXT_PUBLIC_DATA_PROVIDER ?? "mock") as DataProvider,
};
