import type { Metadata } from "next";
import { Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { NameForm, PasswordForm } from "./SettingsForms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const admin = await requireAdmin();
  return (
    <>
      <PageHeader eyebrow="System" title="Settings" description={`Signed in as ${admin.email} · Admin`} />
      <div className="grid max-w-4xl items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <div className="p-5"><NameForm name={admin.fullName} /></div>
        </Card>
        <Card>
          <CardHeader title="Password" description="Forgotten it? Sign out and use “Forgot your password?”." />
          <div className="p-5"><PasswordForm /></div>
        </Card>
      </div>
    </>
  );
}
