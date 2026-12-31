"use client";

import Link from "next/link";
import { ArrowDown, CalendarClock, CalendarPlus, Download, Expand, FileText, MapPin, Megaphone, Newspaper, PenLine, Phone, Play, Ruler, Send, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "@/app/exhibition-opening.css";
import { telHref } from "@/data/site-nav";
import { prefersLessMotion } from "@/lib/hero-motion";
import { weekdayRange, type CalendarCard } from "@/lib/public-calendar";

type Props = {
  item: CalendarCard;
  lang: "fa" | "en";
  /** The pinned official notice, first thing on the screen while it is pinned. */
  notice?: { title: string; href: string } | null;
  /** Takes the visitor to the start of the booth build. */
  onContinue: () => void;
};

const digits = (value: string | number, fa: boolean) => (fa ? String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : String(value));

/**
 * The next exhibition, first thing on the home page: its official poster as a backlit panel
 * standing in the hall, with the dates, the place, the registration form and the booth request
 * beside it. Everything here comes from the exhibition calendar, so the next edition takes over
 * by itself. The booth hero behind it comes into focus as this scrolls away.
 */
export function ExhibitionOpening({ item, lang, notice = null, onContinue }: Props) {
  const fa = lang === "fa";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const standRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const viewer = useRef<HTMLDialogElement | null>(null);

  const poster = item.poster!;
  const title = item.shortName ?? item.name;
  // The short name in brackets at the end of the full name repeats the title above it.
  const fullName = item.shortName ? item.name.replace(/\s*\([^)]*\)\s*$/, "") : null;
  const form = item.documents?.find((d) => d.type === "PDF");
  const small = poster.web ? `${poster.web}-640.webp` : poster.src;
  const large = poster.web ? `${poster.web}-1240.webp` : poster.src;
  const srcSet = poster.web ? `${small} 640w, ${large} 1240w` : undefined;
  const days = item.daysToOpen;
  const countdown =
    item.status === "live" ? (fa ? "در حال برگزاری" : "Open now") : days === null ? null : days === 0 ? (fa ? "امروز افتتاح می‌شود" : "Opens today") : null;
  const posterAlt = fa ? `پوستر رسمی ${item.name}` : `Official poster of the ${item.name} (in Persian)`;

  useEffect(() => {
    const root = rootRef.current;
    const stand = standRef.current;
    const tilt = tiltRef.current;
    if (!root || !stand || !tilt || prefersLessMotion()) return;
    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      // The poster leaves a little slower than the text: the two have depth between them.
      gsap.fromTo(stand, { yPercent: 0 }, { yPercent: 9, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.7 } });
    }, root);

    // The panel turns a few degrees with the pointer and its glass catches the light.
    let stop = () => {};
    if (window.matchMedia("(pointer: fine)").matches) {
      const turn = { x: 0, y: 0, glare: 0 };
      const apply = () => {
        tilt.style.setProperty("--turn-x", `${turn.x.toFixed(3)}deg`);
        tilt.style.setProperty("--turn-y", `${turn.y.toFixed(3)}deg`);
        tilt.style.setProperty("--glare", `${turn.glare.toFixed(2)}%`);
      };
      const turnX = gsap.quickTo(turn, "x", { duration: 1.2, ease: "power3.out", onUpdate: apply });
      const turnY = gsap.quickTo(turn, "y", { duration: 1.2, ease: "power3.out", onUpdate: apply });
      const glare = gsap.quickTo(turn, "glare", { duration: 1.4, ease: "power3.out", onUpdate: apply });
      const onMove = (event: PointerEvent) => {
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        turnY(x * 6);
        turnX(y * -4);
        glare(x * 90);
      };
      root.addEventListener("pointermove", onMove, { passive: true });
      stop = () => root.removeEventListener("pointermove", onMove);
    }
    return () => {
      stop();
      context.revert();
    };
  }, []);

  return (
    <div ref={rootRef} dir={fa ? "rtl" : "ltr"} className="xo" aria-labelledby="xo-title" role="region">
      <div className="xo__grid">
        <div className="xo__copy">
          {notice ? (
            <Link href={notice.href} className="xo__rise xo__notice" style={{ ["--i" as string]: 0 }}>
              <Megaphone size={18} aria-hidden="true" />
              <span>{notice.title}</span>
              <span className="xo__notice-more">{fa ? "متن اطلاعیه" : "Read it"}</span>
            </Link>
          ) : null}
          <p className="xo__rise xo__status" style={{ ["--i" as string]: 0 }}>
            <span className="xo__live">
              <span className="xo__dot" aria-hidden="true" />
              {item.status === "live" ? (fa ? "در حال برگزاری" : "Happening now") : item.registrationOpen ? (fa ? "ثبت‌نام باز است" : "Registration is open") : fa ? "نمایشگاه بعدی" : "Next exhibition"}
            </span>
            {item.status !== "live" && days !== null && days > 0 ? (
              <span className="xo__days">
                <strong>{digits(days, fa)}</strong> {fa ? "روز تا افتتاح" : days === 1 ? "day to opening" : "days to opening"}
              </span>
            ) : countdown && item.status !== "live" ? (
              <span className="xo__days">{countdown}</span>
            ) : null}
          </p>

          <h2 id="xo-title" className="xo__rise xo__title" style={{ ["--i" as string]: 1 }}>
            <span className="xo__gold">{digits(title, fa)}</span>
          </h2>
          {fullName ? (
            <p className="xo__rise xo__name" style={{ ["--i" as string]: 2 }}>
              {fullName}
            </p>
          ) : null}

          <div className="xo__rise xo__card" style={{ ["--i" as string]: 3 }}>
            <dl className="xo__facts">
              <div>
                <dt>
                  <CalendarClock size={16} aria-hidden="true" />
                  {fa ? "زمان" : "Dates"}
                </dt>
                <dd>{item.dateText}</dd>
                <dd className="xo__sub">{weekdayRange(lang, item.startsOn!, item.endsOn)}</dd>
              </div>
              <div>
                <dt>
                  <MapPin size={16} aria-hidden="true" />
                  {fa ? "مکان" : "Place"}
                </dt>
                <dd>{item.city}</dd>
                <dd className="xo__sub">{item.venue}</dd>
              </div>
              {item.stand ? (
                <div>
                  <dt>
                    <Ruler size={16} aria-hidden="true" />
                    {fa ? "غرفه" : "Stands"}
                  </dt>
                  <dd>{item.stand.size}</dd>
                  <dd className="xo__sub">{item.stand.note}</dd>
                </div>
              ) : null}
            </dl>

            {form ? (
              <div className="xo__form">
                {form.preview ? (
                  <span className="xo__sheet" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={form.preview} alt="" width={320} height={452} loading="lazy" decoding="async" />
                  </span>
                ) : (
                  <FileText size={26} aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="xo__form-name">{fa ? "فرم رسمی ثبت‌نام" : "Official registration form"}</span>
                  <span className="xo__sub">
                    {[
                      form.pages ? (fa ? `${digits(form.pages, true)} صفحه` : `${form.pages} pages`) : null,
                      form.type,
                      fa ? digits(form.size, true).replace("MB", "مگابایت").replace("KB", "کیلوبایت").replace(".", "٫") : form.size,
                    ]
                      .filter((part) => part !== null)
                      .map((part, index) => (
                        <span key={part}>
                          {index ? " · " : null}
                          <bdi>{part}</bdi>
                        </span>
                      ))}
                  </span>
                </span>
                {form.fillHref ? (
                  <Link href={form.fillHref} className="xo__form-fill">
                    <PenLine size={17} aria-hidden="true" />
                    <span>{fa ? "پر کردن در سایت" : "Fill in online"}</span>
                  </Link>
                ) : null}
                <a href={form.href} download={form.fileName} className="xo__form-get" aria-label={fa ? "دانلود فرم" : "Download the form"}>
                  <Download size={17} aria-hidden="true" />
                  <span>{fa ? "دانلود" : "Download"}</span>
                </a>
              </div>
            ) : null}
          </div>

          <div className="xo__rise xo__actions" style={{ ["--i" as string]: 4 }}>
            <Link href={`/${lang}/registration?for=${encodeURIComponent(item.key)}#booth-request`} className="liquid-button liquid-button--gold xo__button xo__button--main">
              <Send size={18} aria-hidden="true" />
              {fa ? "درخواست غرفه" : "Request a booth"}
            </Link>
            {item.sourceHref ? (
              <Link href={item.sourceHref} className="xo__button xo__button--quiet">
                <Newspaper size={17} aria-hidden="true" />
                {fa ? "خبر و شرایط" : "News and terms"}
              </Link>
            ) : null}
            {item.icsHref ? (
              <a href={item.icsHref} download={`${item.key}.ics`} className="xo__button xo__button--quiet">
                <CalendarPlus size={17} aria-hidden="true" />
                {fa ? "افزودن به تقویم" : "Add to calendar"}
              </a>
            ) : null}
          </div>
          {item.phones?.length ? (
            <p className="xo__rise xo__phones" style={{ ["--i" as string]: 5 }}>
              <span className="xo__phones-label">
                <Phone size={15} aria-hidden="true" />
                {fa ? "ثبت‌نام و رزرو غرفه:" : "Registration and stands:"}
              </span>
              {item.phones.map((phone) => (
                <a key={phone} href={telHref(phone)} dir="ltr">
                  {digits(phone.replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3"), fa)}
                </a>
              ))}
            </p>
          ) : null}
        </div>

        <div className="xo__stand" ref={standRef}>
          <div className="xo__scene">
            {/* The light the panel throws on the hall around it, and the panel itself mirrored in the floor. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="xo__halo" src={small} alt="" aria-hidden="true" width={640} height={905} decoding="async" />
            <div className="xo__tilt" ref={tiltRef}>
              <button type="button" className="xo__panel" onClick={() => viewer.current?.showModal()} aria-label={fa ? `بزرگ‌نمایی ${posterAlt}` : `Enlarge: ${posterAlt}`}>
                <span className="xo__print">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={small} srcSet={srcSet} sizes="(min-width: 1024px) 34rem, 78vw" alt={posterAlt} width={poster.width} height={poster.height} fetchPriority="high" decoding="async" />
                  <span className="xo__glare" aria-hidden="true" />
                </span>
                <span className="xo__zoom" aria-hidden="true">
                  <Expand size={16} />
                </span>
              </button>
              <div className="xo__mirror" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={small} alt="" width={640} height={905} loading="lazy" decoding="async" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <button type="button" className="xo__next" onClick={onContinue}>
        <span className="xo__play" aria-hidden="true">
          <Play size={13} fill="currentColor" />
        </span>
        <span>{fa ? "از زمین خالی تا روز افتتاح" : "From bare floor to opening day"}</span>
        <ArrowDown size={16} aria-hidden="true" />
      </button>

      <dialog ref={viewer} className="xo__viewer" aria-label={posterAlt} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div className="xo__viewer-bar">
          <a href={poster.src} download className="xo__button xo__button--quiet">
            <Download size={17} aria-hidden="true" />
            {fa ? "دانلود پوستر" : "Download the poster"}
          </a>
          <button type="button" className="xo__button xo__button--quiet" onClick={() => viewer.current?.close()}>
            <X size={17} aria-hidden="true" />
            {fa ? "بستن" : "Close"}
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={large} alt={posterAlt} width={1240} height={1753} loading="lazy" />
      </dialog>
    </div>
  );
}
