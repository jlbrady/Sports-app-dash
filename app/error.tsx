"use client";

import { Alert, Box, Button, Stack } from "@mui/material";

/**
 * Route-level error boundary (bug hunt M15): one bad upstream value must not turn the whole
 * page into a 500 or unmount the board on the next poll. The next refresh retries.
 */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Box sx={{ mx: "auto", maxWidth: 720, px: 2, py: 6 }}>
      <Stack spacing={2}>
        <Alert severity="error" variant="outlined">
          This page could not be rendered from the latest data. Nothing is shown rather than a
          partial board.
          {error.digest ? ` (reference ${error.digest})` : null}
        </Alert>
        <Box>
          <Button onClick={() => reset()} variant="outlined">
            Try again
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
