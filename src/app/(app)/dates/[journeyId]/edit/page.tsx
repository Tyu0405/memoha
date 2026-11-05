import { JourneyBuilder } from "../../../../../components/dates/journey-builder.tsx";

export default async function EditDatePage({ params }: { params: Promise<{ journeyId: string }> }) {
  const { journeyId } = await params;
  return <JourneyBuilder journeyId={journeyId} />;
}
