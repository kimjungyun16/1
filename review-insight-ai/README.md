# REVIEW INSIGHT AI

제조사·브랜드·판매기업용 제품 리뷰 분석 플랫폼. 리뷰를 올리면 감성, 불만 요인, 키워드, 피부 타입·계절별 차이를 분석하고 개선 우선순위와 신제품 방향을 근거 리뷰와 함께 제안합니다.

## 실행 (Docker)

1. [Docker Desktop](https://www.docker.com/products/docker-desktop/)을 설치합니다.
2. `.env.example`을 `.env`로 복사하고 `DB_PASSWORD`, `SECRET_KEY`를 채웁니다.
3. 이 폴더에서 `docker compose up --build`를 실행합니다.
4. http://localhost:8000 에서 "기업 회원가입"을 누릅니다. 가입한 사람이 그 기업의 관리자가 됩니다.

## 인터넷에 배포 (Render)

1. 이 폴더의 내용을 GitHub 비공개 저장소에 올립니다. `.env`는 올리지 마세요.
2. Render에서 New > Blueprint를 누르고 저장소를 고릅니다. `render.yaml`이 웹과 DB를 함께 만듭니다.
3. 배포가 끝나면 받은 주소에서 가장 먼저 기업 회원가입을 합니다.

가입은 누구나 할 수 있습니다. `LLM_API_KEY`를 넣으면 가입한 사람이 쓰는 AI 비용도 그 키로 청구되므로, 키 발급처에서 월 한도를 먼저 정하세요.

직접 관리하는 서버에서 인터넷에 공개하려면 앞단에 HTTPS 프록시를 두고 `COOKIE_SECURE=true`로 바꾸세요.

## 구조

| 위치 | 역할 |
|---|---|
| `shared/lexicon.json` | 분석 사전. 불만·만족 표현, 고객 요청, 개선 방향. 웹과 서버가 함께 사용 |
| `frontend/src/engine.js` | 한국어 감성·특성·키워드 분석(웹) |
| `frontend/src/classify.js` | AI 전체 분류, 정확도 계산 |
| `frontend/src/beauty.js` | 피부 타입, 계절, 성분, 제형 분석 |
| `frontend/src/metrics.js` | KPI, 추이, 불만 순위, 유사 불만 묶기 |
| `frontend/src/ai.js` | 개선·신제품 제안(규칙 초안 + LLM), 근거 연결 |
| `frontend/src/report.js` | 보고서 요약(결론·수치·할 일), PDF 그리기, Excel 상세 시트 |
| `frontend/src/store.js` | 저장소 어댑터: 샘플 / 게시 버전 / 서버 |
| `backend/app/auth.py` | 회원가입, 로그인, 팀 계정, 권한 |
| `backend/app/ingest.py` | 파일 검증, Pandas 정리, 비식별, 중복 제거, 저장 |
| `backend/app/nlp.py` | 한국어 분석 엔진(서버) |
| `backend/app/connectors/` | 외부 쇼핑몰 연동 자리(아직 미구현) |
| `backend/app/main.py` | API |

기술: React, Tailwind CSS, Recharts, FastAPI, PostgreSQL, Pandas, LLM API.

## 분석 방식

- 리뷰를 문장으로 나누고 사전으로 표현을 찾습니다. "자극이 없어요", "촉촉하지 않아요" 같은 부정 표현을 뒤집어 읽습니다.
- 만족도 = 내용 60% + 별점 40%를 0~100점으로 환산한 값입니다.
- 영향도 = 언급 비중과 별점 하락 폭. 신뢰 수준 = 근거 리뷰 수와 전체 표본 수.
- LLM은 리뷰 분류와 제안 문장을 맡고, 빈도·영향도·신뢰 수준은 코드가 집계합니다.

### 분류 순서: 직접 확인 > AI > 규칙 사전

- 올린 직후에는 규칙 사전으로 분류하고, "AI로 분류"를 누르면 25건씩 AI가 다시 읽습니다.
- 사전 보강에 쓰지 않은 문장 40개(`backend/tests/holdout.json`)에서 규칙 사전은 주제 33개 중 6개만 찾았습니다. 규칙 사전 결과만으로 결론을 내리지 마세요.
- AI의 정확도는 데이터마다 다릅니다. 만족도·감성 분석의 "무작위 30건 확인하기"로 직접 측정하세요. 목록에서 골라 고친 리뷰는 왜곡을 막으려고 정확도 계산에서 뺍니다.
- AI로 분류한 묶음과 규칙으로 분류한 묶음은 불만을 찾는 비율이 달라 서로 비교하지 않습니다.

### 화장품 분석

- 피부 타입은 리뷰에 적힌 말이나 파일의 "피부 타입" 열로만 판단합니다.
- 계절은 리뷰 작성 월 기준이고, 계절마다 20건 이상일 때 카이제곱 검정으로 차이를 확인합니다.
- 성분 언급은 상관일 뿐 원인이 아닙니다.

## 수집 API

연동·계정 설정에서 키를 발급한 뒤:

```bash
curl -X POST https://주소/api/ingest/reviews \
  -H "Authorization: Bearer ria_..." -H "Content-Type: application/json" \
  -d '{"source":"사내 ERP","reviews":[{"product":"수분 크림","date":"2026-12-01 21:10","rating":5,"content":"촉촉해요","author":"user1","channel":"자사몰"}]}'
```

쇼핑몰 연동을 추가하려면 `ReviewConnector`를 상속해 `fetch()`를 구현하고 정기 실행 작업을 붙입니다. 공식 API나 제휴 데이터만 사용하세요.

## 개발과 테스트

```bash
cd frontend && npm install && npm run build
cd ../backend && pip install -r requirements.txt -r requirements-dev.txt
createdb ria_test   # 기본 접속 정보: ria / ria @ localhost
python -m pytest
```

테스트는 `ria_test`의 테이블을 지우고 다시 만듭니다. 운영 DB 주소로 실행하지 마세요.

## 공개 운영 전에 더 필요한 것

- 이메일 인증, 비밀번호 재설정, 2단계 인증
- DB 백업과 마이그레이션 도구(Alembic), 접속 기록
- 서버를 여러 대로 늘릴 때 Redis 기반 호출 제한
- 리뷰가 수만 건을 넘으면 집계를 서버 SQL로 이전(지금은 화면에서 계산)
- 개인정보 처리방침과 이름·주소까지 찾는 비식별 검토
