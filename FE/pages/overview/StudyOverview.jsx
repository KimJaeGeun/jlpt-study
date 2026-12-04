import { useEffect, useRef, useState } from "react";
import { Button, Panel, SelectionButtons, ValueList } from "../../components/common.jsx";
import { labels, levels } from "../../data/question-bank/bank.js";
import { accuracyLabel, onCurrentDay, studyOverview, studySummary } from "../../domain/study/model.js";

const numberFormat = new Intl.NumberFormat("ko-KR");
const count = value => `${numberFormat.format(value)}문제`;
const levelChoices = levels.map(level => [level, level]);

function ProgressValue({ completed, total, label }) {
  return <div className="study-progress-value">
    <span>{numberFormat.format(completed)} / {numberFormat.format(total)}문제</span>
    <progress value={completed} max={total} aria-label={label} />
  </div>;
}

function DailyStudy({ requests }) {
  const [pages, setPages] = useState([""]);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const before = pages.at(-1);
  const path = before ? `?before=${before}` : "";

  useEffect(() => {
    let active = true;
    requests.read(path).then(data => {
      if (active) setResult({ path, attempt, data });
    }, error => {
      if (active) setResult({ path, attempt, error: error.message });
    });
    return () => { active = false; };
  }, [requests, path, attempt]);

  const current = result?.path === path && result.attempt === attempt ? result : null;
  const data = current?.data ?? requests.peek(path);
  return <Panel as="section" aria-labelledby="daily-study-title">
    <h3 id="daily-study-title">일자별 학습현황</h3>
    {!data ? current?.error ? <div>
      <p className="study-overview-error" role="alert">{current.error}</p>
      <Button variant="secondary" onClick={() => setAttempt(attempt + 1)}>다시 시도</Button>
    </div> : <p className="muted" role="status">일자별 기록을 불러오는 중이에요.</p> :
      data.days.length ? <>
        <table className="study-overview-table">
          <thead><tr><th scope="col">날짜</th><th scope="col">풀이</th><th scope="col">정답</th><th scope="col">정답률</th></tr></thead>
          <tbody>{data.days.map(day => <tr key={day.day}>
            <th scope="row"><time dateTime={day.day}>{day.day}</time></th>
            <td>{numberFormat.format(day.solved)}</td>
            <td>{day.correct === null ? "미기록" : numberFormat.format(day.correct)}</td>
            <td>{day.correct === null ? "–" : accuracyLabel(day.solved, day.correct)}</td>
          </tr>)}</tbody>
        </table>
        {(pages.length > 1 || data.nextBefore) && <nav className="study-daily-pages" aria-label="일자별 기록 페이지">
          <Button variant="secondary" disabled={pages.length === 1} onClick={() => setPages(pages.slice(0, -1))}>최근 기록</Button>
          <span role="status">{pages.length} 페이지</span>
          <Button variant="secondary" disabled={!data.nextBefore}
            onClick={() => setPages([...pages, data.nextBefore])}>이전 기록</Button>
        </nav>}
      </> : <p className="muted">아직 일자별 학습 기록이 없어요.</p>}
  </Panel>;
}

export default function StudyOverview({ profile, busy, historyKey, requests, onReset }) {
  const current = onCurrentDay(profile);
  const { accuracy, streak, mistakeCount } = studySummary(current);
  const overview = studyOverview(current);
  const [selected, setSelected] = useState(current.level);
  const selectedLevel = overview.find(row => row.level === selected);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return <>
    <nav className="tabs" aria-label="학습 메뉴">
      <a className="tab" href="#">학습 화면으로</a>
      <a className="tab active" href="#progress" aria-current="page">나의 학습현황</a>
    </nav>
    <main id="progress" className="study-overview" aria-labelledby="study-overview-title">
      <Panel as="section" aria-labelledby="study-overview-title">
        <div className="sectionhead">
          <h2 id="study-overview-title" ref={heading} tabIndex={-1}>나의 학습현황</h2>
          <Button variant="secondary" disabled={busy} onClick={onReset}>풀이 기록 초기화</Button>
        </div>
        <ValueList className="stats study-overview-stats" rowClass="stat" items={[
          ["누적 풀이", count(current.solved), "totalSolved"],
          ["누적 정답", count(current.correct), "totalCorrect"],
          ["정답률", accuracy, "overviewAccuracy"],
          ["오늘 푼 문제", count(current.today), "overviewToday"],
          ["연속 학습", `${streak}일`, "streak"],
          ["선택 등급 오답 노트", count(mistakeCount), "wrongTotal"],
          ["선택 등급", current.level, "currentLevel"],
        ]} />
      </Panel>
      <div className="study-overview-levels">
        <Panel as="section" aria-labelledby="study-level-summary-title">
          <h3 id="study-level-summary-title">등급별 진행 상태</h3>
          <p className="small muted">분류별 현재 회차의 완료 문항을 합산했어요.</p>
          <table className="study-overview-table">
            <thead><tr><th scope="col">등급</th><th scope="col">진도</th><th scope="col">오답 노트</th></tr></thead>
            <tbody>{overview.map(row => <tr key={row.level}>
              <th scope="row">{row.level}</th>
              <td><ProgressValue {...row} label={`${row.level} 전체 진도`} /></td>
              <td>{count(row.mistakes)}</td>
            </tr>)}</tbody>
          </table>
        </Panel>
        <Panel as="section" aria-labelledby="study-category-summary-title">
          <h3 id="study-category-summary-title">분류별 진행 상태</h3>
          <div className="levelgrid study-overview-level-grid" role="group" aria-label="상세 통계를 볼 등급">
            <SelectionButtons items={levelChoices} selected={selected} onSelect={setSelected}
              variant="level" dataAttribute="data-overview-level" />
          </div>
          <table className="study-overview-table">
            <thead><tr><th scope="col">분류</th><th scope="col">진도</th><th scope="col">오답 노트</th></tr></thead>
            <tbody>{selectedLevel.categories.map(category => <tr key={category.part}>
              <th scope="row">{labels[category.part]}<span className="small muted study-cycle">{category.cycle}회차</span></th>
              <td><ProgressValue {...category} label={`${selected} ${labels[category.part]} 진도`} /></td>
              <td>{count(category.mistakes)}</td>
            </tr>)}</tbody>
          </table>
        </Panel>
      </div>
      <DailyStudy key={historyKey} requests={requests} />
    </main>
  </>;
}
