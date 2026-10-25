import PatientOverview from "@/components/clinical/PatientOverview";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function PatientWorkspacePage({ params }: PageProps) {
  const resolvedParams = await params;
  return <PatientOverview patientId={resolvedParams.patientId} />;
}
