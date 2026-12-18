import { StudentExperience } from "@/components/student/StudentExperience";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ presenter?: string }>;
}) {
  const params = await searchParams;
  return <StudentExperience showDemoControls={params.presenter !== "0"} />;
}
