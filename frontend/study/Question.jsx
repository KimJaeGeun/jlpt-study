import { useLayoutEffect, useRef } from "react";
import { Button, Form } from "../components.jsx";
import { introductory } from "./bank.js";
import { questionPrompt } from "./question-prompt.js";

function Japanese({ text = "", level }) {
  function renderRuby(value) {
    return value.split(/(\{[^{}|]+\|[^{}]+\})/g).map((part, index) => {
      if (index % 2 === 0) return part;
      const [word, reading] = part.slice(1, -1).split(/\|(.*)/s);
      return introductory.includes(level) ? <ruby key={index}>{word}<rt>{reading}</rt></ruby> : word;
    });
  }

  return text.split(/(\[\[[^\[\]]+\]\])/g).map((part, index) => index % 2 === 0
    ? renderRuby(part)
    : <u key={index} className="question-target">{renderRuby(part.slice(2, -2))}</u>);
}

export function Question({ profile, question, busy, onPosition, onSelect, onAnswer }) {
  const { view, level, checked, selected, exam, order } = profile;
  const submit = useRef(null);
  const focusSubmit = useRef(false);
  useLayoutEffect(() => {
    if (focusSubmit.current) submit.current?.focus();
    focusSubmit.current = false;
  }, [selected]);

  const vocabulary = question.type === "vocab";
  const heading = vocabulary ? question.display || question.w : question.s || question.text;
  const headingClass = vocabulary && question.kind !== "문맥 어휘" ? "word" :
    question.type === "reading" ? "readingtext" : "grammarline";
  const testsTarget = question.readingTest || question.orthographyTest || question.kind === "문맥 어휘";
  const showReading = vocabulary && question.r && introductory.includes(level) && (!testsTarget || checked);
  const finalInExam = view === "exam" && exam.position === exam.questions.length - 1;

  return <>
    <div className={headingClass} lang="ja"><Japanese text={heading} level={level} /></div>
    {showReading && <div className="reading">{question.r}</div>}
    <div className="question" lang="ja"><Japanese text={questionPrompt(question)} level={level} /></div>
    <Form busy={busy} onSubmit={() => onAnswer(question)}>
      <div className="choices">{order.map((index, position) => {
        const status = checked && index === question.c ? "correct" :
          checked && selected === index ? "wrong" : selected === index ? "selected" : "";
        return <Button key={index} variant={`choice ${status}`.trim()} data-choice={index}
          aria-pressed={selected === index} disabled={checked} onClick={() => {
            if (busy) return;
            if (selected === index) submit.current?.focus();
            else {
              focusSubmit.current = true;
              onSelect(index);
            }
          }}>
          <span className="num">{position + 1}</span><Japanese text={question.a[index]} level={level} />
        </Button>;
      })}</div>
      {checked && <div className="explain show" role="status">
        <strong>{selected === question.c ? "정답입니다." : <>정답 · <Japanese text={question.a[question.c]} level={level} /></>}</strong>
        <br /><Japanese text={question.e} level={level} />
      </div>}
      <div className="actions">{checked ? <>
        {view !== "exam" && <Button variant="secondary" id="again" onClick={() => onPosition(view, level, "retry")}>다시 풀기</Button>}
        <Button id="next" onClick={() => onPosition()}>{finalInExam ? "결과 보기" : "다음 문제"}</Button>
      </> : <Button id="submit" type="submit" ref={submit} disabled={selected < 0}>정답 확인</Button>}</div>
    </Form>
  </>;
}
