import { EPOCH } from "../date";
import type { ListVersion } from "../engine/daily";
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
