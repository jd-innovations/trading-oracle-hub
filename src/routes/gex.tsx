import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { EsChartPanel } from "@/components/charts/EsChartPanel";

export const Route = createFileRoute("/gex")({
  head: () => ({
    meta: [
      { title: "GEX Chart — JD Trading Planner" },
      { name: "description", content: "Price and time chart with live gamma exposure levels: Call Wall, Put Wall and Gamma Flip." },
    ],
  }),
  component: GexPage,
});

function GexPage() {
  return (
    <AppShell title="GEX Chart" subtitle="Price · Time · Gamma levels">
      <EsChartPanel initialSymbol="SPX" variant="gex" />
    </AppShell>
  );
}
