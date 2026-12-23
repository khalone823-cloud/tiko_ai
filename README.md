# 티코

모두가 함께 가르치는 작은 AI. 서버 전체에 티코는 하나뿐이고, 누가 가르치든 모두의 티코가 배운다. 외부 AI API를 쓰지 않는다.

- **기억하는 뇌** (`server/brain.js`): 숫자 약 26만 개짜리 신경망. 누가 가르칠 때마다 서버에서 다시 학습하고, 배운 사실을 이어서 추론한다.
- **이해력** (`server/mind.js`): "걔는?", "왜?"처럼 이어지는 말, "바다에 사는 동물은?"처럼 거꾸로 묻는 말, 둘을 견주는 말을 풀어 읽는다. 계산과 날짜, 자기 자신에 대한 질문에도 답하고, 날씨·뉴스·가격·미래처럼 알 수 없는 것은 모른다고 한다.
- **기본 상식** (`server/base.js`): 처음부터 아는 사실 약 700개. 한 줄에 `주어|사실;사실` 꼴로 더 넣을 수 있다.
- **말하는 뇌** (`server/voice.js`, `server/voice.json`): 숫자 약 98만 개짜리 글자 단위 트랜스포머. 배운 사실을 재료로 대답, 이야기, 짧은 글을 한 글자씩 짓는다. 지은 문장이 사실과 어긋나면 버리고 다시 짓고, 끝내 안 되면 배운 문장을 그대로 말한다.

## Render에 올리기 (Web Service)

1. [Render](https://dashboard.render.com)에서 **New → Web Service**를 고르고 이 저장소를 연결한다. (Static Site는 서버가 없어서 안 된다.)
2. 아래처럼 채운다.

| 칸 | 값 |
| --- | --- |
| Language | `Node` |
| Branch | `main` |
| Root Directory | 비워 두기 |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | `Free` |

3. **Environment Variables**에 `ADMIN_KEY`를 추가하고, 남이 짐작할 수 없는 긴 값을 넣는다. (관리자가 필요 없으면 생략)
4. 만들기 버튼을 누르고, 배포가 끝나면 나오는 `https://….onrender.com` 주소를 친구에게 보낸다. 별명만 적으면 바로 가르칠 수 있다.

## 탭

- **교육**: 하는 말을 모두 외운다. "판다는 포유류이고 대나무를 먹는다"처럼 여러 가지를 한 번에 말하면 나눠서 외운다. 글·파일로 한꺼번에 가르치거나 티코가 궁금해하는 질문에 답할 수도 있다.
- **질문**: 묻고, 이야기나 글을 부탁하고, 수다를 떤다. 여기서 한 말은 외우지 않는다.
  소리나 모양이 비슷한 말도 알아듣는다(푕괸 → 펭귄). 어떻게 알아들었는지 대답 아래에 보여 주고, **잘했어!** 를 누르면 같은 말로 외운다.
- **끝말잇기**: 쉬움·보통·어려움 가운데 골라 티코와 겨룬다. 두음법칙을 쓸 수 있고(력 → 역), 힌트는 세 번이다. 최고 기록은 모두가 함께 본다.
- **채팅**: 친구들끼리 이야기한다. 티코는 끼어들지도 배우지도 않는다. 자기 말은 지울 수 있고, 관리자는 모두 지울 수 있다.
- **지식장**: 배운 것을 찾고 고치고 지운다.

티코를 문지르거나 **쓰다듬기**를 누르면 좋아하고, **칭찬하기**로 칭찬할 수 있다. 대답 아래 **잘했어!** 를 누르면 그 말투를 더 확실히 알아듣는다.

## 관리자

지식은 가르친 사람만 고치거나 지울 수 있다. 관리자는 모든 지식을 고치고 지울 수 있다. 위에서 정한 `ADMIN_KEY` 값을 사이트의 지식장 맨 아래 **관리자**에 넣는다.

## 지식 저장

| 설정 | 저장되는 곳 |
| --- | --- |
| 아무것도 안 함 | 서버 파일. 무료 서버는 잠들거나 다시 배포되면 지워진다. 그때는 전에 왔던 친구가 다시 들어올 때 그 브라우저의 사본으로 되살린다. |
| 환경 변수 `DATABASE_URL` | Postgres. 서버가 꺼져도 남는다. |
| 환경 변수 `DATA_DIR` | Render 유료 디스크 등 지워지지 않는 폴더 |

Render의 무료 Postgres는 만든 지 30일 뒤 만료되므로, 오래 쓰려면 유료로 올리거나 다른 곳의 Postgres 주소를 `DATABASE_URL`에 넣는다.

## 내 컴퓨터에서 켜기

```
npm install
npm start      # http://localhost:3000
npm test
```

## 구조

- `server/brain.js`: 한국어 문장 읽기, 신경망 학습, 이어서 생각하기
- `train/`: 말하는 뇌를 학습시킨 코드. `gen.py`·`chat.py`(학습 자료) → `python3 train.py 60`(분) → `python3 export.py`. `pip install jax optax numpy` 필요
- `server/room.js`: 티코의 대화, 권한, 저장할 기록
- `server/index.js`: 웹 서버와 WebSocket
- `server/store.js`: Postgres 또는 파일 저장
- `public/`: 화면

## 낱말 목록

끝말잇기 낱말(`server/words.json`)은 [Open Korean Text](https://github.com/open-korean-text/open-korean-text)(Apache License 2.0)의 명사 사전을 추리고 쉬운 낱말을 더해 `train/words.py`로 만들었다. 라이선스 전문: https://www.apache.org/licenses/LICENSE-2.0
