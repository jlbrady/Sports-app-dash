import { Box, Chip, Stack, Typography } from "@mui/material";

import { MonitoringPanel } from "@/components/research/monitoring-panel";
import { Section } from "@/components/research/section";
import { CheckGroups } from "@/components/system/check-groups";
import {
  ApiPanel,
  BudgetPanel,
  ContainersPanel,
  ProcessesPanel,
  StoragePanel
} from "@/components/system/infra-panels";
import { MetricTiles } from "@/components/system/metric-tiles";
import { OverviewBanner } from "@/components/system/overview-banner";
import { PipelineFlow, serverStatusOf } from "@/components/system/pipeline-flow";
import { SystemRefresh } from "@/components/system/system-refresh";
import { toMonitoringView } from "@/lib/research/adapter";
import { getMonitoring } from "@/lib/research/service";
import { loadSystem } from "@/lib/system/service";
import { getViewerZone } from "@/lib/time-zone-server";

export const dynamic = "force-dynamic";

/**
 * Total system health, end to end: the server (from the backend's host agent), its storage,
 * the data pipeline, provider request budgets, the API, and this website's own view of it.
 * Every check is judged by the backend or by `lib/system/view.ts`; nothing here invents a
 * healthy state when data is missing ("unknown" is never green).
 */
export default async function SystemPage() {
  const zone = await getViewerZone();
  const [{ overview, system }, monitoring] = await Promise.all([loadSystem(zone), getMonitoring()]);
  const data = system.data;
  const checkedAt = new Date().toISOString();

  return (
    <Stack spacing={2.5} sx={{ minWidth: 0, "& > *": { minWidth: 0 } }}>
      <Stack
        component="header"
        direction={{ xs: "column", md: "row" }}
        sx={{ alignItems: { md: "flex-end" }, gap: 1, justifyContent: "space-between" }}
      >
        <Box>
          <Stack direction="row" useFlexGap sx={{ alignItems: "baseline", flexWrap: "wrap", gap: 1.5 }}>
            <Typography component="h1" sx={{ fontWeight: 700, fontSize: { xs: "1.5rem", md: "1.75rem" } }}>
              System health
            </Typography>
            <Chip label="End to end" size="small" variant="outlined" />
          </Stack>
          <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="body2">
            The server, its storage, the data pipeline, provider request budgets, the research API and this website, in
            one place. Server figures come from a host monitor that reports every minute.
          </Typography>
        </Box>
        <SystemRefresh checkedAt={checkedAt} />
      </Stack>

      <OverviewBanner overview={overview} />
      <PipelineFlow checks={overview.checks} serverStatus={serverStatusOf(overview.checks)} />

      {data ? (
        <>
          <MetricTiles system={data} />
          <CheckGroups overview={overview} />
          <Box
            sx={{
              display: "grid",
              gap: 2.5,
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" },
              "& > *": { minWidth: 0 }
            }}
          >
            <StoragePanel system={data} />
            <BudgetPanel system={data} />
            <ProcessesPanel system={data} />
            <ContainersPanel system={data} />
          </Box>
          <ApiPanel system={data} />
        </>
      ) : (
        <CheckGroups overview={overview} />
      )}

      <Section
        description="Events, observations and paper entries per league in the runner's last cycle, with why sides were rejected."
        title="League coverage (last cycle)"
      >
        {monitoring.data ? (
          <MonitoringPanel view={toMonitoringView(monitoring.data, zone)} />
        ) : (
          <Typography color="text.secondary" variant="body2">
            Monitoring unavailable: {monitoring.error}
          </Typography>
        )}
      </Section>
    </Stack>
  );
}
