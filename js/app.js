// 받아쓰기 오답 기록 웹앱 메인 스크립트

// 1. 상태 변수
let currentUser = null;          // 현재 로그인한 학생 { classNo, studentNo }
let selectedClassNo = null;      // 로그인 중 선택한 반
let selectedStudentNo = null;    // 로그인 중 선택한 번호
let currentPin = "";             // 입력 중인 암호 4자리

let allSentences = [];           // Supabase에서 불러온 전체 140개 문장
let currentSemester = "1학기";    // 현재 선택된 학기 ("1학기" 또는 "2학기")
let selectedUnit = null;         // 선택된 단원 { semester, unit_no, unit_title }
let currentUnitSentences = [];   // 현재 단원의 10개 문장 목록
let selectedSentenceNos = new Set(); // 학생이 고른 틀린 문장 번호들 (예: {1, 3, 5})

// DOM 요소 모음
const studentHeaderBar = document.getElementById("student-header-bar");
const headerClassNo = document.getElementById("header-class-no");
const headerStudentNo = document.getElementById("header-student-no");
const logoutBtn = document.getElementById("logout-btn");

// 로그인 관련 섹션
const savedUserSection = document.getElementById("saved-user-section");
const savedClassText = document.getElementById("saved-class-text");
const savedNoText = document.getElementById("saved-no-text");
const continueBtn = document.getElementById("continue-btn");
const switchUserBtn = document.getElementById("switch-user-btn");

const classSelectSection = document.getElementById("class-select-section");
const classButtons = document.querySelectorAll(".class-btn");

const numberSelectSection = document.getElementById("number-select-section");
const currentSelectedClass = document.getElementById("current-selected-class");
const backToClassBtn = document.getElementById("back-to-class-btn");
const studentGrid = document.getElementById("student-grid");

const keypadModal = document.getElementById("keypad-modal");
const modalClassNo = document.getElementById("modal-class-no");
const modalStudentNo = document.getElementById("modal-student-no");
const errorMsg = document.getElementById("error-msg");
const keyClear = document.getElementById("key-clear");
const keySubmit = document.getElementById("key-submit");
const keypadCancel = document.getElementById("keypad-cancel");

// 단원 및 문장 입력 섹션
const unitSelectSection = document.getElementById("unit-select-section");
const tabSem1 = document.getElementById("tab-sem-1");
const tabSem2 = document.getElementById("tab-sem-2");
const unitList = document.getElementById("unit-list");

const wrongNumSection = document.getElementById("wrong-num-section");
const selectedUnitBadge = document.getElementById("selected-unit-badge");
const backToUnitsBtn = document.getElementById("back-to-units-btn");
const wrongNumGrid = document.getElementById("wrong-num-grid");
const btnGoInput = document.getElementById("btn-go-input");
const btnAllCorrect = document.getElementById("btn-all-correct");

const allCorrectSection = document.getElementById("all-correct-section");
const btnCongratsHome = document.getElementById("btn-congrats-home");

const sentenceInputSection = document.getElementById("sentence-input-section");
const inputUnitBadge = document.getElementById("input-unit-badge");
const backToNumBtn = document.getElementById("back-to-num-btn");
const writingCardList = document.getElementById("writing-card-list");
const btnSubmitSentences = document.getElementById("btn-submit-sentences");

const resultSection = document.getElementById("result-section");
const resultCardList = document.getElementById("result-card-list");
const btnResultHome = document.getElementById("btn-result-home");


// ==========================================
// 2. 초기화 및 화면 전환
// ==========================================
function init() {
  renderStudentButtons();
  setupEventListeners();
  checkLoginStatus();
}

// 화면 전환 도우미 (지정한 섹션만 보이고 나머지는 숨김)
function showView(viewId) {
  const views = [
    savedUserSection,
    classSelectSection,
    numberSelectSection,
    unitSelectSection,
    wrongNumSection,
    allCorrectSection,
    sentenceInputSection,
    resultSection
  ];

  views.forEach(v => {
    if (v) v.classList.add("hidden");
  });

  const activeView = document.getElementById(viewId);
  if (activeView) activeView.classList.remove("hidden");

  // 학생 정보 상단 바 표시 여부
  if (currentUser) {
    headerClassNo.textContent = currentUser.classNo;
    headerStudentNo.textContent = currentUser.studentNo;
    studentHeaderBar.classList.remove("hidden");
  } else {
    studentHeaderBar.classList.add("hidden");
  }

  // 화면 전환 시 맨 위로 스크롤
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// 1~30번 학생 번호 버튼 생성
function renderStudentButtons() {
  studentGrid.innerHTML = "";
  for (let i = 1; i <= 30; i++) {
    const btn = document.createElement("button");
    btn.className = "student-btn";
    btn.textContent = i;
    btn.dataset.no = i;
    btn.addEventListener("click", () => openKeypad(selectedClassNo, i));
    studentGrid.appendChild(btn);
  }
}

// 저장된 학생 정보 확인
function checkLoginStatus() {
  const saved = Session.getStudent();
  if (saved) {
    savedClassText.textContent = saved.classNo;
    savedNoText.textContent = saved.studentNo;
    showView("saved-user-section");
  } else {
    showView("class-select-section");
  }
}


// ==========================================
// 3. 학생 인증 및 키패드
// ==========================================
function openKeypad(classNo, studentNo) {
  selectedClassNo = classNo;
  selectedStudentNo = studentNo;
  modalClassNo.textContent = classNo;
  modalStudentNo.textContent = studentNo;
  currentPin = "";
  updatePinDisplay();
  clearError();
  keypadModal.classList.remove("hidden");
}

function closeKeypad() {
  keypadModal.classList.add("hidden");
  currentPin = "";
  clearError();
}

function updatePinDisplay() {
  for (let i = 0; i < 4; i++) {
    const dot = document.getElementById(`dot-${i}`);
    if (i < currentPin.length) {
      dot.classList.add("filled");
    } else {
      dot.classList.remove("filled");
    }
  }
}

function showError(msg) {
  errorMsg.textContent = msg;
}

function clearError() {
  errorMsg.textContent = "";
}

// 암호 확인 제출
async function submitPin() {
  if (currentPin.length < 4) {
    showError("4자리 암호를 모두 입력해 주세요.");
    return;
  }

  keySubmit.disabled = true;
  keySubmit.textContent = "확인 중...";

  try {
    const { data, error } = await Session.checkStudent(selectedClassNo, selectedStudentNo, currentPin);

    if (error) {
      console.error("Supabase RPC 오류:", error);
      showError("확인 중 오류가 발생했습니다.");
      currentPin = "";
      updatePinDisplay();
      return;
    }

    if (data === true) {
      // 기기에 반과 번호 저장
      Session.saveStudent(selectedClassNo, selectedStudentNo);
      currentUser = { classNo: selectedClassNo, studentNo: selectedStudentNo };
      closeKeypad();
      // 단원 선택 화면으로 이동
      await startUnitSelection();
    } else {
      showError("암호가 맞지 않아요. 다시 눌러 볼까요?");
      currentPin = "";
      updatePinDisplay();
    }
  } catch (err) {
    console.error("네트워크 오류:", err);
    showError("서버와 통신할 수 없습니다.");
  } finally {
    keySubmit.disabled = false;
    keySubmit.textContent = "확인";
  }
}


// ==========================================
// 4. 단원 선택 화면 ("오늘 본 받아쓰기를 골라요")
// ==========================================
async function startUnitSelection() {
  showView("unit-select-section");

  // 문장 목록이 아직 없으면 불러오기
  if (allSentences.length === 0) {
    unitList.innerHTML = `<p style="text-align:center; padding:20px; color:#64748b;">교과서 문장을 불러오는 중입니다...</p>`;
    try {
      const { data, error } = await supabaseClient
        .from("sentences")
        .select("id, semester, unit_no, unit_title, sentence_no, answer_text")
        .order("id", { ascending: true });

      if (error) {
        console.error("sentences 로드 오류:", error);
        unitList.innerHTML = `<p style="color:red; text-align:center;">문장 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>`;
        return;
      }
      allSentences = data || [];
    } catch (err) {
      console.error("통신 오류:", err);
      return;
    }
  }

  renderUnitButtons();
}

// 선택된 학기에 맞는 단원 버튼 목록 그리기
function renderUnitButtons() {
  unitList.innerHTML = "";

  // 현재 학기의 문장들만 필터링
  const semesterSentences = allSentences.filter(s => s.semester === currentSemester);

  // 단원 번호와 단원 제목의 중복 제거 (Map 활용)
  const unitMap = new Map();
  semesterSentences.forEach(s => {
    if (!unitMap.has(s.unit_no)) {
      unitMap.set(s.unit_no, s.unit_title);
    }
  });

  // 단원 번호 순서대로 버튼 생성
  const sortedUnitNos = Array.from(unitMap.keys()).sort((a, b) => a - b);

  sortedUnitNos.forEach(unitNo => {
    const unitTitle = unitMap.get(unitNo);
    const btn = document.createElement("button");
    btn.className = "unit-btn";
    btn.innerHTML = `
      <span>${unitNo}. ${escapeHtml(unitTitle)}</span>
      <span class="unit-arrow">▶</span>
    `;
    btn.addEventListener("click", () => {
      onSelectUnit({
        semester: currentSemester,
        unit_no: unitNo,
        unit_title: unitTitle
      });
    });
    unitList.appendChild(btn);
  });
}


// ==========================================
// 5. 틀린 문장 번호 선택 화면 ("틀린 문장 번호를 모두 눌러요")
// ==========================================
function onSelectUnit(unit) {
  selectedUnit = unit;
  selectedSentenceNos.clear(); // 이전에 고른 번호 비우기

  // 선택된 단원에 속한 10개 문장 추출
  currentUnitSentences = allSentences.filter(
    s => s.semester === unit.semester && s.unit_no === unit.unit_no
  ).sort((a, b) => a.sentence_no - b.sentence_no);

  // 배지 텍스트 갱신
  selectedUnitBadge.textContent = `${unit.semester} ${unit.unit_no}. ${unit.unit_title}`;

  // 1~10번 번호판 그리기
  renderWrongNumberButtons();
  updateGoInputButton();

  showView("wrong-num-section");
}

function renderWrongNumberButtons() {
  wrongNumGrid.innerHTML = "";
  for (let i = 1; i <= 10; i++) {
    const btn = document.createElement("button");
    btn.className = "wrong-num-btn";
    btn.textContent = `${i}번`;
    btn.dataset.num = i;

    btn.addEventListener("click", () => {
      if (selectedSentenceNos.has(i)) {
        selectedSentenceNos.delete(i);
        btn.classList.remove("selected");
      } else {
        selectedSentenceNos.add(i);
        btn.classList.add("selected");
      }
      updateGoInputButton();
    });

    wrongNumGrid.appendChild(btn);
  }
}

// "틀린 문장 적으러 가기" 버튼 상태 갱신
function updateGoInputButton() {
  const count = selectedSentenceNos.size;
  btnGoInput.textContent = `틀린 문장 적으러 가기 (${count}개 선택)`;
  btnGoInput.disabled = (count === 0);
}


// ==========================================
// 6. 공책에 쓴 그대로 적어요 (입력 화면)
// ==========================================
function showSentenceInputView() {
  inputUnitBadge.textContent = `${selectedUnit.semester} ${selectedUnit.unit_no}단원`;
  writingCardList.innerHTML = "";

  // 고른 번호를 1번부터 차례대로 정렬
  const sortedNos = Array.from(selectedSentenceNos).sort((a, b) => a - b);

  sortedNos.forEach(num => {
    const card = document.createElement("div");
    card.className = "writing-card";
    card.id = `writing-card-${num}`;

    // 바른 문장은 절대 보여주지 않고 번호만 보여줍니다.
    card.innerHTML = `
      <div class="writing-card-title">
        <span class="badge-num">${num}번</span>
        <span>문장</span>
      </div>
      <textarea 
        class="writing-input" 
        id="input-text-${num}" 
        rows="2" 
        placeholder="공책에 적었던 문장을 그대로 입력해 주세요"
      ></textarea>
      <div class="writing-error-text" id="input-error-${num}"></div>
    `;

    writingCardList.appendChild(card);
  });

  showView("sentence-input-section");
}

// ==========================================
// 4단계: 틀린 유형별 도움말 및 하이라이트
// ==========================================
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

// 문장 안에서 틀린 낱말 또는 바른 낱말을 찾아 하이라이트 태그로 감싸주는 함수
function highlightWords(fullText, words, highlightClass) {
  if (!fullText) return "";
  let escaped = escapeHtml(fullText);
  if (!words || words.length === 0) return escaped;

  // 긴 낱말부터 먼저 치환 (단어가 서로 포함 관계일 때 겹침 방지)
  const uniqueWords = Array.from(new Set(words.filter(w => w && String(w).trim().length > 0)))
    .sort((a, b) => b.length - a.length);

  uniqueWords.forEach(word => {
    const escapedWord = escapeHtml(word);
    if (!escapedWord) return;
    const parts = escaped.split(escapedWord);
    escaped = parts.join(`<mark class="${highlightClass}">${escapedWord}</mark>`);
  });

  return escaped;
}

// 제출하기 및 검증 / 저장
async function submitSentences() {
  const sortedNos = Array.from(selectedSentenceNos).sort((a, b) => a - b);
  const inputsToSave = [];
  let hasEmpty = false;
  let hasIdenticalToAnswer = false;
  let firstErrorElement = null;

  // 1) 모든 입력칸 검사
  sortedNos.forEach(num => {
    const card = document.getElementById(`writing-card-${num}`);
    const inputEl = document.getElementById(`input-text-${num}`);
    const errorEl = document.getElementById(`input-error-${num}`);

    card.classList.remove("error-highlight");
    errorEl.textContent = "";

    const userText = inputEl.value.trim();

    // 문장 정보 찾기
    const sentenceObj = currentUnitSentences.find(s => s.sentence_no === num);
    const correctText = sentenceObj ? sentenceObj.answer_text.trim() : "";

    // 빈칸 검사
    if (!userText) {
      card.classList.add("error-highlight");
      errorEl.textContent = "문장을 입력해 주세요!";
      hasEmpty = true;
      if (!firstErrorElement) firstErrorElement = inputEl;
      return;
    }

    // 바른 문장과 완전히 같은지 검사
    if (userText === correctText) {
      card.classList.add("error-highlight");
      errorEl.textContent = "바른 문장과 똑같아요. 공책에 쓴 그대로 적었는지 다시 확인해 볼까요?";
      hasIdenticalToAnswer = true;
      if (!firstErrorElement) firstErrorElement = inputEl;
      return;
    }

    inputsToSave.push({
      sentence_id: sentenceObj.id,
      sentence_no: num,
      written_text: userText,
      answer_text: correctText
    });
  });

  // 오류가 하나라도 있으면 저장 중단
  if (hasEmpty || hasIdenticalToAnswer) {
    if (firstErrorElement) {
      firstErrorElement.focus();
      firstErrorElement.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return;
  }

  // 2) Supabase submissions 테이블에 저장하고 저장된 행의 id들을 받음
  btnSubmitSentences.disabled = true;
  btnSubmitSentences.textContent = "저장하는 중...";

  try {
    const rows = inputsToSave.map(item => ({
      class_no: currentUser.classNo,
      student_no: currentUser.studentNo,
      sentence_id: item.sentence_id,
      written_text: item.written_text
    }));

    const { data: insertedRows, error: subError } = await supabaseClient
      .from("submissions")
      .insert(rows)
      .select("id, sentence_id, written_text");

    if (subError || !insertedRows) {
      console.error("submissions 저장 오류:", subError);
      alert("저장하는 중 문제가 발생했습니다.\nSupabase 테이블 권한을 확인해 주세요.");
      return;
    }

    // 3) classifySentence 호출 및 errors 테이블에 저장할 행 생성
    const errorsToInsert = [];
    const resultList = [];

    insertedRows.forEach(sub => {
      const item = inputsToSave.find(i => i.sentence_id === sub.sentence_id);
      const answerText = item ? item.answer_text : "";
      const writtenText = sub.written_text;

      // js/classify.js의 classifySentence 함수로 자동 분류
      const errorList = (typeof window.classifySentence === "function")
        ? window.classifySentence(answerText, writtenText)
        : [];

      errorList.forEach(err => {
        errorsToInsert.push({
          submission_id: sub.id,
          class_no: currentUser.classNo,
          student_no: currentUser.studentNo,
          correct_word: err.correct_word,
          written_word: err.written_word,
          error_type: err.error_type,
          auto_classified: true,
          teacher_checked: false
        });
      });

      resultList.push({
        sentence_no: item ? item.sentence_no : "",
        written_text: writtenText,
        answer_text: answerText,
        errors: errorList
      });
    });

    // errors 테이블에 한 줄씩 저장
    if (errorsToInsert.length > 0) {
      const { error: errError } = await supabaseClient
        .from("errors")
        .insert(errorsToInsert);

      if (errError) {
        console.error("errors 저장 오류:", errError);
      }
    }

    // 4) 저장이 끝나면 결과 비교 및 유형 화면 보여주기
    showResultView(resultList);

  } catch (err) {
    console.error("통신 예외:", err);
    alert("서버와 통신할 수 없습니다.");
  } finally {
    btnSubmitSentences.disabled = false;
    btnSubmitSentences.textContent = "📝 제출하기";
  }
}


// ==========================================
// 7. 저장 완료 후 결과 비교 및 유형 안내 화면
// ==========================================
function showResultView(resultList) {
  resultCardList.innerHTML = "";

  resultList.forEach(item => {
    const card = document.createElement("div");
    card.className = "result-card";

    // 틀린 낱말과 바른 낱말 목록 추출
    const wrongWords = item.errors ? item.errors.map(e => e.written_word) : [];
    const correctWords = item.errors ? item.errors.map(e => e.correct_word) : [];

    // 문장 안에서 틀린 낱말과 바른 낱말 하이라이트
    const highlightedWritten = highlightWords(item.written_text, wrongWords, "highlight-wrong");
    const highlightedAnswer = highlightWords(item.answer_text, correctWords, "highlight-correct");

    // 오류 분석 및 도움말 영역
    let errorsHtml = "";
    if (item.errors && item.errors.length > 0) {
      errorsHtml = `
        <div class="error-analysis-box">
          <div class="analysis-title">🔍 맞춤법 도움말 (${item.errors.length}곳)</div>
          ${item.errors.map(err => {
            const cleanType = err.error_type || "기타";
            const typeClass = "type-" + cleanType.replace(/\s+/g, "-");
            const helpText = ERROR_HELP_TEXT[cleanType] || "선생님과 함께 확인해요.";
            return `
              <div class="error-item-card">
                <div class="error-item-header">
                  <div class="word-comparison">
                    <span class="word-wrong-text">${escapeHtml(err.written_word)}</span>
                    <span class="word-arrow">➔</span>
                    <span class="word-correct-text">${escapeHtml(err.correct_word)}</span>
                  </div>
                  <span class="error-type-tag ${typeClass}">[${escapeHtml(cleanType)}]</span>
                </div>
                <div class="error-help-text">
                  <span class="help-icon">💡</span>
                  <span>${escapeHtml(helpText)}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    card.innerHTML = `
      <div class="result-card-header">${item.sentence_no}번 문장</div>
      
      <div class="result-row">
        <span class="result-label mine">✏️ 내가 쓴 문장</span>
        <div class="result-text-box mine">${highlightedWritten}</div>
      </div>

      <div class="result-row">
        <span class="result-label correct">💡 바른 문장</span>
        <div class="result-text-box correct">${highlightedAnswer}</div>
      </div>

      ${errorsHtml}
    `;

    resultCardList.appendChild(card);
  });

  showView("result-section");
}


// ==========================================
// 8. 모든 이벤트 리스너 설정
// ==========================================
function setupEventListeners() {
  // 반 선택 버튼들
  classButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      selectedClassNo = parseInt(btn.dataset.class, 10);
      currentSelectedClass.textContent = selectedClassNo;
      showView("number-select-section");
    });
  });

  // 반 다시 고르기
  backToClassBtn.addEventListener("click", () => {
    showView("class-select-section");
  });

  // 키패드 숫자 버튼
  document.querySelectorAll(".key-btn[data-key]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (currentPin.length < 4) {
        currentPin += btn.dataset.key;
        clearError();
        updatePinDisplay();
      }
    });
  });

  // 키패드 지우기
  keyClear.addEventListener("click", () => {
    if (currentPin.length > 0) {
      currentPin = currentPin.slice(0, -1);
      clearError();
      updatePinDisplay();
    }
  });

  // 키패드 확인 및 취소
  keySubmit.addEventListener("click", submitPin);
  keypadCancel.addEventListener("click", closeKeypad);

  // 컴퓨터 키보드 지원
  window.addEventListener("keydown", (e) => {
    if (keypadModal.classList.contains("hidden")) return;
    if (e.key >= "0" && e.key <= "9") {
      if (currentPin.length < 4) {
        currentPin += e.key;
        clearError();
        updatePinDisplay();
      }
    } else if (e.key === "Backspace") {
      if (currentPin.length > 0) {
        currentPin = currentPin.slice(0, -1);
        clearError();
        updatePinDisplay();
      }
    } else if (e.key === "Enter") {
      submitPin();
    } else if (e.key === "Escape") {
      closeKeypad();
    }
  });

  // 저장된 사용자 계속하기
  continueBtn.addEventListener("click", async () => {
    const saved = Session.getStudent();
    if (saved) {
      currentUser = saved;
      await startUnitSelection();
    }
  });

  // 다른 번호로 들어가기
  switchUserBtn.addEventListener("click", () => {
    showView("class-select-section");
  });

  // 상단 바 로그아웃(다른 번호로)
  logoutBtn.addEventListener("click", () => {
    Session.clearStudent();
    currentUser = null;
    showView("class-select-section");
  });

  // 학기 탭 전환
  tabSem1.addEventListener("click", () => {
    tabSem1.classList.add("active");
    tabSem2.classList.remove("active");
    currentSemester = "1학기";
    renderUnitButtons();
  });

  tabSem2.addEventListener("click", () => {
    tabSem2.classList.add("active");
    tabSem1.classList.remove("active");
    currentSemester = "2학기";
    renderUnitButtons();
  });

  // 단원 다시 고르기
  backToUnitsBtn.addEventListener("click", () => {
    showView("unit-select-section");
  });

  // 번호 다시 고르기
  backToNumBtn.addEventListener("click", () => {
    showView("wrong-num-section");
  });

  // 다 맞았어요! 버튼
  btnAllCorrect.addEventListener("click", () => {
    showView("all-correct-section");
  });

  // 다 맞았어요 칭찬 화면에서 다른 단원 고르기
  btnCongratsHome.addEventListener("click", () => {
    showView("unit-select-section");
  });

  // 틀린 문장 적으러 가기 버튼
  btnGoInput.addEventListener("click", () => {
    if (selectedSentenceNos.size > 0) {
      showSentenceInputView();
    }
  });

  // 문장 제출 버튼
  btnSubmitSentences.addEventListener("click", submitSentences);

  // 결과 화면에서 다른 단원 입력하기 버튼
  btnResultHome.addEventListener("click", () => {
    showView("unit-select-section");
  });
}

// XSS 방지용 문자열 치환
function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// 브라우저 로드 시 초기화
document.addEventListener("DOMContentLoaded", init);
