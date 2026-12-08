import { RegistrantProfile } from "@/components/RegistrantProfile";
export default async function RegistrantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RegistrantProfile id={id}/>;
}
