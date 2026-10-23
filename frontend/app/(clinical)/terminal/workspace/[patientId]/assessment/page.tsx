import DoctorAssessment from "@/components/clinical/DoctorAssessment";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function AssessmentPage({ params }: PageProps) {
  const resolvedParams = await params;
  return <DoctorAssessment patientId={resolvedParams.patientId} />;
}
