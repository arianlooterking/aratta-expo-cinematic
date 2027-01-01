"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ARTICLE_TITLE, ORGANISER, articleClauses, closingClause, fullPaymentClause, type ArticleKey, type ContractBasis, type ContractLang, type ContractLine, type contractTotals } from "@/lib/portal/contract";
import { amountInWords } from "@/lib/portal/finance";
import { currencyName, date, num, pick } from "@/lib/portal/format";
import type { Booth, Company, Exhibition, Hall } from "@/lib/portal/types";

type Part = { amount: number | null; due: string | null; how: string; note: string };

/** What nobody has filled in yet is a dotted line to write on. */
function Blank({ wide }: { wide?: boolean }) {
  return <span aria-hidden className={cn("inline-block border-b border-dotted border-black/70", wide ? "w-full max-w-64" : "w-32")}>&nbsp;</span>;
}

/** The contract as it prints: always dark on white, in its own language whatever the portal's is. */
export function ContractSheet({
  lang,
  basis,
  exhibition: e,
  company,
  booths,
  halls,
  lines,
  totals,
  vatRate,
  currency,
  number,
  day,
  signer,
  signerRole,
  ours,
  oursRole,
  plan,
  articles,
  extra,
}: {
  lang: ContractLang;
  basis: ContractBasis;
  exhibition: Exhibition;
  company: Company;
  booths: readonly Booth[];
  halls: readonly Hall[];
  lines: readonly ContractLine[];
  totals: ReturnType<typeof contractTotals>;
  vatRate: number;
  currency: string;
  number: string;
  day: string;
  signer: string;
  signerRole: string;
  ours: string;
  oursRole: string;
  plan: readonly Part[] | null;
  articles: readonly ArticleKey[];
  extra: string;
}) {
  const fa = lang === "fa";
  const unit = currencyName(lang, currency);
  const totalArea = booths.reduce((s, b) => s + b.area_m2, 0);
  const cell = "border border-black/50 px-2 py-1.5 align-top";
  const name = pick(lang, e.name_fa, e.name_en);
  const place = [pick(lang, e.venue_fa, e.venue_en), pick(lang, e.city_fa, e.city_en)].filter(Boolean);
  const hallOf = (b: Booth) => {
    const h = halls.find((row) => row.id === b.hall_id);
    return h ? pick(lang, h.name_fa, h.name_en) : "";
  };
  const dates = e.starts_on ? (e.ends_on && e.ends_on !== e.starts_on ? (fa ? `از ${date(lang, e.starts_on)} تا ${date(lang, e.ends_on)}` : `from ${date(lang, e.starts_on)} to ${date(lang, e.ends_on)}`) : fa ? `در ${date(lang, e.starts_on)}` : `on ${date(lang, e.starts_on)}`) : "";
  const facts = { lang, basis, startsOn: e.starts_on, area: totalArea, day: (iso: string) => date(lang, iso), num: (n: number) => num(lang, n) };

  const sections: Array<{ key: string; title: string; body: ReactNode }> = [
    {
      key: "parties",
      title: fa ? "طرفین قرارداد" : "The parties",
      body: (
        <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">
          <Party
            title={fa ? "برگزارکننده" : "Organiser"}
            rows={[
              [fa ? "نام" : "Name", ORGANISER[lang].name],
              [fa ? "نشانی" : "Address", ORGANISER[lang].address],
              [fa ? "تلفن" : "Phone", <bdi key="p" dir="ltr">{ORGANISER.phone}</bdi>],
              [fa ? "نماینده" : "Represented by", ours ? [ours, oursRole].filter(Boolean).join(fa ? "، " : ", ") : null],
            ]}
          />
          <Party
            title={fa ? "مشارکت‌کننده" : "Exhibitor"}
            rows={[
              [fa ? "نام" : "Name", fa ? (company.legal_name ?? company.name_fa) : (company.name_en ?? company.legal_name ?? company.name_fa)],
              [fa ? "شناسهٔ ملی" : "National ID", company.national_id ? <bdi key="n" dir="ltr">{company.national_id}</bdi> : null],
              ...(company.economic_code ? ([[fa ? "کد اقتصادی" : "Economic code", <bdi key="e" dir="ltr">{company.economic_code}</bdi>]] as Array<[string, ReactNode]>) : []),
              [fa ? "نشانی" : "Address", company.address],
              [fa ? "تلفن" : "Phone", company.phone ? <bdi key="p" dir="ltr">{company.phone}</bdi> : null],
              [fa ? "نماینده" : "Represented by", signer ? [signer, signerRole].filter(Boolean).join(fa ? "، " : ", ") : null],
            ]}
          />
        </div>
      ),
    },
    {
      key: "subject",
      title: fa ? "موضوع قرارداد" : "What is agreed",
      body: (
        <>
          <p>
            {fa
              ? `برگزارکننده فضای ${booths.length > 1 ? "غرفه‌های" : "غرفهٔ"} زیر را برای «${name}»${dates ? `، ${dates}` : ""}${place.length ? ` در ${place.join("، ")}` : ""}، در اختیار مشارکت‌کننده می‌گذارد. فضا بدون تجهیزات واگذار می‌شود، مگر آنچه در «توافق‌های دیگر» آمده باشد.`
              : `The organiser gives the exhibitor the use of the stand space below for “${name}”${dates ? `, ${dates}` : ""}${place.length ? `, at ${place.join(", ")}` : ""}. The space comes without equipment, except for anything listed under “Other agreements”.`}
          </p>
          <div className="thin-scroll mt-2 overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[30rem] border-collapse print:min-w-0">
              <thead>
                <tr className="bg-black/5 [&>th]:border [&>th]:border-black/50 [&>th]:px-2 [&>th]:py-1.5 [&>th]:text-start [&>th]:font-semibold">
                  <th>{fa ? "غرفه" : "Stand"}</th>
                  <th>{fa ? "سالن" : "Hall"}</th>
                  <th>{fa ? "ابعاد (متر)" : "Size (m)"}</th>
                  <th>{fa ? "متراژ" : "Area"}</th>
                  <th>{fa ? `نرخ هر متر (${unit})` : `Rate per m² (${unit})`}</th>
                  <th>{fa ? `مبلغ (${unit})` : `Amount (${unit})`}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.boothId}>
                    <td className={cn(cell, "font-semibold")}>
                      <bdi dir="ltr">{l.code}</bdi>
                    </td>
                    <td className={cell}>{hallOf(booths[i])}</td>
                    <td className={cn(cell, "whitespace-nowrap")}>{booths[i].polygon ? "" : `${num(lang, booths[i].width, 1)} × ${num(lang, booths[i].depth, 1)}`}</td>
                    <td className={cn(cell, "whitespace-nowrap")}>{fa ? `${num(lang, l.area, 2)} متر مربع` : `${num(lang, l.area, 2)} m²`}</td>
                    <td className={cn(cell, "tabular")}>{l.rate == null ? (fa ? "قیمت توافقی" : "Agreed price") : num(lang, l.rate)}</td>
                    <td className={cn(cell, "tabular font-semibold")}>{num(lang, l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ),
    },
    {
      key: "price",
      title: fa ? "مبلغ قرارداد و پرداخت" : "Price and payment",
      body: (
        <>
          <table className="w-full border-collapse sm:w-[62%] print:w-[62%]">
            <tbody>
              {(
                [
                  [fa ? "جمع غرفه‌ها" : "Stand space", totals.gross],
                  ...(totals.discount ? [[fa ? "تخفیف" : "Discount", totals.discount]] : []),
                  ...(totals.vat ? [[fa ? `مالیات بر ارزش افزوده (${num(lang, vatRate * 100, 2)}٪)` : `VAT (${num(lang, vatRate * 100, 2)}%)`, totals.vat]] : []),
                ] as Array<[string, number]>
              ).map(([k, v]) => (
                <tr key={k}>
                  <td className={cell}>{k}</td>
                  <td className={cn(cell, "tabular text-end")}>{num(lang, v)}</td>
                </tr>
              ))}
              <tr className="bg-black/5 font-bold">
                <td className={cell}>{fa ? `مبلغ قرارداد (${unit})` : `Contract total (${unit})`}</td>
                <td className={cn(cell, "tabular text-end")}>{num(lang, totals.total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2">
            <b>{fa ? "به حروف: " : "In words: "}</b>
            {amountInWords(totals.total, lang)} {unit}
          </p>
          {plan ? (
            <>
              <p className="mt-2">{fa ? "مشارکت‌کننده مبلغ قرارداد را به این ترتیب می‌پردازد:" : "The exhibitor pays the contract total as follows:"}</p>
              <table className="mt-1.5 w-full border-collapse">
                <thead>
                  <tr className="bg-black/5 [&>th]:border [&>th]:border-black/50 [&>th]:px-2 [&>th]:py-1.5 [&>th]:text-start [&>th]:font-semibold">
                    <th>{fa ? "قسط" : "No."}</th>
                    <th>{fa ? `مبلغ (${unit})` : `Amount (${unit})`}</th>
                    <th>{fa ? "تاریخ" : "Date"}</th>
                    <th>{fa ? "روش و مشخصات" : "How"}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.map((p, i) => (
                    <tr key={i}>
                      <td className={cell}>{num(lang, i + 1)}</td>
                      <td className={cn(cell, "tabular")}>{p.amount ? num(lang, p.amount) : ""}</td>
                      <td className={cell}>{p.due ? date(lang, p.due) : ""}</td>
                      <td className={cell}>{[p.how, p.note.trim()].filter(Boolean).join(fa ? "، " : ", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="mt-2">{fullPaymentClause(lang)}</p>
          )}
        </>
      ),
    },
    ...articles.map((key) => ({ key, title: ARTICLE_TITLE[key][lang], body: <Clauses lang={lang} items={articleClauses(key, facts)} /> })),
    ...(extra.trim() ? [{ key: "extra", title: fa ? "توافق‌های دیگر" : "Other agreements", body: <p dir="auto" className="whitespace-pre-line">{extra.trim()}</p> }] : []),
    { key: "closing", title: fa ? "پیوست و نسخه‌ها" : "Attachment and copies", body: <p>{closingClause(lang)}</p> },
  ];

  return (
    <article lang={lang} dir={fa ? "rtl" : "ltr"} className="contract-sheet min-w-0 rounded-2xl border border-p-line bg-white p-5 text-black shadow-[var(--p-shadow-lg)] sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b-2 border-black pb-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="text-[1.55em] font-bold leading-snug">{fa ? "قرارداد غرفهٔ نمایشگاهی" : "Exhibition stand contract"}</h2>
          <p>{name}</p>
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-3">
          <dt className="font-semibold">{fa ? "شماره:" : "No.:"}</dt>
          <dd>{number.trim() ? <bdi dir="ltr">{number}</bdi> : <Blank />}</dd>
          <dt className="font-semibold">{fa ? "تاریخ:" : "Date:"}</dt>
          <dd>{date(lang, day)}</dd>
        </dl>
      </header>

      {sections.map((s, i) => (
        <section key={s.key} className={cn("mt-4", s.key === "parties" && "break-inside-avoid")}>
          <h3 className="mb-1 font-bold">
            {fa ? `مادهٔ ${num(lang, i + 1)}: ` : `${i + 1}. `}
            {s.title}
          </h3>
          {s.body}
        </section>
      ))}

      <footer className="mt-8 grid break-inside-avoid grid-cols-2 gap-8 text-center">
        {[
          [fa ? "مهر و امضای برگزارکننده" : "Organiser: stamp and signature", ours, oursRole],
          [fa ? "مهر و امضای مشارکت‌کننده" : "Exhibitor: stamp and signature", signer, signerRole],
        ].map(([label, who, role]) => (
          <div key={label}>
            <p className="font-semibold">{label}</p>
            <p dir="auto">{who ? [who, role].filter(Boolean).join(fa ? "، " : ", ") : "\u00a0"}</p>
            <div className="mt-20 border-t border-black/60" />
          </div>
        ))}
      </footer>
    </article>
  );
}

function Party({ title, rows }: { title: string; rows: Array<[string, ReactNode]> }) {
  return (
    <div className="border border-black/50 p-3">
      <p className="mb-1 font-bold">{title}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="whitespace-nowrap">{k}:</dt>
            <dd className="min-w-0 break-words font-medium">
              {typeof v === "string" && v ? <bdi>{v}</bdi> : v || <Blank wide />}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Clauses({ lang, items }: { lang: ContractLang; items: readonly string[] }) {
  if (items.length === 1) return <p>{items[0]}</p>;
  return (
    <ol className="grid gap-1">
      {items.map((text, i) => (
        <li key={i} className="flex gap-2">
          <span className="shrink-0 font-semibold">{lang === "fa" ? `${num(lang, i + 1)})` : `${i + 1})`}</span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}
