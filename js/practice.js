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
let currentStudent = null;       // { classNo, studentNo, pin }
let currentMode = null;          // { types: [...], label: "..." }
let pendingMode = null;          // 답하는 방법 고르기 전 선택된 유형
let currentAnswerMode = "typed"; // "typed" | "photo"
let problems = [];               // 이번 판에 풀 5문제 목록
let currentQIndex = 0;           // 현재 문제 인덱스 (0~4)
let attempt = 1;                 // 현재 문제 시도 횟수 (1 또는 2)
let correctCount = 0;            // 맞힌 문제 수
let failedProblems = [];         // 이번 판에서 틀린 문제 모음

// 사진 모드 전용 상태 변수
let photoLineResults = [];       // 사진 채점 1~5줄 결과
let photoResultsSaved = false;   // practice_results 중복 저장 방지 플래그
let currentPhotoDataUrl = null;  // 찍은 공책 사진 DataURL

// DOM 요소 모음
const btnPracticeBack = document.getElementById("btn-practice-back");
const btnPracticeHome = document.getElementById("btn-practice-home");
const spanClassNo = document.getElementById("span-class-no");
const spanStudentNo = document.getElementById("span-student-no");
let currentPracticeView = "start"; // "start" | "answerMode" | "play" | "photoPlay" | "result"

// 섹션
const sectionStart = document.getElementById("section-start");
const sectionAnswerMode = document.getElementById("section-answer-mode");
const sectionPlay = document.getElementById("section-play");
const sectionPhotoPlay = document.getElementById("section-photo-play");
const sectionResult = document.getElementById("section-result");

// 답하는 방법 선택 요소
const answerModeBadge = document.getElementById("answer-mode-badge");
const btnBackToTypes = document.getElementById("btn-back-to-types");
const btnModeTyped = document.getElementById("btn-mode-typed");
const btnModePhoto = document.getElementById("btn-mode-photo");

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
const resultTotalNumber = document.getElementById("result-total-number");
const resultScoreNumber = document.getElementById("result-score-number");
const resultExcludedNote = document.getElementById("result-excluded-note");
const resultPhotoLinesContainer = document.getElementById("result-photo-lines-container");
const resultPhotoLinesList = document.getElementById("result-photo-lines-list");
const resultFailedContainer = document.getElementById("result-failed-container");
const resultFailedList = document.getElementById("result-failed-list");
const btnRetryFailed = document.getElementById("btn-retry-failed");
const btnRetryFailedText = document.getElementById("btn-retry-failed-text");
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
  setPracticeView("start");

  // 내가 자주 틀린 유형 분석 및 추천 카드 로드
  await loadRecommendation();

  // URL에 ?type=맞춤법유형 이 있으면 해당 유형의 답하는 방법 선택 화면으로 이동
  const params = new URLSearchParams(window.location.search);
  const directType = params.get("type");
  if (directType && ERROR_HELP_TEXT[directType] && directType !== "기타") {
    selectPracticeMode({ types: [directType], label: directType });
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
      selectPracticeMode({ types: top2, label: top2.join(", ") });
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
    selectPracticeMode({ types: null, label: "골고루 연습" });
  };
}

function setPracticeView(view) {
  currentPracticeView = view;
  if (btnPracticeBack) {
    btnPracticeBack.classList.toggle("hidden", view === "start");
  }
}

function handlePracticeBackClick() {
  Speak.stop();
  if (currentPracticeView === "answerMode") {
    sectionAnswerMode.classList.add("hidden");
    sectionStart.classList.remove("hidden");
    setPracticeView("start");
  } else if (currentPracticeView === "play" || currentPracticeView === "photoPlay" || currentPracticeView === "result") {
    sectionPlay.classList.add("hidden");
    sectionPhotoPlay.classList.add("hidden");
    sectionResult.classList.add("hidden");
    if (pendingMode) {
      sectionAnswerMode.classList.remove("hidden");
      setPracticeView("answerMode");
    } else {
      sectionStart.classList.remove("hidden");
      setPracticeView("start");
    }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// 유형 선택 후 답하는 방법 고르기 화면 표시
function selectPracticeMode(mode) {
  Speak.stop();
  pendingMode = mode;
  if (answerModeBadge) {
    answerModeBadge.textContent = mode.label || "맞춤법 연습";
  }
  sectionStart.classList.add("hidden");
  sectionPlay.classList.add("hidden");
  sectionPhotoPlay.classList.add("hidden");
  sectionResult.classList.add("hidden");
  sectionAnswerMode.classList.remove("hidden");
  setPracticeView("answerMode");
  window.scrollTo({ top: 0, behavior: "smooth" });
}


// ==========================================
// 3. 연습 문제 가져오기 및 한 판 준비
// ==========================================
async function startPractice(mode, answerMode = "typed") {
  currentMode = mode;
  currentAnswerMode = answerMode;
  Speak.stop();

  // 로딩 표시
  btnRecStart.disabled = true;
  if (btnModeTyped) btnModeTyped.disabled = true;
  if (btnModePhoto) btnModePhoto.disabled = true;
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
    photoLineResults = [];
    photoResultsSaved = false;
    currentPhotoDataUrl = null;

    sectionStart.classList.add("hidden");
    sectionAnswerMode.classList.add("hidden");
    sectionResult.classList.add("hidden");

    if (currentAnswerMode === "photo") {
      sectionPlay.classList.add("hidden");
      sectionPhotoPlay.classList.remove("hidden");
      setPracticeView("photoPlay");
      renderPhotoPlayQuestion();
    } else {
      sectionPhotoPlay.classList.add("hidden");
      sectionPlay.classList.remove("hidden");
      setPracticeView("play");
      renderQuestion();
    }

  } catch (err) {
    console.error("연습 시작 중 오류:", err);
    alert("문제를 불러오는 중 통신 오류가 발생했습니다.");
  } finally {
    btnRecStart.disabled = false;
    if (btnModeTyped) btnModeTyped.disabled = false;
    if (btnModePhoto) btnModePhoto.disabled = false;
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
    activity: "ai",
    answer_mode: "typed",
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

    const diffChipsHtml = (errorList && errorList.length > 0)
      ? errorList.map(err => {
          const ww = err.written_word ? escapeHtml(err.written_word) : "(빠짐)";
          const cw = err.correct_word ? escapeHtml(err.correct_word) : "(없음)";
          return `<span class="word-diff-chip"><span class="word-diff-wrong">${ww}</span> <span class="word-diff-arrow">➔</span> <span class="word-diff-correct">${cw}</span></span>`;
        }).join(" ")
      : "";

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
      ${diffChipsHtml ? `
        <div class="practice-line-diffs" style="margin-bottom:12px;">
          <span style="font-size:16px; font-weight:700; color:var(--text-sub);">틀린 낱말 ➔ 정답:</span>
          ${diffChipsHtml}
        </div>
      ` : ""}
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
// 4-2. 📸 사진으로 답하기 진행 & /api/read 채점
// ==========================================
function renderPhotoPlayQuestion() {
  Speak.stop();
  const problem = problems[currentQIndex];
  const qNo = currentQIndex + 1;
  const total = problems.length;
  const isFirst = currentQIndex === 0;
  const isLast = currentQIndex === total - 1;

  sectionPhotoPlay.innerHTML = `
    <div class="practice-progress-bar">
      <div class="practice-step-text">
        문제 <span style="color:var(--dancheong-red); font-size:28px;">${qNo}</span>/<span>${total}</span>
      </div>
      <div class="practice-type-badge">${escapeHtml(problem.errorType)}</div>
    </div>

    <div class="practice-notice-banner" style="margin-bottom: 18px;">
      📒 <strong>공책에 1. 2. … 번호를 쓰고 한 줄씩 써요!</strong> (글자는 화면에 보이지 않아요)
    </div>

    <div style="text-align: center; padding: 14px 0 22px;">
      <div class="exam-big-number" style="margin-bottom: 14px;">
        ${qNo}번 문제
      </div>

      <div class="practice-audio-area" style="margin-bottom: 16px;">
        <div class="audio-btn-row">
          <button id="btn-photo-audio-play" class="btn-audio-listen">
            <span>🔁 다시 듣기</span>
          </button>
          <button id="btn-photo-audio-slow" class="btn-audio-slow">
            <span>🐢 천천히</span>
          </button>
        </div>
        <p class="speech-hint-text">
          소리가 안 나면 무음 모드를 끄고 볼륨을 올려 보세요.
        </p>
      </div>
    </div>

    <div class="exam-nav-row" style="margin: 0 auto;">
      <button id="btn-photo-q-prev" class="btn-exam-prev" ${isFirst ? "disabled" : ""}>
        <span>◀ 이전</span>
      </button>
      <button id="btn-photo-q-next" class="btn-exam-next">
        <span>${isLast ? "📸 공책 사진 찍기 ▶" : "다음 ▶"}</span>
      </button>
    </div>
  `;

  document.getElementById("btn-photo-audio-play").addEventListener("click", () => {
    Speak.speak(problem.promptText, { rate: 0.8 });
  });

  document.getElementById("btn-photo-audio-slow").addEventListener("click", () => {
    Speak.speak(problem.promptText, { rate: 0.6 });
  });

  document.getElementById("btn-photo-q-prev").addEventListener("click", () => {
    if (currentQIndex > 0) {
      currentQIndex--;
      renderPhotoPlayQuestion();
    }
  });

  document.getElementById("btn-photo-q-next").addEventListener("click", () => {
    Speak.stop();
    if (isLast) {
      renderPhotoCaptureStep();
    } else {
      currentQIndex++;
      renderPhotoPlayQuestion();
    }
  });
}

// 5번까지 들은 뒤 사진 찍기 안내 화면
function renderPhotoCaptureStep() {
  Speak.stop();
  sectionPhotoPlay.innerHTML = `
    <div style="text-align:center; padding:14px 8px;">
      <img 
        src="images/sejong-clap.png" 
        alt="세종대왕 박수" 
        style="height:170px; width:auto; object-fit:contain; margin-bottom:10px;"
        onerror="this.style.display='none';"
      >
      <h2 class="section-title" style="margin-bottom:8px;">
        ${problems.length}번까지 다 썼나요? 📸
      </h2>
      <p style="font-size:20px; color:var(--text-sub); margin-bottom:24px; line-height:1.5;">
        공책에 1. 2. … 번호가 잘 보이게 한 장으로 찍어 주세요.<br>
        사진을 보내면 AI가 읽고 바로 채점해 줘요.
      </p>

      <div style="display:flex; flex-direction:column; gap:12px; max-width:420px; margin:0 auto;">
        <button id="btn-open-photo-capture" class="btn-primary-large" style="background-color:#8B5CF6; font-size:24px; padding:18px 24px;">
          <span>📷 공책 사진 찍기 / 고르기</span>
        </button>
        <button id="btn-back-to-last-q" class="btn-link" style="font-size:18px;">
          ◀ ${problems.length}번 문제 다시 듣기
        </button>
      </div>
    </div>
  `;

  document.getElementById("btn-open-photo-capture").addEventListener("click", openPracticePhotoCapture);
  document.getElementById("btn-back-to-last-q").addEventListener("click", () => {
    currentQIndex = problems.length - 1;
    renderPhotoPlayQuestion();
  });
}

// 카메라/사진 선택 열기 & 긴 쪽 1600px JPEG 0.85 리사이즈
function openPracticePhotoCapture() {
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.capture = "environment";
  fileInput.style.display = "none";
  document.body.appendChild(fileInput);

  fileInput.onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    fileInput.remove();
    if (!file) return;

    try {
      const resizedDataUrl = await resizePracticeImage(file, 1600, 0.85);
      currentPhotoDataUrl = resizedDataUrl;
      renderPracticePhotoPreview(resizedDataUrl);
    } catch (err) {
      console.error("사진 변환 오류:", err);
      alert("사진을 불러오지 못했습니다. 다시 시도해 주세요.");
    }
  };

  fileInput.click();
}

function resizePracticeImage(file, maxDimension = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// 사진 미리보기 ([이 사진으로 보내기] [다시 찍기])
function renderPracticePhotoPreview(imageDataUrl) {
  sectionPhotoPlay.innerHTML = `
    <div style="text-align:center;">
      <h2 class="section-title" style="margin-bottom:8px;">공책 사진이 선명하게 잘 나왔나요?</h2>
      <p style="font-size:18px; color:var(--text-sub); margin-bottom:18px;">
        글씨가 또렷하고 번호(1. 2. …)가 잘 보이는지 확인해 주세요.
      </p>

      <div class="photo-preview-wrap">
        <img src="${imageDataUrl}" class="photo-preview-img" alt="공책 사진 미리보기">
      </div>

      <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
        <button id="btn-practice-photo-send" class="btn-primary-large" style="background-color:var(--dancheong-blue); font-size:23px; padding:16px 32px;">
          <span>📤 이 사진으로 보내기</span>
        </button>
        <button id="btn-practice-photo-retake" class="btn-primary-card" style="font-size:21px; padding:16px 26px;">
          <span>📷 다시 찍기</span>
        </button>
      </div>
    </div>
  `;

  const btnSend = document.getElementById("btn-practice-photo-send");
  const btnRetake = document.getElementById("btn-practice-photo-retake");

  btnSend.addEventListener("click", () => {
    btnSend.disabled = true;
    btnRetake.disabled = true;
    btnSend.innerHTML = `<span>⏳ 보내는 중...</span>`;
    sendPracticePhotoToAi(imageDataUrl);
  });
  btnRetake.addEventListener("click", openPracticePhotoCapture);
}

// /api/read 호출 (기다림 문구 + 움직이는 표시 + 실패 시 버튼 복구)
async function sendPracticePhotoToAi(imageDataUrl) {
  sectionPhotoPlay.innerHTML = `
    <div style="text-align:center; padding:30px 10px;">
      <img 
        src="images/sejong-think.png" 
        alt="세종대왕 생각" 
        style="height: 200px; width: auto; object-fit: contain;"
        onerror="this.style.display='none';"
      >
      <div class="ai-loading-indicator">
        <div class="ai-loading-spinner"></div>
        <div class="ai-loading-dots"><span></span><span></span><span></span></div>
      </div>
      <h2 class="photo-loading-text">
        세종대왕이 글씨를 읽고 있어요… (10초쯤 걸려요)
      </h2>
      <p style="font-size: 20px; color: var(--text-sub); margin-top: 10px;">
        공책에 적힌 글자를 하나하나 꼼꼼하게 살펴보고 있어요.<br>
        잠시만 기다려 주세요!
      </p>
    </div>
  `;

  if (!currentStudent || !currentStudent.pin) {
    alert("학생 확인용 암호가 저장되지 않았습니다. 학생 화면에서 번호 바꾸기로 다시 들어가 주세요.");
    renderPracticePhotoPreview(imageDataUrl);
    return;
  }

  try {
    const res = await fetch("/api/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        class_no: currentStudent.classNo,
        student_no: currentStudent.studentNo,
        student_pin: currentStudent.pin,
        image: imageDataUrl
      })
    });

    if (!res.ok) {
      let errBody = "";
      try {
        const errData = await res.json();
        errBody = errData.error || JSON.stringify(errData);
      } catch (e) {
        errBody = await res.text();
      }
      console.error("Gemini 글씨 읽기 오류:", { status: res.status, error: errBody });
      renderPracticePhotoRetry(imageDataUrl);
      return;
    }

    const readList = await res.json();
    if (!readList || readList.length === 0) {
      console.error("글씨 인식 결과 없음 (빈 배열)");
      renderPracticePhotoRetry(imageDataUrl);
      return;
    }

    await finishPhotoPracticeRound(readList);

  } catch (err) {
    console.error("사진 전송 통신 오류:", err);
    renderPracticePhotoRetry(imageDataUrl);
  }
}

// AI 바쁨 / 오류 시 재시도 화면 (찍은 사진 유지, 버튼 다시 활성화)
function renderPracticePhotoRetry(imageDataUrl) {
  sectionPhotoPlay.innerHTML = `
    <div style="text-align:center; padding:30px 12px;">
      <img 
        src="images/sejong-think.png" 
        alt="세종대왕 생각" 
        style="height: 190px; width: auto; object-fit: contain; margin-bottom: 14px;"
        onerror="this.style.display='none';"
      >
      <h2 style="font-family:'Jua',sans-serif; font-size:26px; color:var(--dancheong-red); margin-bottom:12px; line-height:1.4;">
        AI 선생님이 지금 바빠요.<br>1분 뒤에 [다시 보내기]를 눌러 주세요.
      </h2>
      <p style="font-size: 19px; color: var(--text-sub); margin-bottom: 26px;">
        찍어둔 사진은 안전하게 보관되어 있으니 다시 찍지 않아도 돼요.
      </p>

      <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
        <button id="btn-practice-photo-resend" class="btn-primary-large" style="background-color:var(--dancheong-blue); font-size:22px; padding:14px 32px;">
          <span>🔁 다시 보내기</span>
        </button>
        <button id="btn-practice-photo-retry-retake" class="btn-primary-card" style="font-size:20px; padding:14px 24px;">
          <span>📷 사진 다시 찍기</span>
        </button>
      </div>
    </div>
  `;

  const btnResend = document.getElementById("btn-practice-photo-resend");
  const btnRetryRetake = document.getElementById("btn-practice-photo-retry-retake");
  btnResend.addEventListener("click", () => {
    btnResend.disabled = true;
    btnRetryRetake.disabled = true;
    btnResend.innerHTML = `<span>⏳ 다시 보내는 중...</span>`;
    sendPracticePhotoToAi(imageDataUrl);
  });
  btnRetryRetake.addEventListener("click", openPracticePhotoCapture);
}

// 사진 모드 채점 및 practice_results 저장
async function finishPhotoPracticeRound(readList) {
  const itemsMap = new Map();
  readList.forEach(item => {
    itemsMap.set(item.no, (item.text || "").trim());
  });

  photoLineResults = problems.map((problem, idx) => {
    const no = idx + 1;
    const correct = problem.promptText.trim();
    const rawWritten = (itemsMap.get(no) || "").trim();
    const hasWritten = rawWritten.length > 0 && rawWritten !== "(글자를 찾지 못했어요)";
    const written = hasWritten ? rawWritten : "";

    let errorList = [];
    let isLineCorrect = false;

    if (hasWritten) {
      errorList = classifySentenceSafe(correct, written);
      if (typeof window.isCorrect === "function") {
        isLineCorrect = window.isCorrect(correct, written);
      } else {
        isLineCorrect = errorList.length > 0 ? false : (correct === written);
      }
    }

    return {
      no,
      problem,
      correct,
      written,
      isLineCorrect,
      errorList,
      aiMisread: false
    };
  });

  if (!photoResultsSaved) {
    const rows = photoLineResults.map(r => ({
      class_no: currentStudent.classNo,
      student_no: currentStudent.studentNo,
      item_id: r.problem.id,
      activity: "ai",
      answer_mode: "photo",
      error_type: r.problem.errorType,
      prompt_text: r.correct,
      written_text: r.written,
      is_correct: Boolean(r.isLineCorrect),
      attempt: 1
    }));

    try {
      const { error } = await supabaseClient
        .from("practice_results")
        .insert(rows);

      if (error) {
        console.warn("practice_results 저장 실패:", error);
      } else {
        photoResultsSaved = true;
      }
    } catch (err) {
      console.error("practice_results 통신 예외:", err);
    }
  }

  showPhotoResultSection();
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
  setPracticeView("result");

  sectionPlay.classList.add("hidden");
  sectionPhotoPlay.classList.add("hidden");
  sectionResult.classList.remove("hidden");

  if (resultPhotoLinesContainer) resultPhotoLinesContainer.classList.add("hidden");
  if (resultExcludedNote) resultExcludedNote.classList.add("hidden");

  // 맞힌 개수 표시
  const total = problems.length;
  if (resultTotalNumber) resultTotalNumber.textContent = total;
  resultScoreNumber.textContent = correctCount;

  // 다 끝나면 sejong-clap.png와 칭찬 한 줄 표시
  resultSejongImg.src = "images/sejong-clap.png";
  const ratio = total > 0 ? (correctCount / total) : 0;
  if (ratio >= 0.8) {
    resultSejongBubble.innerHTML = "참 잘했구나! 맞춤법 실력이 정말 훌륭하단다. 👏";
  } else {
    resultSejongBubble.innerHTML = "끝까지 다 풀었구나! 스스로 공부한 네가 참 대견해. 👏";
  }

  if (btnRetryFailedText) {
    btnRetryFailedText.textContent = "🔁 틀린 문제만 다시 연습하기";
  }

  // 두 번 다 틀린 문제 복습 목록
  if (failedProblems.length > 0) {
    resultFailedContainer.classList.remove("hidden");
    btnRetryFailed.classList.remove("hidden");

    resultFailedList.innerHTML = failedProblems.map((p) => `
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

// 사진 모드 전용 결과 화면 (지금의 한 판 끝 화면 + 줄마다 [🙋 AI가 잘못 읽었어요])
function showPhotoResultSection() {
  Speak.stop();
  setPracticeView("result");

  sectionPlay.classList.add("hidden");
  sectionPhotoPlay.classList.add("hidden");
  sectionResult.classList.remove("hidden");
  resultFailedContainer.classList.add("hidden");
  resultPhotoLinesContainer.classList.remove("hidden");

  const activeLines = photoLineResults.filter(l => !l.aiMisread);
  const totalScored = activeLines.length;
  const correctScored = activeLines.filter(l => l.isLineCorrect).length;
  const excludedCount = photoLineResults.length - totalScored;

  if (resultTotalNumber) resultTotalNumber.textContent = totalScored;
  resultScoreNumber.textContent = correctScored;

  if (resultExcludedNote) {
    if (excludedCount > 0) {
      resultExcludedNote.textContent = `(AI가 잘못 읽은 ${excludedCount}문제는 점수에서 뺐어요)`;
      resultExcludedNote.classList.remove("hidden");
    } else {
      resultExcludedNote.classList.add("hidden");
    }
  }

  // 다 끝나면 sejong-clap.png와 칭찬 한 줄 표시
  resultSejongImg.src = "images/sejong-clap.png";
  const ratio = totalScored > 0 ? (correctScored / totalScored) : 0;
  if (ratio >= 0.8) {
    resultSejongBubble.innerHTML = "참 잘했구나! 맞춤법 실력이 정말 훌륭하단다. 👏";
  } else {
    resultSejongBubble.innerHTML = "끝까지 다 풀었구나! 스스로 공부한 네가 참 대견해. 👏";
  }

  // 줄마다 1~5번 결과 & [🙋 AI가 잘못 읽었어요]
  resultPhotoLinesList.innerHTML = photoLineResults.map(r => {
    let cardClass = "practice-result-line";
    if (r.aiMisread) {
      cardClass += " excluded";
    } else if (r.isLineCorrect) {
      cardClass += " correct";
    } else {
      cardClass += " wrong";
    }

    let statusHtml = "";
    if (r.aiMisread) {
      statusHtml = `<span class="practice-status-excluded">🙋 점수에서 뺐어요</span>`;
    } else if (r.isLineCorrect) {
      statusHtml = `<span class="practice-status-ok">⭕ 맞음</span>`;
    } else {
      statusHtml = `<span class="practice-status-no">❌ 틀림</span>`;
    }

    let bodyHtml = "";
    if (r.aiMisread) {
      bodyHtml = `
        <div class="practice-line-row">
          <span class="practice-line-label">바른 표기</span>
          <span class="practice-line-sentence" style="color:var(--text-sub);">${escapeHtml(r.correct)}</span>
        </div>
        <div class="practice-line-row" style="margin-top:4px;">
          <span class="practice-line-label">AI가 읽은 글자</span>
          <span class="practice-line-sentence" style="color:var(--text-sub);">${escapeHtml(r.written || "(글자를 찾지 못했어요)")}</span>
        </div>
      `;
    } else if (r.isLineCorrect) {
      bodyHtml = `
        <div class="practice-line-row">
          <span class="practice-line-label answer">바른 표기</span>
          <span class="practice-line-sentence" style="color:#166534;">${escapeHtml(r.correct)}</span>
        </div>
      `;
    } else {
      const errorTags = (r.errorList && r.errorList.length > 0)
        ? r.errorList.map(err => `<span class="error-type-tag">${escapeHtml(err.error_type || r.problem.errorType)}</span>`).join(" ")
        : `<span class="error-type-tag">${escapeHtml(r.problem.errorType)}</span>`;

      const wordDiffsHtml = (r.errorList && r.errorList.length > 0)
        ? r.errorList.map(err => {
            const ww = err.written_word ? escapeHtml(err.written_word) : "(빠짐)";
            const cw = err.correct_word ? escapeHtml(err.correct_word) : "(없음)";
            return `<span class="word-diff-chip"><span class="word-diff-wrong">${ww}</span> <span class="word-diff-arrow">➔</span> <span class="word-diff-correct">${cw}</span></span>`;
          }).join(" ")
        : "";

      bodyHtml = `
        <div class="practice-line-row">
          <span class="practice-line-label answer">바른 표기</span>
          <span class="practice-line-sentence" style="color:#166534;">${escapeHtml(r.correct)}</span>
        </div>
        <div class="practice-line-row" style="margin-top:6px;">
          <span class="practice-line-label mine">AI가 읽은 글자</span>
          <span class="practice-line-sentence" style="color:#9A3412;">${escapeHtml(r.written || "(적지 않았어요)")}</span>
        </div>
        ${wordDiffsHtml ? `
          <div class="practice-line-diffs">
            <span style="font-size:16px; font-weight:700; color:var(--text-sub);">틀린 낱말 ➔ 정답:</span>
            ${wordDiffsHtml}
          </div>
        ` : ""}
        <div class="practice-line-tags">
          ${errorTags}
        </div>
      `;
    }

    return `
      <div class="${cardClass}">
        <div class="practice-line-head">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span class="practice-line-no">${r.no}번</span>
            <span class="practice-type-badge" style="font-size:15px; padding:2px 10px;">${escapeHtml(r.problem.errorType)}</span>
            ${statusHtml}
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <button class="btn-speak-one" style="width:38px; height:38px; font-size:17px; margin-left:0;" onclick="Speak.speak('${escapeForSpeech(r.correct)}', { rate: 0.8 });" title="다시 듣기">
              🔊
            </button>
            <button class="btn-ai-flag ${r.aiMisread ? "active" : ""}" onclick="togglePhotoAiMisread(${r.no})">
              ${r.aiMisread ? "↩️ 다시 점수에 넣기" : "🙋 AI가 잘못 읽었어요"}
            </button>
          </div>
        </div>
        ${bodyHtml}
      </div>
    `;
  }).join("");

  // 틀린 문제 목록 갱신 -> [틀린 문제만 타자로 다시] 버튼
  failedProblems = activeLines.filter(l => !l.isLineCorrect).map(l => l.problem);
  if (failedProblems.length > 0) {
    btnRetryFailed.classList.remove("hidden");
    if (btnRetryFailedText) {
      btnRetryFailedText.textContent = `🔁 틀린 문제만 타자로 다시 (${failedProblems.length}문제)`;
    }
  } else {
    btnRetryFailed.classList.add("hidden");
  }
}

function togglePhotoAiMisread(lineNo) {
  const line = photoLineResults.find(l => l.no === lineNo);
  if (!line) return;
  line.aiMisread = !line.aiMisread;
  showPhotoResultSection();
}
window.togglePhotoAiMisread = togglePhotoAiMisread;


// ==========================================
// 7. 이벤트 바인딩
// ==========================================
function setupEvents() {
  // 8개 유형 버튼 클릭 -> 답하는 방법 고르기 화면
  document.querySelectorAll(".practice-type-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.type;
      selectPracticeMode({ types: [type], label: type });
    });
  });

  // 상단 이동 바 (← 뒤로 / 🏠 처음으로)
  if (btnPracticeBack) {
    btnPracticeBack.addEventListener("click", handlePracticeBackClick);
  }
  if (btnPracticeHome) {
    btnPracticeHome.addEventListener("click", () => {
      Speak.stop();
      window.location.href = "student.html?view=menu";
    });
  }

  // 유형 다시 고르기
  if (btnBackToTypes) {
    btnBackToTypes.addEventListener("click", () => {
      Speak.stop();
      sectionAnswerMode.classList.add("hidden");
      sectionStart.classList.remove("hidden");
      setPracticeView("start");
    });
  }

  // [⌨️ 타자로 답하기]
  if (btnModeTyped) {
    btnModeTyped.addEventListener("click", () => {
      if (pendingMode) {
        startPractice(pendingMode, "typed");
      }
    });
  }

  // [📸 사진으로 답하기]
  if (btnModePhoto) {
    btnModePhoto.addEventListener("click", () => {
      if (!currentStudent || !currentStudent.pin) {
        alert("사진 읽기를 하려면 학생 암호 확인이 필요해요. 학생 화면에서 번호 바꾸기로 다시 들어가 주세요.");
        window.location.href = "student.html";
        return;
      }
      if (pendingMode) {
        startPractice(pendingMode, "photo");
      }
    });
  }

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
      startPractice(currentMode, currentAnswerMode);
    } else {
      window.location.reload();
    }
  });

  // 틀린 문제만 다시 연습 (사진 모드에서도 타자로 다시 풀기)
  btnRetryFailed.addEventListener("click", () => {
    if (failedProblems.length === 0) return;

    // 틀린 문제들로 새 판 준비 (항상 타자 모드로 진행)
    currentAnswerMode = "typed";
    problems = shuffleArray([...failedProblems]);
    currentQIndex = 0;
    correctCount = 0;
    failedProblems = [];

    sectionResult.classList.add("hidden");
    sectionPhotoPlay.classList.add("hidden");
    sectionPlay.classList.remove("hidden");
    setPracticeView("play");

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
