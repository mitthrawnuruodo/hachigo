import "./styles/main.css";
import { osloDate } from "./date";
import { parseRoute } from "./route";
import { gameKey, loadGame, saveGame, storageWorks } from "./storage/local";
import { SETTINGS_KEY } from "./storage/settings";
import { createStore, openGame, toRecord, type State } from "./store";
import { createBoards } from "./ui/boards";
import { el } from "./ui/dom";
import { createHeader } from "./ui/header";
import { createKeyboard, listenToKeys, type KeyActions } from "./ui/keyboard";
import { createThemeButton } from "./ui/theme";

const today = () => osloDate(new Date());
const NOT_SAVED = "Your progress is not saved: this browser does not allow it.";

const first = parseRoute(location.hash, today());
const store = createStore(openGame(first.mode, first.date, loadGame(first.mode, first.date)), (state, previous) => {
  const played = state.game.guesses.length > previous.game.guesses.length;
  render(state, previous);
  if (played) save(state);
});

const actions: KeyActions = {
  letter(letter) {
    store.dispatch({ type: "letter", letter });
  },
  delete() {
    store.dispatch({ type: "delete" });
  },
  submit() {
    store.dispatch({ type: "submit", now: new Date().toISOString() });
  },
};

const theme = createThemeButton();
const header = createHeader(theme.element);
const boards = createBoards((board) => {
  store.dispatch({ type: "select", board });
});
const keyboard = createKeyboard(actions);
const notice = el("p", "notice");
notice.hidden = true;
const message = el("p", "message");
message.setAttribute("role", "status");
const announcement = el("p", "visually-hidden");
announcement.setAttribute("role", "status");
document
  .querySelector("#app")
  ?.replaceChildren(header.element, notice, boards.element, announcement, el("div", "dock", message, keyboard.element));

function render(state: State, previous: State | null) {
  header.update(state, today());
  boards.update(state, previous);
  keyboard.update(state, previous);
  message.textContent = state.message;
  announcement.textContent = state.announcement;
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
  const { mode, date } = parseRoute(location.hash, today());
  store.dispatch({ type: "open", mode, date, saved: loadGame(mode, date) });
  scrollTo(0, 0);
}

function reload() {
  const { game, date } = store.state();
  store.dispatch({ type: "reload", saved: loadGame(game.mode, date) });
}

addEventListener("hashchange", openRoute);
// Another tab has played this game or changed the theme. The key is null when all of the storage was cleared.
addEventListener("storage", (event) => {
  const { game, date } = store.state();
  if (event.key === null || event.key === gameKey(game.mode, date)) reload();
  if (event.key === null || event.key === SETTINGS_KEY) theme.load();
});
// The page came back from the browser's cache and may be behind the saved game.
addEventListener("pageshow", (event) => {
  if (event.persisted) reload();
});

listenToKeys(actions);
render(store.state(), null);
showNotice(!storageWorks());
