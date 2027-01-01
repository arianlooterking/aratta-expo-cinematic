"use client";

import { ChevronDown, CircleCheckBig, Hand, Phone } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { num } from "@/lib/portal/format";
import { areaLabel, mixAreas, type Area, type FeedItem, type FeedState } from "@/lib/portal/home-feed";
import { AvatarStack } from "../people";
import { usePortal } from "../PortalProvider";
import { Button, Card, SectionTitle, Segmented } from "../ui";
import { AREA_ICON } from "./pages";

const SHOWN = 5;

/** One thing that waits or is being done, with one tap to open it or take it. */
function FeedRow({ item, showArea, onOpen }: { item: FeedItem; showArea?: boolean; onOpen: (item: FeedItem) => void }) {
  const { lang, can, user, store, toast } = usePortal();
  const fa = lang === "fa";
  const Icon = AREA_ICON[item.area];
  const nobody = !item.owners.length;
  const mine = item.owners.includes(user.id);
  const take = async () => {
    const { table, id } = item.take!;
    const patch = table === "deals" ? { owner_id: user.id } : { assignee_id: user.id };
    if ((await store.update(table, id, patch as never)).ok) toast(fa ? "این کار با شماست" : "It's yours now");
  };
  const words = (
    <>
      <span dir="auto" className="block text-sm font-semibold leading-6 [overflow-wrap:anywhere]">{item.title}</span>
      <span dir="auto" className={cn("block text-[13px] leading-5 [overflow-wrap:anywhere]", item.late ? "text-p-danger" : "text-p-ink-3")}>{item.hint}</span>
      {showArea || (nobody && item.take) || mine ? (
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs leading-5 text-p-ink-3">
          {showArea ? <span>{areaLabel[item.area][lang]}</span> : null}
          {nobody && item.take ? <span className="font-semibold text-p-warn">{fa ? "کسی برنداشته" : "Nobody has it"}</span> : null}
          {mine ? <span className="font-semibold text-p-brand">{fa ? "با شما" : "Yours"}</span> : null}
        </span>
      ) : null}
    </>
  );
  const body = "min-w-0 flex-1 text-start";
  return (
    <li className="flex items-center gap-3 py-3">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", item.late ? "bg-p-danger-soft text-p-danger" : item.state === "progress" ? "bg-p-info-soft text-p-info" : "bg-p-warn-soft text-p-warn")}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      {item.open ? (
        <button type="button" onClick={() => onOpen(item)} className={body}>{words}</button>
      ) : (
        <Link href={`/${lang}/staff${item.path}`} className={body}>{words}</Link>
      )}
      {item.owners.length ? <AvatarStack ids={item.owners} size={26} max={2} className="max-sm:hidden" /> : null}
      {item.phone ? (
        <a href={`tel:${item.phone}`} className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-brand-soft text-p-brand" aria-label={fa ? "تماس" : "Call"}>
          <Phone className="size-4" />
        </a>
      ) : null}
      {item.take && nobody && can.edit ? (
        <Button size="sm" icon={<Hand className="size-4" />} onClick={() => void take()} className="shrink-0">
          {fa ? "برمی دارم" : "I'll take it"}
        </Button>
      ) : null}
    </li>
  );
}

function FeedList({ items, showArea, onOpen }: { items: readonly FeedItem[]; showArea?: boolean; onOpen: (item: FeedItem) => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [all, setAll] = useState(false);
  const rest = items.length - SHOWN;
  return (
    <>
      <ul className="divide-y divide-p-line">
        {(all ? items : items.slice(0, SHOWN)).map((i) => (
          <FeedRow key={i.id} item={i} showArea={showArea} onOpen={onOpen} />
        ))}
      </ul>
      {rest > 0 ? (
        <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium text-p-ink-2 hover:bg-p-sunken">
          {all ? (fa ? "کمتر" : "Less") : fa ? `${num(lang, rest)} مورد دیگر` : `${rest} more`}
          <ChevronDown className={cn("size-4", all && "rotate-180")} />
        </button>
      ) : null}
    </>
  );
}

function AllWell({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 flex items-center gap-2.5 rounded-xl bg-p-ok-soft px-3.5 py-3 text-sm text-p-ok">
      <CircleCheckBig className="size-5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

/** What waits and what is being done in the person's own part of the work. */
export function SectionCard({ areas, seen, items, onOpen, onChoose }: { areas: readonly Area[]; seen: readonly Area[]; items: readonly FeedItem[]; onOpen: (item: FeedItem) => void; onChoose: (area: Area) => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [state, setState] = useState<FeedState>("attention");
  const waiting = items.filter((i) => i.state === "attention");
  const going = items.filter((i) => i.state === "progress");
  // With nothing waiting, what is under way is the news.
  const shown = state === "attention" && !waiting.length && going.length ? "progress" : state;
  const list = shown === "attention" ? waiting : going;
  if (!areas.length) {
    return (
      <Card className="p-4 sm:p-5" data-tour="my-section">
        <SectionTitle title={fa ? "کار شما در کدام بخش است؟" : "Which part of the work is yours?"} hint={fa ? "بخش خود را بزنید تا کارهای منتظر آن این جا بیاید." : "Pick your section to see here what waits in it."} />
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {seen.map((a) => {
            const Icon = AREA_ICON[a];
            return (
              <button key={a} type="button" onClick={() => onChoose(a)} className="flex min-h-12 items-center gap-3 rounded-xl border border-p-line px-3 py-2 text-start text-sm font-semibold hover:border-p-brand">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-p-brand-soft text-p-brand"><Icon className="size-4" aria-hidden /></span>
                {areaLabel[a][lang]}
              </button>
            );
          })}
        </div>
      </Card>
    );
  }
  return (
    <Card className="p-4 sm:p-5" data-tour="my-section">
      <SectionTitle
        title={fa ? `بخش من: ${areas.map((a) => areaLabel[a].fa).join("، ")}` : `My section: ${areas.map((a) => areaLabel[a].en).join(", ")}`}
        hint={waiting.length ? (fa ? `${num(lang, waiting.length)} مورد رسیدگی می خواهد` : `${waiting.length} ${waiting.length === 1 ? "thing needs" : "things need"} attention`) : undefined}
      />
      {items.length ? (
        <>
          {waiting.length && going.length ? <States value={shown} onChange={setState} waiting={waiting.length} going={going.length} /> : null}
          <FeedList key={shown} items={list} showArea={areas.length > 1} onOpen={onOpen} />
        </>
      ) : (
        <AllWell>{fa ? "همه چیز در بخش شما مرتب است." : "Everything is in order in your section."}</AllWell>
      )}
    </Card>
  );
}

function States({ value, onChange, waiting, going }: { value: FeedState; onChange: (v: FeedState) => void; waiting: number; going: number }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Segmented
      size="sm"
      className="mt-3"
      value={value}
      onChange={onChange}
      options={[
        { value: "attention", label: `${fa ? "نیاز به رسیدگی" : "Needs attention"} ${num(lang, waiting)}` },
        { value: "progress", label: `${fa ? "در جریان" : "In progress"} ${num(lang, going)}` },
      ]}
    />
  );
}

/** The rest of the team's work: see it, and help where somebody is needed. */
export function OthersCard({ items, onOpen }: { items: readonly FeedItem[]; onOpen: (item: FeedItem) => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [state, setState] = useState<FeedState>("attention");
  const [area, setArea] = useState<Area | null>(null);
  const waiting = items.filter((i) => i.state === "attention");
  const going = items.filter((i) => i.state === "progress");
  const shown = state === "attention" && !waiting.length && going.length ? "progress" : state;
  const inState = shown === "attention" ? waiting : going;
  const areas = [...new Set(inState.map((i) => i.area))];
  const only = area && areas.includes(area) ? area : null;
  return (
    <Card className="p-4 sm:p-5" data-tour="other-sections">
      <SectionTitle title={fa ? "بخش های دیگر" : "Other sections"} hint={fa ? "کار همکاران. هر جا می توانید کمک کنید، بردارید." : "Your colleagues' work. Take something wherever you can help."} />
      {items.length ? (
        <>
          <div className="thin-scroll -mx-1 flex flex-wrap items-center gap-2 px-1">
            {waiting.length && going.length ? <States value={shown} onChange={setState} waiting={waiting.length} going={going.length} /> : null}
            {areas.length > 1 ? (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={fa ? "بخش" : "Section"}>
                {areas.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={only === a}
                    onClick={() => setArea(only === a ? null : a)}
                    className={cn("h-8 rounded-full border px-3 text-xs font-medium", only === a ? "border-p-brand bg-p-brand-soft text-p-brand" : "border-p-line text-p-ink-2 hover:border-p-line-strong")}
                  >
                    {areaLabel[a][lang]} {num(lang, inState.filter((i) => i.area === a).length)}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <FeedList key={`${shown}:${only}`} items={only ? inState.filter((i) => i.area === only) : mixAreas(inState)} showArea={!only} onOpen={onOpen} />
        </>
      ) : (
        <AllWell>{fa ? "در بخش های دیگر چیزی منتظر نیست." : "Nothing waits in the other sections."}</AllWell>
      )}
    </Card>
  );
}
