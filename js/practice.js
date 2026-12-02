// js/practice.js - 듣고 연습하기 로직 스크립트

// 8가지 유형별 도움말 문구 (4단계와 동일)
const ERROR_HELP_TEXT = {
  "겹받침": "받침이 두 개인 글자예요. 뒤에 오는 글자에 따라 소리가 달라져요.",
  "받침": "받침을 빠뜨리거나 다른 받침을 썼어요.",
  "소리 나는 대로": "소리 나는 대로 썼어요. 낱말의 원래 모양을 떠올려 봐요.",
  "된소리": "ㄲ ㄸ ㅃ ㅆ ㅉ 같은 센소리를 확인해 봐요.",
  "모음": "ㅐ와 ㅔ처럼 비슷한 모음을 헷갈렸어요.",
  "헷갈리는 말": "자주 헷갈리는 말이에요. 짝꿍 낱말과 함께 기억해요.",
  "띄어쓰기": "띄어 쓸 자리를 확인해 봐요.",
  "문장부호": "문장 끝의 . ? ! , 를 확인해 봐요.",
  "기타": "선생님과 함께 확인해요."
};

// 전역 상태 변수
let currentStudent = null;       // { classNo, studentNo }
let currentMode = null;          // { types: [...], label: "..." }
let problems = [];               // 이번 판에 풀 5문제 목록
let currentQIndex = 0;           // 현재 문제 인덱스 (0~4)
let attempt = 1;                 // 현재 문제 시도 횟수 (1 또는 2)
let correctCount = 0;            // 맞힌 문제 수
let failedProblems = [];         // 이번 판에서 2번 다 틀린 문제 모음

// DOM 요소 모음
const spanClassNo = document.getElementById("span-class-no");
const spanStudentNo = document.getElementById("span-student-no");

// 섹션
const sectionStart = document.getElementById("section-start");
const sectionPlay = document.getElementById("section-play");
const sectionResult = document.getElementById("section-result");

// 추천 연습 카드 요소
const recLoading = document.getElementById("rec-loading");
const recContent = document.getElementById("rec-content");
const recDesc = document.getElementById("rec-desc");
const recBadges = document.getElementById("rec-badges");
const btnRecStart = document.getElementById("btn-rec-start");
const btnRecText = document.getElementById("btn-rec-text");

// 문제 풀이 요소
const currentQIndexEl = document.getElementById("current-q-index");
const totalQCountEl = document.getElementById("total-q-count");
const playTypeBadge = document.getElementById("play-type-badge");
const btnAudioPlay = document.getElementById("btn-audio-play");
const btnAudioSlow = document.getElementById("btn-audio-slow");
const playFeedbackBox = document.getElementById("play-feedback-box");
const practiceUserInput = document.getElementById("practice-user-input");
const inputErrorMsg = document.getElementById("input-error-msg");
const btnSubmitAnswer = document.getElementById("btn-submit-answer");
const btnNextQuestion = document.getElementById("btn-next-question");

// 결과 화면 요소
const resultSejongImg = document.getElementById("result-sejong-img");
const resultSejongBubble = document.getElementById("result-sejong-bubble");
const resultScoreNumber = document.getElementById("result-score-number");
const resultFailedContainer = document.getElementById("result-failed-container");
const resultFailedList = document.getElementById("result-failed-list");
const btnRetryFailed = document.getElementById("btn-retry-failed");
const btnPlayAgain = document.getElementById("btn-play-again");


// ==========================================
// 1. 초기화 및 세션 확인
// ==========================================
async function initPractice() {
  // 인앱 브라우저 및 미지원 안내 배너 초기화
  if (window.Speak && Speak.initNotice) {
    Speak.initNotice(".container");
  }

  // 학생 정보 확인
  currentStudent = Session.getStudent();
  if (!currentStudent || !currentStudent.classNo || !currentStudent.studentNo) {
    alert("학생 정보를 찾을 수 없습니다. 학생 화면에서 먼저 번호로 들어가 주세요.");
    window.location.href = "student.html";
    return;
  }

  spanClassNo.textContent = currentStudent.classNo;
  spanStudentNo.textContent = currentStudent.studentNo;

  // 이벤트 바인딩
  setupEvents();

  // 내가 자주 틀린 유형 분석 및 추천 카드 로드
  await loadRecommendation();

  // URL에 ?type=맞춤법유형 이 있으면 바로 해당 유형 연습 시작
  const params = new URLSearchParams(window.location.search);
  const directType = params.get("type");
  if (directType && ERROR_HELP_TEXT[directType] && directType !== "기타") {
    await startPractice({ types: [directType], label: directType });
  }
}


// ==========================================
// 2. 추천 연습 분석 로드 (errors 테이블 조회)
// ==========================================
async function loadRecommendation() {
  try {
    const { data, error } = await supabaseClient
      .from("errors")
      .select("error_type")
      .eq("class_no", currentStudent.classNo)
      .eq("student_no", currentStudent.studentNo);

    if (error) {
      console.warn("오답 기록 조회 실패:", error);
      showFallbackRecommendation();
      return;
    }

    if (!data || data.length === 0) {
      showFallbackRecommendation();
      return;
    }

    // 유형별 오답 빈도수 집계
    const counts = {};
    data.forEach(row => {
      const t = (row.error_type || "").trim();
      if (t && t !== "기타") {
        counts[t] = (counts[t] || 0) + 1;
      }
    });

    // 빈도수 높은 순 정렬
    const sortedTypes = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const top2 = sortedTypes.slice(0, 2);

    if (top2.length === 0) {
      showFallbackRecommendation();
      return;
    }

    // 추천 데이터 표시
    recLoading.classList.add("hidden");
    recContent.classList.remove("hidden");
    recDesc.textContent = "내가 받아쓰기에서 자주 헷갈렸던 유형이에요. 약한 부분을 확실히 연습해 봐요!";
    
    recBadges.innerHTML = top2.map(t => `
      <span class="practice-type-badge">
        🎯 ${escapeHtml(t)} <span style="font-size:16px; opacity:0.85;">(${counts[t]}번 틀림)</span>
      </span>
    `).join("");

    btnRecText.textContent = `⭐ 추천 연습 시작하기 (${top2.join(", ")})`;
    btnRecStart.onclick = () => {
      startPractice({ types: top2, label: top2.join(", ") });
    };

  } catch (err) {
    console.error("추천 데이터 로드 중 예외:", err);
    showFallbackRecommendation();
  }
}

// 오답 기록이 없거나 조회 실패 시 골고루 연습 추천
function showFallbackRecommendation() {
  recLoading.classList.add("hidden");
  recContent.classList.remove("hidden");
  recDesc.textContent = "아직 틀린 기록이 없어요! 여러 맞춤법 유형을 골고루 연습해 볼까요?";
  recBadges.innerHTML = `
    <span class="practice-type-badge">🌈 8가지 맞춤법 골고루</span>
  `;
  btnRecText.textContent = "⭐ 골고루 연습 시작하기";
  btnRecStart.onclick = () => {
    startPractice({ types: null, label: "골고루 연습" });
  };
}


// ==========================================
// 3. 연습 문제 가져오기 및 한 판 준비
// ==========================================
async function startPractice(mode) {
  currentMode = mode;
  Speak.stop();

  // 로딩 표시
  btnRecStart.disabled = true;
  document.querySelectorAll(".practice-type-btn").forEach(b => b.disabled = true);

  try {
    let query = supabaseClient
      .from("practice_items")
      .select("*")
      .eq("approved", true);

    if (mode.types && mode.types.length > 0) {
      if (mode.types.length === 1) {
        query = query.eq("error_type", mode.types[0]);
      } else {
        query = query.in("error_type", mode.types);
      }
    }

    const { data, error } = await query;

    if (error) {
      console.error("practice_items 조회 오류:", error);
      if (error.code === "42501" || (error.message && error.message.includes("permission denied"))) {
        alert("⚠️ 선생님, Supabase 설정이 필요합니다!\npractice_items 테이블의 읽기 권한(GRANT SELECT)을 허용해 주세요.");
      } else {
        alert("연습 문제를 불러오지 못했습니다: " + error.message);
      }
      return;
    }

    if (!data || data.length === 0) {
      alert("해당 유형의 승인된 연습 문제가 아직 없습니다.");
      return;
    }

    // 5문제 구성하기 (문장 3개 + 낱말 2개 목표)
    problems = pickProblems(data);

    if (problems.length === 0) {
      alert("출제할 수 있는 문제가 없습니다.");
      return;
    }

    // 문제 풀이 시작
    currentQIndex = 0;
    correctCount = 0;
    failedProblems = [];

    sectionStart.classList.add("hidden");
    sectionResult.classList.add("hidden");
    sectionPlay.classList.remove("hidden");

    renderQuestion();

  } catch (err) {
    console.error("연습 시작 중 오류:", err);
    alert("문제를 불러오는 중 통신 오류가 발생했습니다.");
  } finally {
    btnRecStart.disabled = false;
    document.querySelectorAll(".practice-type-btn").forEach(b => b.disabled = false);
  }
}

// 문장 문제 3개 + 낱말 문제 2개 무작위 선별 (같은 문제 중복 없음)
function pickProblems(rawItems) {
  // 데이터 정규화 (다양한 컬럼명 지원)
  const normalized = rawItems.map(item => {
    const promptText = (item.prompt_text || item.answer_text || item.correct_text || item.text || item.sentence || item.word || "").trim();
    // 문장/낱말 구분: 컬럼 우선, 없으면 공백 및 글자수로 자동 판별
    let isSentence = false;
    if (item.item_type) {
      isSentence = (item.item_type === "문장" || item.item_type === "sentence");
    } else if (item.category) {
      isSentence = (item.category === "문장" || item.category === "sentence");
    } else {
      isSentence = promptText.includes(" ") || promptText.length >= 6;
    }

    return {
      id: item.id,
      promptText: promptText,
      errorType: item.error_type || item.type || "맞춤법",
      isSentence: isSentence
    };
  }).filter(p => p.promptText.length > 0);

  // 문장 목록과 낱말 목록 분리
  const sentences = shuffleArray(normalized.filter(p => p.isSentence));
  const words = shuffleArray(normalized.filter(p => !p.isSentence));

  const selected = [];
  const selectedIds = new Set();

  // 1) 문장 3개 선별
  for (const s of sentences) {
    if (selected.length < 3 && !selectedIds.has(s.id)) {
      selected.push(s);
      selectedIds.add(s.id);
    }
  }

  // 2) 낱말 2개 선별
  for (const w of words) {
    if (selected.length < 5 && !selectedIds.has(w.id)) {
      selected.push(w);
      selectedIds.add(w.id);
    }
  }

  // 3) 부족하면(예: 낱말이 없거나 문장이 부족한 경우) 남은 전체 문제에서 5개 채우기
  if (selected.length < 5) {
    const remaining = shuffleArray(normalized.filter(p => !selectedIds.has(p.id)));
    for (const r of remaining) {
      if (selected.length < 5) {
        selected.push(r);
        selectedIds.add(r.id);
      }
    }
  }

  // 최종 5문제 순서 무작위 셔플
  return shuffleArray(selected);
}


// ==========================================
// 4. 문제 풀이 렌더링 및 진행
// ==========================================
function renderQuestion() {
  Speak.stop();
  attempt = 1;

  const problem = problems[currentQIndex];

  // 진행률 및 유형 표시
  currentQIndexEl.textContent = currentQIndex + 1;
  totalQCountEl.textContent = problems.length;
  playTypeBadge.textContent = problem.errorType;

  // 피드백 영역 초기화
  playFeedbackBox.className = "hidden";
  playFeedbackBox.innerHTML = "";

  // 입력칸 초기화 및 활성화
  practiceUserInput.value = "";
  practiceUserInput.disabled = false;
  practiceUserInput.placeholder = "소리를 듣고 여기에 적어요";
  inputErrorMsg.style.display = "none";
  inputErrorMsg.textContent = "";

  // 버튼 초기화
  btnSubmitAnswer.classList.remove("hidden");
  btnSubmitAnswer.querySelector("span").textContent = "확인";
  btnSubmitAnswer.disabled = false;

  btnNextQuestion.classList.add("hidden");

  // 화면에 들어왔을 때 자동 재생하지 않음 (모바일 오디오 정책 준수)
  // 대신 학생이 입력칸에 바로 집중할 수 있도록 함
  practiceUserInput.focus();
}

// 정답 확인 버튼 클릭 (또는 Enter)
async function handleSubmitAnswer() {
  const written = practiceUserInput.value.trim();
  if (!written) {
    inputErrorMsg.textContent = "✏️ 들은 내용을 먼저 적어 주세요.";
    inputErrorMsg.style.display = "block";
    practiceUserInput.focus();
    return;
  }
  inputErrorMsg.style.display = "none";

  const problem = problems[currentQIndex];
  const correct = problem.promptText.trim();
  const isCorrect = (written === correct);

  // 시도할 때마다 practice_results에 저장
  btnSubmitAnswer.disabled = true;
  await recordPracticeResult({
    class_no: currentStudent.classNo,
    student_no: currentStudent.studentNo,
    item_id: problem.id,
    error_type: problem.errorType,
    prompt_text: correct,
    written_text: written,
    is_correct: isCorrect,
    attempt: attempt
  });
  btnSubmitAnswer.disabled = false;

  // 1) 정답인 경우
  if (isCorrect) {
    correctCount++;
    Speak.stop();

    playFeedbackBox.className = "practice-feedback feedback-correct";
    playFeedbackBox.innerHTML = attempt === 1
      ? "⭕ 정답이에요! 참 잘했어요! 👏"
      : "⭕ 정답이에요! 다시 써서 맞혔어요! 👍";

    practiceUserInput.disabled = true;
    btnSubmitAnswer.classList.add("hidden");
    btnNextQuestion.classList.remove("hidden");
    btnNextQuestion.focus();
    return;
  }

  // 2) 첫 번째 시도에서 틀린 경우 (attempt === 1)
  if (attempt === 1) {
    attempt = 2;

    // classifySentence로 틀린 부분 분석 (정답 글자는 숨김)
    const errorList = classifySentenceSafe(correct, written);

    let underlinedWritten = escapeHtml(written);
    if (errorList && errorList.length > 0) {
      errorList.forEach(err => {
        const ww = escapeHtml(err.written_word || "");
        const et = escapeHtml(err.error_type || "맞춤법");
        if (ww) {
          const highlighted = `<span class="wrong-underline">${ww}</span> <span class="practice-type-badge" style="font-size:16px; padding:2px 8px;">[${et}]</span>`;
          underlinedWritten = underlinedWritten.replace(ww, highlighted);
        }
      });
    }

    playFeedbackBox.className = "practice-feedback feedback-retry";
    playFeedbackBox.innerHTML = `
      <div style="font-family:'Jua',sans-serif; font-size:22px; margin-bottom:6px;">
        🤔 아쉬워요! 틀린 부분을 잘 살펴보고 한 번 더 써 볼까요?
      </div>
      <div style="font-size:21px; margin-top:8px;">
        내가 쓴 문장: <strong>${underlinedWritten}</strong>
      </div>
    `;

    // 다시 쓸 수 있게 입력창 비우고 포커스
    practiceUserInput.value = "";
    practiceUserInput.placeholder = "다시 천천히 적어 보세요";
    practiceUserInput.focus();

    btnSubmitAnswer.querySelector("span").textContent = "다시 확인";
    return;
  }

  // 3) 두 번째 시도에서도 틀린 경우 (attempt === 2)
  if (attempt === 2) {
    // 이번 판 오답 목록에 보관
    failedProblems.push(problem);

    const errorList = classifySentenceSafe(correct, written);

    // 내가 쓴 표기 색 강조
    let displayWritten = escapeHtml(written);
    // 바른 표기 색 강조
    let displayCorrect = escapeHtml(correct);

    let helpTexts = [];

    if (errorList && errorList.length > 0) {
      errorList.forEach(err => {
        const cw = escapeHtml(err.correct_word || "");
        const ww = escapeHtml(err.written_word || "");
        const et = err.error_type || "맞춤법";

        if (ww) {
          displayWritten = displayWritten.replace(ww, `<span style="background-color:#FEE2E2; color:#DC2626; padding:2px 6px; border-radius:4px; font-weight:700;">${ww}</span>`);
        }
        if (cw) {
          displayCorrect = displayCorrect.replace(cw, `<span style="background-color:#DCFCE7; color:#15803D; padding:2px 6px; border-radius:4px; font-weight:700;">${cw}</span>`);
        }

        const help = ERROR_HELP_TEXT[et] || ERROR_HELP_TEXT["기타"];
        helpTexts.push(`<strong>[${escapeHtml(et)}]</strong> ${help}`);
      });
    } else {
      helpTexts.push(`<strong>[${escapeHtml(problem.errorType)}]</strong> ${ERROR_HELP_TEXT[problem.errorType] || ""}`);
    }

    playFeedbackBox.className = "practice-feedback feedback-wrong-detail";
    playFeedbackBox.innerHTML = `
      <div style="font-family:'Jua',sans-serif; font-size:22px; margin-bottom:10px;">
        💡 바른 표기를 확인해 봐요:
      </div>
      <div style="font-size:21px; margin-bottom:6px;">
        ✨ 바른 표기: <strong>${displayCorrect}</strong>
      </div>
      <div style="font-size:20px; color:#6B7280; margin-bottom:12px;">
        내가 쓴 표기: ${displayWritten}
      </div>
      <div style="background:#FFFFFF; border:1px solid #FECACA; border-radius:8px; padding:10px 14px; font-size:18px; color:#991B1B;">
        ${helpTexts.join("<br>")}
      </div>
    `;

    practiceUserInput.disabled = true;
    btnSubmitAnswer.classList.add("hidden");
    btnNextQuestion.classList.remove("hidden");
    btnNextQuestion.focus();
  }
}

// 안전하게 classifySentence 호출 (오류 방어)
function classifySentenceSafe(correct, written) {
  try {
    if (typeof classifySentence === "function") {
      return classifySentence(correct, written);
    }
  } catch (e) {
    console.warn("classifySentence 실행 중 예외:", e);
  }
  return [];
}

// 다음 문제로 넘어가기
function handleNextQuestion() {
  currentQIndex++;
  if (currentQIndex < problems.length) {
    renderQuestion();
  } else {
    showResultSection();
  }
}


// ==========================================
// 5. practice_results 테이블 저장
// ==========================================
async function recordPracticeResult(resultData) {
  try {
    const { error } = await supabaseClient
      .from("practice_results")
      .insert([resultData]);

    if (error) {
      console.warn("practice_results 저장 실패:", error);
    }
  } catch (err) {
    console.error("practice_results 통신 예외:", err);
  }
}


// ==========================================
// 6. 한 판 종료 결과 화면
// ==========================================
function showResultSection() {
  Speak.stop();

  sectionPlay.classList.add("hidden");
  sectionResult.classList.remove("hidden");

  // 맞힌 개수 표시
  resultScoreNumber.textContent = correctCount;

  // 세종대왕 일러스트 및 격려 멘트
  if (correctCount >= 4) {
    resultSejongImg.src = "images/sejong-clap.png";
    resultSejongBubble.innerHTML = "참 잘했구나!<br>맞춤법 실력이 정말 훌륭하단다. 👏";
  } else if (correctCount >= 2) {
    resultSejongImg.src = "images/sejong.png";
    resultSejongBubble.innerHTML = "조금만 더 해 보자꾸나!<br>차근차근 연습하면 다 맞힐 수 있단다. 😊";
  } else {
    resultSejongImg.src = "images/sejong-think.png";
    resultSejongBubble.innerHTML = "천천히 다시 들어 보자꾸나.<br>소리와 글자를 꼼꼼히 살펴보자. 🤔";
  }

  // 두 번 다 틀린 문제 복습 목록
  if (failedProblems.length > 0) {
    resultFailedContainer.classList.remove("hidden");
    btnRetryFailed.classList.remove("hidden");

    resultFailedList.innerHTML = failedProblems.map((p, idx) => `
      <div class="practice-fail-item">
        <div>
          <span class="practice-type-badge" style="font-size:16px; padding:3px 10px; margin-right:8px;">${escapeHtml(p.errorType)}</span>
          <span class="practice-fail-text">${escapeHtml(p.promptText)}</span>
        </div>
        <button class="btn-speak-one" onclick="Speak.speak('${escapeForSpeech(p.promptText)}', { rate: 0.8 });" title="다시 듣기">
          🔊
        </button>
      </div>
    `).join("");

  } else {
    resultFailedContainer.classList.add("hidden");
    btnRetryFailed.classList.add("hidden");
  }
}


// ==========================================
// 7. 이벤트 바인딩
// ==========================================
function setupEvents() {
  // 8개 유형 버튼 클릭
  document.querySelectorAll(".practice-type-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.type;
      startPractice({ types: [type], label: type });
    });
  });

  // 큰 🔊 [들어 보기] 버튼
  btnAudioPlay.addEventListener("click", () => {
    if (problems.length > 0 && problems[currentQIndex]) {
      Speak.speak(problems[currentQIndex].promptText, { rate: 0.8 });
    }
  });

  // [🐢 천천히 다시] 버튼 (rate: 0.6)
  btnAudioSlow.addEventListener("click", () => {
    if (problems.length > 0 && problems[currentQIndex]) {
      Speak.speak(problems[currentQIndex].promptText, { rate: 0.6 });
    }
  });

  // 확인 버튼
  btnSubmitAnswer.addEventListener("click", handleSubmitAnswer);

  // 입력칸 엔터 키 이벤트
  practiceUserInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!btnSubmitAnswer.classList.contains("hidden")) {
        handleSubmitAnswer();
      }
    }
  });

  // 다음 문제 버튼
  btnNextQuestion.addEventListener("click", handleNextQuestion);

  // 한 판 더 버튼
  btnPlayAgain.addEventListener("click", () => {
    if (currentMode) {
      startPractice(currentMode);
    } else {
      window.location.reload();
    }
  });

  // 틀린 문제만 다시 연습
  btnRetryFailed.addEventListener("click", () => {
    if (failedProblems.length === 0) return;

    // 틀린 문제들로 새 판 준비
    problems = shuffleArray([...failedProblems]);
    currentQIndex = 0;
    correctCount = 0;
    failedProblems = [];

    sectionResult.classList.add("hidden");
    sectionPlay.classList.remove("hidden");

    renderQuestion();
  });
}


// ==========================================
// 8. 유틸리티 함수
// ==========================================
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeForSpeech(text) {
  if (!text) return "";
  return String(text).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}


// DOM 준비 시 초기화
document.addEventListener("DOMContentLoaded", initPractice);
