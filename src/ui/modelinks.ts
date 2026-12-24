import { MODES, type Mode } from "../engine/modes";
import { el } from "./dom";

/** Links to choose a mode, with the current one marked. */
export function createModeLinks(label: string) {
  const links = (Object.keys(MODES) as Mode[]).map((mode) => ({ mode, link: el("a", "") }));
  const element = el("nav", "modes", ...links.map(({ link }) => link));
  element.setAttribute("aria-label", label);

  function update(current: Mode | null, hash: (mode: Mode) => string, prefix = "") {
    for (const { mode, link } of links) {
      link.textContent = prefix + MODES[mode].name;
      link.href = hash(mode);
      if (mode === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }
  return { element, update };
}
