"use client";

import {
  Armchair,
  Building2,
  CalendarDays,
  CalendarRange,
  FileSignature,
  Globe2,
  GraduationCap,
  Landmark,
  ListTodo,
  Map as MapIcon,
  MessagesSquare,
  PackageCheck,
  Sparkles,
  SquareKanban,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Area } from "@/lib/portal/home-feed";

/** Pages that can stand on the first page as a shortcut, with the address under /staff. */
export const HOME_PAGES: Array<{ path: string; icon: LucideIcon; fa: string; en: string; finance?: true }> = [
  { path: "/map", icon: MapIcon, fa: "نقشه سالن", en: "Hall map" },
  { path: "/handover", icon: PackageCheck, fa: "تحویل تجهیزات", en: "Handover" },
  { path: "/equipment", icon: Armchair, fa: "تجهیزات و انبار", en: "Equipment" },
  { path: "/problems", icon: TriangleAlert, fa: "مشکلات", en: "Problems" },
  { path: "/crm", icon: Building2, fa: "شرکت ها", en: "Companies" },
  { path: "/crm/pipeline", icon: SquareKanban, fa: "فروش", en: "Sales" },
  { path: "/contracts", icon: FileSignature, fa: "قراردادها", en: "Contracts" },
  { path: "/website", icon: Globe2, fa: "وب سایت", en: "Website" },
  { path: "/accounting", icon: Landmark, fa: "حسابداری", en: "Accounting", finance: true },
  { path: "/tasks", icon: ListTodo, fa: "کارها", en: "Tasks" },
  { path: "/chat", icon: MessagesSquare, fa: "گفتگو", en: "Chat" },
  { path: "/upcoming", icon: CalendarDays, fa: "کارهای پیش رو", en: "Upcoming" },
  { path: "/assistant", icon: Sparkles, fa: "دستیار هوشمند", en: "AI assistant" },
  { path: "/exhibitions", icon: CalendarRange, fa: "همه نمایشگاه ها", en: "All exhibitions" },
  { path: "/team", icon: Users, fa: "تیم", en: "Team" },
  { path: "/learn", icon: GraduationCap, fa: "آموزش و نشان ها", en: "Learning" },
];

export const homePagesFor = (can: { finance: boolean }) => HOME_PAGES.filter((p) => !p.finance || can.finance);

export const AREA_ICON: Record<Area, LucideIcon> = {
  equipment: Armchair,
  build: PackageCheck,
  sales: SquareKanban,
  finance: Landmark,
  website: Globe2,
  team: Users,
};
