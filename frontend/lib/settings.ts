import { cache } from "react";
import { serverFetchBackend } from "./api/bff";
import { parseJsonSetting } from "./utils/format";

export interface PublicSettingItem {
  key: string;
  value: string;
  type: string;
  group: string;
}

export const getPublicSettingsMap = cache(async (): Promise<Record<string, string>> => {
  const data = await serverFetchBackend<Record<string, string> | PublicSettingItem[]>(
    "/api/settings",
    0
  );
  if (!data) return {};
  if (Array.isArray(data)) {
    const map: Record<string, string> = {};
    for (const item of data) {
      const parsed =
        typeof item.value === "string"
          ? parseJsonSetting<unknown>(item.value, item.value)
          : item.value;
      map[item.key] = parsed === null || parsed === undefined ? "" : String(parsed);
    }
    return map;
  }
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    const parsed = typeof v === "string" ? parseJsonSetting<unknown>(v, v) : v;
    normalized[k] = parsed === null || parsed === undefined ? "" : String(parsed);
  }
  return normalized;
});
