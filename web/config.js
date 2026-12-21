// 함께 마을 저장 서버(Supabase) 연결 정보.
// 둘 다 비어 있으면 함께 마을은 꺼지고, 각 기기의 '내 마을'에만 저장돼요.
// 여기에는 Supabase의 "Project URL"과 공개용 키(Publishable key 또는 anon public)만 넣어요.
// Secret key나 service_role 키(비밀 키)는 절대 넣지 마세요. 이 저장소는 누구나 볼 수 있어요.
window.NANCHO_CONFIG = {
  supabaseUrl: "https://uwoqeyxmlaxzutgjykbd.supabase.co",
  supabaseAnonKey: "sb_publishable_GSPS4qJ5NLy9Psgwo2s0Eg_7r_4W-AU"
};
