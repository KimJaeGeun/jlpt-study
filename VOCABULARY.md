# 어휘공부

로그인 후 문제 풀이 상단의 **어휘공부** 메뉴에서 이용한다. 목록은 25개씩 조회한다. 암기 카드의 순서는 시작할 때마다 섞이며, 현재 검색·필터·묶음 조건에서 최대 100개를 가져온다. 목록의 표시 설정은 계정에 저장된다. 카드는 선택한 출제 방향에 따라 한 항목을 보여 주고, 뒤집으면 나머지 두 항목을 보여 준다.

학습 진척률은 한 번 이상 학습한 어휘의 비율이며, 암기율은 현재 암기 완료인 어휘의 비율이다. 오늘 학습 수는 한국 시간 기준으로 같은 어휘를 하루에 한 번만 센다. 즐겨찾기와 복습 대상은 각각 저장된다. 암기 카드에서 ‘복습 필요’를 누르면 학습 중으로 기록하고 복습 대상으로 지정한다. ‘암기 완료’는 복습 대상을 해제한다.

## 어휘 자료 및 검증

| 등급 | OpenJLPT 원본 | 목표 | 시드 등록 | 미확보 | 등록 묶음 / 100개가 찬 묶음 |
| --- | ---: | ---: | ---: | ---: | ---: |
| N5 | 674 | 600 | 451 | 149 | 5 / 4 |
| N4 | 630 | 600 | 353 | 247 | 4 / 3 |
| N3 | 1,659 | 1,600 | 810 | 790 | 9 / 8 |
| N2 | 1,778 | 1,700 | 559 | 1,141 | 6 / 5 |
| N1 | 3,070 | 3,000 | 772 | 2,228 | 8 / 7 |
| 합계 | 7,811 | 7,500 | 2,945 | 4,555 | 32 / 27 |

- 등급과 원본 ID는 OpenJLPT 0.3.0에서 가져왔다. 품사는 OpenJLPT가 JMdict로 보강한 분류를 화면용으로 정리했다. OpenJLPT 자료 고지에 따라 결과 데이터에 CC BY-SA 4.0을 적용했다. [OpenJLPT 버전](https://github.com/evanclan/OpenJLPT/tree/0d1d3410bec90bd4098a7c72de820543cb4f707c) · [원출처](https://github.com/evanclan/OpenJLPT/blob/0d1d3410bec90bd4098a7c72de820543cb4f707c/NOTICE.md)
- 뜻 2,914개는 Kaikki의 2026-11-01 한국어 위키낱말사전 덤프에서 표기·품사와 가나·발음·후리가나 근거를 비교해 가져왔다. 같은 품사에 여러 후보가 남는 경우 검토 대상으로 보류했다. 31개는 OpenJLPT 표기·읽기·원뜻을 대조하여 번역하거나 뜻을 보완했다. 각 항목의 뜻 출처는 시드와 상세 API에 남겼다. [한국어 위키낱말사전 덤프](https://kaikki.org/kowiktionary/rawdata.html) · [저작권 고지](FE/public/vocabulary-notice.txt)
- 등록분은 한국어 뜻 2,945/2,945개, 가나 읽기 2,945/2,945개다. 같은 표기·읽기·뜻의 중복과 외래키 오류는 0건이다. 원본 표기·읽기·등급 대조와 시드 재실행도 통과했다. 자동 매칭은 뜻풀이의 문맥과 대표 의미를 전수 확인하지 않는다. 등급별 10개씩 50개를 원뜻과 표본 대조해 `自分`, `来る`, `花見`, `そろそろ`, `気味`, `物騒`의 뜻을 보완했다. 원본의 여러 뜻이 한 행으로 합쳐진 경우나 사전에서 일부 뜻만 확인되는 경우는 추가 검수 대상이다.
- 선별 우선순위는 대조 근거, JMdict 연결, 원본 예문 유무를 사용했다. 사용 빈도 점수는 부여하지 않았다. 아직 4,555개가 부족하고 마지막 묶음 5개는 100개 미만이다. 목표 수량을 검사하는 엄격 감사는 현재 종료 코드 1을 반환한다.

## 데이터 재생성

Python 3.9 이상, JSON 함수를 지원하는 SQLite가 필요하다. 첫 단계에서 파일의 SHA-256을 검사한다. Kaikki 공개 URL은 새 덤프로 교체될 수 있다. 해시가 다르면 고정한 스냅샷을 확보하거나 새 버전의 라이선스와 데이터를 대조한 뒤 스크립트의 해시를 갱신한다.

```sh
python3 scripts/vocabulary_data.py fetch /tmp/jlpt-vocabulary-sources
python3 scripts/vocabulary_data.py build /tmp/jlpt-vocabulary-sources \
  --output /tmp/vocabulary.sql --missing /tmp/vocabulary-unresolved.csv
python3 scripts/vocabulary_data.py audit --seed /tmp/vocabulary.sql \
  --source-directory /tmp/jlpt-vocabulary-sources
python3 scripts/vocabulary_data.py audit --strict
```

미매칭 CSV에는 보완 검토에 필요한 원본 ID, 표기, 읽기, 영문 뜻을 기록한다. 등록되는 어휘 데이터에는 한국어 뜻만 제공한다. 이미 적용한 시드가 있으면 기존 마이그레이션을 수정하지 않고, 재생성 시 `--previous-seed <기존 누적 시드 SQL>`을 전달하여 어휘 ID와 등급·묶음 배정을 유지한다. 생성한 SQL을 다음 마이그레이션 번호로 검토해 추가한다. 이전 항목이 사라지거나 등급이 바뀌면 생성 단계에서 중단한다.

## DB 및 API

`0006_vocabulary.sql`은 어휘 마스터, 묶음 집계, 계정별 상태·표시 설정·이력, 문제 ID 연결 테이블을 추가한다. `0007_seed_vocabulary.sql`은 어휘 마스터를 채운다. 학습 이벤트 UUID가 같은 재시도는 한 번만 반영되며, 로그와 현재 상태는 한 SQL 문에서 갱신된다. 문제 ID와 어휘 ID 매핑 테이블은 후속 오답 연계와 미니게임에서 사용할 수 있다.

요청 경로의 공통 접두사는 `/api/vocabulary`다. 모든 요청에 기존 Bearer 세션과 환경의 허용 Origin이 필요하다. 목록 조회는 `level`이 필수이고 `group`, `pos`, `q`, `filter`, `page`를 선택적으로 받는다.

| 메서드 및 경로 | 역할 |
| --- | --- |
| `GET /` | 등급·묶음·품사·학습 상태별 페이지 조회 및 표기·읽기·뜻 검색 |
| `GET /cards` | 같은 조회 조건에서 무작위 암기 카드 최대 100개 |
| `GET /summary` | 계정별 통계, 등급·묶음 집계, 표시 설정 |
| `GET /entries/:id` | 어휘 상세, 출처, 내 어휘 상태 |
| `GET /entries/:id/history` | 해당 어휘의 내 학습 이력, 선택적 `page` |
| `POST /entries/:id/study` | `eventId`, `mode`, `result`로 학습 결과와 암기 상태 저장 |
| `PUT /entries/:id/flags` | `field`와 `value`로 즐겨찾기 또는 복습 대상 갱신 |
| `GET /preferences`, `PUT /preferences` | 계정별 표시 설정 조회 및 갱신 |

## 구현 및 검증 기록

| 요구사항 | 합격 조건과 실행 환경 | 관찰 결과 | 상태 |
| --- | --- | --- | --- |
| VOC-001~004 | 메뉴, 목록, 검색·필터, 표시 설정. 로컬 Worker·D1, Chrome PC·390px | 등급·묶음·페이지 조회, 표기·읽기·뜻 검색과 계정별 설정 확인 | 충족 |
| VOC-005 | 등급별 100개 묶음 75개. 시드 감사, Worker·D1 | 등록 32묶음, 27묶음 100개. 인접한 두 묶음의 카드 200개는 중복 0개 | 부분 충족 |
| VOC-006 | 세 방향의 무작위 암기 카드. 로컬 Worker·D1, Chrome PC·390px | 묶음 조회가 중복 없는 100개 카드 반환. PC에서 세 방향 공개 및 학습 처리, 390px에서 기록 복구 및 가로 넘침이 없음 확인 | 충족 |
| VOC-007~009 | 계정별 기록·즐겨찾기·복습·통계. 로컬 Worker·D1 | 두 계정 및 재로그인, 같은 이벤트의 동시 요청, 이력, 오늘·누적 집계를 확인 | 충족 |
| VOC-010 | 문제 ID 연결 및 오답 연계용 구조. D1 마이그레이션과 회귀 테스트 | 어휘 매핑 테이블과 복습 플래그 확인. 기존 문제 화면에서 신규 메뉴로 진입 | 충족 |
| R01·R05·R08 | 기존 문제은행, 순열·100문항 경계, 해설. Node·React | 10,000문항의 소스 차이 없음. 순열·100문항 경계 테스트와 기존 해설 엄격 감사 통과. 해설 의미 전수 검수는 기존 범위 기록을 따름 | 부분 충족 |
| R07·R09 | 로그인·재로그인과 계정 복구. 로컬 Worker·D1 | 회원가입·중복·잘못된 비밀번호·로그아웃, 로그아웃한 세션으로 조회 차단, 기존 문제 풀이 저장값의 재로그인 복구 확인 | 부분 충족 |
| R10·R12 | 계정 분리, revision, 데이터 보존. 로컬 Worker·D1 및 SQLite | Origin 허용·차단, 같은 revision의 동시 요청 중 하나 409, 기존 회원·세션·풀이·일별 기록 일치, 시드 재적용 확인. 임시 D1에서 만료한 세션의 두 API 401 확인. 원격 D1은 미검증 | 부분 충족 |
| R11 | 기존 문제 기능 회귀. Node·React | 기존 통계·다시 풀기·진도·기록 가져오기 모델 테스트 통과. Chrome에서 기존 채점·보기 해설 4개·학습현황·건의게시판 진입 확인. 기타 기존 흐름은 브라우저 미검증 | 부분 충족 |
| R13·R14 | 설정 검증과 자동 배포 순서. 로컬 빌드와 임시 D1 | 필수 계정 ID 누락 시 종료 1. dev·운영 `--dry-run` 및 `npm run verify:release` 종료 0. GitHub Actions 설정의 브랜치 조건과 작업 순서 검토 | 부분 충족 |
| R15 | 실제 배포와 운영 통합 검증 | 운영 D1 마이그레이션 및 GitHub Actions 배포 미실행 | 미검증 |

변경 파일은 React 화면과 진입점·스타일(`FE/pages/vocabulary/`, `FE/App.jsx`, `FE/pages/study/Study.jsx`, `FE/assets/styles.css`), NestJS API·라우팅(`BE/src/modules/vocabulary/`, `BE/src/app.module.ts`, `BE/src/platform/cloudflare/worker.ts`), D1 마이그레이션·시드(`BE/migrations/0006_vocabulary.sql`, `BE/migrations/0007_seed_vocabulary.sql`), 데이터 작업·테스트(`scripts/vocabulary_data.py`, `tests/vocabulary.test.mjs`, `package.json`), 출처 및 운영 문서다.
