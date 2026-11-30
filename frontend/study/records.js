export async function requestRecord(name, options) {
  const endpoint = import.meta.env.VITE_JLPT_API_URL?.trim() || (import.meta.env.DEV
    ? "http://localhost:8787/api/progress"
    : "https://jlpt-study-progress.jlpt-study-kimjaegeun.workers.dev/api/progress");
  const url = new URL(endpoint);
  url.searchParams.set("username", name);
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error("학습기록 API에 연결하지 못했어요.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export function localLegacyRecord() {
  try {
    return JSON.parse(localStorage.getItem("jlptpass"));
  } catch {
    return null;
  }
}
