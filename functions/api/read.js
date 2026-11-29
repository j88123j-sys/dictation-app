// functions/api/read.js - Cloudflare Pages Functions
// 주소: POST /api/read
// 학생 인증 후 공책 사진을 Google Gemini Flash에 보내 글자를 읽어옵니다.

const SUPABASE_URL = "https://inlwwfmbqldnjjojjauu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_l2epgxIF5eRdl-5p8axxDw_MTvMQWm_";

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
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return jsonResponse({ error: "잘못된 JSON 형식입니다." }, 400);
    }

    const { class_no, student_no, student_pin, image } = body;

    if (!class_no || !student_no || !student_pin || !image) {
      return jsonResponse({ error: "반, 번호, 학생 암호, 사진 데이터는 필수입니다." }, 400);
    }

    // 1) 학생 확인 (Supabase check_student RPC 호출)
    const isStudent = await verifyStudent(Number(class_no), Number(student_no), String(student_pin));
    if (!isStudent) {
      return jsonResponse({ error: "학생 확인에 실패했습니다. 암호가 올바르지 않습니다." }, 403);
    }

    // 2) Cloudflare 환경 변수에서 Gemini API 키 읽기
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonResponse({
        error: "서버에 GEMINI_API_KEY 환경 변수가 설정되어 있지 않습니다."
      }, 500);
    }

    // 3) base64 순수 데이터 추출
    let base64Data = String(image);
    if (base64Data.includes(",")) {
      base64Data = base64Data.split(",")[1];
    }
    base64Data = base64Data.trim();

    // 4) Gemini 지시문 (정답 문장은 절대 포함하지 않음)
    const promptText = `이 사진은 초등학생이 줄 공책에 쓴 받아쓰기다. 각 줄은 번호와 점(1. 2. …)으로 시작한다.
글자를 절대 고치지 말고, 맞춤법이나 띄어쓰기가 틀려 보여도 보이는 그대로 옮겨 적어라.
띄어쓰기는 글자 사이 간격을 보고 판단해라. 알아볼 수 없는 글자는 [?]로 적어라.
줄 끝의 . ? ! 도 보이는 대로 적어라. 번호는 text에 넣지 마라.
JSON 배열로만 답해: [{"no": 1, "text": "...", "unsure": false}]
글자가 흐리거나 확실하지 않은 줄은 unsure를 true로.`;

    // 5) Gemini Flash 멀티모달 호출 (429 시 2초 대기 후 1회 재시도)
    const readResult = await callGeminiVision(apiKey, promptText, base64Data);

    return jsonResponse(readResult, 200);

  } catch (err) {
    console.error("read.js 실행 예외:", err);

    if (err.status === 429) {
      return jsonResponse({
        error: "지금 친구들이 많이 보내고 있어요. 1분 뒤에 다시 눌러 주세요."
      }, 429);
    }

    return jsonResponse({
      error: err.message || "사진을 읽는 중 서버 오류가 발생했습니다."
    }, err.status || 500);
  }
}

// Supabase check_student(p_class, p_no, p_pin) 호출 함수
async function verifyStudent(classNo, studentNo, pin) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_student`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        p_class: classNo,
        p_no: studentNo,
        p_pin: pin
      })
    });

    if (!res.ok) {
      console.warn("check_student HTTP 오류:", res.status);
      return false;
    }

    const data = await res.json();
    return data === true;
  } catch (err) {
    console.error("verifyStudent 통신 예외:", err);
    return false;
  }
}

// Gemini Vision Flash 호출 함수
async function callGeminiVision(apiKey, promptText, base64Data) {
  const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
  let lastError = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const payload = {
        contents: [
          {
            role: "user",
            parts: [
              { text: promptText },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: base64Data
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json"
        }
      };

      const options = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(payload)
      };

      // 첫 번째 요청
      let res = await fetch(url, options);

      // 429 한도 초과 시 2초 쉬고 한 번 다시 시도
      if (res.status === 429) {
        console.warn(`Gemini (${model}) 429 감지, 2초 후 재시도...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        res = await fetch(url, options);
      }

      if (!res.ok) {
        const errBody = await res.text();
        console.warn(`Gemini (${model}) 응답 오류:`, res.status, errBody);

        if (res.status === 429) {
          const err429 = new Error("지금 친구들이 많이 보내고 있어요. 1분 뒤에 다시 눌러 주세요.");
          err429.status = 429;
          throw err429;
        }

        lastError = new Error(`Gemini API 오류 (${res.status}): ${errBody}`);
        continue; // 다음 모델 시도
      }

      const data = await res.json();
      let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";

      // 마크다운 코드 블록 제거
      rawText = rawText.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/, "").trim();

      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed)) {
        return parsed.map(item => ({
          no: parseInt(item.no, 10) || 0,
          text: (item.text || "").trim(),
          unsure: Boolean(item.unsure)
        })).filter(item => item.no > 0);
      }
    } catch (err) {
      if (err.status === 429) {
        throw err; // 429는 바로 상위로 전달하여 사용자에게 친절한 안내 전송
      }
      console.warn(`Gemini Vision (${model}) 호출 중 예외:`, err);
      lastError = err;
    }
  }

  throw lastError || new Error("공책 사진에서 글자를 읽어오지 못했습니다.");
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}
