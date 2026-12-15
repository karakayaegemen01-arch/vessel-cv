"use client";

// Demo oturumu. Telefon + şifre ile giriş (mock) veya Demo Rol Değiştirici ile hızlı geçiş.
// Faz 6'da bu sağlayıcı Supabase Auth oturumundan beslenecek; useSession() arayüzü değişmeyecek.
import { storageGet, storageRemove, storageSet } from "@/lib/storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DATA_CHANGED_EVENT, notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { Role, User } from "@/domain/types";
import { hashPassword, normalizePhone } from "@/lib/sha256";

const USER_KEY = "vessel-cv:session-user";
const ROLE_KEY = "vessel-cv:demo-role";
const ROLES: Role[] = ["admin", "crewing", "vessel", "crew"];
/** Rol değiştiricide her rol için kullanılan demo hesabı */
const DEFAULT_USER: Record<Role, string> = { admin: "u-admin", crewing: "u-crewing", vessel: "u-v-anadolu", crew: "u-crew" };

export type LoginResult = { ok: true; user: User } | { ok: false; error: "not_found" | "wrong_password" | "inactive" };

interface SessionValue {
  ready: boolean;
  role: Role;
  user: User | null;
  setRole: (role: Role) => void;
  login: (phone: string, password: string) => Promise<LoginResult>;
  changePassword: (current: string, next: string) => Promise<boolean>;
  logout: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [booted, setBooted] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const savedUser = storageGet(USER_KEY);
    const savedRole = storageGet(ROLE_KEY) as Role | null;
    setUserId(savedUser ?? DEFAULT_USER[savedRole && ROLES.includes(savedRole) ? savedRole : "admin"]);
    setBooted(true);
    const onChange = () => setVersion((v) => v + 1);
    window.addEventListener(DATA_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!booted || !userId) return;
    let active = true;
    getRepositories()
      .users.getById(userId)
      .then((u) => {
        if (!active) return;
        if (u) setUser(u);
        else {
          // Demo verisi sıfırlandıysa ve hesap artık yoksa yöneticiye dön
          storageRemove(USER_KEY);
          setUserId(DEFAULT_USER.admin);
        }
      })
      .catch(() => {
        // Demo verisi okunamadıysa sıfırdan kur ve yöneticiyle devam et
        storageRemove(USER_KEY);
        getRepositories()
          .resetDemoData()
          .then(() => active && setVersion((v) => v + 1));
      });
    return () => {
      active = false;
    };
  }, [booted, userId, version]);

  const selectUser = useCallback(
    (id: string) => {
      storageSet(USER_KEY, id);
      if (id === userId) {
        setVersion((v) => v + 1); // aynı hesap: yalnızca tazele
        return;
      }
      setUser(null);
      setUserId(id);
    },
    [userId],
  );

  const setRole = useCallback(
    (next: Role) => {
      storageSet(ROLE_KEY, next);
      selectUser(DEFAULT_USER[next]);
    },
    [selectUser],
  );

  const login = useCallback(
    async (phone: string, password: string): Promise<LoginResult> => {
      const repos = getRepositories();
      const users = await repos.users.list();
      const target = normalizePhone(phone);
      const found = users.find((u) => normalizePhone(u.phone) === target);
      if (!found) return { ok: false, error: "not_found" };
      if (found.active === false) return { ok: false, error: "inactive" };
      if (found.passwordHash !== hashPassword(found.id, password)) return { ok: false, error: "wrong_password" };
      const updated = await repos.users.update(found.id, { lastLoginAt: new Date().toISOString() });
      storageSet(ROLE_KEY, found.role);
      selectUser(found.id);
      return { ok: true, user: updated };
    },
    [selectUser],
  );

  const changePassword = useCallback(
    async (current: string, next: string) => {
      if (!user) return false;
      if (user.passwordHash !== hashPassword(user.id, current)) return false;
      const updated = await getRepositories().users.update(user.id, {
        passwordHash: hashPassword(user.id, next),
        mustChangePassword: false,
      });
      setUser(updated);
      notifyDataChanged();
      return true;
    },
    [user],
  );

  const logout = useCallback(() => {
    storageRemove(USER_KEY);
    window.location.href = "/login";
  }, []);

  const role: Role = user?.role ?? "admin";
  const value = useMemo(
    () => ({ ready: booted && user !== null && user.id === userId, role, user, setRole, login, changePassword, logout }),
    [booted, user, userId, role, setRole, login, changePassword, logout],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}

export const DEMO_ROLES = ROLES;

/** Ofisin verdiği geçici şifreyle girilmişse şifre değiştirme ekranına zorlar */
export function useForcePasswordChange() {
  const { ready, user } = useSession();
  useEffect(() => {
    if (ready && user?.mustChangePassword && !window.location.pathname.startsWith("/change-password")) {
      window.location.replace("/change-password");
    }
  }, [ready, user]);
}
