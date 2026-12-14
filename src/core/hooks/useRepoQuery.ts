"use client";

// Basit veri yükleme kancası. Veri değişince (notifyDataChanged) kendiliğinden yeniden yükler.
// Faz 2'de TanStack Query ile değiştirilebilir; bileşenler aynı kalır.
import { useEffect, useState, type DependencyList } from "react";
import { DATA_CHANGED_EVENT } from "@/core/events";
import type { Repositories } from "@/data/contracts/repositories";
import { getRepositories } from "@/data/provider";

export function useRepoQuery<T>(fetcher: (repos: Repositories) => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(DATA_CHANGED_EVENT, bump);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    let active = true;
    fetcher(getRepositories())
      .then((result) => active && setData(result))
      .catch((err: Error) => active && setError(err));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  return { data, error, loading: data === null && error === null };
}
