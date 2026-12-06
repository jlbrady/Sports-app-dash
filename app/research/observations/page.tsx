import { Box } from "@mui/material";

import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { parseBook } from "@/lib/research/books";
import { sourceStatus } from "@/lib/research/freshness";
import { ObservationsTable } from "@/components/research/observations-table";
import { toObservationListItemView } from "@/lib/research/adapter";
import { getHealth, getObservations } from "@/lib/research/service";
import { getViewerZone } from "@/lib/time-zone-server";

export const dynamic = "force-dynamic";

export default async function ResearchObservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const book = parseBook((await searchParams).book);
  const zone = await getViewerZone();
  const [observations, health] = await Promise.all([getObservations(book), getHealth()]);
  const views = (observations.data?.items ?? []).map((item) => toObservationListItemView(item, zone));
  const censusCount = views.filter((view) => view.scopeLabel === "Census").length;
  const attached = views.length - censusCount;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        sources={[
          sourceStatus("observations", observations),
          sourceStatus("server health", health)
        ]}
      />
      {observations.data ? (
        <>
          <KpiRow
            items={[
              {
                label: "Stored observations",
                value: observations.data.total.toLocaleString("en-US"),
                detail: "Every scored market side the runner has recorded."
              },
              {
                label: "Shown",
                value: String(views.length),
                detail: "The newest page of the log."
              },
              {
                label: "With positive raw edge",
                value: String(attached),
                detail: "Attached to an opportunity (in the rows shown)."
              },
              {
                label: "Census only",
                value: String(censusCount),
                detail: "Scored, no positive raw edge (in the rows shown)."
              }
            ]}
          />
          <ObservationsTable
          freshness={sourceStatus("observations", observations)} observations={views} />
        </>
      ) : null}
    </Box>
  );
}
