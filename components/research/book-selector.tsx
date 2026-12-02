"use client";

import { Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { BOOK_LABELS, BOOKS, parseBook, withBook } from "@/lib/research/books";

/**
 * Which book the research pages show: Kalshi (default), Novig, ProphetX or all three. The
 * choice lives in the URL (`?book=`), so it survives reloads and travels with the tabs.
 */
export function BookSelector() {
  const pathname = usePathname() ?? "/research";
  const book = parseBook(useSearchParams()?.get("book"));

  return (
    <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.25 }}>
      <Typography color="text.secondary" id="book-selector-label" variant="body2">
        Book
      </Typography>
      <ToggleButtonGroup aria-labelledby="book-selector-label" exclusive size="small" value={book}>
        {BOOKS.map((item) => (
          <ToggleButton
            component={Link}
            href={withBook(pathname, item)}
            key={item}
            scroll={false}
            sx={{ px: 1.5, textTransform: "none" }}
            value={item}
          >
            {BOOK_LABELS[item]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography color="text.secondary" variant="caption">
        Kalshi shows the $10 Kalshi strategies; Novig and ProphetX (paper only) show the $10 best-venue
        strategy there. All books shows everything, best-venue positions on Kalshi included.
      </Typography>
    </Stack>
  );
}
