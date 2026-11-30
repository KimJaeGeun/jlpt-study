const levels = ["N5", "N4", "N3", "N2", "N1"];
const tabs = ["vocab", "grammar", "reading", "wrong"];
const modes = ["all", "new", "wrong"];

const count = (value: unknown, max = 1_000_000_000): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;

const validQuestionIds = (ids: unknown) => Array.isArray(ids) && ids.length <= 2000 &&
  ids.every(id => typeof id === "string" && /^N[1-5]:(vocab|grammar|reading):\d{1,4}$/.test(id));

export interface StudyState extends Record<string, unknown> {
  solved: number;
  correct: number;
  today: number;
  day: string;
  wrong: string[];
  solvedIds?: string[];
  level: string;
  tab: string;
  mode: string;
  idx: number;
  selected: number;
  checked: boolean;
}

export interface ProgressRecordDto {
  state: StudyState | null;
  revision: number;
}

export interface SaveProgressDto {
  state: StudyState;
  revision: number;
}

export interface ProgressRevisionDto {
  revision: number;
}

export function parseUsername(value: string): string | null {
  const username = value.trim().normalize("NFC");
  return /^[\p{L}\p{N}_. -]{1,32}$/u.test(username) ? username : null;
}

export function isSaveProgress(value: unknown): value is SaveProgressDto {
  if (!value || typeof value !== "object") return false;
  const { revision, state } = value as Partial<SaveProgressDto>;
  return count(revision) && Boolean(state &&
    count(state.solved) && count(state.correct, state.solved) &&
    count(state.today, state.solved) && /^\d{4}-\d{2}-\d{2}$/.test(state.day) &&
    validQuestionIds(state.wrong) &&
    (state.solvedIds === undefined || validQuestionIds(state.solvedIds)) &&
    levels.includes(state.level) && tabs.includes(state.tab) && modes.includes(state.mode) &&
    (state.idx === -1 || count(state.idx, 2000)) &&
    (state.selected === -1 || count(state.selected, 4)) &&
    typeof state.checked === "boolean" && (!state.checked || state.selected >= 0));
}
