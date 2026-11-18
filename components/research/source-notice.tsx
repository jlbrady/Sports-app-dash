"use client";

import { Alert } from "@mui/material";

import { ageMs, formatAge, friendlyError, isDelayed, type SourceStatus } from "@/lib/research/freshness";
import { useNow } from "@/lib/research/use-now";

/**
 * A thin notice at the top of a panel whose data is late or failed. The panel keeps showing
 * its cached data underneath; the notice disappears on the next good refresh. No toasts.
 */
export function SourceNotice({ status }: { status: SourceStatus | null | undefined }) {
  const now = useNow(5_000);

  if (!status || !isDelayed(status, now)) {
    return null;
  }

  const age = ageMs(status.fetchedAt, now);
  const reason = friendlyError(status.error);

  if (status.source === "unavailable" || age === null) {
    return (
      <Alert role="alert" severity="error" sx={{ py: 0 }} variant="outlined">
        Couldn&apos;t load {status.label}
        {reason ? `: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}` : ""}. Retrying automatically.
      </Alert>
    );
  }

  return (
    <Alert role="status" severity="warning" sx={{ py: 0 }} title={status.error ?? undefined} variant="outlined">
      <span suppressHydrationWarning>
        Couldn&apos;t refresh {status.label}. Showing the last good copy from {formatAge(age)} ago.
        Retrying automatically.
      </span>
    </Alert>
  );
}
