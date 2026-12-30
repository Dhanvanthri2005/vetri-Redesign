import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getAdminConfigStatus, isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Owner Dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  const configStatus = getAdminConfigStatus();

  return (
    <div className="vetri-admin-theme">
      <AdminDashboard
        initialAuthenticated={authenticated}
        adminConfigStatus={configStatus}
      />
    </div>
  );
}
