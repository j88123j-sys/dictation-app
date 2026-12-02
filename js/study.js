// 문장 공부하기 & 시험처럼 연습하기 화면 전용 스크립트 (study.js)

let allSentences = [];
let currentSemester = "1학기";
let entryMode = "";                 // "" | "practice" | "study" (URL ?mode=...)
let selectedUnit = null;            // { semester, unit_no, unit_title, sentences }
let frequentWrongWords = new Set(); // 우리 반이 자주 틀린 낱말 모음
let currentPlayingUnitNo = null;    // 현재 전체 듣기 중인 단원 번호
let currentPlayingTimeout = null;   // 전체 듣기 2초 딜레이 타이머
let currentStudyView = "unitList";  // "unitList" | "unitMode" | "singleUnitStudy" | "answerMode"

// DOM 요소
const btnStudyBack = document.getElementById("btn-study-back");
const tabSem1 = document.getElementById("study-tab-sem1");
const tabSem2 = document.getElementById("study-tab-sem2");
const semesterTabsWrap = document.getElementById("study-semester-tabs");
const yellowNotice = document.getElementById("study-yellow-notice");
const guideTextEl = document.getElementById("study-guide-text");
const speechHintEl = document.getElementById("study-speech-hint");
const unitContainer = document.getElementById("study-unit-container");

// ==========================================
// 1. 초기화 및 데이터 로드
// ==========================================
async function initStudy() {
  if (window.Speak && Speak.initNotice) {
    Speak.initNotice(".container");
  }
  const modeParam = new URLSearchParams(window.location.search).get("mode");
  if (modeParam === "practice" || modeParam === "study") {
    entryMode = modeParam;
  }
  setupTabs();
  if (btnStudyBack) {
    btnStudyBack.addEventListener("click", handleStudyBackClick);
  }
  await loadFrequentWrongWords();
  await loadSentences();
}

function setStudyView(view) {
  currentStudyView = view;
  if (btnStudyBack) {
    btnStudyBack.classList.toggle("hidden", view === "unitList");
  }
}

function handleStudyBackClick() {
  stopCurrentSpeech();
  if (currentStudyView === "answerMode") {
    if (entryMode === "practice") {
      renderUnitSelectList();
    } else {
      renderUnitModeChoice();
    }
  } else if (currentStudyView === "singleUnitStudy") {
    if (entryMode === "study") {
      renderUnitSelectList();
    } else {
      renderUnitModeChoice();
    }
  } else if (currentStudyView === "unitMode") {
    renderUnitSelectList();
  }
}

// 우리 반 오답 낱말 조회 (class_no 기준)
async function loadFrequentWrongWords() {
  const student = Session.getStudent();
  const classNo = student ? student.classNo : 1;

  try {
    const { data, error } = await supabaseClient
      .from("errors")
      .select("correct_word")
      .eq("class_no", classNo);

    if (error) {
      console.warn("오답 단어 조회 실패:", error);
      return;
    }

    if (data && data.length > 0) {
      const counts = {};
      data.forEach(item => {
        const w = (item.correct_word || "").trim();
        if (w.length >= 2) { // 2글자 이상 의미 있는 낱말
          counts[w] = (counts[w] || 0) + 1;
        }
      });

      // 1회 이상 틀린 낱말들을 형광펜 대상으로 등록
      Object.keys(counts).forEach(w => {
        frequentWrongWords.add(w);
      });
    }
  } catch (err) {
    console.error("통신 예외:", err);
  }
}

// 전체 문장 불러오기
async function loadSentences() {
  try {
    const { data, error } = await supabaseClient
      .from("sentences")
      .select("id, semester, unit_no, unit_title, sentence_no, answer_text")
      .order("id", { ascending: true });

    if (error) {
      console.error("문장 조회 실패:", error);
      unitContainer.innerHTML = `<p style="text-align:center; color:red; padding:30px;">문장을 불러오지 못했습니다.</p>`;
      return;
    }

    allSentences = data || [];
    renderUnitSelectList();
  } catch (err) {
    console.error("통신 예외:", err);
  }
}

// ==========================================
// 2. 탭 이벤트 및 1단계: 단원 목록 렌더링
// ==========================================
function setupTabs() {
  tabSem1.addEventListener("click", () => {
    stopCurrentSpeech();
    tabSem1.classList.add("active");
    tabSem2.classList.remove("active");
    currentSemester = "1학기";
    renderUnitSelectList();
  });

  tabSem2.addEventListener("click", () => {
    stopCurrentSpeech();
    tabSem2.classList.add("active");
    tabSem1.classList.remove("active");
    currentSemester = "2학기";
    renderUnitSelectList();
  });
}

// 1단계: 단원 고르기 화면
function renderUnitSelectList() {
  stopCurrentSpeech();
  setStudyView("unitList");
  selectedUnit = null;

  if (semesterTabsWrap) semesterTabsWrap.classList.remove("hidden");
  if (yellowNotice) yellowNotice.classList.add("hidden");
  if (speechHintEl) speechHintEl.classList.add("hidden");
  if (guideTextEl) guideTextEl.textContent = "연습할 단원을 골라 주세요";

  const semesterSentences = allSentences.filter(s => s.semester === currentSemester);

  // 단원 번호별로 문장 그룹화
  const unitsMap = new Map();
  semesterSentences.forEach(s => {
    if (!unitsMap.has(s.unit_no)) {
      unitsMap.set(s.unit_no, {
        semester: s.semester,
        unit_no: s.unit_no,
        unit_title: s.unit_title,
        sentences: []
      });
    }
    unitsMap.get(s.unit_no).sentences.push(s);
  });

  const sortedUnitNos = Array.from(unitsMap.keys()).sort((a, b) => a - b);

  unitContainer.innerHTML = `
    <div class="card">
      <h2 class="section-title" style="margin-bottom: 18px;">어떤 단원을 연습할까요?</h2>
      <div class="unit-list" id="study-unit-btn-list"></div>
    </div>
  `;

  const listEl = document.getElementById("study-unit-btn-list");
  sortedUnitNos.forEach(unitNo => {
    const unit = unitsMap.get(unitNo);
    unit.sentences.sort((a, b) => a.sentence_no - b.sentence_no);

    const isSpecial = unit.unit_title.includes("자주 틀리는 맞춤법") || unitNo === 7;
    const btn = document.createElement("button");
    btn.className = `unit-btn ${isSpecial ? "special-unit" : ""}`;
    btn.innerHTML = `
      <span>${unit.unit_no}. ${escapeHtml(unit.unit_title)}</span>
      <span style="opacity: 0.85;">▶</span>
    `;
    btn.addEventListener("click", () => {
      selectedUnit = unit;
      if (entryMode === "study") {
        renderSingleUnitStudyCard();
      } else if (entryMode === "practice") {
        const student = Session.getStudent();
        if (!student || !student.classNo || !student.studentNo) {
          alert("학생 번호로 먼저 들어가 주세요! 학생 화면으로 이동할게요.");
          window.location.href = "student.html";
          return;
        }
        renderAnswerModeChoice();
      } else {
        renderUnitModeChoice();
      }
    });
    listEl.appendChild(btn);
  });
}

// 2단계: 단원을 고른 뒤 두 버튼 ([문장 보며 공부하기] / [시험처럼 연습하기])
function renderUnitModeChoice() {
  if (!selectedUnit) {
    renderUnitSelectList();
    return;
  }
  stopCurrentSpeech();
  setStudyView("unitMode");

  if (semesterTabsWrap) semesterTabsWrap.classList.add("hidden");
  if (yellowNotice) yellowNotice.classList.add("hidden");
  if (speechHintEl) speechHintEl.classList.add("hidden");
  if (guideTextEl) guideTextEl.textContent = "어떻게 공부할지 골라 주세요";

  unitContainer.innerHTML = `
    <div class="card">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 18px;">
        <span class="step-badge" style="font-size: 20px; color: var(--dancheong-blue);">
          ${escapeHtml(selectedUnit.semester)} ${selectedUnit.unit_no}단원: ${escapeHtml(selectedUnit.unit_title)}
        </span>
        <button id="btn-back-to-unit-list" class="btn-link" style="font-size: 17px;">◀ 단원 다시 고르기</button>
      </div>

      <h2 class="section-title">어떻게 공부할까요?</h2>

      <div class="choice-card-list">
        <button id="btn-mode-view-study" class="choice-card choice-card-study">
          <div class="choice-card-title">📖 문장 보며 공부하기</div>
          <p class="choice-card-desc">교과서 문장을 눈으로 보고 소리로 들으며 차근차근 익혀요.</p>
        </button>

        <button id="btn-mode-exam-practice" class="choice-card choice-card-exam">
          <div class="choice-card-title">🎧 시험처럼 연습하기</div>
          <p class="choice-card-desc">문장을 보지 않고 소리만 들으며 1~10번을 연습하고 바로 채점해요.</p>
        </button>
      </div>
    </div>
  `;

  document.getElementById("btn-back-to-unit-list").addEventListener("click", renderUnitSelectList);
  document.getElementById("btn-mode-view-study").addEventListener("click", renderSingleUnitStudyCard);
  document.getElementById("btn-mode-exam-practice").addEventListener("click", () => {
    const student = Session.getStudent();
    if (!student || !student.classNo || !student.studentNo) {
      alert("학생 번호로 먼저 들어가 주세요! 학생 화면으로 이동할게요.");
      window.location.href = "student.html";
      return;
    }
    renderAnswerModeChoice();
  });
}

// 2-A. 기존 문장 보며 공부하기 화면 (선택한 단원 카드 그대로 표시)
function renderSingleUnitStudyCard() {
  if (!selectedUnit) {
    renderUnitSelectList();
    return;
  }
  stopCurrentSpeech();
  setStudyView("singleUnitStudy");

  if (semesterTabsWrap) semesterTabsWrap.classList.add("hidden");
  if (yellowNotice) yellowNotice.classList.remove("hidden");
  if (speechHintEl) speechHintEl.classList.remove("hidden");
  if (guideTextEl) guideTextEl.textContent = "소리를 들으며 바른 문장을 또박또박 눈으로 익혀 봐요";

  const unit = selectedUnit;
  const isSpecial = unit.unit_title.includes("자주 틀리는 맞춤법") || unit.unit_no === 7;

  const sentencesHtml = unit.sentences.map(s => {
    const highlightedText = highlightYellowWords(s.answer_text);
    return `
      <div class="study-sentence-item" id="sentence-item-${s.id}">
        <div class="study-sentence-left">
          <span class="study-s-no">${s.sentence_no}.</span>
          <span class="study-s-text">${highlightedText}</span>
        </div>
        <button 
          class="btn-speak-one" 
          title="이 문장 듣기"
          onclick="speakOneSentence(${s.id}, '${escapeForSpeech(s.answer_text)}')"
        >
          🔊
        </button>
      </div>
    `;
  }).join("");

  unitContainer.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">
      <button id="btn-back-to-mode-choice" class="btn-link" style="font-size: 18px;">◀ 공부 방법 다시 고르기</button>
      <button id="btn-go-practice-from-study" class="btn-link" style="font-size: 18px; color: var(--dancheong-red);">🎧 시험처럼 연습하기 ▶</button>
    </div>

    <div class="study-unit-card ${isSpecial ? "special-theme" : ""}" id="unit-card-${unit.unit_no}">
      <div class="study-card-topbar">
        <h3 class="study-card-title">
          <span>${unit.unit_no}. ${escapeHtml(unit.unit_title)}</span>
          ${isSpecial ? `<span style="font-size:16px; background:#FFEDD5; color:#C2410C; padding:3px 10px; border-radius:12px; margin-left:6px;">✨ 맞춤법 집중</span>` : ""}
        </h3>
        <button 
          class="btn-play-all" 
          id="btn-play-all-${unit.unit_no}"
          onclick="togglePlayAllUnit(${unit.unit_no})"
        >
          <span>🔊 이 단원 전체 듣기</span>
        </button>
      </div>

      <div class="study-sentence-list">
        ${sentencesHtml}
      </div>
    </div>
  `;

  document.getElementById("btn-back-to-mode-choice").addEventListener("click", renderUnitModeChoice);
  document.getElementById("btn-go-practice-from-study").addEventListener("click", () => {
    stopCurrentSpeech();
    const student = Session.getStudent();
    if (!student || !student.classNo || !student.studentNo) {
      alert("학생 번호로 먼저 들어가 주세요! 학생 화면으로 이동할게요.");
      window.location.href = "student.html";
      return;
    }
    renderAnswerModeChoice();
  });
}

// 3단계: 시험처럼 연습하기 - 답하는 방법 고르기 ([⌨️ 타자로] / [📸 사진으로])
function renderAnswerModeChoice() {
  if (!selectedUnit) {
    renderUnitSelectList();
    return;
  }
  stopCurrentSpeech();
  setStudyView("answerMode");

  if (semesterTabsWrap) semesterTabsWrap.classList.add("hidden");
  if (yellowNotice) yellowNotice.classList.add("hidden");
  if (speechHintEl) speechHintEl.classList.remove("hidden");
  if (guideTextEl) guideTextEl.textContent = "답하는 방법을 골라 주세요";

  unitContainer.innerHTML = `
    <div class="card">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 18px;">
        <span class="step-badge" style="font-size: 20px; color: var(--dancheong-blue);">
          ${escapeHtml(selectedUnit.semester)} ${selectedUnit.unit_no}단원: ${escapeHtml(selectedUnit.unit_title)}
        </span>
        <button id="btn-back-from-answer-mode" class="btn-link" style="font-size: 17px;">◀ 뒤로</button>
      </div>

      <div class="practice-notice-banner">
        💡 여기서 연습한 결과는 성적에 들어가지 않아요. 편한 방법으로 연습해 보세요!
      </div>

      <h2 class="section-title">어떻게 답할까요?</h2>

      <div class="choice-card-list">
        <button id="btn-answer-typed" class="choice-card choice-card-typed">
          <div class="choice-card-title">⌨️ 타자로</div>
          <p class="choice-card-desc">1~10번 문장을 들으며 화면 입력칸에 직접 적고 바로 채점해요.</p>
        </button>

        <button id="btn-answer-photo" class="choice-card choice-card-photo">
          <div class="choice-card-title">📸 사진으로</div>
          <p class="choice-card-desc">1~10번 문장을 듣고 공책에 쓴 뒤, 사진 한 장으로 AI가 바로 채점해요.</p>
        </button>
      </div>
    </div>
  `;

  document.getElementById("btn-back-from-answer-mode").addEventListener("click", renderUnitModeChoice);

  document.getElementById("btn-answer-typed").addEventListener("click", () => {
    if (!window.Exam) return;
    Exam.startPractice(selectedUnit, selectedUnit.sentences, "typed", {
      onChooseAnotherUnit: () => {
        renderUnitSelectList();
      }
    });
  });

  document.getElementById("btn-answer-photo").addEventListener("click", () => {
    const student = Session.getStudent();
    if (!student || !student.pin) {
      alert("사진 읽기를 하려면 학생 암호 확인이 필요해요. 학생 화면에서 번호 바꾸기로 다시 들어가 주세요.");
      window.location.href = "student.html";
      return;
    }
    if (!window.Exam) return;
    Exam.startPractice(selectedUnit, selectedUnit.sentences, "photo", {
      onChooseAnotherUnit: () => {
        renderUnitSelectList();
      }
    });
  });
}

// 자주 틀린 낱말에 노란 형광펜(<mark class="highlight-yellow">) 칠하기
function highlightYellowWords(text) {
  if (!text) return "";
  let escaped = escapeHtml(text);

  if (frequentWrongWords.size === 0) return escaped;

  // 긴 낱말부터 치환
  const words = Array.from(frequentWrongWords).sort((a, b) => b.length - a.length);

  words.forEach(w => {
    const escapedWord = escapeHtml(w);
    if (!escapedWord) return;
    const parts = escaped.split(escapedWord);
    escaped = parts.join(`<mark class="highlight-yellow">${escapedWord}</mark>`);
  });

  return escaped;
}


// ==========================================
// 3. 음성 합성 (Web Speech API)
// ==========================================

// 개별 문장 천천히 읽기 (rate: 0.8)
function speakOneSentence(sentenceId, text) {
  stopCurrentSpeech();

  // 말하는 동안 문장 강조
  clearSentenceHighlights();
  const el = document.getElementById(`sentence-item-${sentenceId}`);
  if (el) el.classList.add("active-speaking");

  speakText(text, () => {
    if (el) el.classList.remove("active-speaking");
  });
}

// 단원 전체 듣기 토글
function togglePlayAllUnit(unitNo) {
  if (currentPlayingUnitNo === unitNo) {
    stopCurrentSpeech();
    return;
  }

  stopCurrentSpeech();
  currentPlayingUnitNo = unitNo;

  const btn = document.getElementById(`btn-play-all-${unitNo}`);
  if (btn) {
    btn.classList.add("playing");
    btn.innerHTML = `<span>⏹️ 전체 듣기 멈추기</span>`;
  }

  // 해당 단원의 문장들 추출
  const unitSentences = allSentences.filter(
    s => s.semester === currentSemester && s.unit_no === unitNo
  ).sort((a, b) => a.sentence_no - b.sentence_no);

  playSequentially(unitSentences, 0, unitNo);
}

// 한 문장씩 읽고 2초 쉬고 다음 문장 읽기
function playSequentially(list, index, unitNo) {
  if (currentPlayingUnitNo !== unitNo || index >= list.length) {
    stopCurrentSpeech();
    return;
  }

  const sentence = list[index];
  clearSentenceHighlights();

  const el = document.getElementById(`sentence-item-${sentence.id}`);
  if (el) el.classList.add("active-speaking");

  speakText(sentence.answer_text, () => {
    if (currentPlayingUnitNo !== unitNo) return;

    // 문장이 끝나면 2초 쉬고 다음 문장 재생
    currentPlayingTimeout = setTimeout(() => {
      if (currentPlayingUnitNo === unitNo) {
        playSequentially(list, index + 1, unitNo);
      }
    }, 2000); // 2초 대기
  });
}

// 실제 Web Speech API 호출 (js/speak.js 모듈 사용)
function speakText(text, onEnd) {
  if (window.Speak) {
    Speak.speak(text, {
      rate: 0.8,
      onEnd: onEnd,
      onError: () => { if (onEnd) onEnd(); }
    });
  } else {
    if (onEnd) onEnd();
  }
}

// 음성 멈추기 및 초기화
function stopCurrentSpeech() {
  if (window.Speak) {
    Speak.stop();
  } else if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (currentPlayingTimeout) {
    clearTimeout(currentPlayingTimeout);
    currentPlayingTimeout = null;
  }

  if (currentPlayingUnitNo !== null) {
    const btn = document.getElementById(`btn-play-all-${currentPlayingUnitNo}`);
    if (btn) {
      btn.classList.remove("playing");
      btn.innerHTML = `<span>🔊 이 단원 전체 듣기</span>`;
    }
    currentPlayingUnitNo = null;
  }

  clearSentenceHighlights();
}

function clearSentenceHighlights() {
  document.querySelectorAll(".study-sentence-item.active-speaking").forEach(el => {
    el.classList.remove("active-speaking");
  });
}

// XSS 및 특수문자 치환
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

// 전역 노출 (onclick용)
window.speakOneSentence = speakOneSentence;
window.togglePlayAllUnit = togglePlayAllUnit;

// 화면 준비 시 실행
document.addEventListener("DOMContentLoaded", initStudy);
