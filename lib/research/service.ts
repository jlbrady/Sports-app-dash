import {
  createResearchClient,
  type ResearchClient
} from "@/lib/research/client";
import {
  fixtureHealth,
  fixtureObservationItems,
  fixtureOpportunityObservations,
  fixtureOpportunities,
  fixturePerformanceSeries,
  fixturePerformanceSummary,
  fixtureTrades
} from "@/lib/research/fixtures";
import type {
  ClosingLineReportDto,
  HealthDto,
  MonitoringDto,
  ObservationDto,
  ObservationListItemDto,
  OpportunityDto,
  PerformancePointDto,
  PerformanceSummaryDto,
  ResearchDataSource,
  DemoTradeDto
} from "@/lib/research/types";

/**
 * Single data-access boundary for the research section.
 *
 * With `RESEARCH_API_BASE_URL` set (server-only) the section is driven by the Python API;
 * otherwise it is driven by deterministic fixtures. Pages and components never know which.
 * If the API is configured but unreachable, the section falls back to fixtures **and** reports
 * the failure so the UI can say so instead of pretending the data is live.
 */

export interface ResearchResult<T> {
  data: T;
  source: ResearchDataSource;
  /** Present when the live API was configured but failed; data then comes from fixtures. */
  error: string | null;
  baseUrl: string | null;
  generatedAt: string;
}

/**
 * The Vercel project has no CLI/env token in the integration environment. This public,
 * read-only endpoint is used only when Vercel is serving the app; local development remains
 * fixture-first unless RESEARCH_API_BASE_URL is explicitly supplied.
 */
export const DEPLOYED_RESEARCH_API_BASE_URL = "https://162-243-122-231.sslip.io";

function configuredResearchBaseUrl() {
  return (
    process.env.RESEARCH_API_BASE_URL ??
    (process.env.VERCEL ? DEPLOYED_RESEARCH_API_BASE_URL : undefined)
  );
}

export function getResearchDataSource(): ResearchDataSource {
  return configuredResearchBaseUrl() ? "python-api" : "fixtures";
}

/**
 * Operational monitoring is deliberately not fixture-backed: "is the runner alive and how
 * much budget has it spent" has no honest synthetic equivalent, so when the API is absent or
 * failing this reports `unavailable` with the reason instead of inventing a healthy system.
 */
export async function getMonitoring(): Promise<ResearchResult<MonitoringDto | null>> {
  const generatedAt = new Date().toISOString();
  const client = getClient();

  if (!client) {
    return {
      data: null,
      source: "unavailable",
      error: "Operational monitoring requires the Python API; fixtures carry no operational state.",
      baseUrl: null,
      generatedAt
    };
  }

  try {
    return {
      data: await client.getMonitoring(),
      source: "python-api",
      error: null,
      baseUrl: client.baseUrl,
      generatedAt
    };
  } catch (error) {
    return {
      data: null,
      source: "unavailable",
      error: `Monitoring: ${error instanceof Error ? error.message : "request failed"}`,
      baseUrl: client.baseUrl,
      generatedAt
    };
  }
}

/**
 * Official paper-demo reads default to `live`, so seeded/demo-baseline rows cannot contaminate
 * aggregate performance. Synthetic/history review remains explicit via
 * RESEARCH_API_ENVIRONMENT=synthetic|all.
 */
export function getResearchEnvironment() {
  return process.env.RESEARCH_API_ENVIRONMENT ?? "live";
}

function getClient(): ResearchClient | null {
  const baseUrl = configuredResearchBaseUrl();

  return baseUrl ? createResearchClient(baseUrl) : null;
}

async function load<T>(label: string, fixture: T, fetcher: (client: ResearchClient) => Promise<T>): Promise<ResearchResult<T>> {
  const generatedAt = new Date().toISOString();
  const client = getClient();

  if (!client) {
    return { data: fixture, source: "fixtures", error: null, baseUrl: null, generatedAt };
  }

  try {
    return {
      data: await fetcher(client),
      source: "python-api",
      error: null,
      baseUrl: client.baseUrl,
      generatedAt
    };
  } catch (error) {
    return {
      data: fixture,
      source: "fixtures",
      error: `${label}: ${error instanceof Error ? error.message : "request failed"}`,
      baseUrl: client.baseUrl,
      generatedAt
    };
  }
}

export async function getActiveOpportunities(): Promise<ResearchResult<OpportunityDto[]>> {
  return load("Active opportunities", fixtureOpportunities.filter((item) => item.status === "active"), (client) =>
    client
      .getOpportunities({ status: "active", environment: getResearchEnvironment(), limit: 200 })
      .then((envelope) => envelope.items)
  );
}

export async function getHistoricalOpportunities(): Promise<ResearchResult<OpportunityDto[]>> {
  return load(
    "Historical opportunities",
    fixtureOpportunities.filter((item) => item.status !== "active"),
    (client) =>
      client
        .getOpportunities({
          status: "expired,event_started,settled,invalidated",
          environment: getResearchEnvironment(),
          limit: 200
        })
        .then((envelope) => envelope.items)
  );
}

export async function getOpportunityDetail(opportunityId: string): Promise<ResearchResult<OpportunityDto | null>> {
  const fixture = fixtureOpportunities.find((item) => item.opportunity_id === opportunityId) ?? null;

  return load("Opportunity detail", fixture, (client) => client.getOpportunity(opportunityId));
}

export async function getOpportunityObservations(
  opportunityId: string
): Promise<ResearchResult<ObservationDto[]>> {
  const fixture = fixtureOpportunityObservations.filter(
    (observation) => observation.opportunity_id === opportunityId
  );

  return load("Observation history", fixture, (client) =>
    client
      .getOpportunityObservations(opportunityId, { limit: 200 })
      .then((envelope) => envelope.items)
  );
}

export async function getObservations(): Promise<ResearchResult<ObservationListItemDto[]>> {
  return load("Observations", fixtureObservationItems, (client) =>
    client
      .getObservations({ environment: getResearchEnvironment(), limit: 200 })
      .then((envelope) => envelope.items)
  );
}

export async function getDemoTrades(): Promise<ResearchResult<DemoTradeDto[]>> {
  return load("Demo trades", fixtureTrades, (client) =>
    client.getTrades({ environment: getResearchEnvironment(), limit: 200 }).then((envelope) => envelope.items)
  );
}

export async function getPerformanceSummary(): Promise<ResearchResult<PerformanceSummaryDto>> {
  return load("Performance summary", fixturePerformanceSummary, (client) =>
    client.getPerformanceSummary({ environment: getResearchEnvironment() })
  );
}

export async function getPerformanceSeries(): Promise<ResearchResult<PerformancePointDto[]>> {
  return load("Performance series", fixturePerformanceSeries, (client) =>
    client.getPerformanceSeries({ bucket: "day", environment: getResearchEnvironment() })
  );
}

export async function getHealth(): Promise<ResearchResult<HealthDto>> {
  return load("Health", fixtureHealth, (client) => client.getHealth());
}

/**
 * Closing-line evidence (`clv-v1`). Like monitoring, it is deliberately not fixture-backed:
 * a synthetic CLV result would be indistinguishable from evidence, so without a working API the
 * panel reports `unavailable` with the reason.
 */
export async function getClosingLine(): Promise<ResearchResult<ClosingLineReportDto | null>> {
  const generatedAt = new Date().toISOString();
  const client = getClient();

  if (!client) {
    return {
      data: null,
      source: "unavailable",
      error: "Closing-line evidence requires the Python API; fixtures carry no measured evidence.",
      baseUrl: null,
      generatedAt
    };
  }

  try {
    return {
      data: await client.getClosingLine({ environment: getResearchEnvironment(), limit: 50 }),
      source: "python-api",
      error: null,
      baseUrl: client.baseUrl,
      generatedAt
    };
  } catch (error) {
    return {
      data: null,
      source: "unavailable",
      error: `Closing-line evidence: ${error instanceof Error ? error.message : "request failed"}`,
      baseUrl: client.baseUrl,
      generatedAt
    };
  }
}
