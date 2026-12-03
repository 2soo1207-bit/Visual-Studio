# 방명록 연결 — GitHub Pages + Supabase

기존 Vite 프로젝트에 독립적인 방명록 예제를 추가했습니다. 별도 API 서버 없이 **방문자 브라우저 → Supabase**로 읽기·작성·실시간 수신이 이루어집니다. **사이트에 해시 없이 처음 접속하면 방명록이 열리며, 상단 예제 메뉴에서도 방명록이 첫 번째입니다.** `#guestbook`으로도 이동할 수 있습니다. 밤하늘은 두 번째 항목 또는 `#night`에서 열리고, 방명록에서도 같은 메뉴로 다른 예제에 이동할 수 있습니다. 다른 예제의 주소와 조작은 유지합니다.

## 완료된 것 / 직접 진행할 것

- 완료: 이름·내용 입력, 포스트잇 카드, 저장 성공 직후 추가, 다른 방문자의 새 글 실시간 수신, 이전 메모 불러오기, 오류·재시도·입력 유지, 모바일 화면.
- 완료: 공개용 키 설정, 비밀 키의 빌드 차단, 읽기·작성만 허용하는 SQL과 Realtime 설정 파일.
- 직접 진행: 본인 Supabase 프로젝트에서 SQL 실행, URL·공개용 키 입력, 기존 GitHub Pages 방식으로 재빌드·배포.
- 이 작업에서는 실제 Supabase에 접속하거나 SQL을 실행하지 않았습니다. 실제 프로젝트 저장·기기 간 동기화는 연결 후 아래 5단계로 확인하세요.

## 1. Supabase 테이블 만들기

1. [Supabase Dashboard](https://supabase.com/dashboard)에서 생성한 프로젝트를 엽니다.
2. 왼쪽 **SQL Editor**에서 새 쿼리를 만듭니다.
3. [`supabase/guestbook.sql`](../supabase/guestbook.sql)의 **전체 내용**을 복사해 붙여넣습니다.
4. **Run**을 누릅니다. 성공 후 Table Editor에서 `public.guestbook_entries`를 확인합니다.

이 SQL은 다음을 함께 설정합니다.

| 항목 | 설정 |
| --- | --- |
| 저장 값 | `id`, `name`, `message`, `created_at` |
| 이름 / 내용 | 공백만 입력 금지, 최대 30 / 500자 |
| 작성 시간 | DB 서버가 생성, 방문자가 지정·변경할 수 없음 |
| RLS | 활성화, 비로그인 방문자 읽기·작성 허용 |
| 수정 / 삭제 | 브라우저 방문자에게 허용하지 않음 |
| Realtime | `supabase_realtime` publication에 해당 테이블 등록 |

다시 실행해도 기존 글을 지우지 않으며 다른 이름의 테이블은 변경하지 않습니다. 이미 다른 구조의 `guestbook_entries` 테이블이 있다면 먼저 구조를 비교하세요.

프로젝트의 **Data API**가 활성화되어 있고 `public` 스키마가 API에 노출되어 있어야 합니다. 기본 설정이면 보통 그대로 사용할 수 있습니다. Realtime에는 publication 등록과 SELECT 권한·RLS 정책이 모두 필요합니다. [Supabase 공식 Realtime 안내](https://supabase.com/docs/guides/realtime/postgres-changes).

## 2. Project URL과 공개용 키 찾기

1. 프로젝트 **Connect** 또는 **Settings**에서 Project URL을 확인합니다. 예: `https://abcdefgh.supabase.co`.
2. **Settings → API Keys**에서 `sb_publishable_...` 형태의 **Publishable key**를 복사합니다. 기존 **Legacy anon key**도 지원합니다.
3. **Secret key (`sb_secret_...`), `service_role`, DB 비밀번호는 사용하지 마세요.**

Publishable/anon 키는 브라우저용 공개 키라 배포된 JavaScript에서도 보입니다. GitHub Secrets에 넣어도 빌드 후 공개됩니다. 데이터 보호는 위의 DB 권한과 RLS가 담당합니다. 이 프로젝트는 개발·빌드 시작 시 잘못된 연결 값과 비밀 키를 차단합니다. [Supabase 공식 API 키 안내](https://supabase.com/docs/guides/getting-started/api-keys).

## 3. 내 PC에 연결하기

프로젝트 루트에서:

```sh
cp .env.example .env.local
```

`package.json` 옆에 생성된 `.env.local`을 열어 다음 두 값을 본인 프로젝트 값으로 교체합니다. `public` 폴더에 넣지 마세요.

```dotenv
VITE_SUPABASE_URL=https://본인프로젝트ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_본인공개키
```

Legacy anon 키라면 두 번째 변수 이름을 `VITE_SUPABASE_ANON_KEY`로 바꿉니다. 두 키 중 하나만 설정하면 됩니다.

```sh
npm ci
npm run dev
```

터미널에 표시되는 기존 HTTPS 주소 뒤에 `#guestbook`을 붙여 접속합니다. 예: `https://localhost:5173/#guestbook`. 환경 변수를 수정했다면 Vite를 종료하고 다시 실행합니다. 기존 HTTPS 인증서·host 설정은 유지했습니다.

`.env`, `.env.*`는 Git에서 제외하고 값이 없는 `.env.example`만 관리합니다. 연결 값이 없으면 기존 예제는 동작하며, 방명록은 연결 준비 안내와 비활성 입력창을 표시합니다. 가짜 저장 성공이나 샘플 방명록을 표시하지 않습니다.

## 4. 현재 GitHub Pages에 반영하기

기존 저장소·도메인·배포 워크플로를 유지하세요. 현재 폴더에는 `.github/workflows`와 Git 저장소 정보가 없어 배포 설정을 임의로 만들거나 교체하지 않았습니다.

### GitHub Actions로 빌드하는 경우

1. 실제 배포에 사용하는 GitHub 저장소를 엽니다.
2. **Settings → Secrets and variables → Actions → Secrets → New repository secret**에서 두 항목을 등록합니다.

   | Name | Secret 값 |
   | --- | --- |
   | `VITE_SUPABASE_URL` | 본인 Project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | 본인 Publishable key |

3. 기존 `.github/workflows/…yml`에서 `npm run build`를 실행하는 **Build 단계**에 `env`만 추가합니다. 기존 빌드 명령의 `--base` 등 옵션은 그대로 유지합니다.

   ```yaml
   - name: Build
     run: npm run build
     env:
       VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
       VITE_SUPABASE_PUBLISHABLE_KEY: ${{ secrets.VITE_SUPABASE_PUBLISHABLE_KEY }}
   ```

   Legacy anon 키라면 Secret과 `env` 변수 이름 모두 `VITE_SUPABASE_ANON_KEY`로 바꿉니다.

4. 변경 소스, `package.json`, `package-lock.json`, `.env.example`, SQL 파일을 기존 배포 저장소에 반영합니다. `.env.local`은 올리지 않습니다.
5. 기존 workflow를 다시 실행하거나 기존 배포 브랜치에 push합니다. **Secret만 추가하고 재빌드하지 않으면 현재 배포본에는 반영되지 않습니다.**
6. Actions 배포가 성공하면 기존 사이트를 새로고침합니다.

### PC에서 빌드한 파일을 배포하는 경우

1. 3단계의 `.env.local`을 설정합니다.
2. `npm run build`를 실행합니다. 기존에 별도 빌드 옵션을 썼다면 유지합니다.
3. 생성된 `dist` 폴더 내용을 현재와 동일한 GitHub Pages 배포 방식으로 업로드합니다.

`VITE_` 값은 **빌드 시점**에 JavaScript에 들어갑니다. 배포된 `dist` 옆에 `.env`를 추가하는 방식으로는 연결되지 않습니다. GitHub Pages는 정적 파일만 제공합니다. 기존에 정상 작동하던 Vite `base`·커스텀 도메인 설정을 유지하세요. [Vite 공식 정적 배포 안내](https://vite.dev/guide/static-deploy).

주소는 **기존사이트주소 + `#guestbook`**입니다.

```text
https://사용자명.github.io/저장소이름/#guestbook
https://기존커스텀도메인/#guestbook
```

해시 라우팅이라 별도 API 서버나 `/guestbook` 경로의 404 우회 설정은 필요하지 않습니다.

## 5. 실제 저장·실시간 연결 확인하기

1. PC에서 방명록을 열고 이름·내용을 작성합니다. **작성하기**를 누르면 저장 중 표시 뒤 포스트잇이 나타나야 합니다.
2. 새로고침해도 메모가 남는지 확인합니다.
3. Supabase **Table Editor → guestbook_entries**에 작성한 행이 있는지 확인합니다.
4. 다른 브라우저나 휴대폰으로 같은 방명록을 열어 둡니다. 한쪽에서 글을 작성했을 때 다른 쪽에도 새 메모가 붙는지 확인합니다.
5. 실시간 연결이 끊겨도 방명록을 보는 동안 15초마다 새 글을 다시 확인합니다. **새로고침**으로 직접 읽을 수도 있습니다.
6. 30개를 넘으면 **이전 메모 더 보기**로 과거 메모를 확인할 수 있습니다.

저장 응답과 실시간 이벤트가 함께 와도 같은 UUID는 한 장만 표시합니다. 저장 응답이 끊긴 뒤 같은 내용으로 다시 누르면 같은 UUID를 재사용해 중복 저장을 피합니다. 페이지를 떠나거나 탭을 숨기면 실시간 구독과 주기적 조회를 중단합니다.

## 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| “연결을 준비 중입니다” | 두 환경 변수가 dev/build 환경에 들어갔는지, 수정 후 재시작·재빌드했는지 확인 |
| dev/build가 Supabase 설정 오류로 중단 | HTTPS Project URL인지, publishable/anon 키인지 확인. 예제 값을 실제 값으로 교체 |
| 읽기·저장 실패 / 401·403 | URL과 키가 같은 프로젝트인지, 프로젝트가 일시정지되지 않았는지, SQL 전체 실행·RLS·권한·Data API 확인 |
| 테이블 없음 / schema cache 오류 | 올바른 프로젝트에서 SQL을 실행했는지 확인 |
| 다른 기기에 즉시 안 보임 | publication·SELECT 정책 확인. 광고 차단기·네트워크의 WebSocket 차단 확인. 15초 후에도 안 보이면 읽기 설정 확인 |
| 배포본만 연결 안 됨 | GitHub Actions **Build 단계**의 env 확인 후 재배포. 로컬 `.env.local`은 GitHub 서버로 전달되지 않음 |
| GitHub Pages 화면 자체가 안 열림 | 기존 배포 결과와 `base` 설정 확인. `/저장소/` 주소라면 기존 base 옵션 유지 |

비로그인 공개 방명록이므로 누구나 작성할 수 있고 이름은 본인 인증 정보가 아닙니다. 원하지 않는 글은 소유자가 Supabase Table Editor에서 삭제할 수 있습니다. 현재 구성에는 서버 측 CAPTCHA·작성 횟수 제한이 포함되지 않습니다.

## 구현과 검증

```text
src/guestbook.ts                 화면·폼·저장 상태·구독 수명
src/guestbook/model.ts           입력·키 검증·정렬·중복 제거
src/guestbook/backend.ts         Supabase 조회·저장·Realtime
src/guestbook/style.css          Night Canvas와 맞춘 포스트잇 UI
supabase/guestbook.sql           테이블·제약·권한·RLS·Realtime
.env.example                    연결 설정 예제
tests/guestbook.test.mjs         SDK 요청·검증·재시도·중복 제거
```

```sh
node tests/guestbook.test.mjs
npm run build
```

자동 테스트는 가짜 응답으로 실제 SDK의 요청·실패·재시도를 검증합니다. 실제 프로젝트 RLS·기기 간 연결은 위 5단계에서 확인합니다.
