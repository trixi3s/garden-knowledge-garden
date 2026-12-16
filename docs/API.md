# Garden API 예제

기본 주소는 `http://127.0.0.1:8787`입니다. 로컬 개인용 서버의 API이며, 아래 예제는 새로 작성한 가상 문서만 사용합니다. 실제 Gemini 키는 HTTP 요청 본문에 넣지 않고 서버 환경변수 `GEMINI_API_KEY`에 설정합니다.

## 경로

| 메서드 | 경로 | 용도 |
| --- | --- | --- |
| GET | `/api/health` | 서버·DB 상태 확인 |
| GET | `/api/resources` | 자료 목록·검색·필터 |
| POST | `/api/resources` | 메모·링크·파일 저장, multipart/form-data |
| GET / PATCH / DELETE | `/api/resources/{id}` | 자료 조회·수정·삭제 |
| GET | `/api/resources/{id}/file` | 업로드 원본 조회 |
| GET | `/api/resources/{id}/file?download=1` | 업로드 원본 다운로드 |
| GET | `/api/export` | 현재 보관함 자료의 JSON 내보내기 |
| GET | `/api/ai/runs` | AI 설정 여부·모델·작업 기록 조회 |
| POST | `/api/ai/runs` | 융합·토론·분석 실행 또는 실패 작업 재시도 |

## 서버 상태

```sh
curl http://127.0.0.1:8787/api/health
```

## 직접 작성한 메모 저장

```sh
curl -X POST http://127.0.0.1:8787/api/resources \
  -F 'type=auto' \
  -F 'title=자료 정리 메모' \
  -F 'text=공개용 가상 메모입니다. Markdown 문서와 링크를 한곳에 보관하고 검색합니다.'
```

## 예제 Markdown 저장

저장소 최상위 폴더에서 실행합니다. `content`는 검색할 본문이며, `file`은 보관할 원본입니다. 화면에서 파일을 넣으면 브라우저가 본문을 읽어 함께 전송합니다.

```sh
curl -X POST http://127.0.0.1:8787/api/resources \
  -F 'type=auto' \
  -F 'file=@examples/demo/자료-저장-예제.md;type=text/markdown' \
  -F 'content=<examples/demo/자료-저장-예제.md'
```

등록 응답의 `resource.id`를 이후 조회와 AI 요청의 자료 ID로 사용합니다. 같은 저장 요청을 재시도할 때는 동일한 UUID 형식의 `requestId`를 보내면 중복 등록을 방지합니다.

## 검색과 AI 결과 필터

```sh
curl --get http://127.0.0.1:8787/api/resources --data-urlencode 'q=Markdown'
curl 'http://127.0.0.1:8787/api/resources?aiKind=fusion'
curl 'http://127.0.0.1:8787/api/resources?aiKind=debate'
curl 'http://127.0.0.1:8787/api/resources?aiKind=analysis'
```

필터 값은 `q`, `category`, `type`, `pinned=1`, `aiKind`입니다. 상세 조회·수정·삭제 경로의 `{id}`에는 저장 응답에서 받은 자료 ID를 넣습니다. 수정 요청은 JSON으로 `title`, `content`, `notes`, `category`, `tags`, `pinned` 등을 전달합니다. `content` 수정은 메모 자료에 적용되며, `tags`는 쉼표로 구분한 문자열, `pinned`는 boolean입니다.

## AI 설정 상태

```sh
curl http://127.0.0.1:8787/api/ai/runs
```

응답의 `configured`는 AI 연결 준비 여부입니다. 이 응답에는 실제 API 키가 포함되지 않습니다. 키가 없으면 기본 보관함 기능을 사용하고, AI 실행 시에는 연결 안내를 받습니다.

## AI 작업 요청

아래 JavaScript는 Garden을 연 브라우저의 개발자 도구 콘솔에서 사용할 수 있는 예제입니다. `SOURCE_A_ID`, `SOURCE_B_ID`를 본인이 등록한 **가상 예제 자료**의 실제 ID로 바꿉니다. 원문이 Google에 전송되며 실제 API 요청이 발생합니다.

```js
const request = {
  requestId: crypto.randomUUID(),
  kind: 'fusion',
  sourceIds: ['SOURCE_A_ID', 'SOURCE_B_ID'],
  prompt: '자료 저장·검색 방식과 3D 정원 개념을 결합해 새로운 활용 방법을 제안해줘.'
};

const response = await fetch('/api/ai/runs', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify(request)
});
const result = await response.json();
console.log(result);
```

`kind`는 `fusion`, `debate`, `analysis` 중 하나입니다. 토론은 자료 1–8개, 융합·분석은 서로 다른 자료 2–8개를 사용합니다. 새 작업에는 새로운 UUID v4를 사용합니다. 융합과 분석은 각각 1회, 전체 토론은 최대 4회의 Gemini 요청을 사용합니다.

완료 응답의 `run.generatedResourceId`가 찾기에 저장된 결과 자료의 ID입니다. 토론의 전체 발언과 인용, 분석의 발견·질문·인용도 결과 자료에 함께 보관합니다.

실패한 토론을 이어서 실행하려면 앞서 보낸 `request`의 ID·종류·자료·질문을 그대로 유지하고 `retry: true`를 추가해 다시 전송합니다. 이미 완료한 단계는 보존합니다. 실제 키, 개인 문서, 기존 개인 DB 내용은 이 문서의 예제에 포함하지 않았습니다.
