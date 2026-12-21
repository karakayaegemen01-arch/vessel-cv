"use client";

// Çevrimdışı çalışma (PWA): service worker kaydı, bağlantı durumu, "son senkron" damgası,
// çevrimdışı yazılan mesaj/taleplerin bağlantı gelince gönderilmesi ve "uygulamayı yükle".
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DATA_CHANGED_EVENT, notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import { storageGet, storageSet } from "@/lib/storage";
import { OFFICE_NAV, PORTAL_NAV } from "@/components/layout/nav-config";

const SYNC_KEY = "vessel-cv:last-sync";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaState {
  online: boolean;
  lastSync: string | null;
  pending: number;
  /** Son bağlantıda gönderilen bekleyen kayıt sayısı (kısa süre gösterilir) */
  justSent: number;
  canInstall: boolean;
  install: () => Promise<void>;
  /** Service worker etkin mi (StackBlitz önizlemesinde ve geliştirme modunda kapalı) */
  swActive: boolean;
}

const Ctx = createContext<PwaState>({
  online: true,
  lastSync: null,
  pending: 0,
  justSent: 0,
  canInstall: false,
  install: async () => undefined,
  swActive: false,
});

export const usePwa = () => useContext(Ctx);

/** StackBlitz / WebContainers önizlemesi kendi service worker'ını kullanır: orada kayıt yapılmaz */
function swAllowed() {
  if (process.env.NODE_ENV !== "production") return false;
  if (!("serviceWorker" in navigator)) return false;
  const h = location.hostname;
  return !/webcontainer|stackblitz|csb\.app|local-credentialless/.test(h);
}

const WARM = ["/login", ...OFFICE_NAV.map((i) => `/office/${i.key}`), ...PORTAL_NAV.map((i) => `/portal/${i.key}`)];

export function PwaProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [justSent, setJustSent] = useState(0);
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [swActive, setSwActive] = useState(false);

  const stamp = useCallback(() => {
    const now = new Date().toISOString();
    storageSet(SYNC_KEY, now);
    setLastSync(now);
  }, []);

  const refreshPending = useCallback(async () => setPending(await getRepositories().outbox.pendingCount()), []);

  const flush = useCallback(async () => {
    const n = await getRepositories().outbox.flush();
    if (n) {
      setJustSent(n);
      setTimeout(() => setJustSent(0), 6000);
      notifyDataChanged();
    }
    setPending(0);
  }, []);

  useEffect(() => {
    const isOnline = navigator.onLine;
    setOnline(isOnline);
    setLastSync(storageGet(SYNC_KEY));
    if (isOnline) {
      stamp();
      void flush();
    } else void refreshPending();

    const goOnline = () => {
      setOnline(true);
      stamp();
      void flush();
    };
    const goOffline = () => setOnline(false);
    const onData = () => (navigator.onLine ? stamp() : void refreshPending());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    window.addEventListener(DATA_CHANGED_EVENT, onData);
    window.addEventListener("beforeinstallprompt", onPrompt);

    if (swAllowed()) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(async (reg) => {
          await navigator.serviceWorker.ready;
          setSwActive(true);
          (reg.active ?? navigator.serviceWorker.controller)?.postMessage({ type: "warm", urls: WARM });
        })
        .catch(() => setSwActive(false));
    }
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener(DATA_CHANGED_EVENT, onData);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, [flush, refreshPending, stamp]);

  const install = useCallback(async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  }, [promptEvent]);

  return <Ctx.Provider value={{ online, lastSync, pending, justSent, canInstall: !!promptEvent, install, swActive }}>{children}</Ctx.Provider>;
}
