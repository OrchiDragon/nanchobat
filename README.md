# 난초밭의 파수꾼 (웹판)

미르와 난초가 함께 가꾸는 작은 숲 마을 게임의 웹판이에요.
아이폰 사파리에서 열고 공유 버튼 → 홈 화면에 추가 하면 앱처럼 화면 가득 열려요.

- 게임 본체: Claude 아티팩트에서 만든 것을 `tools/build.py`로 옮겨 온 `index.html`
- 웹 연결: `web/web-shim.js` (누구인지 고르기, 함께 마을 저장소 연결)
- 함께 마을 저장소: Supabase. 연결 정보는 `web/config.js`, 표와 함수는 `supabase/setup.sql`
  - `config.js`에는 Project URL과 공개용 anon 키만 넣어요. 비밀 키(service_role)는 절대 넣지 않아요.
- 그래픽: three.js r128 (`web/three.min.js`, MIT 라이선스 `web/three-LICENSE.txt`)

## 게임을 새 버전으로 맞추기

    python3 tools/build.py 새_아티팩트.html .

저장은 각 기기와 Supabase에 따로 있어서, 파일을 바꿔도 진행은 그대로예요.
