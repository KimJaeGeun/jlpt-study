# JLPT Study 배포

React 프런트엔드는 GitHub Pages에 게시합니다. NestJS 학습 기록 API는 Cloudflare Workers에서 실행되며, 기존 D1의 `study_progress` 테이블을 사용합니다.

## 로컬 실행

Node.js 22.12 이상인 22.x 버전 또는 Node.js 24 이상을 사용합니다. 저장소 루트에서 실행합니다.

```sh
npm ci
npm --prefix api ci
cd api
npx wrangler d1 migrations apply DB --local
npx wrangler dev --port 8787 --var 'PAGE_ORIGIN:http://localhost:5173'
```

다른 터미널에서 `npm run dev`를 실행하고 `http://localhost:5173`을 엽니다. Vite 개발 서버는 기본적으로 `http://localhost:8787/api/progress`를 호출합니다. 로컬 Worker는 로컬 D1 데이터를 사용합니다. 정적 빌드는 `npm run build`, API 타입 검사는 `npm --prefix api run build`로 실행합니다.

## Cloudflare Workers 배포

1. `api/wrangler.toml`에서 Worker 이름, `DB` 바인딩, D1 데이터베이스 ID, `PAGE_ORIGIN`을 확인합니다. `PAGE_ORIGIN`에는 Pages 사이트의 스킴과 호스트를 입력합니다. 현재 값은 `https://kimjaegeun.github.io`입니다.
2. 기존에 운영하던 D1을 사용하면 기존 데이터베이스 ID를 유지합니다. 이번 전환은 기존 SQL 스키마를 사용합니다. 신규 환경에서만 `npx wrangler d1 create jlpt-study-progress`로 D1을 만들고 ID를 설정합니다.
3. 아래 명령은 `api/`에서 실행합니다. 원격 마이그레이션은 초기 스키마가 아직 적용되지 않은 D1에 적용합니다.

```sh
npm ci
npx wrangler login
npx wrangler d1 migrations apply DB --remote
npm run deploy
```

배포된 Worker URL에 `/api/progress`를 붙여 Pages 빌드에 사용할 API 주소를 구성합니다.

## GitHub Pages 배포

1. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
2. **Settings → Environments → github-pages**에 배포 브랜치 제한이 있으면 `main`, `dev`를 허용합니다.
3. API 주소를 바꾸거나 운영과 개발의 Worker를 분리하려면 **Settings → Secrets and variables → Actions → Variables**에 `JLPT_PRODUCTION_API_URL`과 `JLPT_PREVIEW_API_URL`을 설정합니다. 두 값 모두 `/api/progress`까지 포함합니다. 기본값은 두 페이지에서 기존 운영 Worker를 사용합니다.
4. `main` 또는 `dev`에 푸시하거나 Actions 탭에서 **Deploy production and dev to GitHub Pages**를 실행합니다. 워크플로는 각 브랜치를 체크아웃해 React 빌드를 생성합니다. 전환 전 정적 브랜치가 함께 배포되면 해당 브랜치의 정적 파일을 복사합니다.

| 브랜치 | 배포 경로 |
| --- | --- |
| `main` | `/jlpt-study/` |
| `dev` | `/jlpt-study/dev/` |

기본 구성에서는 운영·개발 화면이 같은 Worker와 D1 기록을 공유합니다. 분리하는 경우 개발 Worker에 별도 D1을 연결하고 `JLPT_PREVIEW_API_URL`을 지정합니다. 두 Pages 경로가 같은 도메인을 사용하면 두 Worker의 `PAGE_ORIGIN`은 동일합니다. 유저명은 기록 조회·저장의 키입니다. 같은 유저명을 입력하면 같은 기록에 접근합니다.

## 배포 확인

- 운영과 개발 주소를 각각 직접 열고 새로고침합니다. JavaScript·CSS 및 문제은행 출처 링크가 각 경로에서 로드되는지 확인합니다.
- 테스트 유저명으로 기록을 불러오고 문제를 푼 뒤 다음 문제로 이동합니다. 다른 브라우저에서 같은 이름으로 문제 위치와 통계가 복구되는지 확인합니다.
- 시험 비율 연습, 오답 노트, 기존 브라우저 기록이나 JSON 가져오기를 점검합니다. 기록 가져오기는 새 유저명에서 확인합니다.
- 같은 기록을 두 브라우저에서 불러온 뒤 각각 저장해, 먼저 저장된 데이터가 유지되고 두 번째 요청에 충돌 안내가 표시되는지 확인합니다.
