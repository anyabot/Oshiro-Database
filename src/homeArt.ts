// Pictures the home page may show: story stills checked by eye and kept safe for work. A still that is not listed
// here is never picked. Owner's picks, 2026-12-03.
import { mapImage } from "./stages";

/** Story stills (scene backgrounds that are a full illustration), by file name. */
export const HOME_STILLS = {
  hero: "ST_10anniversary",
  units: "Steel4",
  stages: "TDmaturi_part7_01",
  story: "BG_ADV_1001",
  equipment: "steel3",
  buffs: "tdmaturi_part6_02",
  team: "tdmaturi_part6_03",
  collection: "goten_autumn_2025",
  lord: "TDmaturi_part7_05",
} as const;

/** The picture every list of sources ends with: a file the site ships, so a card is never blank. */
export const FALLBACK_ART = mapImage(1);

/** A still's URL, from the scene index's own base; the shipped map when the index has not loaded or lacks it. */
export function stillSrc(scene: { base: string; bg: Record<string, [string, number, number]> } | undefined, file: string): string[] {
  const hit = scene?.bg[file.toLowerCase()];
  return hit ? [`${scene!.base}bg/${hit[0]}.webp`, FALLBACK_ART] : [FALLBACK_ART];
}
