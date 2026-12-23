import {
  Anchor,
  Bell,
  BookOpenCheck,
  Briefcase,
  ClipboardCheck,
  Coins,
  EyeOff,
  FileDown,
  FileSignature,
  FileText,
  FolderOpen,
  Home,
  Inbox,
  LayoutDashboard,
  type LucideIcon,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  Plane,
  Settings,
  Ship,
  ShipWheel,
  Star,
  User,
  Users,
  Wallet,
  Send,
  Receipt,
} from "lucide-react";
import type { Permission } from "@/core/rbac/permissions";

export interface NavItem {
  key: string; // URL bölümü ve çeviri anahtarı (nav.<key>)
  icon: LucideIcon;
  permission: Permission;
  phase: number; // modülün geliştirileceği faz (Faz 1'de çalışanlar: 1)
  group: "operations" | "finance" | "communication" | "system";
}

export const OFFICE_NAV: NavItem[] = [
  { key: "dashboard", icon: LayoutDashboard, permission: "dashboard.view", phase: 1, group: "operations" },
  { key: "crew", icon: Users, permission: "crew.view", phase: 1, group: "operations" },
  { key: "fleet", icon: Ship, permission: "fleet.view", phase: 1, group: "operations" },
  { key: "vessels", icon: ShipWheel, permission: "vessels.manage", phase: 3, group: "operations" },
  { key: "contracts", icon: FileSignature, permission: "contracts.view", phase: 2, group: "operations" },
  { key: "expenses", icon: Receipt, permission: "expenses.submit", phase: 2, group: "operations" },
  { key: "travel", icon: Plane, permission: "travel.manage", phase: 2, group: "operations" },
  { key: "ism", icon: FolderOpen, permission: "ism.manage", phase: 6, group: "operations" },
  { key: "approvals", icon: ClipboardCheck, permission: "documents.approve", phase: 3, group: "operations" },
  { key: "payroll", icon: Wallet, permission: "payroll.manage", phase: 5, group: "finance" },
  { key: "onboardCash", icon: Coins, permission: "payroll.onboard", phase: 5, group: "finance" },
  { key: "appraisals", icon: Star, permission: "appraisals.write", phase: 5, group: "finance" },
  { key: "announcements", icon: Megaphone, permission: "announcements.manage", phase: 3, group: "communication" },
  { key: "qms", icon: BookOpenCheck, permission: "qms.view", phase: 3, group: "communication" },
  { key: "requests", icon: Send, permission: "requests.manage", phase: 3, group: "communication" },
  { key: "inbox", icon: Inbox, permission: "inbox.use", phase: 3, group: "communication" },
  { key: "complaints", icon: EyeOff, permission: "complaints.read", phase: 3, group: "communication" },
  { key: "reports", icon: FileDown, permission: "reports.export", phase: 5, group: "system" },
  { key: "users", icon: Settings, permission: "users.manage", phase: 2, group: "system" },
];

export const NAV_GROUP_LABELS: Record<NavItem["group"], string> = {
  operations: "nav.groupOperations",
  finance: "nav.groupFinance",
  communication: "nav.groupCommunication",
  system: "nav.groupSystem",
};

export interface PortalNavItem {
  key: string;
  icon: LucideIcon;
  phase: number;
  bottom: boolean; // mobil alt menüde görünür mü
}

export const PORTAL_NAV: PortalNavItem[] = [
  { key: "home", icon: Home, phase: 1, bottom: true },
  { key: "profile", icon: User, phase: 3, bottom: false },
  { key: "assignments", icon: Briefcase, phase: 3, bottom: true },
  { key: "wallet", icon: Wallet, phase: 5, bottom: true },
  { key: "appraisals", icon: Star, phase: 5, bottom: false },
  { key: "expenses", icon: Receipt, phase: 2, bottom: false },
  { key: "myContract", icon: FileSignature, phase: 2, bottom: false },
  { key: "documents", icon: FileText, phase: 3, bottom: true },
  { key: "notifications", icon: Bell, phase: 1, bottom: false },
  { key: "portalQms", icon: BookOpenCheck, phase: 3, bottom: false },
  { key: "portalRequests", icon: Send, phase: 3, bottom: false },
  { key: "messages", icon: MessageSquare, phase: 3, bottom: false },
  { key: "complaint", icon: EyeOff, phase: 3, bottom: false },
];

export const MORE_ICON = MoreHorizontal;
export const BRAND_ICON = Anchor;

/** Tamamlanan son faz: menüde bundan sonraki modüller "F3, F5…" etiketiyle gösterilir */
export const CURRENT_PHASE = 5;
