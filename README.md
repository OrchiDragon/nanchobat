# 난초밭의 파수꾼 (웹판)

미르와 난초가 함께 가꾸는 작은 숲 마을 게임의 웹판이에요.
아이폰 사파리에서 열고 공유 버튼 → 홈 화면에 추가 하면 앱처럼 화면 가득 열려요.

- 게임 본체: Claude 아티팩트에서 만든 것을 `tools/build.py`로 옮겨 온 `index.html`
- 웹 연결: `web/web-shim.js` (누구인지 고르기, 함께 마을 저장소 연결)
- 함께 마을 저장소: Supabase. 연결 정보는 `web/config.js`, 표와 함수는 `supabase/setup.sql`
  - `config.js`에는 Project URL과 공개용 anon 키만 넣어요. 비밀 키(service_role)는 절대 넣지 않아요.
- 실시간 멀티: `web/live.js` (Supabase Realtime broadcast, 채널 이름은 마을 열쇠의 해시). 상대 캐릭터의 실제 움직임, 나무·바위·덤불·숲 헤치기를 바로 보여 주고, 저장하면 바로 알려요. 혼자이거나 끊기면 예전처럼 따라다니는 모습이에요. Supabase JS 클라이언트 사본 `web/supabase.min.js` (MIT, `web/supabase-LICENSE.txt`)
- 그래픽: three.js r128 (`web/three.min.js`, MIT 라이선스 `web/three-LICENSE.txt`)
- 말풍선 글꼴: 개구(Gaegu) 굵게, 게임에 쓰는 글자만 담아 index.html 안에 "NanchoHand"라는 이름으로 넣음 (SIL OFL 1.1, Copyright 2018 The Gaegu Project Authors, `web/gaegu-OFL.txt`)

## 게임을 새 버전으로 맞추기

    python3 tools/build.py 새_아티팩트.html .

저장은 각 기기와 Supabase에 따로 있어서, 파일을 바꿔도 진행은 그대로예요.
