import { useCallback, useEffect, useRef, useState } from "react";
import { requestApi } from "../../api/records.js";
import { Button, Form, Panel } from "../../components/common.jsx";

const maxImageBytes = 5_000_000;
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const dateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" });

function useBoardData(api, path) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then(data => setResult({ path, attempt, data }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ path, attempt, error: error.message });
      });
    return () => controller.abort();
  }, [api, path, attempt]);
  const current = result?.path === path && result.attempt === attempt ? result : null;
  return { data: current?.data, error: current?.error, retry: () => setAttempt(attempt + 1) };
}

function LoadingState({ error, retry }) {
  return error ? <div>
    <p className="error" role="alert">{error}</p>
    <Button variant="secondary" onClick={retry}>다시 시도</Button>
  </div> : <p className="muted" role="status">불러오는 중이에요.</p>;
}

function SuggestionList({ api, page, onPage, onOpen }) {
  const { data, error, retry } = useBoardData(api, `?page=${page}`);
  if (!data) return <LoadingState error={error} retry={retry} />;
  if (!data.posts.length) return <p className="empty">등록된 건의글이 없어요.</p>;
  return <>
    <table className="suggestions-table">
      <thead><tr><th scope="col">건의명</th><th scope="col">등록일</th></tr></thead>
      <tbody>{data.posts.map(post => <tr key={post.id}>
        <td>
          <Button variant="suggestion-title" onClick={() => onOpen(post.id, data.page)}>{post.title}</Button>
          {post.isOwner && <span className="small muted">내 글</span>}
          {post.hasImage && <span className="small muted">이미지</span>}
        </td>
        <td><time dateTime={new Date(post.createdAt).toISOString()}>{dateFormat.format(post.createdAt)}</time></td>
      </tr>)}</tbody>
    </table>
    <nav className="suggestions-pagination" aria-label="건의게시판 페이지">
      <Button variant="secondary" disabled={data.page === 1} onClick={() => onPage(data.page - 1)}>이전</Button>
      <span role="status">{data.page} / {data.totalPages} 페이지</span>
      <Button variant="secondary" disabled={data.page === data.totalPages} onClick={() => onPage(data.page + 1)}>다음</Button>
    </nav>
  </>;
}

function SuggestionForm({ api, onCancel, onCreated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    const data = new FormData(event.currentTarget);
    const image = data.get("image");
    if (!data.get("title").trim() || !data.get("body").trim()) {
      setError("건의명과 건의 내용을 입력해 주세요.");
      return;
    }
    if (!image.name) data.delete("image");
    else if (image.size > maxImageBytes) {
      setError("이미지는 5 MB 이하로 첨부해 주세요.");
      return;
    } else if (!imageTypes.includes(image.type) || !image.size) {
      setError("JPEG, PNG, WebP 이미지 1개를 첨부할 수 있어요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const post = await api("", { method: "POST", body: data });
      onCreated(post.id);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <Form className="suggestion-form" busy={busy} onSubmit={submit}>
    <h3>건의 등록</h3>
    <label htmlFor="suggestion-title">건의명</label>
    <input id="suggestion-title" name="title" maxLength={100} required disabled={busy} />
    <label htmlFor="suggestion-body">건의 내용</label>
    <textarea id="suggestion-body" name="body" maxLength={5000} rows={7} required disabled={busy} />
    <label htmlFor="suggestion-image">이미지 첨부 (선택)</label>
    <input id="suggestion-image" name="image" type="file" accept={imageTypes.join(",")} aria-describedby="suggestion-image-help" disabled={busy} />
    <p id="suggestion-image-help" className="small muted">JPEG, PNG, WebP 이미지 1개 · 5 MB 이하</p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="suggestion-actions">
      <Button type="submit" disabled={busy}>{busy ? "등록 중…" : "등록하기"}</Button>
      <Button variant="secondary" onClick={onCancel} disabled={busy}>취소</Button>
    </div>
  </Form>;
}

function SuggestionImage({ api, id }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let url;
    api(`/${id}/image`, { asBlob: true, signal: controller.signal }).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setResult({ attempt, url });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ attempt, error: error.message });
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [api, id, attempt]);

  if (result?.attempt !== attempt) return <p className="muted" role="status">이미지를 불러오는 중이에요.</p>;
  return result.url ? <img className="suggestion-image" alt="건의글 첨부 이미지" src={result.url} /> :
    <LoadingState error={result.error} retry={() => setAttempt(attempt + 1)} />;
}

function SuggestionDetail({ api, id, onBack, onDeleted }) {
  const { data: post, error, retry } = useBoardData(api, `/${id}`);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function remove() {
    setBusy(true);
    setDeleteError("");
    try {
      await api(`/${id}`, { method: "DELETE" });
      onDeleted();
    } catch (error) {
      if (error.status === 404) onDeleted();
      else setDeleteError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Button variant="secondary" onClick={onBack} disabled={busy}>목록</Button>
    {!post ? <LoadingState error={error} retry={retry} /> : <article className="suggestion-detail">
      <h3>{post.title}</h3>
      <time className="small muted" dateTime={new Date(post.createdAt).toISOString()}>{dateFormat.format(post.createdAt)}</time>
      <p className="suggestion-body">{post.body}</p>
      {post.hasImage && <SuggestionImage api={api} id={id} />}
      {post.isOwner && <div className="suggestion-actions">
        {confirm ? <>
          <span>이 건의글을 삭제할까요?</span>
          <Button variant="suggestion-danger" onClick={remove} disabled={busy}>{busy ? "삭제 중…" : "삭제하기"}</Button>
          <Button variant="secondary" onClick={() => { setConfirm(false); setDeleteError(""); }} disabled={busy}>취소</Button>
        </> : <Button variant="secondary" onClick={() => setConfirm(true)}>삭제</Button>}
      </div>}
      {deleteError && <p className="error" role="alert">{deleteError}</p>}
    </article>}
  </>;
}

export default function Suggestions({ token, onUnauthorized }) {
  const [page, setPage] = useState(1);
  const [postId, setPostId] = useState(null);
  const [writing, setWriting] = useState(false);
  const [notice, setNotice] = useState("");
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const api = useCallback(async (path, options) => {
    try {
      return await requestApi(`suggestions${path}`, options, token);
    } catch (error) {
      if (error.status === 401 && !options?.signal?.aborted) onUnauthorized(token);
      throw error;
    }
  }, [token, onUnauthorized]);

  return <Panel as="main" id="suggestions" className="suggestions">
    <div className="suggestions-header">
      <div><a href="#">학습 화면으로</a><h2 ref={heading} tabIndex={-1}>건의게시판</h2></div>
      {!writing && !postId && <Button onClick={() => { setWriting(true); setNotice(""); }}>건의 등록</Button>}
    </div>
    {notice && <p className="muted" role="status">{notice}</p>}
    {writing ? <SuggestionForm api={api} onCancel={() => setWriting(false)} onCreated={id => {
      setWriting(false);
      setPage(1);
      setPostId(id);
      setNotice("건의글을 등록했어요.");
    }} /> : postId ? <SuggestionDetail key={postId} api={api} id={postId}
      onBack={() => { setPostId(null); setNotice(""); }}
      onDeleted={() => { setPostId(null); setNotice("건의글을 삭제했어요."); }} /> :
      <SuggestionList api={api} page={page} onPage={setPage} onOpen={(id, currentPage) => {
        setPage(currentPage);
        setPostId(id);
        setNotice("");
      }} />}
  </Panel>;
}
