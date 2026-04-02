import { defaultDashboardTeamKeys } from "@/config/tracked-teams";
import type { TeamKey } from "@/lib/sports/types";

export function buildDefaultSelectedTeamKeys(availableKeys: TeamKey[]) {
  const availableKeySet = new Set(availableKeys);
  const preferred = defaultDashboardTeamKeys.filter((teamKey) => availableKeySet.has(teamKey));

  return preferred.length > 0 ? preferred : availableKeys;
}

export function buildDefaultTeamOrder(availableKeys: TeamKey[]) {
  const defaultSelectedKeys = buildDefaultSelectedTeamKeys(availableKeys);
  const prioritizedKeySet = new Set(defaultSelectedKeys);

  return [...defaultSelectedKeys, ...availableKeys.filter((teamKey) => !prioritizedKeySet.has(teamKey))];
}

export function reconcileSelectedTeamKeys(selectedKeys: TeamKey[], availableKeys: TeamKey[]) {
  const availableKeySet = new Set(availableKeys);
  const nextKeys: TeamKey[] = [];

  for (const teamKey of selectedKeys) {
    if (!availableKeySet.has(teamKey) || nextKeys.includes(teamKey)) {
      continue;
    }

    nextKeys.push(teamKey);
  }

  return nextKeys;
}

export function reconcileTeamOrder(teamOrder: TeamKey[], availableKeys: TeamKey[]) {
  const availableKeySet = new Set(availableKeys);
  const nextOrder: TeamKey[] = [];

  for (const teamKey of teamOrder) {
    if (!availableKeySet.has(teamKey) || nextOrder.includes(teamKey)) {
      continue;
    }

    nextOrder.push(teamKey);
  }

  for (const teamKey of availableKeys) {
    if (!nextOrder.includes(teamKey)) {
      nextOrder.push(teamKey);
    }
  }

  return nextOrder;
}

export function parseStoredTeamKeys(rawValue: string | null) {
  if (!rawValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue);

    if (!Array.isArray(parsed)) {
      return null;
    }

    return parsed.filter((value): value is TeamKey => typeof value === "string");
  } catch {
    return null;
  }
}

export function reorderVisibleTeamKeys(
  teamOrder: TeamKey[],
  visibleKeys: TeamKey[],
  activeTeamKey: TeamKey,
  overTeamKey: TeamKey
) {
  if (activeTeamKey === overTeamKey) {
    return teamOrder;
  }

  const visibleIndex = new Map(visibleKeys.map((teamKey, index) => [teamKey, index]));
  const reorderedVisibleKeys = [...visibleKeys];
  const fromIndex = visibleIndex.get(activeTeamKey);
  const toIndex = visibleIndex.get(overTeamKey);

  if (fromIndex === undefined || toIndex === undefined) {
    return teamOrder;
  }

  const [movedKey] = reorderedVisibleKeys.splice(fromIndex, 1);
  reorderedVisibleKeys.splice(toIndex, 0, movedKey);

  let nextVisibleIndex = 0;
  return teamOrder.map((teamKey) =>
    visibleIndex.has(teamKey) ? reorderedVisibleKeys[nextVisibleIndex++] : teamKey
  );
}
