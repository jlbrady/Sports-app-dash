import { Box, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { formatCurrency } from "@/lib/research/adapter";
import type { PerformancePointView } from "@/lib/research/types";

const WIDTH = 760;
const HEIGHT = 280;
const PADDING = { top: 24, right: 28, bottom: 44, left: 72 };

/**
 * Cumulative paper-trading P&L, hand-rolled SVG (no chart dependency).
 * Values come from the backend's `cumulative_net_pnl`; the chart only scales and draws them.
 */
export function PerformanceChart({ points }: { points: PerformancePointView[] }) {
  if (points.length === 0) {
    return (
      <Paper sx={{ borderRadius: "20px", p: 3 }}>
        <Typography variant="h6">Simulated P&amp;L series</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
          The backend has not returned any performance buckets yet.
        </Typography>
      </Paper>
    );
  }

  const values = points.map((point) => point.cumulativeValue);
  const maxValue = Math.max(0, ...values);
  const minValue = Math.min(0, ...values);
  const span = maxValue - minValue || 1;
  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const step = points.length > 1 ? innerWidth / (points.length - 1) : 0;

  const x = (index: number) =>
    points.length > 1 ? PADDING.left + index * step : PADDING.left + innerWidth / 2;
  const y = (value: number) => PADDING.top + ((maxValue - value) / span) * innerHeight;

  const line = points.map((point, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(point.cumulativeValue)}`).join(" ");
  const area = `${line} L ${x(points.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`;
  const zeroY = y(0);
  const finalValue = values[values.length - 1];
  const positive = finalValue >= 0;
  const stroke = positive ? "#58ab84" : "#d98a94";

  return (
    <Paper sx={{ borderRadius: "20px", p: 2.5 }}>
      <Typography color="text.secondary" variant="overline">
        Performance
      </Typography>
      <Typography sx={{ mt: 0.4 }} variant="h6">
        Cumulative simulated P&amp;L
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.75 }} variant="body2">
        Bucketed by day from the backend series. Values are paper results after fees.
      </Typography>

      <Box sx={{ mt: 2, overflowX: "auto" }}>
        <svg
          aria-label={`Cumulative simulated profit and loss over ${points.length} buckets, ending at ${formatCurrency(
            finalValue,
            { signed: true }
          )}`}
          role="img"
          style={{ display: "block", height: "auto", minWidth: 480, width: "100%" }}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        >
          <line
            stroke={alpha("#243040", 0.18)}
            strokeDasharray="4 6"
            x1={PADDING.left}
            x2={WIDTH - PADDING.right}
            y1={zeroY}
            y2={zeroY}
          />
          {[maxValue, minValue].map((value) => (
            <g key={value}>
              <line
                stroke={alpha("#243040", 0.08)}
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={y(value)}
                y2={y(value)}
              />
              <text
                fill={alpha("#232c38", 0.6)}
                fontFamily="var(--font-mono)"
                fontSize="11"
                textAnchor="end"
                x={PADDING.left - 10}
                y={y(value) + 4}
              >
                {formatCurrency(value, { signed: true })}
              </text>
            </g>
          ))}

          <path d={area} fill={alpha(stroke, 0.16)} />
          <path d={line} fill="none" stroke={stroke} strokeLinecap="round" strokeWidth="2.5" />

          {points.map((point, index) => (
            <g key={point.bucketStartEt}>
              <circle cx={x(index)} cy={y(point.cumulativeValue)} fill={stroke} r="3.5">
                <title>
                  {`${point.bucketStartEt}: ${point.cumulativeLabel} (${point.tradesClosed} settled)`}
                </title>
              </circle>
              {index === 0 || index === points.length - 1 || index === Math.floor((points.length - 1) / 2) ? (
                <text
                  fill={alpha("#232c38", 0.6)}
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  textAnchor="middle"
                  x={x(index)}
                  y={HEIGHT - 16}
                >
                  {point.label}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      </Box>

      <Table size="small" sx={{ mt: 2 }}>
        <TableHead>
          <TableRow>
            <TableCell>Bucket</TableCell>
            <TableCell align="right">Bucket P&amp;L</TableCell>
            <TableCell align="right">Cumulative</TableCell>
            <TableCell align="right">Trades settled</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {points.map((point) => (
            <TableRow key={point.bucketStartEt}>
              <TableCell>{point.bucketStartEt}</TableCell>
              <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                {formatCurrency(point.netPnlValue, { signed: true })}
              </TableCell>
              <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                {point.cumulativeLabel}
              </TableCell>
              <TableCell align="right">{point.tradesClosed}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}
