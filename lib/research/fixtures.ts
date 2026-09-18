import healthJson from "@/lib/research/fixtures/health.json";
import observationsJson from "@/lib/research/fixtures/observations.json";
import opportunityObservationsJson from "@/lib/research/fixtures/opportunity-observations.json";
import opportunitiesJson from "@/lib/research/fixtures/opportunities.json";
import opportunityDetailJson from "@/lib/research/fixtures/opportunity-detail.json";
import performanceSeriesJson from "@/lib/research/fixtures/performance-series.json";
import performanceSummaryJson from "@/lib/research/fixtures/performance-summary.json";
import tradesJson from "@/lib/research/fixtures/trades.json";
import type {
  DemoTradeDto,
  HealthDto,
  ListEnvelope,
  ObservationDto,
  ObservationListItemDto,
  OpportunityDto,
  PerformancePointDto,
  PerformanceSummaryDto
} from "@/lib/research/types";

/**
 * Fixtures are the backend's **canonical generated payloads**, copied from
 * `novig-fair-value-research/api/examples/*.json` (produced by that repo's
 * `scripts/export_examples.py` over the deterministic `seed_demo_data.py` dataset and pinned by
 * their `tests/test_contract_artifacts.py`).
 *
 * Copying the real responses instead of hand-writing lookalikes means the fixture-driven
 * dashboard (which is what production runs until an API URL is configured) can never drift from
 * the contract, and the field shapes here are byte-for-byte what the API returns.
 *
 * Refresh with: `cp ../../novig-fair-value-research/api/examples/{health,opportunities,trades,
 * performance_summary,performance_series,opportunity_detail,opportunity_observations,
 * observations}.json lib/research/fixtures/`
 */

export const FIXTURE_GENERATED_AT = "2026-09-18T06:00:00Z";

export const fixtureOpportunityEnvelope = opportunitiesJson as ListEnvelope<OpportunityDto>;
export const fixtureOpportunities: OpportunityDto[] = fixtureOpportunityEnvelope.items;

export const fixtureObservationEnvelope = observationsJson as ListEnvelope<ObservationListItemDto>;
export const fixtureObservationItems: ObservationListItemDto[] = fixtureObservationEnvelope.items;

export const fixtureOpportunityObservationsEnvelope =
  opportunityObservationsJson as ListEnvelope<ObservationDto>;
export const fixtureOpportunityObservations: ObservationDto[] =
  fixtureOpportunityObservationsEnvelope.items;

export const fixtureTradeEnvelope = tradesJson as ListEnvelope<DemoTradeDto>;
export const fixtureTrades: DemoTradeDto[] = fixtureTradeEnvelope.items;

export const fixturePerformanceSummary = performanceSummaryJson as PerformanceSummaryDto;
export const fixturePerformanceSeries = performanceSeriesJson as PerformancePointDto[];
export const fixtureOpportunityDetail = opportunityDetailJson as OpportunityDto;
export const fixtureHealth = healthJson as HealthDto;
