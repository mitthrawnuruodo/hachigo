import { EPOCH } from "../date";
import type { ListVersion } from "../engine/daily";
import allowed from "./allowed.json";
import answersV1 from "./answers-v1.json";
import variantsV1 from "./variants-v1.json";

/** Maps every spelling to the first one in its group. */
function groupVariants(groups: readonly (readonly string[])[]): ReadonlyMap<string, string> {
  return new Map(groups.flatMap((group) => group.map((word) => [word, group[0] ?? word] as const)));
}

/** Ascending by date. Never change or remove a version after release; add a new one instead. */
export const VERSIONS: readonly ListVersion[] = [
  { version: 1, from: EPOCH, answers: answersV1, groupOf: groupVariants(variantsV1) },
];

/** Every word that is accepted as a guess. */
export const ALLOWED: ReadonlySet<string> = new Set(allowed);

/** The number of the answer list that a puzzle date uses. */
export function listVersionOn(date: string): number | undefined {
  return VERSIONS.findLast((list) => list.from <= date)?.version;
}
