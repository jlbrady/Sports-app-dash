/**
 * The two accounts behind the sign-in wall.
 *
 * Owner decision 2026-12-11: every page and API needs sign-in. The owner account can change
 * things; the guest account (guest / guest) can only read.
 *
 * - Owner: SITE_USERNAME (default "owner") / SITE_PASSWORD, set on Vercel.
 * - Guest: the constants below. Shared on purpose (the owner hands them to people directly), so
 *   they live in code, not in an environment variable, and are never printed on the login page.
 *
 * The guest exists only while the gate is on (SITE_PASSWORD set), and is turned off if the
 * owner's username is ever "guest", so the two can never collide.
 */

import { constantTimeEqual } from "@/lib/security/constant-time";

export const GUEST_USERNAME = "guest";
export const GUEST_PASSWORD = "guest";

export type Role = "owner" | "guest";

/** What the guest is told when it tries to change something. */
export const GUEST_READ_ONLY = "Guest access is read-only";

/** Whether the guest account is on, given the owner's configured username. */
export function guestEnabled(ownerUsername: string) {
  return ownerUsername.trim().toLowerCase() !== GUEST_USERNAME;
}

/** The guest's username as typed: trimmed, and not case-sensitive. */
export function isGuestUsername(value: string) {
  return constantTimeEqual(value.trim().toLowerCase(), GUEST_USERNAME);
}
