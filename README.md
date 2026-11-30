# jlpt-study

JLPT N1-N5 Japanese Study

## 운영 배포 순서

React 화면은 GitHub Pages에, NestJS 학습 기록 API는 Cloudflare Workers에 배포합니다. API는 Cloudflare D1의 `study_progress` 테이블을 사용합니다.

| 환경 | 브랜치 | 접속 주소 |
| --- | --- | --- |
| 운영 | `main` | `https://kimjaegeun.github.io/jlpt-study/` |
| 개발 | `dev` | `https://kimjaegeun.github.io/jlpt-study/dev/` |

### 1. 최초 배포 설정

1. GitHub 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다. `github-pages` 환경에 배포 브랜치 제한이 있으면 `main`과 `dev`를 허용합니다.
2. [`api/wrangler.toml`](api/wrangler.toml)의 `DB` 바인딩에 운영 D1의 ID가 지정되어 있는지 확인합니다. `PAGE_ORIGIN`에는 경로를 빼고 Pages Origin인 `https://kimjaegeun.github.io`를 지정합니다.
3. 다른 Worker를 사용할 경우 **Settings → Secrets and variables → Actions → Variables**에서 운영은 `JLPT_PRODUCTION_API_URL`, 개발은 `JLPT_PREVIEW_API_URL`을 설정합니다. 값에는 Worker URL과 `/api/progress`를 포함합니다. 두 변수를 비워두면 두 화면이 기존 운영 Worker와 D1을 공유합니다.

### 2. Cloudflare API 배포

API 변경이 있는 릴리스와 최초 릴리스에서는 Pages 게시 전에 Worker를 배포합니다. 저장소 루트에서 실행합니다.

```sh
cd api
npm ci
npm run build
npx wrangler login
npm run deploy
```

적용할 D1 마이그레이션이 있으면 `npm run deploy` 전에 `api/`에서 `npx wrangler d1 migrations apply DB --remote`를 실행합니다. 기존 운영 기록을 이어서 사용하려면 현재 D1 ID를 유지합니다. 배포 출력의 Worker 주소에 `/api/progress`를 붙인 값이 Pages에서 사용할 API 주소입니다.

### 3. GitHub Pages 게시

1. 릴리스 변경을 `dev`에 푸시합니다. **Actions → Deploy production and dev to GitHub Pages**가 성공하면 `/jlpt-study/dev/`에서 변경을 확인합니다.
2. 확인한 변경을 `main`에 머지합니다. 같은 워크플로가 `main`과 존재하는 `dev`를 각각 빌드해 운영 경로와 개발 경로에 함께 게시합니다.
3. 재게시가 필요하면 GitHub Actions의 해당 워크플로에서 **Run workflow**를 선택합니다.

### 4. 배포 후 확인

- 운영과 개발 주소를 각각 열고 새로고침한 뒤 화면과 문제은행 출처 링크가 로드되는지 확인합니다.
- 배포 확인용 유저명으로 기록을 불러와 한 문제를 풀고 저장합니다. 다른 브라우저에서 같은 이름으로 접속해 문제 위치와 학습 통계가 복구되는지 확인합니다.

로컬 실행, 신규 D1 구성과 상세 검증 절차는 [DEPLOY.md](DEPLOY.md)를 참고하세요.
