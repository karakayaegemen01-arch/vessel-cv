"use client";

// Demo oturumu: Faz 1-5 boyunca gerçek giriş yerine seçilen role ait seed kullanıcısı kullanılır.
// Faz 6'da bu sağlayıcı Supabase Auth oturumundan beslenecek; useSession() arayüzü değişmeyecek.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getRepositories } from "@/data/provider";
import type { Role, User } from "@/domain/types";

const STORAGE_KEY = "vessel-cv:demo-role";
const ROLES: Role[] = ["admin", "crewing", "master", "crew"];

interface SessionValue {
  ready: boolean;
  role: Role;
  user: User | null;
  setRole: (role: Role) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("admin");
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as Role | null;
    if (saved && ROLES.includes(saved)) setRoleState(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    getRepositories()
      .users.list()
      .then((users) => {
        if (active) setUser(users.find((u) => u.role === role) ?? null);
      });
    return () => {
      active = false;
    };
  }, [role, ready]);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    setUser(null);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo(() => ({ ready: ready && user !== null, role, user, setRole }), [ready, role, user, setRole]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}

export const DEMO_ROLES = ROLES;
