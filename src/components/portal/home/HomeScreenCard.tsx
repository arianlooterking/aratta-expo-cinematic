"use client";

import { Copy, Download, TriangleAlert } from "lucide-react";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { InstallSteps } from "@/components/native/InstallSteps";
import { deviceKind, insideAnotherApp, installState, promptInstall, subscribeInstall } from "@/lib/install-prompt";
import { isNativeApp } from "@/lib/native/app";
import { useNow, usePersistentState, usePortal } from "../PortalProvider";
import { Button, Card, Sheet } from "../ui";

const LATER_DAYS = 7;
const none = () => () => {};

/** On a phone whose browser has the portal open: put it on the home screen, so it opens like any other app. */
export function HomeScreenCard() {
  const { lang, toast } = usePortal();
  const fa = lang === "fa";
  const now = useNow();
  const state = useSyncExternalStore(subscribeInstall, installState, () => "installed" as const);
  const device = useSyncExternalStore(none, () => (isNativeApp() ? "computer" : deviceKind(navigator.userAgent, navigator.maxTouchPoints)), () => "computer" as const);
  const elsewhere = useSyncExternalStore(none, () => insideAnotherApp(navigator.userAgent), () => false);
  const [later, setLater] = usePersistentState<string>("aratta.portal.install.later", "");
  const [showing, setShowing] = useState(false);
  if (!now || state === "installed" || device === "computer" || Number(later) > now) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/${lang}/staff`);
      toast(fa ? "نشانی کپی شد" : "Address copied");
    } catch {
      toast(fa ? "کپی نشد. نشانی را خودتان بنویسید." : "Couldn't copy. Please type the address.");
    }
  };
  const install = async () => {
    // Android offers its own window; everywhere else the steps are shown.
    if (state === "ready") await promptInstall();
    else setShowing(true);
  };
  return (
    <>
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Image src="/staff-app/icon-192.png" alt="" width={48} height={48} className="size-12 shrink-0 rounded-[13px]" />
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-6">{fa ? "اَرَتَ را روی صفحه گوشی بگذارید" : "Put Aratta on your home screen"}</p>
            <p className="text-[13px] leading-5 text-p-ink-3">{fa ? "با یک ضربه و تمام صفحه باز می شود، مثل بقیه اپ ها." : "It opens full screen with one tap, like your other apps."}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button tone="primary" icon={<Download className="size-4" />} onClick={() => void install()} className="max-sm:flex-1">
            {state === "ready" ? (fa ? "نصب" : "Install") : fa ? "نشانم بده" : "Show me how"}
          </Button>
          <Button onClick={() => setLater(String(now + LATER_DAYS * 86_400_000))} className="max-sm:flex-1">
            {fa ? "بعدا" : "Later"}
          </Button>
        </div>
      </Card>
      <Sheet open={showing} onClose={() => setShowing(false)} closeLabel={fa ? "بستن" : "Close"} title={fa ? "اَرَتَ روی صفحه گوشی" : "Aratta on your home screen"}>
        <div className="grid gap-5">
          {elsewhere ? (
            <div className="grid gap-3 rounded-2xl bg-p-warn-soft p-4">
              <p className="flex gap-2.5 text-sm leading-6">
                <TriangleAlert className="mt-0.5 size-5 shrink-0 text-p-warn" aria-hidden />
                {device === "iphone"
                  ? fa
                    ? "این صفحه داخل یک اپ دیگر باز شده و از این جا نمی شود نصبش کرد. نشانی را کپی کنید و در Safari باز کنید."
                    : "This page is open inside another app and can't be installed from here. Copy the address and open it in Safari."
                  : fa
                    ? "این صفحه داخل یک اپ دیگر باز شده و از این جا نمی شود نصبش کرد. نشانی را کپی کنید و در Chrome باز کنید."
                    : "This page is open inside another app and can't be installed from here. Copy the address and open it in Chrome."}
              </p>
              <Button icon={<Copy className="size-4" />} onClick={() => void copy()}>
                {fa ? "کپی نشانی" : "Copy the address"}
              </Button>
            </div>
          ) : null}
          <InstallSteps lang={lang} device={device} text="text-p-ink-2" mark="bg-p-brand-soft text-p-brand" />
        </div>
      </Sheet>
    </>
  );
}
