// Supabase 연결 설정 파일
// 선생님께서 알려주신 Supabase 주소와 공개 키입니다.

const SUPABASE_URL = "https://inlwwfmbqldnjjojjauu.supabase.co/rest/v1/";
const SUPABASE_ANON_KEY = "sb_publishable_l2epgxIF5eRdl-5p8axxDw_MTvMQWm_";

// supabase-js 라이브러리가 기본 URL을 올바르게 인식하도록 끝의 /rest/v1/을 정리합니다.
const cleanSupabaseUrl = SUPABASE_URL.replace(/\/rest\/v1\/?$/, "");

// 전역에서 사용할 Supabase 클라이언트 객체를 생성합니다.
const supabaseClient = window.supabase ? window.supabase.createClient(cleanSupabaseUrl, SUPABASE_ANON_KEY) : null;
