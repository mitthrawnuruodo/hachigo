import "./styles/main.css";
import { osloDate } from "./date";
import type { Mode } from "./engine/modes";
import { parseRoute, type Route } from "./route";
import { GAME_PREFIX, gameKey, loadAllGames, loadGame, saveGame, storageWorks } from "./storage/local";
import { changeSettings, loadSettings, SETTINGS_KEY } from "./storage/settings";
import { createStore, openGame, toRecord, type State } from "./store";
import { createArchive } from "./ui/archive";
import { createBoards } from "./ui/boards";
import { el } from "./ui/dom";
import { createEndScreen } from "./ui/endscreen";
import { createHeader } from "./ui/header";
import { createHelp } from "./ui/help";
import { createKeyboard, listenToKeys, type KeyActions } from "./ui/keyboard";
import { createSettings } from "./ui/settings";
import { createStats } from "./ui/stats";
import { applySettings, createThemeButton } from "./ui/theme";

const today = () => osloDate(new Date());
const NOT_SAVED = "Your progress is not saved: this browser does not allow it.";

let route: Route = parseRoute(location.hash, today());
/** The mode that was used last, for the archive and the statistics. */
let lastMode: Mode = "standard";

const firstGame = route.view === "game" ? route : { mode: lastMode, date: today() };
const store = createStore(
  openGame(firstGame.mode, firstGame.date, loadGame(firstGame.mode, firstGame.date)),
  (state, previous) => {
    render(state, previous);
    if (state.game.guesses.length > previous.game.guesses.length && state.startedAt !== null) save(state);
  },
);

const actions: KeyActions = {
  letter(letter) {
    store.dispatch({ type: "letter", letter });
  },
  delete() {
    store.dispatch({ type: "delete" });
  },
  submit() {
    store.dispatch({ type: "submit", now: new Date().toISOString() });
    // The end screen is above the boards.
    if (store.state().game.status !== "playing") scrollTo(0, 0);
  },
};

applySettings();
const theme = createThemeButton();
const help = createHelp();
const header = createHeader(help.button, theme.element);
const boards = createBoards((board) => {
  store.dispatch({ type: "select", board });
});
const keyboard = createKeyboard(actions);
const end = createEndScreen();
const archive = createArchive();
const stats = createStats();
const settings = createSettings();
const notice = el("p", "notice");
notice.hidden = true;
const message = el("p", "message");
message.setAttribute("role", "status");
const announcement = el("p", "visually-hidden");
announcement.setAttribute("role", "status");
// Phones show the typed word here too, because the input rows can be scrolled out of sight.
const typedWord = el("p", "typed-word");
typedWord.setAttribute("aria-hidden", "true"); // the tiles have it already
const dock = el("div", "dock", el("div", "strip", message, typedWord), keyboard.element);
const gameView = el("main", "game", end.element, boards.element);
const pageView = el("main", "page");
document.querySelector("#app")?.replaceChildren(header.element, notice, gameView, pageView, announcement, dock, help.element);

const isPlaying = () => route.view === "game" && store.state().game.status === "playing";

/** Shows the state of the game. The other views do not depend on it. */
function render(state: State, previous: State | null) {
  header.update(state, route, today());
  boards.update(state, previous);
  keyboard.update(state, previous);
  message.textContent = state.message;
  typedWord.textContent = state.message === "" ? state.typing.toUpperCase() : "";
  announcement.textContent = state.announcement;
  dock.hidden = !isPlaying();
  const finished = route.view === "game" && state.game.status !== "playing";
  if (state.game !== previous?.game || state.date !== previous.date) end.update(finished ? state : null, today());
}

const TITLES = { game: "Hachigo", archive: "Archive - Hachigo", stats: "Statistics - Hachigo", settings: "Settings - Hachigo" };

/** Shows the view that the route asks for. */
function showView() {
  document.title = TITLES[route.view];
  theme.update();
  gameView.hidden = route.view !== "game";
  pageView.hidden = route.view === "game";
  render(store.state(), null);
  if (route.view === "archive") {
    archive.update(lastMode, today());
    pageView.replaceChildren(archive.element);
  } else if (route.view === "stats") {
    stats.update(lastMode, today());
    pageView.replaceChildren(stats.element);
  } else if (route.view === "settings") {
    settings.update(today(), store.state().game.mode, store.state().date);
    pageView.replaceChildren(settings.element);
  }
}

function save(state: State) {
  const record = toRecord(state);
  if (record !== null) showNotice(!saveGame(record));
}

function showNotice(show: boolean) {
  notice.textContent = show ? NOT_SAVED : "";
  notice.hidden = !show;
}

function openRoute() {
  route = parseRoute(location.hash, today());
  if (route.view === "game") {
    const { game, date } = store.state();
    if (route.mode === game.mode && route.date === date) reload();
    else store.dispatch({ type: "open", ...route, saved: loadGame(route.mode, route.date) });
  }
  if (route.view !== "settings" && route.mode !== null) lastMode = route.mode;
  showView();
  scrollTo(0, 0);
}

/** Takes over what is saved for this game, and keeps the letters that are typed. */
function reload() {
  const { game, date } = store.state();
  store.dispatch({ type: "reload", saved: loadGame(game.mode, date) });
}

addEventListener("hashchange", openRoute);
// The browser does not report a click on a link to the address that is already open. It matters after
// midnight, when the same address stands for a new puzzle.
document.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (link && link.hash !== "" && link.hash === location.hash) openRoute();
});
// Another tab has played a game or changed the theme. The key is null when all of the storage was cleared.
addEventListener("storage", ({ key }) => {
  const { game, date } = store.state();
  if (key === null || key === gameKey(game.mode, date)) reload();
  if (key === null || key === SETTINGS_KEY) {
    applySettings();
    showView();
  } else if (key.startsWith(GAME_PREFIX) && (route.view === "archive" || route.view === "stats")) showView();
});
// The page came back from the browser's cache and may be behind the saved games.
addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  applySettings();
  reload();
  showView();
});

listenToKeys(actions, () => isPlaying() && !help.element.open);
if (route.view !== "settings" && route.mode !== null) lastMode = route.mode;
showView();
showNotice(!storageWorks());
if (!loadSettings().helpSeen) {
  if (loadAllGames().length === 0) help.open();
  changeSettings({ helpSeen: true });
}
