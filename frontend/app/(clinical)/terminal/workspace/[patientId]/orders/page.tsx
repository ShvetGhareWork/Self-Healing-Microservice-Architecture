import ClinicalOrders from "@/components/clinical/ClinicalOrders";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function OrdersPage({ params }: PageProps) {
  const resolvedParams = await params;
  return <ClinicalOrders patientId={resolvedParams.patientId} />;
}
