"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Activity,
  Armchair,
  Award,
  Bell,
  Bot,
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  CircleHelp,
  CloudOff,
  Dumbbell,
  FileSignature,
  Globe2,
  GraduationCap,
  KeyRound,
  Landmark,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Map as MapIcon,
  Menu,
  MessagesSquare,
  Moon,
  MoreHorizontal,
  PackageCheck,
  Play,
  RefreshCw,
  Search,
  Settings2,
  Smartphone,
  SmilePlus,
  Sparkles,
  SquareKanban,
  Sun,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { roleLabels } from "@/lib/platform/labels";
import { num, relativeTime } from "@/lib/portal/format";
import { t } from "@/lib/portal/i18n";
import { phoneTabs, type PhoneTab } from "@/lib/portal/phone-tabs";
import type { DemoStore } from "@/lib/portal/demo-store";
import { DeviceAlertsSwitch, useDeviceAlerts } from "./DeviceAlerts";
import { useExhibition } from "./ExhibitionProvider";
import { ExhibitionSwitcher } from "./ExhibitionSwitcher";
import { usePersistentState, usePortal, useCollection } from "./PortalProvider";
import { QuickAdd } from "./QuickAdd";
import { SearchPalette } from "./SearchPalette";
import { learned, nextLesson } from "@/lib/portal/learning";
import { LESSON } from "@/lib/portal/lessons";
import { usePageCount } from "./home/useHomePrefs";
import { useLearning } from "./learn/LearningProvider";
import { PracticeBar } from "./learn/PracticeBar";
import { TourOffer, TourProvider, useTour } from "./Tour";
import { AvatarChooser, StaffAvatar } from "./people";
import { useChatBadge } from "./chat/useChat";
import { useAccessRequestCount } from "./team/AccessRequests";
import { useNewInquiryCount } from "./website/useWebsite";
import { UpdateNotice } from "./UpdateNotice";
import { useAppBadge, useBarColour } from "./useAppFeel";
import { Button, Empty, IconButton, MenuItem, Popover } from "./ui";
import { useToday } from "./useToday";

type NavItem = { href: string; label: string; icon: ReactNode; match: (path: string) => boolean; badge?: number; tone?: "danger" | "brand" };
type NavGroup = { key: "ops" | "sales" | "money" | "team"; label: string; items: NavItem[] };

/** Each menu section has its own colour, so a page is easy to place at a glance. */
const GROUP_HUE: Record<NavGroup["key"], string> = { ops: "var(--p-nav-ops)", sales: "var(--p-nav-sales)", money: "var(--p-nav-money)", team: "var(--p-nav-team)" };
const RECENT_KEY = "aratta.portal.recent";
const FOLDED_KEY = "aratta.portal.nav.folded";

/** Short names for the phone bar: six fit side by side without being cut. */
const PHONE_TABS: Record<PhoneTab, { path: string; fa: string; en: string }> = {
  home: { path: "", fa: "خانه", en: "Home" },
  map: { path: "/map", fa: "نقشه", en: "Map" },
  handover: { path: "/handover", fa: "تحویل", en: "Handover" },
  sales: { path: "/crm/pipeline", fa: "فروش", en: "Sales" },
  accounting: { path: "/accounting", fa: "حساب", en: "Money" },
  chat: { path: "/chat", fa: "گفتگو", en: "Chat" },
  tasks: { path: "/tasks", fa: "کارها", en: "Tasks" },
};

function useSystemDark() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => false,
  );
}

export function PortalShell({ children }: { children: ReactNode }) {
  const [themePref, setThemePref] = usePersistentState<"system" | "light" | "dark">("aratta.portal.theme", "system");
  const systemDark = useSystemDark();
  const theme = themePref === "system" ? (systemDark ? "dark" : "light") : themePref;
  useBarColour(theme);
  // The tour overlay sits inside .portal so it gets the portal's colours and theme.
  return (
    <div className="portal min-h-dvh" data-theme={theme}>
      <TourProvider>
        <Shell theme={theme} setThemePref={setThemePref}>
          {children}
        </Shell>
      </TourProvider>
    </div>
  );
}

function Shell({
  children,
  theme,
  setThemePref,
}: {
  children: ReactNode;
  theme: "light" | "dark";
  setThemePref: (v: "system" | "light" | "dark") => void;
}) {
  const { lang, mode, user, can, toasts, dismissToast, practice } = usePortal();
  const today = useToday();
  const { status, staffById, openProblems: openProblemRows } = useExhibition();
  const openProblems = openProblemRows.length;
  const me = staffById.get(user.id);
  const pathname = usePathname() ?? "";
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const base = `/${lang}/staff`;
  const isMap = pathname.startsWith(`${base}/map`);
  const isChat = pathname.startsWith(`${base}/chat`);
  // Full-height screens manage their own scrolling.
  const isFull = isMap || isChat || pathname.startsWith(`${base}/assistant`);
  const chat = useChatBadge();
  const accessRequests = useAccessRequestCount();
  const newInquiries = useNewInquiryCount();
  const search = useSearchParams();
  const inConversation = isChat && Boolean(search?.get("c"));

  const fa = lang === "fa";
  const groups: NavGroup[] = useMemo(() => {
    const icon = "size-[18px]";
    const out: NavGroup[] = [
      {
        key: "ops",
        label: fa ? "عملیات" : "Operations",
        items: [
          { href: base, label: fa ? "میز کار من" : "My desk", icon: <LayoutDashboard className={icon} />, match: (p) => p === base },
          { href: `${base}/assistant`, label: fa ? "دستیار هوشمند" : "AI assistant", icon: <Sparkles className={icon} />, match: (p) => p.startsWith(`${base}/assistant`) },
          { href: `${base}/upcoming`, label: fa ? "کارهای پیش رو" : "Upcoming", icon: <CalendarDays className={icon} />, match: (p) => p.startsWith(`${base}/upcoming`) },
          { href: `${base}/exhibitions`, label: fa ? "همه نمایشگاه ها" : "All exhibitions", icon: <CalendarRange className={icon} />, match: (p) => p.startsWith(`${base}/exhibitions`) },
          { href: `${base}/map`, label: t(lang, "map"), icon: <MapIcon className={icon} />, match: (p) => p.startsWith(`${base}/map`) },
          { href: `${base}/handover`, label: t(lang, "handover"), icon: <PackageCheck className={icon} />, match: (p) => p.startsWith(`${base}/handover`) },
          { href: `${base}/equipment`, label: fa ? "تجهیزات و انبار" : "Equipment", icon: <Armchair className={icon} />, match: (p) => p.startsWith(`${base}/equipment`) },
          {
            href: `${base}/problems`,
            label: fa ? "مشکلات" : "Problems",
            icon: <TriangleAlert className={icon} />,
            match: (p) => p.startsWith(`${base}/problems`),
            badge: openProblems,
            tone: "danger",
          },
        ],
      },
      {
        key: "sales",
        label: fa ? "فروش و مشتریان" : "Sales and clients",
        items: [
          { href: `${base}/crm`, label: fa ? "شرکت ها" : "Companies", icon: <Building2 className={icon} />, match: (p) => p === `${base}/crm` || (p.startsWith(`${base}/crm/`) && !p.startsWith(`${base}/crm/pipeline`)) },
          {
            href: `${base}/crm/pipeline`,
            label: t(lang, "pipeline"),
            icon: <SquareKanban className={icon} />,
            match: (p) => p.startsWith(`${base}/crm/pipeline`),
            badge: today.followUps,
            tone: "brand",
          },
          { href: `${base}/contracts`, label: fa ? "قراردادها" : "Contracts", icon: <FileSignature className={icon} />, match: (p) => p.startsWith(`${base}/contracts`) },
          {
            href: `${base}/website`,
            label: fa ? "وب سایت" : "Website",
            icon: <Globe2 className={icon} />,
            match: (p) => p.startsWith(`${base}/website`),
            badge: newInquiries,
            tone: "danger",
          },
        ],
      },
    ];
    if (can.finance)
      out.push({
        key: "money",
        label: fa ? "مالی" : "Finance",
        items: [
          {
            href: `${base}/accounting`,
            label: fa ? "حسابداری" : "Accounting",
            icon: <Landmark className={icon} />,
            match: (p) => p.startsWith(`${base}/accounting`),
            badge: today.overdueInvoices,
            tone: "danger",
          },
        ],
      });
    const team: NavItem[] = [
      {
        href: `${base}/chat`,
        label: fa ? "گفتگو" : "Chat",
        icon: <MessagesSquare className={icon} />,
        match: (p) => p.startsWith(`${base}/chat`),
        badge: chat.badge,
        tone: chat.mentions ? "danger" : "brand",
      },
      { href: `${base}/tasks`, label: t(lang, "tasks"), icon: <ListTodo className={icon} />, match: (p) => p.startsWith(`${base}/tasks`), badge: today.myTasksDue, tone: "danger" },
    ];
    team.push({ href: `${base}/learn`, label: fa ? "آموزش و نشان ها" : "Learning and badges", icon: <GraduationCap className={icon} />, match: (p) => p.startsWith(`${base}/learn`) });
    // With requests waiting, the link opens them.
    team.push({ href: accessRequests ? `${base}/team?tab=requests` : `${base}/team`, label: t(lang, "team"), icon: <Users className={icon} />, match: (p) => p.startsWith(`${base}/team`), badge: accessRequests });
    team.push({ href: `${base}/agents`, label: fa ? "دستیارهای بیرونی" : "Outside AI agents", icon: <Bot className={icon} />, match: (p) => p.startsWith(`${base}/agents`) });
    if (can.manage) team.push({ href: `${base}/settings`, label: t(lang, "settings"), icon: <Settings2 className={icon} />, match: (p) => p.startsWith(`${base}/settings`) });
    if (can.admin) team.push({ href: `${base}/system`, label: fa ? "وضعیت سامانه" : "System check", icon: <Activity className={icon} />, match: (p) => p.startsWith(`${base}/system`) });
    out.push({ key: "team", label: fa ? "تیم و سازمان" : "Team and setup", items: team });
    return out;
  }, [base, lang, fa, can.finance, can.manage, can.admin, today.followUps, today.overdueInvoices, today.myTasksDue, openProblems, chat.badge, chat.mentions, accessRequests, newInquiries]);
  const nav = groups.flatMap((g) => g.items);
  const [foldedRaw, setFolded] = usePersistentState<string>(FOLDED_KEY, "");
  const folded = useMemo(() => new Set(foldedRaw.split(",").filter(Boolean)), [foldedRaw]);
  const toggleGroup = (key: string) => {
    const next = new Set(folded);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setFolded([...next].join(","));
  };

  // The pages someone opened last, newest first, for the search window.
  const [recentRaw, setRecent] = usePersistentState<string>(RECENT_KEY, "");
  const current = nav.find((n) => n.match(pathname));
  useEffect(() => {
    if (!current) return;
    const list = recentRaw.split("|").filter(Boolean);
    if (list[0] === current.href) return;
    setRecent([current.href, ...list.filter((h) => h !== current.href)].slice(0, 6).join("|"));
  }, [current, recentRaw, setRecent]);
  const pages = useMemo(
    () => groups.flatMap((g) => g.items.map((i) => ({ href: i.href, label: i.label, icon: i.icon, group: g.label, hue: GROUP_HUE[g.key] }))),
    [groups],
  );
  const currentHref = current?.href;
  // Team opens on the requests when some wait; it is still the same page.
  usePageCount(currentHref ? currentHref.slice(base.length).split("?")[0] || null : null);
  const recent = useMemo(() => recentRaw.split("|").filter((h) => h && h !== currentHref), [recentRaw, currentHref]);

  // A thin line at the top from a click on a link until the next page shows.
  const [leaving, setLeaving] = useState<string | null>(null);
  const here = `${pathname}?${search?.toString() ?? ""}`;
  const [shownAt, setShownAt] = useState(here);
  if (shownAt !== here) {
    setShownAt(here);
    setLeaving(null);
  }
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || !url.pathname.startsWith("/fa/staff") && !url.pathname.startsWith("/en/staff")) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setLeaving(url.pathname + url.search);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  // Never leave the line hanging if a page is slow or the click went nowhere.
  useEffect(() => {
    if (!leaving) return;
    const stop = setTimeout(() => setLeaving(null), 8000);
    return () => clearTimeout(stop);
  }, [leaving]);
  const tabs = phoneTabs(user, can).map((key) => {
    const { path, fa: labelFa, en } = PHONE_TABS[key];
    return { ...nav.find((n) => n.href === `${base}${path}`)!, label: fa ? labelFa : en };
  });
  // Something waiting on a page the bar doesn't show: a dot on "More".
  const waitingElsewhere = nav.some((n) => n.badge && n.tone === "danger" && !tabs.some((tab) => tab.href === n.href));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      // "/" also opens it, unless someone is typing.
      const el = e.target as HTMLElement | null;
      const typing = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closeDrawer = useCallback(() => setDrawer(false), []);
  const toggleTheme = () => setThemePref(theme === "dark" ? "light" : "dark");
  const otherLangPath = pathname.replace(/^\/(fa|en)(?=\/|$)/, lang === "fa" ? "/en" : "/fa");

  const sidebar = (
    <nav className="thin-scroll flex h-full flex-col gap-1 overflow-y-auto p-3" aria-label={t(lang, "menu")}>
      <Link href={base} className="mb-3 flex items-center gap-3 rounded-xl px-2 py-2" onClick={closeDrawer}>
        <span className="grid size-9 place-items-center rounded-xl bg-[#0b1112] ring-1 ring-[#d9b26a]/40">
          {/* The official Aratta mark, drawn from its geometry. */}
          <svg viewBox="200 120 600 760" className="size-5" aria-hidden="true">
            <g fill="#d9b26a">
              <rect x="593" y="131" width="190" height="735" />
              <rect x="218" y="720" width="565" height="146" />
              <rect x="218" y="345" width="170" height="168" />
              <rect x="218" y="533" width="170" height="169" />
            </g>
          </svg>
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[15px] font-bold tracking-tight text-p-side-ink">{fa ? "اَرَتَ اکسپو" : "Aratta Expo"}</span>
          <span className="block text-xs text-p-side-muted">{fa ? "مرکز عملیات نمایشگاه" : "Exhibition operations"}</span>
        </span>
      </Link>
      <div data-tour="exhibition">
        <ExhibitionSwitcher variant="sidebar" />
      </div>
      <div className="mt-3">
        <QuickAdd variant="sidebar" />
      </div>
      <div className="mt-2 grid gap-3" data-tour="nav">
        {groups.map((g) => {
          const hue = GROUP_HUE[g.key];
          const holdsActive = g.items.some((i) => i.match(pathname));
          // The section of the open page always stays open.
          const isFolded = folded.has(g.key) && !holdsActive;
          const waiting = g.items.reduce((n, i) => n + (i.badge ?? 0), 0);
          return (
          <div key={g.key} className="grid gap-0.5" style={{ "--hue": hue } as React.CSSProperties}>
            <button
              type="button"
              onClick={() => toggleGroup(g.key)}
              aria-expanded={!isFolded}
              className="group flex items-center gap-2 rounded-lg px-3 pb-0.5 pt-1 text-start text-[11px] font-semibold text-p-side-muted/80 hover:text-p-side-ink"
            >
              <span className="size-1.5 rounded-full bg-[var(--hue)]" aria-hidden />
              <span className="flex-1">{g.label}</span>
              {isFolded && waiting ? <span className="tabular rounded-full bg-white/10 px-1.5 text-[10px] text-p-side-ink">{num(lang, waiting)}</span> : null}
              <ChevronDown className={cn("size-3.5 opacity-0 transition-[transform,opacity] group-hover:opacity-100 group-focus-visible:opacity-100", isFolded && "-rotate-90 opacity-100 rtl:rotate-90")} />
            </button>
            {isFolded ? null : g.items.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeDrawer}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                    active ? "bg-white/10 text-white" : "text-p-side-muted hover:bg-p-side-hover hover:text-p-side-ink",
                    leaving && leaving.split("?")[0] === item.href.split("?")[0] && !active && "bg-p-side-hover text-p-side-ink",
                  )}
                >
                  {active ? <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-[var(--hue)]" aria-hidden /> : null}
                  <span className={cn("transition-colors", active ? "text-[var(--hue)]" : "text-[color-mix(in_oklab,var(--hue)_70%,transparent)]")}>{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  {item.badge ? (
                    <span className={cn("tabular grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold", item.tone === "danger" ? "bg-p-danger text-white" : "bg-[#e3bd77] text-[#0b1d18]")}>
                      {num(lang, item.badge)}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
          );
        })}
      </div>
      <TodayCard today={today} base={base} onNavigate={closeDrawer} />
      <div className="mt-auto grid gap-0.5 pt-4">
        <HelpMenu variant="sidebar" />
        <Link
          href={`${base}/app`}
          onClick={closeDrawer}
          aria-current={pathname.startsWith(`${base}/app`) ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] hover:bg-p-side-hover hover:text-p-side-ink",
            pathname.startsWith(`${base}/app`) ? "bg-white/10 text-white" : "text-p-side-muted",
          )}
        >
          <Smartphone className="size-4" />
          {fa ? "نصب اپ" : "Install the app"}
        </Link>
        <div className="mt-2 flex items-center gap-3 rounded-xl px-2 py-2">
          {me ? (
            <StaffAvatar staff={me} size={32} />
          ) : (
            <span className="grid size-8 place-items-center rounded-full bg-white/10 text-xs font-bold text-p-side-ink">{user.name.trim().charAt(0)}</span>
          )}
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-medium text-p-side-ink">{user.name}</span>
            <span className="block text-xs text-p-side-muted">{roleLabels[user.role][lang]}</span>
          </span>
        </div>
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 bg-p-side pt-[env(safe-area-inset-top)] lg:block print:hidden">{sidebar}</aside>

      {/* Mobile drawer */}
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="animate-fade absolute inset-0 bg-black/50" onClick={closeDrawer} aria-hidden />
          <aside className="animate-sheet absolute inset-y-0 start-0 w-[84%] max-w-80 bg-p-side pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl">
            <IconButton label={t(lang, "close")} className="absolute end-2 top-[calc(env(safe-area-inset-top)+0.75rem)] text-p-side-muted" onClick={closeDrawer}>
              <X className="size-5" />
            </IconButton>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className={cn("flex flex-col lg:ps-64 print:ps-0", isFull ? "h-dvh" : "min-h-dvh")}>
        <header className={cn("sticky top-0 z-20 border-b border-p-line bg-p-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-md print:hidden", inConversation && !practice && "hidden lg:block")}>
          {/* On phones the menu opens from "More" below and the theme sits in the
              person's menu, which leaves the row to the exhibition's name. */}
          <div className={cn("flex h-14 items-center gap-0.5 px-2 sm:gap-2 sm:px-5", inConversation && "max-lg:hidden")}>
            <IconButton label={t(lang, "menu")} className="max-sm:hidden lg:hidden" onClick={() => setDrawer(true)}>
              <Menu className="size-5" />
            </IconButton>
            <div className="min-w-0 flex-1 lg:hidden" data-tour="exhibition">
              <ExhibitionSwitcher variant="compact" />
            </div>
            <button
              type="button"
              data-tour="search"
              onClick={() => setSearchOpen(true)}
              className="hidden h-10 w-full max-w-sm items-center gap-2 rounded-xl border border-p-line bg-p-surface px-3 text-sm text-p-ink-3 shadow-[var(--p-shadow)] transition-colors hover:border-p-line-strong lg:flex"
            >
              <Search className="size-4" />
              <span className="flex-1 text-start">{t(lang, "search")}</span>
              <span className="text-xs">⌘K</span>
            </button>
            <div className="hidden flex-1 lg:block" />
            <div className="lg:hidden">
              <QuickAdd variant="icon" />
            </div>
            <IconButton label={t(lang, "search")} className="lg:hidden" data-tour="search" onClick={() => setSearchOpen(true)}>
              <Search className="size-5" />
            </IconButton>
            <ConnectionBadge mode={mode} status={status} />
            <div className="hidden sm:block">
              <HelpMenu variant="icon" />
            </div>
            <div className="hidden sm:block">
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
            </div>
            <Inbox />
            <UserMenu otherLangPath={otherLangPath} theme={theme} onToggleTheme={toggleTheme} />
          </div>
          {mode === "live" && (status === "offline" || status === "error") ? <OfflineBar /> : null}
          <UpdateNotice />
          {practice ? <PracticeBar /> : mode === "demo" ? <DemoBanner /> : null}
          <TourOffer />
        </header>

        <main className={cn("flex-1", isFull ? cn("flex min-h-0 flex-col lg:pb-0", inConversation ? "pb-0" : "pb-[calc(4rem+env(safe-area-inset-bottom))]") : "pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-10 print:pb-0")}>{practice && NOT_IN_PRACTICE.some((p) => pathname.startsWith(`${base}${p}`)) ? <NotInPractice /> : children}</main>

        {/* Mobile tab bar */}
        <nav
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-p-line bg-p-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden",
            inConversation && "hidden",
          )}
          aria-label={t(lang, "menu")}
          data-tour="nav"
        >
          {tabs.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-p-brand" : "text-p-ink-3")}
              >
                {item.icon}
                <span className="max-w-full truncate px-1">{item.label}</span>
                {item.badge ? (
                  <span className={cn("tabular absolute top-2 grid h-4 min-w-4 translate-x-3 place-items-center rounded-full px-1 text-[10px] font-bold text-white rtl:-translate-x-3", item.tone === "danger" ? "bg-p-danger" : "bg-p-brand")}>
                    {num(lang, item.badge)}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <button type="button" onClick={() => setDrawer(true)} className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-p-ink-3">
            <span className="relative">
              <MoreHorizontal className="size-[18px]" />
              {waitingElsewhere ? <span className="absolute -end-1 -top-0.5 size-2 rounded-full bg-p-danger" /> : null}
            </span>
            {fa ? "بیشتر" : "More"}
            {waitingElsewhere ? <span className="sr-only">{fa ? "، مورد تازه دارد" : ", something is waiting"}</span> : null}
          </button>
        </nav>
      </div>

      {leaving ? <div className="route-progress" role="progressbar" aria-label={fa ? "در حال باز شدن" : "Opening"} /> : null}
      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} pages={pages} recent={recent} />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 print:hidden">
        {toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            onClick={() => dismissToast(toast.id)}
            className={cn(
              "animate-sheet pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-medium shadow-[var(--p-shadow-lg)]",
              toast.tone === "error" ? "bg-p-danger text-white" : "bg-p-ink text-p-bg",
            )}
          >
            {toast.text}
          </button>
        ))}
      </div>
      {!can.edit ? <span className="sr-only">{lang === "fa" ? "دسترسی فقط مشاهده" : "Read-only access"}</span> : null}
    </>
  );
}

/** Pages about the real system itself: backups, access keys and settings have nothing to practise on. */
const NOT_IN_PRACTICE = ["/system", "/agents", "/settings"];

function NotInPractice() {
  const { lang } = usePortal();
  const { stopPractice } = useLearning();
  const fa = lang === "fa";
  return (
    <Empty
      icon={<Dumbbell className="size-6" />}
      title={fa ? "این صفحه در تمرین نیست" : "This page isn't part of practice"}
      hint={fa ? "تمرین را تمام کنید تا پورتال واقعی باز شود." : "Leave the practice to open it in the real portal."}
      action={<Button onClick={() => stopPractice()}>{fa ? "پایان تمرین" : "Leave the practice"}</Button>}
    />
  );
}

function ConnectionBadge({ mode, status }: { mode: "live" | "demo"; status: string }) {
  const { lang, practice } = usePortal();
  const label = practice ? (lang === "fa" ? "تمرین" : "Practice") : mode === "demo" ? (lang === "fa" ? "نمونه" : "Demo") : status === "live" ? t(lang, "live") : status === "loading" ? t(lang, "loading") : t(lang, "offline");
  const dot = mode === "demo" ? "bg-p-gold" : status === "live" ? "bg-p-ok" : status === "loading" ? "bg-p-ink-3 animate-pulse" : "bg-p-danger";
  return (
    <span className="hidden h-8 items-center gap-2 rounded-full border border-p-line bg-p-surface px-3 text-xs font-medium text-p-ink-2 sm:inline-flex" title={label}>
      <span className={cn("size-2 rounded-full", dot)} />
      {label}
    </span>
  );
}

/** The connection dropped: say so on every screen size, and that nothing is needed. */
function OfflineBar() {
  const { lang } = usePortal();
  return (
    <div role="status" className="flex items-center justify-center gap-2 border-t border-p-line bg-p-warn-soft px-4 py-1.5 text-center text-xs text-p-ink">
      <CloudOff className="size-3.5 shrink-0 text-p-warn" />
      {lang === "fa" ? "اتصال قطع است. آخرین اطلاعات را می بینید؛ پس از وصل شدن خودش به روز می شود." : "You're offline. This is the last information received; it updates by itself once you're back."}
    </div>
  );
}

function DemoBanner() {
  const { lang, store } = usePortal();
  return (
    <div className="flex items-center justify-center gap-3 border-t border-p-line bg-p-gold-soft px-4 py-1.5 text-center text-xs text-p-ink-2">
      <span>{t(lang, "demoBanner")}</span>
      <button
        type="button"
        className="inline-flex items-center gap-1 font-semibold text-p-gold hover:underline"
        onClick={() => (store as DemoStore).reset()}
      >
        <RefreshCw className="size-3" />
        {t(lang, "resetDemo")}
      </button>
    </div>
  );
}

function Inbox() {
  const { lang, store, user, mode, practice } = usePortal();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const chat = useChatBadge();
  const { rows } = useCollection("notifications", { column: "recipient_id", value: user.id });
  const sorted = useMemo(() => [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 30), [rows]);
  const unread = sorted.filter((n) => !n.read_at).length;
  const label = useCallback((kind: string) => notificationKind(lang, kind), [lang]);
  useDeviceAlerts(rows, label);
  // Messages are counted by the chat itself, so a message is never counted twice.
  useAppBadge(rows.filter((n) => !n.read_at && !n.kind.startsWith("chat.")).length + chat.badge, mode === "live" && !practice);
  return (
    <div className="relative" data-tour="inbox">
      <IconButton label={t(lang, "notifications")} onClick={() => setOpen((o) => !o)} active={open}>
        <Bell className="size-5" />
        {unread ? (
          <span className="absolute end-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-p-danger px-1 text-[10px] font-bold leading-4 text-white">
            {num(lang, unread)}
          </span>
        ) : null}
      </IconButton>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[22rem] max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(env(safe-area-inset-top)+3.75rem)] max-sm:mt-0 max-sm:w-auto">
        <div className="flex items-center justify-between px-2.5 py-1.5">
          <span className="text-sm font-semibold">{t(lang, "notifications")}</span>
          {unread ? (
            <button type="button" className="text-xs font-medium text-p-brand hover:underline" onClick={() => store.markNotificationsRead()}>
              {t(lang, "markAllRead")}
            </button>
          ) : null}
        </div>
        <div className="thin-scroll max-h-96 overflow-y-auto">
          {sorted.length === 0 ? <p className="px-3 py-8 text-center text-sm text-p-ink-3">{t(lang, "noNotifications")}</p> : null}
          {sorted.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                store.markNotificationsRead([n.id]);
                if (n.link?.startsWith("/staff/")) {
                  setOpen(false);
                  router.push(`/${lang}${n.link}`);
                }
              }}
              className="flex w-full gap-3 rounded-xl px-2.5 py-2.5 text-start hover:bg-p-sunken"
            >
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-p-brand")} />
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-p-gold">{notificationKind(lang, n.kind)}</span>
                <span className={cn("block text-sm", n.read_at ? "text-p-ink-2" : "font-medium text-p-ink")}>{n.title}</span>
                <span className="block text-xs text-p-ink-3">{relativeTime(lang, n.created_at)}</span>
              </span>
            </button>
          ))}
        </div>
        <DeviceAlertsSwitch />
      </Popover>
    </div>
  );
}

/** One button: in light mode it switches to dark, in dark mode back to light. */
function ThemeToggle({ theme, onToggle }: { theme: "light" | "dark"; onToggle: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const dark = theme === "dark";
  const label = dark ? (fa ? "حالت روشن" : "Light mode") : fa ? "حالت تیره" : "Dark mode";
  return (
    <IconButton label={label} onClick={onToggle}>
      {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </IconButton>
  );
}

function UserMenu({ otherLangPath, theme, onToggleTheme }: { otherLangPath: string; theme: "light" | "dark"; onToggleTheme: () => void }) {
  const { lang, mode, user, store, practice } = usePortal();
  const x = useExhibition();
  const me = x.staffById.get(user.id) ?? null;
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  return (
    <div className="relative">
      <AvatarChooser open={choosing} onClose={() => setChoosing(false)} />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-1.5 rounded-xl px-1.5 hover:bg-p-sunken"
        aria-expanded={open}
        aria-label={user.name}
      >
        {me ? (
          <StaffAvatar staff={me} size={32} />
        ) : (
          <span className="grid size-8 place-items-center rounded-full bg-p-brand text-xs font-bold text-p-brand-ink">{user.name.trim().charAt(0)}</span>
        )}
        <ChevronDown className="hidden size-4 text-p-ink-3 sm:block" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)}>
        <div className="flex items-center gap-2.5 px-2.5 pb-2 pt-1.5">
          {me ? <StaffAvatar staff={me} size={40} /> : null}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-p-ink-3">{me?.job_title ?? user.email ?? roleLabels[user.role][lang]}</p>
          </div>
        </div>
        {me ? (
          <MenuItem
            icon={<SmilePlus className="size-4" />}
            onClick={() => {
              setOpen(false);
              setChoosing(true);
            }}
          >
            {lang === "fa" ? "تصویر شما" : "Your picture"}
          </MenuItem>
        ) : null}
        <div className="my-1 h-px bg-p-line" />
        <Link href={otherLangPath} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm hover:bg-p-sunken">
          <span className="grid size-5 place-items-center text-xs font-bold">{lang === "fa" ? "En" : "فا"}</span>
          {t(lang, "language")}
        </Link>
        <div className="sm:hidden">
          <MenuItem icon={theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />} onClick={onToggleTheme}>
            {theme === "dark" ? (lang === "fa" ? "حالت روشن" : "Light mode") : lang === "fa" ? "حالت تیره" : "Dark mode"}
          </MenuItem>
        </div>
        {/* An app on the home screen has no reload button of its own. */}
        <div className="hidden [@media(display-mode:standalone)]:block">
          <MenuItem icon={<RefreshCw className="size-4" />} onClick={() => window.location.reload()}>
            {lang === "fa" ? "تازه کردن صفحه" : "Reload"}
          </MenuItem>
        </div>
        {practice ? null : mode === "demo" ? (
          <MenuItem icon={<RefreshCw className="size-4" />} onClick={() => (store as DemoStore).reset()}>
            {t(lang, "resetDemo")}
          </MenuItem>
        ) : (
          <Link href={`/${lang}/staff/password`} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm hover:bg-p-sunken">
            <KeyRound className="size-4" />
            {lang === "fa" ? "تغییر گذرواژه" : "Change password"}
          </Link>
        )}
        {mode === "demo" ? null : (
          <form action="/auth/sign-out" method="post">
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-p-danger hover:bg-p-danger-soft">
              <LogOut className="size-4" />
              {t(lang, "signOut")}
            </button>
          </form>
        )}
      </Popover>
    </div>
  );
}


function notificationKind(lang: "fa" | "en", kind: string) {
  const fa = lang === "fa";
  if (kind === "task.assigned" || kind === "task_assigned") return fa ? "کار تازه برای شما" : "New task for you";
  if (kind === "task.status") return fa ? "تغییر وضعیت کار" : "Task status changed";
  if (kind === "task.comment") return fa ? "نظر تازه" : "New comment";
  if (kind === "booth.sold") return fa ? "غرفه فروخته شد" : "Booth sold";
  if (kind === "booth.reserved") return fa ? "غرفه رزرو شد" : "Booth reserved";
  if (kind === "booth.freed") return fa ? "غرفه آزاد شد" : "Booth given back";
  if (kind === "booth.assigned") return fa ? "غرفه تازه برای شما" : "New booth for you";
  if (kind === "furniture.requested") return fa ? "تجهیزات غرفه" : "Booth furniture";
  if (kind === "furniture.confirmed") return fa ? "فهرست تجهیزات نهایی شد" : "Furniture list confirmed";
  if (kind === "service.requested") return fa ? "درخواست خدمات" : "Service request";
  if (kind === "problem.raised" || kind === "problem.assigned") return fa ? "مشکل" : "Problem";
  if (kind === "problem.resolved") return fa ? "مشکل حل شد" : "Problem solved";
  if (kind.includes("payment")) return fa ? "پرداخت" : "Payment";
  if (kind === "website.inquiry") return fa ? "درخواست از سایت" : "Request from the website";
  if (kind.startsWith("access.")) return fa ? "درخواست دسترسی" : "Access request";
  if (kind === "chat.direct") return fa ? "پیام تازه" : "New message";
  if (kind === "chat.mention") return fa ? "از شما نام بردند" : "You were mentioned";
  if (kind === "recognition.given") return fa ? "قدردانی" : "Thank-you note";
  return fa ? "اعلان" : "Notice";
}

function TodayCard({ today, base, onNavigate }: { today: ReturnType<typeof useToday>; base: string; onNavigate: () => void }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const rows: Array<{ href: string; label: string; value: number; tone: string }> = [
    { href: `${base}/crm/pipeline?view=followups`, label: fa ? "پیگیری امروز" : "Follow-ups due", value: today.followUps, tone: "text-[#e3bd77]" },
    { href: `${base}/tasks?view=mine`, label: fa ? "کارهای امروز من" : "My tasks due", value: today.myTasksDue, tone: today.myTasksDue ? "text-[#ff9b8f]" : "text-p-side-ink" },
  ];
  if (can.finance) rows.push({ href: `${base}/accounting?tab=receivables`, label: fa ? "فاکتور سررسید گذشته" : "Overdue invoices", value: today.overdueInvoices, tone: today.overdueInvoices ? "text-[#ff9b8f]" : "text-p-side-ink" });
  return (
    <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2" data-tour="today">
      <p className="px-1.5 pb-1 text-[11px] font-semibold text-p-side-muted/80">{fa ? "امروز" : "Today"}</p>
      <div className="grid gap-0.5">
        {rows.map((r) => (
          <Link key={r.href} href={r.href} onClick={onNavigate} className="flex h-8 items-center gap-2 rounded-lg px-1.5 text-[13px] text-p-side-muted hover:bg-p-side-hover hover:text-p-side-ink">
            <span className="flex-1">{r.label}</span>
            <span className={cn("tabular font-bold", r.value ? r.tone : "text-p-side-muted/60")}>{num(lang, r.value)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** The lesson for this page, a safe practice of it, and the way to all lessons. */
function HelpMenu({ variant }: { variant: "sidebar" | "icon" }) {
  const { lang, can, practice } = usePortal();
  const { start, pageLesson } = useTour();
  const { progress, practise } = useLearning();
  const fa = lang === "fa";
  const [open, setOpen] = useState(false);
  const lesson = pageLesson ? LESSON[pageLesson] : null;
  const fresh = lesson ? !learned(progress[lesson.key]) : false;
  const next = nextLesson(progress, can);
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="relative">
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex h-9 w-full items-center gap-3 rounded-xl px-3 text-[13px] text-p-side-muted hover:bg-p-side-hover hover:text-p-side-ink"
        >
          <CircleHelp className="size-4" />
          <span className="flex-1 text-start">{fa ? "راهنمای این صفحه" : "Help with this page"}</span>
          {fresh ? <span className="size-2 rounded-full bg-[#e3bd77]" /> : null}
        </button>
      ) : (
        <IconButton label={fa ? "راهنمای این صفحه" : "Help with this page"} data-tour="help" onClick={() => setOpen((o) => !o)} active={open} className="relative">
          <CircleHelp className="size-5" />
          {fresh ? <span className="absolute end-2 top-2 size-2 rounded-full bg-p-gold" /> : null}
        </IconButton>
      )}
      <Popover open={open} onClose={() => setOpen(false)} align={variant === "sidebar" ? "start" : "end"} className={cn("w-72", variant === "sidebar" && "bottom-full top-auto mb-2")}>
        {lesson ? (
          <>
            <MenuItem icon={<GraduationCap className="size-4" />} active onClick={run(() => start(lesson.key))}>
              {fa ? `نشانم بده: ${lesson.title.fa}` : `Show me: ${lesson.title.en}`}
            </MenuItem>
            {lesson.practice && can.edit && !practice ? (
              <MenuItem icon={<Dumbbell className="size-4" />} onClick={run(() => practise(lesson.key))}>
                {fa ? "تمرین با داده نمونه" : "Practise with sample data"}
              </MenuItem>
            ) : null}
          </>
        ) : null}
        <MenuItem icon={<CircleHelp className="size-4" />} onClick={run(() => start("welcome"))}>
          {LESSON.welcome.title[lang]}
        </MenuItem>
        {next && next.key !== lesson?.key ? (
          <MenuItem icon={<Play className="size-4 rtl:-scale-x-100" />} onClick={run(() => start(next.key))}>
            {fa ? `درس بعدی: ${next.title.fa}` : `Next lesson: ${next.title.en}`}
          </MenuItem>
        ) : null}
        <div className="my-1 h-px bg-p-line" />
        <Link href={`/${lang}/staff/learn`} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-p-ink hover:bg-p-sunken">
          <Award className="size-4 opacity-80" />
          {fa ? "همه درس ها و نشان ها" : "All lessons and badges"}
        </Link>
      </Popover>
    </div>
  );
}
