import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";

import { EmptyState, Section } from "@/components/research/section";
import type { LeaguePerformanceView } from "@/lib/research/types";

const NUM = { textAlign: "right", whiteSpace: "nowrap" } as const;

export function PerformanceBreakdown({
  rows,
  title = "By league",
  groupHeader = "League",
  description
}: {
  rows: LeaguePerformanceView[];
  title?: string;
  groupHeader?: string;
  description?: string;
}) {
  return (
    <Section description={description} flush title={title}>
      {rows.length === 0 ? (
        <EmptyState title="No paper trades recorded yet" />
      ) : (
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{groupHeader}</TableCell>
                <TableCell sx={NUM}>Trades</TableCell>
                <TableCell sx={NUM}>Open</TableCell>
                <TableCell sx={NUM}>W–L–P–V</TableCell>
                <TableCell sx={NUM}>Settled stake</TableCell>
                <TableCell sx={NUM}>Realized P&amp;L</TableCell>
                <TableCell sx={NUM}>Return</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={`${row.sport}:${row.league}`}>
                  <TableCell>
                    <Typography sx={{ fontWeight: 600 }} variant="body2">
                      {row.league}
                    </Typography>
                  </TableCell>
                  <TableCell sx={NUM}>{row.totalTrades}</TableCell>
                  <TableCell sx={NUM}>{row.openTrades}</TableCell>
                  <TableCell sx={NUM}>
                    {row.wins}–{row.losses}–{row.pushes}–{row.voids}
                  </TableCell>
                  <TableCell sx={NUM}>{row.closedTrades ? row.totalStakeLabel : "—"}</TableCell>
                  <TableCell
                    sx={{
                      ...NUM,
                      color:
                        row.realizedNetPnlValue > 0
                          ? "success.main"
                          : row.realizedNetPnlValue < 0
                            ? "error.main"
                            : "text.secondary",
                      fontWeight: 600
                    }}
                  >
                    {row.closedTrades ? row.realizedNetPnlLabel : "—"}
                  </TableCell>
                  <TableCell sx={NUM}>{row.closedTrades ? row.returnPercentLabel : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  );
}
