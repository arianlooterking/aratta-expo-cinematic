"use client";

import { LayoutDashboard, UserRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useExhibition } from "./ExhibitionProvider";
import { MyHome } from "./MyHome";
import { Overview } from "./Overview";
import { usePersistentState, usePortal } from "./PortalProvider";
import { Segmented } from "./ui";

/** Everybody starts at their own desk; the whole exhibition is one tap away, and the last choice is kept. */
export function Home() {
  const { lang, can, user } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const router = useRouter();
  const asked = useSearchParams()?.get("view");
  const [kept, keep] = usePersistentState<"desk" | "overview">(`aratta.portal.home.view.${user.id}`, "desk");
  const overview = asked ? asked === "overview" : kept === "overview";
  const base = `/${lang}/staff`;
  // The address always tells which one is open, so lessons and links agree with the screen.
  useEffect(() => {
    if (!asked && kept === "overview") router.replace(`${base}?view=overview`, { scroll: false });
  }, [asked, kept, router, base]);

  // Nothing to work on yet: managers get the first steps of setting up.
  if (x.ready && !x.exhibition && can.manage) return <Overview />;
  const choose = (view: "desk" | "overview") => {
    keep(view);
    router.replace(view === "overview" ? `${base}?view=overview` : base, { scroll: false });
  };
  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:pt-6">
        <Segmented
          className="max-sm:flex max-sm:[&>button]:flex-1"
          value={overview ? "overview" : "desk"}
          onChange={choose}
          options={[
            { value: "desk", label: fa ? "میز کار من" : "My desk", icon: <UserRound className="size-4" aria-hidden /> },
            { value: "overview", label: fa ? "نمای کلی نمایشگاه" : "Exhibition overview", icon: <LayoutDashboard className="size-4" aria-hidden /> },
          ]}
        />
      </div>
      {overview ? <Overview /> : <MyHome />}
    </>
  );
}
