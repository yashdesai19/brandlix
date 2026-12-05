import Link from "next/link";
import { buttonStyles, EmptyState } from "@/components/admin/ui";

export default function AdminNotFound() {
  return (
    <EmptyState title="Not found">
      <p>This record doesn&apos;t exist or was deleted.</p>
      <Link href="/admin/dashboard" className={buttonStyles({ variant: "outline", size: "sm", className: "mt-4" })}>Back to the dashboard</Link>
    </EmptyState>
  );
}
