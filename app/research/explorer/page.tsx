import { ResearchExplorer } from "@/components/research/lab/explorer";
import { SourceNotice } from "@/components/research/source-notice";
import { sourceStatus } from "@/lib/research/freshness";
import { getResearchExplorer } from "@/lib/research/service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Research explorer — SillySportsDash",
  description: "Every research report re-cut by league, market, book, price and timing."
};

/**
 * Every research report with leagues, markets, books, prices and timing toggled in or out
 * (owner, 2026-12-10). The backend serves every scored bet; the page re-aggregates any
 * combination in the browser. Read-only.
 */
export default async function ResearchExplorerPage() {
  const result = await getResearchExplorer();
  if (!result.data) {
    return <SourceNotice status={sourceStatus("research explorer (first build takes about 30 s; refresh shortly)", result)} />;
  }
  return <ResearchExplorer data={result.data} />;
}
