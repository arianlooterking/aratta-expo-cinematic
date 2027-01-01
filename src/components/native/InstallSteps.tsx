import { Ellipsis, EllipsisVertical, LogIn, MonitorDown, PanelTop, PanelsTopLeft, Share, SquarePlus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Device } from "@/lib/install-prompt";
import type { Lang } from "@/lib/lang";

/** The words on the phone's own buttons stay as the phone writes them. */
function Menu({ children }: { children: string }) {
  return (
    <bdi dir="ltr" className="font-semibold">
      {children}
    </bdi>
  );
}

type Step = { icon: LucideIcon; text: Record<Lang, ReactNode> };

const signIn: Record<Lang, ReactNode> = {
  fa: <>نشان اَرَتَ کنار بقیه اپ ها می آید. از آن باز کنید و یک بار وارد شوید.</>,
  en: <>The Aratta icon appears with your other apps. Open it from there and sign in once.</>,
};

const steps: Record<Device, Step[]> = {
  iphone: [
    {
      icon: Ellipsis,
      text: {
        fa: <>در Safari، سه نقطه کنار آدرس را بزنید و بعد <Menu>Share</Menu> را. در آیفون های قدیمی تر خود نشان <Menu>Share</Menu> پایین صفحه است.</>,
        en: <>In Safari, tap the three dots beside the address, then <Menu>Share</Menu>. Older iPhones show the <Menu>Share</Menu> button itself at the bottom.</>,
      },
    },
    {
      icon: Share,
      text: {
        fa: <>فهرست را کمی بالا بکشید و <Menu>Add to Home Screen</Menu> را بزنید.</>,
        en: <>Scroll the list a little and tap <Menu>Add to Home Screen</Menu>.</>,
      },
    },
    {
      icon: SquarePlus,
      text: {
        fa: <>اگر گزینه <Menu>Open as Web App</Menu> را دیدید روشن بماند. بعد <Menu>Add</Menu> را بزنید.</>,
        en: <>If you see <Menu>Open as Web App</Menu>, leave it on. Then tap <Menu>Add</Menu>.</>,
      },
    },
    { icon: LogIn, text: signIn },
  ],
  android: [
    {
      icon: EllipsisVertical,
      text: {
        fa: <>در Chrome، سه نقطه بالای صفحه را بزنید.</>,
        en: <>In Chrome, tap the three dots at the top.</>,
      },
    },
    {
      icon: SquarePlus,
      text: {
        fa: <><Menu>Add to Home screen</Menu> یا <Menu>Install app</Menu> را بزنید و بعد <Menu>Install</Menu> را. در گوشی فارسی: افزودن به صفحه اصلی.</>,
        en: <>Tap <Menu>Add to Home screen</Menu> or <Menu>Install app</Menu>, then <Menu>Install</Menu>.</>,
      },
    },
    { icon: LogIn, text: signIn },
  ],
  computer: [
    { icon: PanelTop, text: { fa: <>این صفحه را در Chrome یا Edge باز کنید.</>, en: <>Open this page in Chrome or Edge.</> } },
    {
      icon: MonitorDown,
      text: {
        fa: <>نشان نصب را در انتهای نوار آدرس بزنید، یا از منوی مرورگر <Menu>Install</Menu> را انتخاب کنید.</>,
        en: <>Press the install icon at the end of the address bar, or choose <Menu>Install</Menu> from the browser&apos;s menu.</>,
      },
    },
    {
      icon: PanelsTopLeft,
      text: {
        fa: <>پورتال در پنجره خودش باز می شود و در منوی برنامه ها و نوار وظیفه می ماند.</>,
        en: <>The portal opens in its own window and stays in your apps and taskbar.</>,
      },
    },
  ],
};

/** How to put the portal on the home screen, with the sign to look for at each step. */
export function InstallSteps({ lang, device, text, mark, className }: { lang: Lang; device: Device; text: string; mark: string; className?: string }) {
  return (
    <ol className={cn("grid gap-4", className)}>
      {steps[device].map(({ icon: Icon, text: words }, i) => (
        <li key={i} className={cn("flex gap-3 text-sm leading-7", text)}>
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", mark)}>
            <Icon aria-hidden className="size-5" />
          </span>
          <span className="min-w-0 pt-1">{words[lang]}</span>
        </li>
      ))}
    </ol>
  );
}
