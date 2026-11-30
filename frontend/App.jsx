import { useEffect, useRef, useState } from "react";
import { Button, Form, Panel } from "./components.jsx";
import { Study } from "./study/Study.jsx";
import { loadQuestionBank } from "./study/bank.js";
import { changePosition, importLegacy, onCurrentDay, restoreProfile, submitAnswer } from "./study/model.js";
import { localLegacyRecord, requestRecord } from "./study/records.js";

export function App() {
  const [name, setName] = useState("");
  const [session, setSession] = useState(null);
  const activeSession = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [bankReady, setBankReady] = useState(false);
  const [status, setStatus] = useState({ message: "문제은행을 불러오는 중이에요." });
  const level = session?.profile.level ?? "N2";

  useEffect(() => {
    loadQuestionBank().then(() => {
      setBankReady(true);
      setStatus({ message: "유저명을 입력하면 이전에 풀던 문제부터 이어서 공부할 수 있어요." });
    }).catch(() => setStatus({ message: "문제은행을 불러오지 못했어요. 새로고침해 주세요.", error: true }));
  }, []);

  function updateSession(next) {
    activeSession.current = next;
    setSession(next);
  }

  async function run(message, operation, fallback) {
    pending.current = true;
    setBusy(true);
    setStatus({ message });
    try {
      await operation();
    } catch (error) {
      setStatus({ message: error.message || fallback, error: true });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function load() {
    const username = name.trim().normalize("NFC");
    if (!bankReady || !username || pending.current) return;
    return run("학습 기록을 불러오는 중이에요.", async () => {
      const record = await requestRecord(username);
      updateSession({ username, revision: record.revision, profile: restoreProfile(record.state) });
      setName(username);
      setStatus({ message: record.revision ? `${username}님의 기록을 불러왔어요.` : `${username}님, 첫 학습을 시작해 보세요.` });
    }, "학습 기록을 불러오지 못했어요.");
  }

  function save(profile) {
    const current = activeSession.current;
    if (!profile || !current || pending.current) return;
    const { username, revision } = current;
    return run(`${username}님의 기록을 저장하는 중이에요.`, async () => {
      const record = await requestRecord(username, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision, state: profile }),
      });
      updateSession({ username, revision: record.revision, profile });
      setStatus({ message: `${username}님의 학습 기록이 저장됐어요.` });
    }, "저장에 실패했어요. 같은 동작을 다시 시도해 주세요.");
  }

  function saveLegacy(record) {
    const current = activeSession.current;
    if (!current || current.revision || pending.current) return;
    const profile = importLegacy(record);
    if (profile) return save(profile);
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

  function resetAccuracy() {
    if (pending.current) return;
    if (window.confirm("누적 정답률을 초기화할까요? 이전 풀이 수와 오답 노트는 계속 볼 수 있어요.")) {
      const { profile } = activeSession.current;
      save({ ...onCurrentDay(profile), accuracyBase: [profile.solved, profile.correct] });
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
      <Form id="profileForm" autoComplete="off" busy={busy || (!bankReady && !status.error)} onSubmit={load}>
        <label htmlFor="username">유저명</label>
        <input id="username" type="text" maxLength={32} required value={name} onChange={event => setName(event.target.value)} disabled={busy} />
        <Button id="loadProfile" type="submit" disabled={busy || !bankReady}>기록 불러오기</Button>
      </Form>
      <span id="appBusy" className="spinner" aria-hidden="true" hidden={!busy && (bankReady || status.error)} />
      <p className={status.error ? "muted error" : "muted"} id="profileStatus" role="status">{status.message}</p>
      {session?.revision === 0 && <details id="legacyImport" className="profile__import">
        <summary>이전 브라우저 기록 가져오기</summary>
        {localLegacyRecord() && <Button variant="secondary" id="importLocal" disabled={busy}
          onClick={() => saveLegacy(localLegacyRecord())}>이 브라우저의 기록 가져오기</Button>}
        <label htmlFor="importFile">기록 파일 (JSON)</label>
        <input id="importFile" type="file" accept=".json,application/json" disabled={busy} onChange={readLegacyFile} />
      </details>}
    </Panel>
    {session && <Study profile={session.profile} busy={busy}
      onPosition={(view, level, action) => {
        if (!pending.current) save(changePosition(activeSession.current.profile, view, level, action));
      }}
      onSelect={selectAnswer}
      onAnswer={question => save(submitAnswer(activeSession.current.profile, question))}
      onResetAccuracy={resetAccuracy}
    />}
    <footer>JLPT PASS · 학습 기록은 유저명별로 저장됩니다.</footer>
  </div>;
}
