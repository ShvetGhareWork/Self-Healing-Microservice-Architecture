import type { Metadata } from "next";
import DashboardPage from "@/pages/dashboardpage/DashboardPage";

export const metadata: Metadata = {
  title: "Hospital Operations & Staff Directory",
  description:
    "Hospital management control center, department staff allocations, audit logs, and operational telemetry.",
};

export default function AdminDashboardPage() {
  return <DashboardPage />;
}
