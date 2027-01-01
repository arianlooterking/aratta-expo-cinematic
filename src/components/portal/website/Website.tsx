"use client";

import { CalendarDays, ExternalLink, Images, Inbox, LayoutTemplate, Newspaper } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { canManageWebsite } from "@/lib/portal/website";
import { num } from "@/lib/portal/format";
import { PageHeader } from "../crm/shared";
import { usePortal } from "../PortalProvider";
import { Button, Segmented } from "../ui";
import { Inquiries } from "./Inquiries";
import { Listings } from "./Listings";
import { NewsDesk } from "./NewsDesk";
import { useNewInquiryCount } from "./useWebsite";
import { ContentDesk } from "./content/ContentDesk";
import { MediaLibrary } from "./content/MediaLibrary";

type Tab = "requests" | "content" | "media" | "news" | "exhibitions";
const TABS: Tab[] = ["requests", "content", "media", "news", "exhibitions"];

/** Everything between the portal and the public website, in one place. */
export function Website() {
  const { lang, user } = usePortal();
  const fa = lang === "fa";
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const waiting = useNewInquiryCount();
  const wanted = params.get("tab") as Tab | null;
  const tab: Tab = wanted && TABS.includes(wanted) ? wanted : "requests";
  const setTab = (next: Tab) => router.replace(next === "requests" ? pathname : `${pathname}?tab=${next}`, { scroll: false });

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:py-7">
      <PageHeader
        eyebrow={fa ? "سایت عمومی" : "Public website"}
        title={fa ? "وب سایت" : "Website"}
        hint={fa ? "به درخواست های سایت پاسخ بدهید، متن ها، عکس ها، فیلم ها و بخش های صفحه اول را تنظیم کنید، خبر منتشر کنید و نمایشگاه های روی سایت را انتخاب کنید." : "Answer requests from the website, arrange the home page texts, pictures, films and sections, publish news and choose which exhibitions it shows."}
        actions={
          <a href={`/${lang}`} target="_blank" rel="noreferrer">
            <Button icon={<ExternalLink className="size-4" />} tabIndex={-1}>
              {fa ? "دیدن سایت" : "Open the website"}
            </Button>
          </a>
        }
      />
      <div className="thin-scroll -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" data-tour="website-tabs">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "requests",
              icon: <Inbox className="size-4" />,
              label: (
                <>
                  {fa ? "درخواست ها" : "Requests"}
                  {waiting ? <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-p-danger px-1.5 text-[11px] font-bold text-white">{num(lang, waiting)}</span> : null}
                </>
              ),
            },
            { value: "content", label: fa ? "صفحه اول و بخش ها" : "Home page", icon: <LayoutTemplate className="size-4" /> },
            { value: "media", label: fa ? "عکس و فیلم" : "Media", icon: <Images className="size-4" /> },
            { value: "news", label: fa ? "خبرها" : "News", icon: <Newspaper className="size-4" /> },
            { value: "exhibitions", label: fa ? "نمایشگاه ها" : "Exhibitions", icon: <CalendarDays className="size-4" /> },
          ]}
        />
      </div>
      <div data-tour="website-body">
        {tab === "requests" ? <Inquiries openId={params.get("inquiry")} /> : null}
        {tab === "content" ? <ContentDesk /> : null}
        {tab === "media" ? <MediaLibrary /> : null}
        {tab === "news" ? <NewsDesk canPublish={canManageWebsite(user)} /> : null}
        {tab === "exhibitions" ? <Listings /> : null}
      </div>
    </div>
  );
}
