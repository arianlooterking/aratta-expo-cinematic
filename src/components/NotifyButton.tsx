"use client";

import { BellRing } from "lucide-react";
import { QuickRequest } from "@/components/requests/QuickRequest";
import type { CalendarCard } from "@/lib/public-calendar";

/** "Tell me when the dates are out", for one exhibition. */
export function NotifyButton({ item, lang, className }: { item: Pick<CalendarCard, "name" | "mailto">; lang: "fa" | "en"; className: string }) {
  const fa = lang === "fa";
  return (
    <QuickRequest
      lang={lang}
      kind="notify"
      exhibition={item.name}
      title={fa ? "از این نمایشگاه باخبر شوید" : "Hear about this exhibition"}
      intro={fa ? "تاریخ، ثبت نام و خبرهای این نمایشگاه را همکاران اَرَتَ به شما اطلاع می‌دهند." : "The Aratta team will tell you about its dates, registration and news."}
      message={fa ? "لطفا تاریخ و خبرهای این نمایشگاه را به من اطلاع دهید." : "Please tell me about the dates and news of this exhibition."}
      mailto={item.mailto}
      className={className}
    >
      <BellRing size={17} />
      {fa ? "خبرم کنید" : "Notify me"}
    </QuickRequest>
  );
}
