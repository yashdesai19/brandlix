"use client";

import { SITE } from "@/config/site";
import { toast } from "@/lib/toast";

export function CopyEmailButton() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SITE.email);
      toast("Email copied");
    } catch {
      toast(SITE.email);
    }
  };
  return <button data-copy="" type="button" onClick={copy}>Copy email</button>;
}
