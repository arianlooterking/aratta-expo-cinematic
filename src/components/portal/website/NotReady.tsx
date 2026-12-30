"use client";

import { CloudOff, DatabaseZap } from "lucide-react";
import { isLastingError } from "@/lib/portal/store";
import { usePortal } from "../PortalProvider";
import { Card, Empty } from "../ui";

/** Shown when the database does not have this part yet, or could not be reached. */
export function NotReady({ error, note }: { error: string | null; note?: string }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  if (!isLastingError(error))
    return (
      <Card role="status">
        <Empty
          icon={<CloudOff className="size-5" />}
          title={fa ? "این فهرست نرسید" : "This list didn't arrive"}
          hint={fa ? "اینترنت را بررسی کنید. پورتال خودش دوباره تلاش می کند." : "Check your internet. The portal keeps trying by itself."}
        />
      </Card>
    );
  return (
    <Card>
      <Empty
        icon={<DatabaseZap className="size-5" />}
        title={fa ? "این بخش هنوز به پایگاه داده وصل نشده است" : "This part isn't connected to the database yet"}
        hint={
          can.admin
            ? `${fa ? "آخرین به روزرسانی پایگاه داده را اجرا کنید؛ بعد این صفحه خودش پر می شود." : "Run the latest database update and this page fills itself."}${note ? ` ${note}` : ""}`
            : fa
              ? "به مدیر سامانه خبر بدهید."
              : "Tell the administrator."
        }
      />
    </Card>
  );
}
