import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Panel } from "./components/common.jsx";
import { AccountForm } from "./pages/account/AccountForm.jsx";
import { loadQuestionBank } from "./data/question-bank/bank.js";
import { changePosition, importLegacy, resetStudyProgress, restoreProfile, submitAnswer } from "./domain/study/model.js";
import { requestRecord, requestApi } from "./api/records.js";
import { createAccountRequests } from "./api/account-requests.js";
import { createSuggestionRequests, suggestionPagePath } from "./api/suggestions.js";
import { readSession, writeSession } from "./storage/session.js";
import { localLegacyRecord } from "./storage/legacy-record.js";

const loadStudy = () => import("./pages/study/Study.jsx").then(({ Study }) => ({ default: Study }));
const Study = lazy(loadStudy);
const loadSuggestions = () => import("./pages/suggestions/Suggestions.jsx");
const Suggestions = lazy(loadSuggestions);
const loadOverview = () => import("./pages/overview/StudyOverview.jsx");
const StudyOverview = lazy(loadOverview);
const Vocabulary = lazy(() => import("./pages/vocabulary/Vocabulary.jsx"));

function routeFromHash() {
  if (location.hash === "#suggestions") return "suggestions";
  if (location.hash === "#progress") return "progress";
  if (location.hash === "#vocabulary") return "vocabulary";
  return "study";
}

export function App() {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [session, setSession] = useState(null);
  const activeSession = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [route, setRoute] = useState(routeFromHash);
  const [status, setStatus] = useState({ message: "회원가입 또는 로그인하면 계정의 학습 기록을 이어서 공부할 수 있어요." });
  const level = session?.profile.level ?? "N2";

  useEffect(() => {
    const syncPage = () => setRoute(routeFromHash());
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  useEffect(() => {
    const auth = readSession();
    if (auth) {
      run("학습 기록을 불러오는 중이에요.", () => restoreSession(auth), "학습 기록을 불러오지 못했어요.", true)
        .finally(() => setRestoring(false));
    } else {
      setRestoring(false);
      loadQuestionBank().catch(() => {});
    }
  }, []);

  function updateSession(next) {
    activeSession.current = next;
    setSession(next);
  }

  const expireSession = useCallback(token => {
    if (activeSession.current?.token !== token) return;
    writeSession(null);
    updateSession(null);
    setStatus({ message: "로그인 세션이 만료됐어요. 다시 로그인해 주세요.", error: true });
  }, []);

  const token = session?.token;
  const revision = session?.revision;
  const suggestionRequests = useMemo(() => token ? createSuggestionRequests(token, expireSession) : null, [token, expireSession]);
  const vocabularyRequests = useMemo(() => token ? createAccountRequests("vocabulary", token, expireSession) : null,
    [token, expireSession]);
  const dailyRequests = useMemo(() => token ? createAccountRequests("progress/daily", token, expireSession) : null,
    [token, expireSession, revision]);
  const preloadSuggestions = useCallback(() => {
    if (!suggestionRequests) return;
    loadSuggestions().catch(() => {});
    suggestionRequests.prefetch(suggestionPagePath(1));
  }, [suggestionRequests]);
  const preloadOverview = useCallback(() => {
    if (!dailyRequests) return;
    loadOverview().catch(() => {});
    dailyRequests.prefetch("");
  }, [dailyRequests]);

  useEffect(() => {
    if (route === "suggestions") preloadSuggestions();
    if (route === "progress") preloadOverview();
  }, [route, preloadSuggestions, preloadOverview]);

  async function run(message, operation, fallback, restoringSession = false) {
    pending.current = true;
    setBusy(true);
    setStatus({ message });
    try {
      await operation();
    } catch (error) {
      if (error.status === 401 && (activeSession.current || restoringSession)) {
        writeSession(null);
        updateSession(null);
      }
      setStatus({ message: error.message || fallback, error: true });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function load() {
    const username = name.trim().normalize("NFC");
    if (!username || !password || pending.current) return;
    return run("계정을 확인하는 중이에요.", async () => {
      const auth = await requestApi(register ? "register" : "login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      setPassword("");
      await restoreSession(auth);
    }, "로그인에 실패했어요.");
  }

  async function restoreSession(auth) {
    const [record] = await Promise.all([requestRecord(auth.token), loadQuestionBank()]);
    const profile = restoreProfile(record.state);
    writeSession(auth);
    updateSession({ username: auth.username, token: auth.token, revision: record.revision, profile });
    setName(auth.username);
    setStatus({ message: record.revision ? `${auth.username}님의 기록을 불러왔어요.` : `${auth.username}님, 첫 학습을 시작해 보세요.` });
  }

  function logout() {
    const current = activeSession.current;
    if (!current || pending.current) return;
    return run("로그아웃하는 중이에요.", async () => {
      await requestApi("logout", { method: "POST" }, current.token);
      writeSession(null);
      updateSession(null);
      setPassword("");
      setRegister(false);
      setStatus({ message: "로그아웃했어요." });
    }, "로그아웃에 실패했어요.");
  }

  function save(profile, activity) {
    const current = activeSession.current;
    if (!profile || !current || pending.current) return;
    const { username, revision, token } = current;
    return run(`${username}님의 기록을 저장하는 중이에요.`, async () => {
      const record = await requestRecord(token, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision, state: profile, activity }),
      });
      if (activeSession.current?.token !== token) return;
      updateSession({ ...current, revision: record.revision, profile });
      setStatus({ message: `${username}님의 학습 기록이 저장됐어요.` });
    }, "저장에 실패했어요. 같은 동작을 다시 시도해 주세요.");
  }

  function saveLegacy(record) {
    const current = activeSession.current;
    if (!current || current.profile.solved !== 0 || pending.current) return;
    const profile = importLegacy(record);
    if (profile) return save(profile, "import");
    setStatus({ message: "이전 JLPT PASS에서 내보낸 기록 파일을 선택해 주세요." });
  }

  async function readLegacyFile(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || pending.current) return;
    const current = activeSession.current;
    try {
      if (file.size > 1_000_000) throw new Error();
      const record = JSON.parse(await file.text());
      if (activeSession.current === current) saveLegacy(record);
    } catch {
      if (activeSession.current === current) setStatus({ message: "올바른 JSON 학습 기록 파일을 선택해 주세요." });
    }
  }

  function selectAnswer(selected) {
    const current = activeSession.current;
    if (!pending.current && !current.profile.checked) {
      updateSession({ ...current, profile: { ...current.profile, selected } });
    }
  }

  function selectPosition(view, level, action) {
    const current = activeSession.current;
    if (!current || pending.current) return;
    updateSession({ ...current, profile: changePosition(current.profile, view, level, action) });
  }

  function resetAccuracy() {
    if (pending.current) return;
    if (window.confirm("이 계정의 모든 등급·분류의 풀이 기록, 오답노트, 일자별 기록을 삭제할까요? 현재 등급의 첫 문제부터 다시 시작합니다.")) {
      const { profile } = activeSession.current;
      save(resetStudyProgress(profile), "reset");
    }
  }

  return <div className="app">
    <header>
      <div><div className="brand">JLPT <span>PASS</span></div><div className="sub">일본어 능력시험 합격 학습 플랫폼</div></div>
      <div className="topright"><div className="pill">🎯 목표 등급 <b id="goalLabel">{level}</b></div></div>
    </header>
    <section className="hero">
      <div><h1>오늘도 한 단계 합격에 가까워지기</h1><p>N5부터 N1까지, 어휘 · 문법 · 독해를 체계적으로 학습하세요.</p></div>
      <div className="tag">현재 집중 등급　<b id="focusLevel">{level}</b></div>
    </section>
    <Panel className="profile">
      {session ? <div className="account-bar"><strong>{session.username}님</strong><Button variant="secondary" disabled={busy} onClick={logout}>로그아웃</Button></div> : !restoring && <AccountForm
        name={name} password={password} register={register} busy={busy}
        onName={setName} onPassword={setPassword} onSubmit={load}
        onToggle={() => { setRegister(!register); setPassword(""); }}
      />}
      <p className={status.error ? "muted error" : "muted"} id="profileStatus" role="status">{status.message}</p>
      {route === "study" && session?.profile.solved === 0 && <details id="legacyImport" className="profile__import">
        <summary>이전 브라우저 기록 가져오기</summary>
        {localLegacyRecord() && <Button variant="secondary" id="importLocal" disabled={busy}
          onClick={() => saveLegacy(localLegacyRecord())}>이 브라우저의 기록 가져오기</Button>}
        <label htmlFor="importFile">기록 파일 (JSON)</label>
        <input id="importFile" type="file" accept=".json,application/json" disabled={busy} onChange={readLegacyFile} />
      </details>}
    </Panel>
    {route === "study" && !session && !restoring && <nav aria-label="학습 화면 이동">
      <a className="tab" href="#vocabulary">어휘공부</a>
    </nav>}
    {route === "vocabulary" && <Suspense fallback={<p role="status">어휘공부를 여는 중이에요.</p>}>
      {session ? <Vocabulary key={session.token} requests={vocabularyRequests} initialLevel={level} /> :
        !restoring && <Panel><h2>어휘공부</h2><p>로그인하면 어휘를 공부하고 암기 기록을 저장할 수 있어요.</p>
          <a className="tab" href="#">문제 풀이</a>
        </Panel>}
    </Suspense>}
    {route === "suggestions" && <>
      <nav className="suggestions-navigation" aria-label="학습 화면 이동">
        <a className="secondary suggestions-back" href="#">학습 화면으로</a>
      </nav>
      <Suspense fallback={<p role="status">건의게시판을 여는 중이에요.</p>}>
        {session ? <Suggestions key={session.token} requests={suggestionRequests} /> :
          !restoring && <Panel><p>로그인하면 건의게시판을 이용할 수 있어요.</p></Panel>}
      </Suspense>
    </>}
    {route === "progress" && <Suspense fallback={<p role="status">학습현황을 여는 중이에요.</p>}>
      {session ? <StudyOverview key={session.token} profile={session.profile} busy={busy}
        historyKey={revision} requests={dailyRequests} onReset={resetAccuracy} /> :
        !restoring && <Panel className="study-overview-signin">
          <p>로그인하면 나의 학습현황을 볼 수 있어요.</p><a className="tab" href="#">학습 화면으로</a>
        </Panel>}
    </Suspense>}
    {session && route === "study" && <Suspense fallback={<p role="status">학습 화면을 여는 중이에요.</p>}><Study profile={session.profile} busy={busy}
      onPosition={selectPosition}
      onLevel={level => selectPosition(undefined, level)}
      onSelect={selectAnswer}
      onAnswer={question => save(submitAnswer(activeSession.current.profile, question), "answer")}
      onOverviewIntent={preloadOverview}
      onSuggestionsIntent={preloadSuggestions}
    /></Suspense>}
    <footer>JLPT PASS · 학습 기록은 로그인한 계정별로 저장됩니다.</footer>
  </div>;
}
