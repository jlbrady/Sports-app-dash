"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { Role } from "@/lib/security/accounts";

/**
 * Who is signed in (from the root layout, lib/security/viewer.ts). Owner decision 2026-12-11:
 * every page and API needs sign-in; the owner account can change things, the guest account
 * (guest / guest) can only read. Controls that change something are enabled only for the owner,
 * and shown disabled with GUEST_HINT otherwise. Display only: the server refuses a guest's
 * change regardless.
 *
 * The default (no provider) is the owner, so components rendered alone behave as before.
 */
const ViewerRole = createContext<Role | null>("owner");

export const GUEST_HINT = "Guest access is read-only.";

export function ViewerProvider({ role, children }: { role: Role | null; children: ReactNode }) {
  return <ViewerRole.Provider value={role}>{children}</ViewerRole.Provider>;
}

/** "owner", "guest", or null when signed out (only the login page renders signed out). */
export function useViewerRole() {
  return useContext(ViewerRole);
}

/** True only for the owner (and everyone while the gate is off, local development). */
export function useCanChange() {
  return useContext(ViewerRole) === "owner";
}
