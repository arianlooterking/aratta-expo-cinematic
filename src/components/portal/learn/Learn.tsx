"use client";

import { Award, ClipboardList, GraduationCap, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { StaffMember } from "@/lib/portal/types";
import { PageHeader } from "../crm/shared";
import { useHomeCollection, usePortal } from "../PortalProvider";
import { Segmented, Skeleton } from "../ui";
import { Badges } from "./Badges";
import { useLearning } from "./LearningProvider";
import { Lessons } from "./Lessons";
import { PersonRecord, Record } from "./Record";
import { TeamLearning } from "./TeamLearning";
import { useAchievements } from "./useWork";

type Tab = "lessons" | "badges" | "record" | "team";

export function Learn() {
  const { lang, can, home } = usePortal();
  const fa = lang === "fa";
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = params.get("tab") as Tab | null;
  const tabs: Tab[] = ["lessons", "badges", "record", ...(can.manage ? (["team"] as const) : [])];
  const tab: Tab = asked && tabs.includes(asked) ? asked : "lessons";
  const person = can.manage ? params.get("person") : null;
  const me = useHomeCollection("staff_members").rows.find((s) => s.id === home.user.id) ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:py-7 print:max-w-none print:p-0">
      {person ? (
        <PersonRecord id={person} />
      ) : (
        <>
          <div className="print:hidden">
            <PageHeader
              title={fa ? "آموزش و نشان ها" : "Learning and badges"}
              hint={fa ? "قدم به قدم یاد بگیرید، بدون نگرانی تمرین کنید و پیشرفت خودتان را ببینید." : "Learn step by step, practise without worry and see how you're getting on."}
            />
          </div>
          <div className="thin-scroll -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 print:hidden">
            <Segmented<Tab>
              value={tab}
              onChange={(next) => router.replace(next === "lessons" ? pathname : `${pathname}?tab=${next}`, { scroll: false })}
              options={[
                { value: "lessons", label: fa ? "درس ها" : "Lessons", icon: <GraduationCap className="size-4" /> },
                { value: "badges", label: fa ? "نشان ها" : "Badges", icon: <Award className="size-4" /> },
                { value: "record", label: fa ? "کارنامه من" : "My record", icon: <ClipboardList className="size-4" /> },
                ...(can.manage ? [{ value: "team" as const, label: fa ? "همکاران" : "Team", icon: <Users className="size-4" /> }] : []),
              ]}
            />
          </div>
          {tab === "lessons" ? <Lessons /> : tab === "team" ? <TeamLearning /> : me ? <Mine me={me} tab={tab} /> : <Skeleton className="h-64" />}
        </>
      )}
    </div>
  );
}

function Mine({ me, tab }: { me: StaffMember; tab: "badges" | "record" }) {
  const { progress } = useLearning();
  const a = useAchievements(me, progress);
  if (a.status === "loading" || !a.now) return <Skeleton className="h-64" />;
  return tab === "badges" ? <Badges a={a} /> : <Record person={me} a={a} />;
}
