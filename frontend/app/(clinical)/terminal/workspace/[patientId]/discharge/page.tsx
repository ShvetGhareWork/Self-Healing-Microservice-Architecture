import DischargeSummary from "@/components/clinical/DischargeSummary";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function DischargePage({ params }: PageProps) {
  const resolvedParams = await params;
  return <DischargeSummary patientId={resolvedParams.patientId} />;
}
