// functions/api/generate.js - Cloudflare Pages Functions
// 주소: POST /api/generate
// 교사 인증 후 Google Gemini Flash 모델을 사용해 연습 문제를 생성합니다.

const SUPABASE_URL = "https://inlwwfmbqldnjjojjauu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_l2epgxIF5eRdl-5p8axxDw_MTvMQWm_";

// CORS 헤더 설정
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

// 1. OPTIONS 사전 요청 처리
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders
  });
}

// 2. POST 요청 처리
export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1) 요청 본문 파싱
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return jsonResponse({ error: "잘못된 JSON 형식입니다." }, 400);
    }

    const { class_no, teacher_pin, error_type, kind = "sentence", count = 5 } = body;

    if (!class_no || !teacher_pin || !error_type) {
      return jsonResponse({ error: "반 번호, 교사 암호, 맞춤법 유형은 필수입니다." }, 400);
    }

    // 2) 교사 암호 확인 (Supabase check_teacher RPC 호출)
    const isTeacher = await verifyTeacher(Number(class_no), String(teacher_pin));
    if (!isTeacher) {
      return jsonResponse({ error: "교사 암호가 올바르지 않습니다." }, 403);
    }

    // 3) Cloudflare 환경 변수에서 Gemini API 키 읽기
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonResponse({
        error: "서버에 GEMINI_API_KEY 환경 변수가 설정되어 있지 않습니다. Cloudflare Pages 대시보드의 '설정 > 환경 변수'에서 등록해 주세요."
      }, 500);
    }

    // 4) Gemini에 보낼 프롬프트 준비
    const kindKorean = kind === "word" ? "낱말" : "문장";
    const safeCount = Math.min(Math.max(1, parseInt(count, 10) || 5), 5);

    const promptText = `초등학교 4학년 받아쓰기 연습용 ${kindKorean}을 ${safeCount}개 만들어 줘.
연습할 맞춤법 유형: ${error_type}. 이 유형에서 아이들이 자주 틀리는 낱말이 꼭 들어가게.
표준 맞춤법과 띄어쓰기를 정확히 지켜. 문장은 10~20자, 4학년이 아는 쉬운 낱말로.
교과서나 책의 문장을 그대로 옮기지 말고 새로 만들어.
JSON 배열로만 답해: [{"text": "...", "target_word": "..."}]`;

    // 5) Gemini Flash API 호출 (최신 gemini-2.5-flash 우선, fallback gemini-1.5-flash)
    const resultItems = await callGeminiFlash(apiKey, promptText);

    return jsonResponse(resultItems, 200);

  } catch (err) {
    console.error("Functions 실행 예외:", err);
    return jsonResponse({ error: err.message || "서버 내부 오류가 발생했습니다." }, 500);
  }
}

// Supabase check_teacher(p_class, p_pin) 호출 함수
async function verifyTeacher(classNo, pin) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_teacher`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        p_class: classNo,
        p_pin: pin
      })
    });

    if (!res.ok) {
      console.warn("check_teacher HTTP 오류:", res.status);
      return false;
    }

    const data = await res.json();
    return data === true;
  } catch (err) {
    console.error("verifyTeacher 통신 실패:", err);
    return false;
  }
}

// Gemini Flash 호출 함수 (JSON 강제 출력 및 모델 fallback 지원)
async function callGeminiFlash(apiKey, promptText) {
  // 사용 가능한 Flash 모델 목록 (우선순위 순)
  const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
  let lastError = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const payload = {
        contents: [
          {
            role: "user",
            parts: [{ text: promptText }]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json"
        }
      };

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errBody = await res.text();
        console.warn(`Gemini (${model}) 응답 오류:`, res.status, errBody);
        lastError = new Error(`Gemini API 오류 (${res.status}): ${errBody}`);
        continue; // 다음 모델 시도
      }

      const data = await res.json();
      let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";

      // 마크다운 코드 블록(```json ... ```) 제거 처리
      rawText = rawText.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/, "").trim();

      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed)) {
        return parsed.map(item => ({
          text: (item.text || "").trim(),
          target_word: (item.target_word || "").trim()
        })).filter(item => item.text.length > 0);
      }
    } catch (err) {
      console.warn(`Gemini (${model}) 호출 중 예외:`, err);
      lastError = err;
    }
  }

  throw lastError || new Error("Gemini로부터 연습 문제를 받아오지 못했습니다.");
}

// 표준 JSON 응답 생성 헬퍼
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}
