import { StrategyBoard } from "@/components/research/lab/strategy-board";
import { SourceNotice } from "@/components/research/source-notice";
import { moneyFrom } from "@/lib/home/snapshot";
import { getLiveStatus } from "@/lib/live/backend";
import { sourceStatus } from "@/lib/research/freshness";
import { getPerformanceSummary, getTradeClosingLine } from "@/lib/research/service";
import { buildStrategyBoard } from "@/lib/research/strategies";

export const dynamic = "force-dynamic";

/**
 * The research lab's landing page (owner, 2026-12-08): every strategy by what it is for — the
 * one real money copies, the paper ones, the research tests, the retired — with its evidence.
 */
export default async function ResearchStrategiesPage() {
  const [tradeClv, performance, live] = await Promise.all([
    getTradeClosingLine("all"),
    getPerformanceSummary("all"),
    getLiveStatus().then(
      (status) => status,
      () => null
    )
  ]);
  const money = live ? moneyFrom(live) : null;
  const board = buildStrategyBoard({
    tradeClv: tradeClv.data,
    performance: performance.data,
    live: money
      ? { armed: money.armed, netPnl: money.netPnl, todayPnl: money.todayPnl, openPositions: money.openPositions }
      : null
  });

  return (
    <>
      {tradeClv.data ? null : <SourceNotice status={sourceStatus("paper-trade closing-line value", tradeClv)} />}
      <StrategyBoard board={board} />
    </>
  );
}
