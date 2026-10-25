import ProgressNotes from "@/components/clinical/ProgressNotes";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function NotesPage({ params }: PageProps) {
  const resolvedParams = await params;
  return <ProgressNotes patientId={resolvedParams.patientId} />;
}
