"use client";

import { DatabaseZap } from "lucide-react";
import { usePortal } from "../PortalProvider";
import { Card, Empty } from "../ui";

/** Shown when the database does not have this part yet, or cannot be reached. */
export function NotReady() {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  return (
    <Card>
      <Empty
        icon={<DatabaseZap className="size-5" />}
        title={fa ? "این بخش هنوز به پایگاه داده وصل نشده است" : "This part isn't connected to the database yet"}
        hint={
          can.admin
            ? fa
              ? "آخرین به روزرسانی پایگاه داده را اجرا کنید؛ بعد این صفحه خودش پر می شود. تا آن زمان فرم های سایت با ایمیل کار می کنند."
              : "Run the latest database update and this page fills itself. Until then the website's forms work by email."
            : fa
              ? "اتصال اینترنت را بررسی کنید. اگر ادامه داشت به مدیر سامانه خبر بدهید."
              : "Check your connection. If it stays like this, tell the administrator."
        }
      />
    </Card>
  );
}
