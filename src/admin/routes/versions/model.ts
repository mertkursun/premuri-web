export const PLATFORMS = ["ios", "android"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const isVersion = (value: string): boolean => /^\d{1,3}(\.\d{1,3}){1,3}$/.test(value);

export interface VersionSetting {
  platform: Platform;
  minVersion: string | null;
  isReporting: boolean;
  updatedAt: string | null;
}

export interface Versions {
  platforms: VersionSetting[];
  reported: { platform: Platform; version: string; accounts: number; lastSeenAt: string }[];
}
