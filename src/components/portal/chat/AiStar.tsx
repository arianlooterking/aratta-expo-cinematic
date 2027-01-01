"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import type { StaffMember } from "@/lib/portal/types";
import { StaffAvatar } from "../people";

/** The portal's own sign for words an AI wrote: a four-pointed star with a small one beside it. */
export function AiStar({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-5 shrink-0", className)}>
      <defs>
        <linearGradient id={id} x1="2" y1="22" x2="21" y2="3" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0f9d8a" />
          <stop offset=".5" stopColor="#3d7fe0" />
          <stop offset="1" stopColor="#8a5be0" />
        </linearGradient>
      </defs>
      <path d="M10.5 4.5c.9 5 3.1 7.3 8 8.2-4.9.9-7.1 3.2-8 8.2-.9-5-3.1-7.3-8-8.2 4.9-.9 7.1-3.2 8-8.2z" fill={`url(#${id})`} />
      <path d="M18.6 2c.35 2 1.2 2.9 3.2 3.2-2 .35-2.85 1.2-3.2 3.2-.35-2-1.2-2.85-3.2-3.2 2-.3 2.85-1.2 3.2-3.2z" fill={`url(#${id})`} />
    </svg>
  );
}

/** A colleague's picture with the star on it: their assistant speaks, not they. */
export function AssistantAvatar({ staff, size = 36 }: { staff: Pick<StaffMember, "id" | "display_name" | "email" | "avatar_url"> | null | undefined; size?: number }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span className="ai-ring block rounded-full p-[2px]">
        <StaffAvatar staff={staff} size={size - 4} />
      </span>
      <span className="absolute -bottom-1 -end-1 grid size-[18px] place-items-center rounded-full bg-p-surface shadow-[var(--p-shadow)] ring-1 ring-p-line">
        <AiStar className="size-3.5" />
      </span>
    </span>
  );
}
