import type { AskProblem } from "@/lib/assistant/conversation";

/** What the person reads when no answer came. */
export const problems: Record<AskProblem | "rounds" | "stopped", { fa: string; en: string }> = {
  offline: { fa: "اتصال اینترنت برقرار نیست. پیام شما مانده است.", en: "There's no connection. Your message is kept." },
  busy: { fa: "سرویس هوش مصنوعی الان شلوغ است. کمی بعد دوباره امتحان کنید.", en: "The AI service is busy. Try again in a moment." },
  timeout: { fa: "سرویس هوش مصنوعی دیر پاسخ داد.", en: "The AI service took too long." },
  off: { fa: "سرویس هوش مصنوعی وصل نیست. به مدیر سامانه خبر بدهید.", en: "The AI service isn't connected. Tell the administrator." },
  "sign-in": { fa: "دوباره وارد پورتال شوید.", en: "Sign in to the portal again." },
  database: { fa: "پایگاه داده پاسخ نمی دهد. کمی بعد دوباره امتحان کنید.", en: "The database isn't answering. Try again in a moment." },
  "too-long": { fa: "گفتگو یا فایل برای سرویس بزرگ است. گفتگوی تازه ای شروع کنید یا فایل کوچک تری بفرستید.", en: "The talk or a file is too long for the service. Start a new talk or use a smaller file." },
  failed: { fa: "پاسخی نرسید.", en: "No answer came back." },
  rounds: { fa: "این درخواست خیلی بزرگ شد. آن را در چند پیام بفرستید.", en: "This request got too big. Send it in several messages." },
  stopped: { fa: "متوقف شد.", en: "Stopped." },
};

/** The AI sometimes writes Markdown although it was asked not to. */
export const plain = (text: string) => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,6}\s+/gm, "").trim();
