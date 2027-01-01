// Ready-made jobs for the "new task" form, so giving somebody work takes a tap
// instead of typing. Each phase of an exhibition has its own.
import type { Phase } from "./metrics";

export type TaskIdea = { key: string; fa: string; en: string };

const IDEAS = {
  call: { fa: "تماس با شرکت ها و پیگیری ثبت نام", en: "Call companies and follow up on registration" },
  papers: { fa: "گرفتن فرم ثبت نام و مدارک شرکت", en: "Collect the registration form and papers" },
  furniture: { fa: "گرفتن فهرست تجهیزات غرفه", en: "Get the booth's furniture list" },
  payment: { fa: "پیگیری پرداخت", en: "Follow up on the payment" },
  stand: { fa: "بازدید از غرفه سازی", en: "Check the stand build" },
  deliver: { fa: "تحویل تجهیزات به غرفه", en: "Deliver the furniture to the booth" },
  visit: { fa: "سر زدن به غرفه ها و پرسیدن نیازها", en: "Visit the booths and ask what they need" },
  collect: { fa: "جمع آوری تجهیزات از غرفه", en: "Collect the furniture from the booth" },
  clear: { fa: "تخلیه و تحویل غرفه", en: "Clear and hand back the booth" },
} satisfies Record<string, { fa: string; en: string }>;

const BY_PHASE: Record<Phase, Array<keyof typeof IDEAS>> = {
  planning: ["call", "papers", "furniture", "payment"],
  build: ["stand", "deliver", "furniture", "payment"],
  show: ["visit", "deliver", "payment"],
  strike: ["collect", "clear", "payment"],
  after: ["collect", "payment", "call"],
};

export function taskIdeas(phase: Phase): TaskIdea[] {
  return BY_PHASE[phase].map((key) => ({ key, ...IDEAS[key] }));
}

/** What colleagues ask each other for in the team chat. */
export const REQUESTS: readonly TaskIdea[] = [
  { key: "furniture", fa: "تجهیزات لازم دارم", en: "I need furniture" },
  { key: "help", fa: "در سالن کمک لازم دارم", en: "I need help in the hall" },
  { key: "call", fa: "با این شرکت تماس بگیرید", en: "Please call this company" },
  { key: "paper", fa: "این مدرک را بفرستید", en: "Please send this paper" },
  { key: "check", fa: "این را بررسی و تایید کنید", en: "Please check and approve this" },
  { key: "fix", fa: "این مشکل را حل کنید", en: "Please fix this problem" },
];
