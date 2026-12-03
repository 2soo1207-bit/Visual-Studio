# GitHub Pages 자동 배포

이 프로젝트는 Vite 정적 사이트로 빌드해 GitHub Pages에 배포합니다. 사이트 첫 화면은 방명록입니다. 방명록의 데이터·실시간 동기화는 Supabase에 직접 연결합니다.

## 준비된 설정

- `.github/workflows/deploy-pages.yml`: `main` push 또는 Actions 수동 실행 → 의존성 설치 → 테스트 → 빌드 → 자산 검사 → Pages 배포.
- Node.js 26과 `npm ci`를 사용해 현재 개발 환경 및 lockfile과 맞춥니다.
- `actions/configure-pages`에서 실제 사이트의 `base_path`를 가져와 `VITE_BASE_PATH`로 전달합니다. `/저장소이름/`, 사용자 홈페이지 루트, 커스텀 도메인을 구분해 경로를 결정합니다.
- 일반 `npm run build`는 상대 경로(`./`)로 빌드합니다. 기존 개발 서버는 `/`와 현재 HTTPS·LAN·API 플러그인 설정을 유지합니다.
- HTML·CSS·동적 모듈·워커 주소는 Vite가 변환합니다. 카메라 모델·이미지·음원은 기존 `import.meta.env.BASE_URL`을 통해 같은 배포 경로를 사용합니다.
- `npm run check:pages`: 빌드된 HTML·CSS 참조, public 자산 복사, 워커 JavaScript와 비공개 파일 제외를 검사합니다.

GitHub Pages의 하위 경로 및 Actions 배포 구조는 [Vite 공식 안내](https://vite.dev/guide/static-deploy), [GitHub 공식 안내](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)를 따릅니다.

## 1. GitHub 저장소에 소스 올리기

현재 작업 폴더는 Git 저장소가 아닙니다. 기존 배포 저장소를 사용한다면 그 저장소에 변경 파일을 반영하세요. 새로운 저장소라면 GitHub에서 저장소를 만들고, 프로젝트 루트(`package.json`이 있는 위치)를 저장소 루트로 올립니다.

꼭 포함해야 하는 파일:

```text
.github/workflows/deploy-pages.yml
src/
public/                 모델·WASM·음원·이미지를 전부 포함
server/                 Vite 설정이 참조하는 기존 플러그인 포함
scripts/
tests/
supabase/
docs/
index.html
vite.config.ts
tsconfig.json
package.json
package-lock.json
.gitignore
.env.example
```

`node_modules`, `dist`, `.env.local`, `.certs`, `.tools`, SQLite DB는 올리지 않습니다. `.gitignore`가 해당 파일을 제외합니다. Pages에는 워크플로가 생성한 `dist`만 배포됩니다. 모델·WASM은 Git LFS의 포인터 파일이 아니라 실제 파일이어야 합니다.

로컬에서 새로 Git을 시작하는 경우의 명령 예시입니다. `본인계정/저장소이름`은 실제 값으로 바꿉니다. 기존 Git 저장소에서는 초기화 대신 기존 commit/push 방식을 유지하세요.

```sh
git init -b main
git add .
git commit -m "Configure GitHub Pages deployment"
git remote add origin https://github.com/본인계정/저장소이름.git
```

아직 push하지 않았다면 아래 설정을 먼저 완료한 뒤 `git push -u origin main`을 실행합니다. 기존 저장소에 이미 커밋이 있다면 새 저장소처럼 강제로 덮어쓰지 말고 해당 저장소의 checkout에 변경을 반영하세요.

## 2. GitHub Pages 활성화

1. GitHub 저장소의 **Settings → Pages**를 엽니다.
2. **Build and deployment → Source**를 **GitHub Actions**로 선택합니다.
3. 저장소의 Actions 실행이 허용되어 있어야 합니다. 조직 정책이 GitHub 공식 Actions나 Pages를 차단하면 관리자에게 허용을 요청합니다.
4. 워크플로는 `main`을 대상으로 합니다. 기본 브랜치가 `master` 등 다른 이름이면 `.github/workflows/deploy-pages.yml`의 `branches: [main]`을 실제 이름으로 바꿉니다. `github-pages` Environment에 브랜치 제한이 있다면 해당 브랜치도 허용해야 합니다.

개인 토큰(PAT)이나 별도 배포 비밀번호는 필요하지 않습니다. 워크플로에 필요한 Pages·OIDC 권한을 지정했습니다.

## 3. Supabase 공개 연결 정보 등록

1. **Settings → Secrets and variables → Actions → Secrets → New repository secret**를 엽니다.
2. 다음 두 항목을 등록합니다. PC의 `.env.local`에 설정한 값과 같은 프로젝트 값입니다.

   | Name | 값 |
   | --- | --- |
   | `VITE_SUPABASE_URL` | `https://본인프로젝트ID.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase 브라우저용 `sb_publishable_...` 키 |

3. 기존 anon 키를 쓰면 두 번째 Secret을 `VITE_SUPABASE_ANON_KEY`로 등록합니다. 워크플로는 두 형식을 모두 지원합니다.

이 값이 없어도 사이트는 빌드·배포됩니다. 방명록에는 연결 준비 안내가 나타나며 작성만 비활성화됩니다. 값만 등록·수정하면 기존 배포 파일은 바뀌지 않으므로 반드시 workflow를 다시 실행하세요.

Publishable/anon 키는 빌드 후 브라우저에 공개되는 값입니다. 데이터 보호는 RLS와 DB 권한으로 적용합니다. **Secret/service_role 키·DB 비밀번호는 등록하지 마세요.** 잘못된 키는 번들에 포함하지 않고 빈 값으로 대체합니다.

이미 `supabase/guestbook.sql`을 실행했다면 배포 때문에 다시 실행할 필요가 없습니다. 아직 실행하지 않았다면 [방명록 설정 가이드](GUESTBOOK_SETUP.md)의 1단계를 먼저 진행합니다.

## 4. 배포 실행과 주소 확인

1. 설정이 완료된 소스를 `main`에 push합니다.
2. 저장소 **Actions → Deploy to GitHub Pages**에서 실행 결과를 확인합니다.
3. Build 및 Deploy가 성공하면 **Settings → Pages** 또는 Deploy 결과에 표시되는 주소를 엽니다.
4. 이후 `main`에 push할 때마다 자동 배포됩니다. 수동 배포는 **Actions → Deploy to GitHub Pages → Run workflow**에서 실행합니다.

주소 예시:

```text
https://본인계정.github.io/저장소이름/             방명록 첫 화면
https://본인계정.github.io/저장소이름/#night       밤하늘
https://본인계정.github.io/저장소이름/#christmas   Christmas
```

사용자 홈페이지 저장소 `본인계정.github.io`나 커스텀 도메인은 루트 경로(`/`)가 자동 적용됩니다. 커스텀 도메인을 쓴다면 **Settings → Pages → Custom domain** 및 DNS를 설정하고 다시 배포해 새 경로를 반영하세요. 저장소 이름·도메인을 바꿔도 소스 경로를 일일이 수정할 필요는 없습니다.

해시 라우팅이므로 별도 404 우회 페이지는 필요하지 않습니다. `#night` 등 특정 예제 주소로 접속하면 그 예제가 열리며, 해시 없는 주소에서는 방명록이 먼저 열립니다.

## 5. 동작 범위 확인

| 기능 | GitHub Pages에서의 동작 |
| --- | --- |
| 방명록 | Supabase 연결·SQL 설정 후 저장/읽기/실시간 수신 가능 |
| 밤하늘·뽁뽁이·스마일·아이스크림·꽃꽂이·타자·인형뽑기 | 브라우저에서 실행 |
| 카메라·손/얼굴 추적 예제 | HTTPS 접속, 브라우저 카메라 권한, 기기의 WebGL/WASM 지원 필요 |
| 놀이공원 공유 입장·채팅 | 기존 Node 개발 서버의 `/api/park/*` 필요. Pages 단독으로는 실행 불가 |
| 테트리스 온라인 모드 | 게임 시작·게임 기록 검증·온라인 순위가 `/api/tetris/*` 사용. Pages 단독으로는 시작 불가 |

GitHub Pages는 Vite의 Node 플러그인·SSE 서버·SQLite를 실행하지 않습니다. 해당 서버 기능을 다른 DB/서버로 이전하지 않았으며 기존 로컬 동작은 유지합니다. Pages에서는 방명록만 Supabase로 직접 연결합니다. 두 온라인 게임을 공개 사이트에서도 제공하려면 별도 서버 또는 Supabase에 맞춘 추가 구현이 필요합니다.

카메라 페이지는 `https://` 주소에서 여세요. 모바일의 Safari/Chrome 설정에서 사이트 카메라 권한을 허용합니다. GitHub Pages의 공인 HTTPS 주소에는 로컬 mkcert 인증서를 설치할 필요가 없습니다. 첫 실행에는 추적 모델을 내려받으므로 네트워크 상태에 따라 준비 시간이 걸립니다.

## 로컬 빌드·경로 확인

```sh
npm ci
npm run build
npm run check:pages
npm run preview
```

로컬 미리보기는 터미널에 표시된 주소를 사용합니다. 일반 빌드의 상대 경로는 루트와 저장소 하위 경로를 모두 지원합니다.

macOS/Linux에서 GitHub 저장소 경로와 같은 빌드를 직접 확인하려면:

```sh
VITE_BASE_PATH=/저장소이름/ npm run build
npm run check:pages
```

기존 `npm run dev`의 HTTPS·LAN·놀이공원·테트리스 서버 기능은 그대로 유지됩니다.

## 문제 해결

| 문제 | 확인할 설정 |
| --- | --- |
| Configure Pages 단계 실패 | Settings → Pages의 Source가 GitHub Actions인지, 조직 Pages 권한이 있는지 확인 |
| 방명록 연결 준비 안내 | 두 Repository Secret 이름과 값 확인 후 재배포. Publishable 또는 anon만 사용 |
| Actions가 실행되지 않음 | 파일이 `.github/workflows/deploy-pages.yml`에 있는지, push 브랜치가 `main`인지 확인 |
| Deploy가 대기/거부됨 | `github-pages` Environment의 승인·브랜치 제한 확인 |
| 흰 화면 / JS·폰트·모델 404 | 최신 workflow로 재배포. 소스 전체와 public의 실제 파일 포함 여부 확인 |
| 코드가 옛날 상태 | Actions의 최신 성공 실행·commit 확인 후 브라우저 강력 새로고침 |
| 방명록 저장 실패 | [Supabase 가이드](GUESTBOOK_SETUP.md)의 SQL·RLS·프로젝트 일시정지·API 설정 확인 |
| 놀이공원·테트리스 서버 연결 오류 | 위 동작 범위 확인. 정적 Pages에는 기존 API 서버가 없음 |

현재 작업에서는 로컬 소스·워크플로 및 빌드 산출물을 준비했습니다. GitHub 저장소 연결·push·실제 Actions 실행은 수행하지 않았으므로 공개 URL은 배포 성공 후 GitHub에서 확인합니다.
