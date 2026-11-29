// 문장 공부하기 화면 전용 스크립트 (study.js)

let allSentences = [];
let currentSemester = "1학기";
let frequentWrongWords = new Set(); // 우리 반이 자주 틀린 낱말 모음
let currentPlayingUnitNo = null;    // 현재 전체 듣기 중인 단원 번호
let currentPlayingTimeout = null;   // 전체 듣기 2초 딜레이 타이머

// DOM 요소
const tabSem1 = document.getElementById("study-tab-sem1");
const tabSem2 = document.getElementById("study-tab-sem2");
const unitContainer = document.getElementById("study-unit-container");

// ==========================================
// 1. 초기화 및 데이터 로드
// ==========================================
async function initStudy() {
  setupTabs();
  await loadFrequentWrongWords();
  await loadSentences();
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
    renderStudyCards();
  } catch (err) {
    console.error("통신 예외:", err);
  }
}

// ==========================================
// 2. 탭 이벤트 및 화면 렌더링
// ==========================================
function setupTabs() {
  tabSem1.addEventListener("click", () => {
    stopCurrentSpeech();
    tabSem1.classList.add("active");
    tabSem2.classList.remove("active");
    currentSemester = "1학기";
    renderStudyCards();
  });

  tabSem2.addEventListener("click", () => {
    stopCurrentSpeech();
    tabSem2.classList.add("active");
    tabSem1.classList.remove("active");
    currentSemester = "2학기";
    renderStudyCards();
  });
}

// 문장 카드 렌더링
function renderStudyCards() {
  unitContainer.innerHTML = "";

  const semesterSentences = allSentences.filter(s => s.semester === currentSemester);

  // 단원 번호별로 문장 그룹화
  const unitsMap = new Map();
  semesterSentences.forEach(s => {
    if (!unitsMap.has(s.unit_no)) {
      unitsMap.set(s.unit_no, {
        unit_no: s.unit_no,
        unit_title: s.unit_title,
        sentences: []
      });
    }
    unitsMap.get(s.unit_no).sentences.push(s);
  });

  const sortedUnitNos = Array.from(unitsMap.keys()).sort((a, b) => a - b);

  sortedUnitNos.forEach(unitNo => {
    const unit = unitsMap.get(unitNo);
    const isSpecial = unit.unit_title.includes("자주 틀리는 맞춤법") || unitNo === 7;

    const card = document.createElement("div");
    card.className = `study-unit-card ${isSpecial ? "special-theme" : ""}`;
    card.id = `unit-card-${unitNo}`;

    // 문장 목록 HTML 생성
    const sentencesHtml = unit.sentences.map(s => {
      // 노란 형광펜 적용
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

    card.innerHTML = `
      <div class="study-card-topbar">
        <h3 class="study-card-title">
          <span>${unit.unit_no}. ${escapeHtml(unit.unit_title)}</span>
          ${isSpecial ? `<span style="font-size:16px; background:#FFEDD5; color:#C2410C; padding:3px 10px; border-radius:12px; margin-left:6px;">✨ 맞춤법 집중</span>` : ""}
        </h3>
        <button 
          class="btn-play-all" 
          id="btn-play-all-${unitNo}"
          onclick="togglePlayAllUnit(${unitNo})"
        >
          <span>🔊 이 단원 전체 듣기</span>
        </button>
      </div>

      <div class="study-sentence-list">
        ${sentencesHtml}
      </div>
    `;

    unitContainer.appendChild(card);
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

// 실제 Web Speech API 호출
function speakText(text, onEnd) {
  if (!("speechSynthesis" in window)) {
    alert("이 브라우저는 음성 듣기를 지원하지 않습니다.");
    if (onEnd) onEnd();
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ko-KR";
  utterance.rate = 0.8; // 천천히 또박또박

  utterance.onend = () => {
    if (onEnd) onEnd();
  };

  utterance.onerror = (e) => {
    console.warn("음성 재생 중 오류:", e);
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
}

// 음성 멈추기 및 초기화
function stopCurrentSpeech() {
  if ("speechSynthesis" in window) {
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
