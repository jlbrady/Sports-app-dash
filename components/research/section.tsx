import { Box, Paper, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

/** One consistent frame for every research section: title, short description, content. */
export function Section({
  title,
  description,
  action,
  children,
  notice,
  flush = false
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** Shown at the top of the body, e.g. a SourceNotice when this panel's data is late. */
  notice?: ReactNode;
  /** Remove body padding so a table can run edge to edge. */
  flush?: boolean;
}) {
  return (
    <Paper component="section" sx={{ minWidth: 0, overflow: "hidden" }}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        sx={{
          alignItems: { md: "flex-end" },
          borderBottom: 1,
          borderColor: "divider",
          gap: 1.5,
          justifyContent: "space-between",
          px: { xs: 2, md: 2.5 },
          py: 1.75
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" sx={{ fontWeight: 600 }} variant="subtitle1">
            {title}
          </Typography>
          {description ? (
            <Typography color="text.secondary" sx={{ mt: 0.25 }} variant="body2">
              {description}
            </Typography>
          ) : null}
        </Box>
        {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
      </Stack>
      {notice ? <Box sx={{ px: { xs: 2, md: 2.5 }, pt: 1.5, pb: flush ? 1.5 : 0 }}>{notice}</Box> : null}
      <Box sx={flush ? { minWidth: 0 } : { minWidth: 0, p: { xs: 2, md: 2.5 } }}>{children}</Box>
    </Paper>
  );
}

/** Empty state used inside sections: says what is absent and why, never a fake zero. */
export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <Box sx={{ px: 2.5, py: 4, textAlign: "center" }}>
      <Typography sx={{ fontWeight: 600 }} variant="body2">
        {title}
      </Typography>
      {detail ? (
        <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="body2">
          {detail}
        </Typography>
      ) : null}
    </Box>
  );
}
