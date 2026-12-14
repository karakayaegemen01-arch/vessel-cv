"use client";

// Basit veri yükleme kancası. Faz 2'de TanStack Query ile değiştirilecek; bileşenler aynı kalır.
import { useEffect, useState, type DependencyList } from "react";
import type { Repositories } from "@/data/contracts/repositories";
import { getRepositories } from "@/data/provider";

export function useRepoQuery<T>(fetcher: (repos: Repositories) => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    setData(null);
    fetcher(getRepositories())
      .then((result) => active && setData(result))
      .catch((err: Error) => active && setError(err));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading: data === null && error === null };
}
