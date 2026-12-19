import type { Metadata } from "next";
import { loadDashboardSurvey } from "@/lib/dashboard/load";
import { DashboardView } from "@/components/swiggy/DashboardView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Swiggy side · Mess Rescue",
  description:
    "Campus demand, nudge funnel, impact calculator and batching cost-to-serve for Mess Rescue. Survey figures show n; modelled numbers are labelled assumptions. Prototype, simulated data.",
};

export default async function SwiggyDashboardPage() {
  const result = loadDashboardSurvey();
  return <DashboardView result={result} />;
}
