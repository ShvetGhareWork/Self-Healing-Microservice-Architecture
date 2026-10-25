import NurseWorkspace from "@/components/clinical/NurseWorkspace";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function VitalsNurseWorkspacePage({ params }: PageProps) {
  const resolvedParams = await params;
  return <NurseWorkspace patientId={resolvedParams.patientId} />;
}
