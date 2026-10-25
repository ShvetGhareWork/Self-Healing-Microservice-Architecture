import type { Metadata } from "next";
import AdminWorkstationShell from "@/components/admin/AdminWorkstationShell";

export const metadata: Metadata = {
  title: {
    default: "Hospital Admin & Staff Directory",
    template: "%s | MediCore Admin",
  },
  description:
    "Hospital management control center, department staff allocations, audit logs, and operational telemetry.",
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AdminWorkstationShell>{children}</AdminWorkstationShell>;
}
