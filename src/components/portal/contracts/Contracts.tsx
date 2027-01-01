"use client";

import { FileSignature, MapIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { area, money, num, pick, sep } from "@/lib/portal/format";
import { boothStatusLabel } from "@/lib/portal/i18n";
import { boothListPrice } from "@/lib/portal/money";
import { PageHeader } from "../crm/shared";
import { useExhibition } from "../ExhibitionProvider";
import { usePortal } from "../PortalProvider";
import { Card, Empty, Segmented, Skeleton, TonePill } from "../ui";

type Show = "open" | "signed" | "all";

/** Every company with a booth in the selected exhibition, those without a signed contract first. */
export function Contracts() {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  const [show, setShow] = useState<Show>("open");
  const currency = x.exhibition?.currency ?? "IRR";

  const rows = useMemo(
    () =>
      x.deals
        .filter((d) => d.stage !== "lost")
        .flatMap((deal) => {
          const booths = x.boothsByDeal.get(deal.id) ?? [];
          const company = x.companyById.get(deal.company_id);
          if (!booths.length || !company) return [];
          const prices = booths.map((b) => boothListPrice(b, x.exhibition?.space_rate ?? null));
          return [
            {
              deal,
              company,
              booths,
              area: booths.reduce((s, b) => s + b.area_m2, 0),
              price: prices.some((p) => p == null) ? null : prices.reduce<number>((s, p) => s + (p ?? 0), 0),
              signed: booths.every((b) => b.status === "contracted" || b.status === "paid"),
            },
          ];
        })
        .sort((a, b) => Number(a.signed) - Number(b.signed) || a.booths[0].code.localeCompare(b.booths[0].code, "en", { numeric: true })),
    [x.deals, x.boothsByDeal, x.companyById, x.exhibition],
  );
  const open = rows.filter((r) => !r.signed).length;
  const list = rows.filter((r) => show === "all" || r.signed === (show === "signed"));

  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-4 py-5 sm:px-6 lg:py-7">
      <PageHeader
        eyebrow={x.exhibition ? pick(lang, x.exhibition.name_fa, x.exhibition.name_en) : undefined}
        title={fa ? "قراردادها" : "Contracts"}
        hint={fa ? "قرارداد هر شرکت از روی غرفه و قیمتش آماده می شود: باز کنید، چاپ کنید، امضا بگیرید." : "Each company's contract is made from its booth and price: open it, print it, get it signed."}
      />
      {!x.ready ? (
        <div className="grid gap-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <Empty
            icon={<FileSignature className="size-6" />}
            title={fa ? "هنوز شرکتی در این نمایشگاه غرفه ندارد" : "No company has a booth in this exhibition yet"}
            hint={fa ? "روی نقشه سالن یک غرفه را به شرکت بدهید؛ قراردادش همین جا آماده می شود." : "Give a company a booth on the hall map and its contract appears here."}
            action={
              <Link href={`${base}/map`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-p-brand px-4 text-sm font-semibold text-p-brand-ink">
                <MapIcon className="size-4" />
                {fa ? "باز کردن نقشه سالن" : "Open the hall map"}
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="w-fit" data-tour="contracts-filter">
          <Segmented
            value={show}
            onChange={setShow}
            options={[
              { value: "open", label: `${fa ? "امضا نشده" : "To sign"} (${num(lang, open)})` },
              { value: "signed", label: `${fa ? "امضا شده" : "Signed"} (${num(lang, rows.length - open)})` },
              { value: "all", label: fa ? "همه" : "All" },
            ]}
          />
          </div>
          {list.length === 0 ? (
            <Card>
              <Empty title={show === "open" ? (fa ? "همه قراردادها امضا شده است" : "Every contract is signed") : fa ? "هنوز قراردادی امضا نشده است" : "No contract is signed yet"} />
            </Card>
          ) : (
            <ul className="grid gap-2" data-tour="contracts-list">
              {list.map((r) => (
                <li key={r.deal.id}>
                  <Link href={`${base}/contracts/${r.deal.id}`} className="flex items-center gap-3 rounded-2xl border border-p-line bg-p-surface px-4 py-3 transition-colors hover:border-p-line-strong">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-info-soft text-p-info">
                      <FileSignature className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="company-name block text-[15px] font-semibold">
                        {pick(lang, r.company.name_fa, r.company.name_en)}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-p-ink-3">
                        {fa ? "غرفه" : "Booth"} <bdi dir="ltr">{r.booths.map((b) => b.code).join(", ")}</bdi>
                        {sep(lang)}
                        {area(lang, r.area)}
                        {r.price != null ? (
                          <>
                            {sep(lang)}
                            <span className="tabular">{money(lang, r.price, currency)}</span>
                          </>
                        ) : null}
                      </span>
                    </span>
                    <TonePill tone={r.booths[0].status}>{boothStatusLabel[r.booths[0].status][lang]}</TonePill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
