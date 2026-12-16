# Garden — 나의 지식 정원

링크·문서·Markdown·시트·사진·직접 쓴 메모를 한곳에 모으고, 검색과 3D 꽃 정원으로 다시 활용하는 개인용 웹서비스입니다. 프론트엔드와 실제 Node.js 백엔드, SQLite 데이터베이스를 포함합니다.

![Garden의 통합 자료 입력 화면](docs/images/garden-input.png)

## 주요 기능

| 기능 | 내용 |
| --- | --- |
| 통합 입력 | 한 화면에서 파일 끌어놓기, 링크, 직접 작성한 텍스트, 사진 붙여넣기 |
| 처리 상태와 복구 | 자료별 진행 상태, 실패 항목 재시도, 새로고침 복구, 중복 저장 방지 |
| 찾기 | 제목·본문·메모·태그 검색, 카테고리·종류·중요 자료 필터, 수정·삭제·원본 다운로드 |
| 3D 지식 정원 | 여섯 주제별로 다른 꽃과 색, 자료 수에 따른 새싹→줄기→봉오리→개화→만개 |
| 정보 융합 실험실 | 자료 2–8개를 결합해 아이디어와 원문 근거를 새 자료로 저장 |
| AI 다중 토론실 | 자료 1–8개를 전문가·비판자·창작자·최종 결론 순서로 검토하고 실패한 단계부터 재시도 |
| 충돌·공백·연관 분석 | 빨강·노랑·초록으로 연결을 표시하고 설명·원문 인용·후속 질문 제공 |

완료된 세 AI 결과는 **찾기 → 정보 융합 / AI 토론 / 충돌·공백 분석**에 각각 자동 저장됩니다. AI 작업 기록도 DB에 남습니다.

![자료 수에 따라 성장하는 카테고리별 꽃](docs/images/garden-flowers.png)

## 기술 구성

- **화면:** React, TypeScript, CSS / **3D:** Three.js
- **서버:** Node.js 기본 HTTP 서버, HTTP/JSON API
- **저장:** SQLite, Drizzle ORM, 원본 파일 저장소
- **AI:** 서버에서 Google Gemini REST API 호출
- **빌드·검사:** Vite, esbuild, Node test runner, Playwright
- **컨테이너:** Dockerfile, Docker Compose

`브라우저 → 자료 API → Node 서버 → SQLite·원본 저장소`로 동작합니다. AI 요청은 Node 서버에서 Gemini로 전달하고 결과와 인용을 검사한 뒤 저장합니다. 기본 자료 분류는 키워드 규칙이며 AI 의미 검색이나 OCR은 적용하지 않았습니다.

## 빠른 실행

**Node.js 22.20 이상 또는 24**, npm이 필요합니다. 저장소를 내려받은 폴더에서 실행합니다.

```sh
git clone https://github.com/trixi3s/garden-knowledge-garden.git
cd garden-knowledge-garden
npm ci
npm run build:local
npm run start:local
```

브라우저에서 **http://127.0.0.1:8787** 을 엽니다. 자료와 원본은 자동 생성되는 `data/`에 저장됩니다. DB 스키마 갱신은 서버 시작 시 자동 적용됩니다.

**API 키 없이도 자료 입력·검색·3D 정원·온보딩을 사용할 수 있습니다.** 기본 화면은 빈 개인 보관함으로 시작하며, `examples/demo/`의 Markdown 두 개를 함께 끌어놓으면 기능을 살펴볼 수 있습니다.

### AI 기능 설정

1. `.env.example`을 `.env.local`로 복사합니다.
2. 자신의 Gemini API 키를 `.env.local`의 `GEMINI_API_KEY`에 입력합니다.
3. 서버를 다시 실행합니다.

```sh
cp .env.example .env.local
```

키는 서버에서만 읽습니다. 프론트엔드 코드에 넣지 않으며 이 공개 저장소에는 실제 키가 포함되어 있지 않습니다. AI 실행 시 선택한 자료의 제목·본문 일부·메모가 Google로 전송됩니다. API 사용 가능 여부와 한도는 사용자의 Google 프로젝트 설정을 따릅니다. 키가 없거나 요청이 실패하면 안내와 오류를 표시하며 가상의 AI 답변을 만들지 않습니다.

### AI 기능 사용 순서

1. `examples/demo/`의 두 Markdown 자료를 넣습니다.
2. **공간 3D**로 이동해 자료 목록에서 사용할 자료를 선택합니다.
3. 융합·분석은 두 개 이상, 토론은 한 개 이상을 선택합니다.
4. 필요한 관점을 입력하고 실행합니다. 토론은 네 역할을 순서대로 요청합니다.
5. 결과의 원문 근거를 확인하고 **찾기**의 해당 AI 카테고리에서 다시 엽니다.

예시 자료는 직접 작성한 가상 발표 계획입니다. 개인 보관함이나 이전 AI 실행 결과는 포함하지 않았습니다.

## Docker로 실행

Docker 엔진과 Compose가 설치되어 있다면 다음과 같이 실행합니다. `.env.local`에는 키를 비워 두어도 기본 기능을 확인할 수 있습니다.

```sh
cp .env.example .env.local
docker compose --env-file .env.local up --build -d
```

접속 주소는 동일한 http://127.0.0.1:8787 입니다. DB와 원본은 `moa-data` 볼륨에 보관합니다. 일반 `docker compose down`은 자료를 유지하며, `down -v`는 자료를 삭제합니다.

Docker 실행 구성을 포함했으며, 이번 개발 환경에서는 Node 서버로 동작을 확인했습니다. 실제 Docker 이미지 빌드·컨테이너 기동은 검증하지 않았습니다. 이 서비스의 기본 실행 모드는 localhost 전용 개인 보관함입니다.

## 검사

```sh
npm run check:secrets
npm test
npx tsc --noEmit
npm run build:local
npm run test:http:isolated
```

AI 자동 검사는 테스트 전용 대역을 사용하므로 실제 API 키나 Gemini 사용량이 필요하지 않습니다. `test:http:isolated`는 임시 DB와 별도 포트로 서버를 실행하고 종료 시 정리합니다.

브라우저 전체 흐름을 확인하려면 다음을 실행합니다.

```sh
npx playwright install chromium
GARDEN_SKIP_SCREENSHOTS=1 npm run test:ai:e2e
```

위 명령은 이미지 캡처만 생략하며 세 기능의 실제 브라우저 조작과 검증은 모두 실행합니다. 다른 Chromium 실행 파일을 사용하려면 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`를 설정합니다. 실제 AI 연동은 별도로 자신의 키를 설정해 확인해야 합니다.

## 프로젝트 구조

```text
app/components/      입력·검색·3D 정원·온보딩·AI 화면
app/api/             자료 CRUD, 검색, 원본 파일, AI 실행 API
lib/                 파일 본문 읽기, 업로드 복구, 꽃 모델, AI 검증
standalone/          개인용 Node 서버와 SQLite·파일 저장 어댑터
db/                  Drizzle 테이블 정의
drizzle/             DB 마이그레이션
tests/               단위·API·HTTP·브라우저 검사
scripts/             빌드, 독립 HTTP 검사, 공개 전 비밀정보 검사
examples/demo/       공개 가능한 가상 시연 자료
docs/                발표 HTML과 화면 이미지
```

`app/`의 API와 화면은 로컬 서버에서 공유합니다. 기존 프레임워크/Cloudflare용 빌드 경로도 소스에 포함되어 있지만, 평가 시에는 위의 **로컬 실행 방법**을 사용하면 됩니다.

## 발표 자료와 보안 안내

- [발표 HTML](docs/Garden-presentation.html): 파일을 내려받아 브라우저로 열면 애니메이션과 슬라이드 이동을 사용할 수 있습니다. GitHub 파일 미리보기에서는 실행되지 않습니다.
- [검증 기록](VALIDATION.md)
- [API 키와 데이터 관리](SECURITY.md)

`.env.local`, 실제 SQLite 파일, 업로드 원본, 로그, 빌드 산출물은 Git에서 제외합니다. `.env.example`에는 빈 키 설정만 제공합니다. `npm run check:secrets -- --history`로 추적 파일과 Git 기록을 함께 검사할 수 있습니다.
