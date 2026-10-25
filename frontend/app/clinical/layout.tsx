import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Clinical Station & Inpatient Bedside Terminal",
  description:
    "Real-time inpatient bedside chart, active encounter directory, vital sign monitoring, doctor prescriptions, and nurse administration.",
};

export default function ClinicalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
