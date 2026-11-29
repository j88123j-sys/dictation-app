// 학생 화면 전용 스크립트 (student.js)

// 1. 상태 변수
let currentUser = null;          // 현재 로그인한 학생 { classNo, studentNo }
let selectedClassNo = null;      // 선택 중인 반
let selectedStudentNo = null;    // 선택 중인 번호
let currentPin = "";             // 입력 중인 4자리 암호

let allSentences = [];           // 전체 교과서 문장 (140개)
let currentSemester = "1학기";    // 선택된 학기
let selectedUnit = null;         // 선택된 단원
let currentUnitSentences = [];   // 현재 단원의 10개 문장
let selectedSentenceNos = new Set(); // 고른 틀린 문장 번호들

// 맞춤법 도움말 문구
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

// DOM 요소 모음
const studentNavBar = document.getElementById("student-nav-bar");
const navClassNo = document.getElementById("nav-class-no");
const navStudentNo = document.getElementById("nav-student-no");
const btnToMenu = document.getElementById("btn-to-menu");
const btnLogout = document.getElementById("btn-logout");

const sejongImg = document.getElementById("sejong-img");
const sejongBubbleText = document.getElementById("sejong-bubble-text");
const guideBanner = document.getElementById("guide-banner");
const guideText = document.getElementById("guide-text");

// 로그인 관련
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

// 학생 메뉴
const studentMenuSection = document.getElementById("student-menu-section");
const btnMenuWrite = document.getElementById("btn-menu-write");
const btnMenuExam = document.getElementById("btn-menu-exam");
const btnMenuPractice = document.getElementById("btn-menu-practice");

// 단원 선택
const unitSelectSection = document.getElementById("unit-select-section");
const backToMenuFromUnits = document.getElementById("back-to-menu-from-units");
const tabSem1 = document.getElementById("tab-sem-1");
const tabSem2 = document.getElementById("tab-sem-2");
const unitList = document.getElementById("unit-list");

// 틀린 번호 선택
const wrongNumSection = document.getElementById("wrong-num-section");
const selectedUnitBadge = document.getElementById("selected-unit-badge");
const backToUnitsBtn = document.getElementById("back-to-units-btn");
const wrongNumGrid = document.getElementById("wrong-num-grid");
const btnGoInput = document.getElementById("btn-go-input");
const btnAllCorrect = document.getElementById("btn-all-correct");

// 칭찬 화면
const allCorrectSection = document.getElementById("all-correct-section");
const btnCongratsMenu = document.getElementById("btn-congrats-menu");

// 문장 입력 화면
const sentenceInputSection = document.getElementById("sentence-input-section");
const inputUnitBadge = document.getElementById("input-unit-badge");
const backToNumBtn = document.getElementById("back-to-num-btn");
const writingCardList = document.getElementById("writing-card-list");
const btnSubmitSentences = document.getElementById("btn-submit-sentences");

// 결과 화면
const resultSection = document.getElementById("result-section");
const resultCardList = document.getElementById("result-card-list");
const btnResultMenu = document.getElementById("btn-result-menu");


// ==========================================
// 2. 초기화 및 세종대왕/가이드 설정
// ==========================================
function initStudent() {
  renderStudentButtons();
  setupEventListeners();
  checkLoginStatus();
}

// 세종대왕 말풍선 & 가이드 배너 변경 도우미
function setSejong(imageName, bubbleText, guideGuide) {
  if (sejongImg) {
    sejongImg.style.display = "block";
    sejongImg.src = `images/${imageName}`;
  }
  if (sejongBubbleText) {
    sejongBubbleText.innerHTML = bubbleText.replace(/\n/g, "<br>");
  }
  if (guideText && guideGuide) {
    guideText.textContent = guideGuide;
  }
}

// 화면 전환 함수
function showView(viewId) {
  const views = [
    savedUserSection,
    classSelectSection,
    numberSelectSection,
    studentMenuSection,
    unitSelectSection,
    wrongNumSection,
    allCorrectSection,
    sentenceInputSection,
    resultSection
  ];

  views.forEach(v => {
    if (v) v.classList.add("hidden");
  });

  const target = document.getElementById(viewId);
  if (target) target.classList.remove("hidden");

  // 결과 화면과 칭찬 화면은 카드 안에 전신 세종대왕이 크게 나오므로 상단 박스를 깔끔하게 숨김
  const sejongBox = document.getElementById("sejong-box");
  if (sejongBox) {
    if (viewId === "all-correct-section" || viewId === "result-section") {
      sejongBox.classList.add("hidden");
    } else {
      sejongBox.classList.remove("hidden");
    }
  }

  // 상단 네비게이션 바 제어
  if (currentUser) {
    navClassNo.textContent = currentUser.classNo;
    navStudentNo.textContent = currentUser.studentNo;
    studentNavBar.classList.remove("hidden");
    // 메뉴 화면일 때는 '메뉴로' 버튼 숨기고, 다른 하위 화면일 때는 보이기
    if (viewId === "student-menu-section") {
      btnToMenu.classList.add("hidden");
    } else {
      btnToMenu.classList.remove("hidden");
    }
  } else {
    studentNavBar.classList.add("hidden");
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// 1~30번 버튼 생성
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
    currentUser = saved;
    savedClassText.textContent = saved.classNo;
    savedNoText.textContent = saved.studentNo;
    setSejong("sejong-smile.png", "어서 오너라!<br>오늘도 바른 글씨로 써 보자꾸나.", "내 번호로 들어가기를 눌러요");
    showView("saved-user-section");
  } else {
    setSejong("sejong-smile.png", "어서 오너라! 몇 반 누구인지 골라 보렴.", "우리 반을 먼저 눌러 주세요");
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
      console.error("check_student 오류:", error);
      showError("확인 중 오류가 발생했습니다.");
      currentPin = "";
      updatePinDisplay();
      return;
    }

    if (data === true) {
      Session.saveStudent(selectedClassNo, selectedStudentNo, currentPin);
      currentUser = { classNo: selectedClassNo, studentNo: selectedStudentNo, pin: currentPin };
      closeKeypad();
      openStudentMenu();
    } else {
      showError("암호가 맞지 않아요. 다시 눌러 볼까요?");
      currentPin = "";
      updatePinDisplay();
    }
  } catch (err) {
    console.error("통신 예외:", err);
    showError("서버와 통신할 수 없습니다.");
  } finally {
    keySubmit.disabled = false;
    keySubmit.textContent = "확인";
  }
}


// ==========================================
// 4. 학생 메인 메뉴
// ==========================================
function openStudentMenu() {
  setSejong("sejong-smile.png", "반갑구나! 오늘 할 공부를 골라 보아라.", "오늘 할 공부를 골라 보세요");
  showView("student-menu-section");
}


// ==========================================
// 5. 단원 선택 ("오늘 본 받아쓰기를 골라요")
// ==========================================
async function startUnitSelection() {
  setSejong("sejong-smile.png", "어떤 단원을 공부했는지 골라 보렴.", "오늘 시험 본 단원을 골라요");
  showView("unit-select-section");

  if (allSentences.length === 0) {
    unitList.innerHTML = `<p style="text-align:center; padding:20px; color:#8F827A;">문장을 불러오는 중입니다...</p>`;
    try {
      const { data, error } = await supabaseClient
        .from("sentences")
        .select("id, semester, unit_no, unit_title, sentence_no, answer_text")
        .order("id", { ascending: true });

      if (error) {
        console.error("sentences 로드 오류:", error);
        unitList.innerHTML = `<p style="color:red; text-align:center;">문장을 불러오지 못했습니다.</p>`;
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

function renderUnitButtons() {
  unitList.innerHTML = "";

  const semesterSentences = allSentences.filter(s => s.semester === currentSemester);
  const unitMap = new Map();
  semesterSentences.forEach(s => {
    if (!unitMap.has(s.unit_no)) {
      unitMap.set(s.unit_no, s.unit_title);
    }
  });

  const sortedUnitNos = Array.from(unitMap.keys()).sort((a, b) => a - b);

  sortedUnitNos.forEach(unitNo => {
    const unitTitle = unitMap.get(unitNo);
    const btn = document.createElement("button");
    btn.className = "unit-btn";
    
    // 자주 틀리는 맞춤법(7단원) 특별 테마
    if (unitTitle.includes("자주 틀리는 맞춤법") || unitNo === 7) {
      btn.classList.add("special-unit");
    }

    btn.innerHTML = `
      <span>${unitNo}. ${escapeHtml(unitTitle)}</span>
      <span style="opacity: 0.8;">▶</span>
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
// 6. 틀린 문장 번호 선택 (1~10번)
// ==========================================
function onSelectUnit(unit) {
  selectedUnit = unit;
  selectedSentenceNos.clear();

  currentUnitSentences = allSentences.filter(
    s => s.semester === unit.semester && s.unit_no === unit.unit_no
  ).sort((a, b) => a.sentence_no - b.sentence_no);

  selectedUnitBadge.textContent = `${unit.semester} ${unit.unit_no}. ${unit.unit_title}`;
  setSejong("sejong-smile.png", "공책에서 틀린 문장 번호를 모두 눌러 보렴.", "틀린 문장 번호를 모두 눌러요 (여러 개 선택 가능)");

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

function updateGoInputButton() {
  const count = selectedSentenceNos.size;
  btnGoInput.textContent = `틀린 문장 적으러 가기 (${count}개 선택)`;
  btnGoInput.disabled = (count === 0);
}


// ==========================================
// 7. 공책에 쓴 그대로 적기 (입력 화면)
// ==========================================
function showSentenceInputView() {
  inputUnitBadge.textContent = `${selectedUnit.semester} ${selectedUnit.unit_no}단원`;
  setSejong("sejong-smile.png", "틀렸던 글자를 고치지 말고, 공책에 쓴 그대로 적어 보렴.", "공책에 쓴 그대로 적어요");
  writingCardList.innerHTML = "";

  const sortedNos = Array.from(selectedSentenceNos).sort((a, b) => a - b);

  sortedNos.forEach(num => {
    const card = document.createElement("div");
    card.className = "writing-card";
    card.id = `writing-card-${num}`;

    card.innerHTML = `
      <div class="writing-card-title">
        <span class="badge-num">${num}번</span>
        <span>문장</span>
      </div>
      <textarea 
        class="writing-input" 
        id="input-text-${num}" 
        rows="2" 
        placeholder="공책에 적었던 문장을 그대로 적어 주세요"
      ></textarea>
      <div id="input-error-${num}" style="color: var(--dancheong-red); font-size: 17px; font-weight: 700; margin-top: 8px; min-height: 22px;"></div>
    `;

    writingCardList.appendChild(card);
  });

  showView("sentence-input-section");
}

// 제출하기 및 검증 / 저장
async function submitSentences() {
  const sortedNos = Array.from(selectedSentenceNos).sort((a, b) => a - b);
  const inputsToSave = [];
  let hasEmpty = false;
  let hasIdenticalToAnswer = false;
  let firstErrorElement = null;

  sortedNos.forEach(num => {
    const card = document.getElementById(`writing-card-${num}`);
    const inputEl = document.getElementById(`input-text-${num}`);
    const errorEl = document.getElementById(`input-error-${num}`);

    card.style.borderColor = "var(--card-border)";
    errorEl.textContent = "";

    const userText = inputEl.value.trim();
    const sentenceObj = currentUnitSentences.find(s => s.sentence_no === num);
    const correctText = sentenceObj ? sentenceObj.answer_text.trim() : "";

    if (!userText) {
      card.style.borderColor = "var(--dancheong-red)";
      errorEl.textContent = "문장을 입력해 주세요!";
      hasEmpty = true;
      if (!firstErrorElement) firstErrorElement = inputEl;
      return;
    }

    if (userText === correctText) {
      card.style.borderColor = "var(--dancheong-red)";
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

  if (hasEmpty || hasIdenticalToAnswer) {
    if (firstErrorElement) {
      firstErrorElement.focus();
      firstErrorElement.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return;
  }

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
      alert("저장하는 중 오류가 발생했습니다.");
      return;
    }

    // classifySentence 호출하여 errors 저장
    const errorsToInsert = [];
    const resultList = [];

    insertedRows.forEach(sub => {
      const item = inputsToSave.find(i => i.sentence_id === sub.sentence_id);
      const answerText = item ? item.answer_text : "";
      const writtenText = sub.written_text;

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

    if (errorsToInsert.length > 0) {
      const { error: errError } = await supabaseClient
        .from("errors")
        .insert(errorsToInsert);

      if (errError) {
        console.error("errors 저장 오류:", errError);
      }
    }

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
// 8. 저장 완료 후 결과 비교 화면
// ==========================================
function highlightWords(fullText, words, highlightClass) {
  if (!fullText) return "";
  let escaped = escapeHtml(fullText);
  if (!words || words.length === 0) return escaped;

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

function showResultView(resultList) {
  resultCardList.innerHTML = "";

  // 세종대왕 생각하는 모습 & 말풍선
  setSejong(
    "sejong-think.png",
    "어디서 헷갈렸는지 같이 살펴보자꾸나.",
    "바른 표기와 틀린 부분을 눈으로 확인해요"
  );

  resultList.forEach(item => {
    const card = document.createElement("div");
    card.className = "result-card";

    const wrongWords = item.errors ? item.errors.map(e => e.written_word) : [];
    const correctWords = item.errors ? item.errors.map(e => e.correct_word) : [];

    const highlightedWritten = highlightWords(item.written_text, wrongWords, "highlight-wrong");
    const highlightedAnswer = highlightWords(item.answer_text, correctWords, "highlight-correct");

    let errorsHtml = "";
    if (item.errors && item.errors.length > 0) {
      errorsHtml = `
        <div style="margin-top: 18px; border-top: 2px dashed #E5D9CB; padding-top: 14px;">
          <div style="font-family: 'Jua', sans-serif; font-size: 20px; color: var(--dancheong-blue); margin-bottom: 10px;">
            🔍 맞춤법 도움말 (${item.errors.length}곳)
          </div>
          ${item.errors.map(err => {
            const cleanType = err.error_type || "기타";
            const typeClass = "type-" + cleanType.replace(/\s+/g, "-");
            const helpText = ERROR_HELP_TEXT[cleanType] || "선생님과 함께 확인해요.";
            return `
              <div style="background-color: #FFFDF9; border: 1px solid #EAE0D4; border-radius: var(--radius-sm); padding: 12px 14px; margin-bottom: 8px;">
                <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 4px;">
                  <div style="font-family: 'Noto Sans KR', sans-serif; font-size: 20px; font-weight: 800;">
                    <span style="color: var(--dancheong-red); text-decoration: line-through;">${escapeHtml(err.written_word)}</span>
                    <span style="color: #94A3B8; margin: 0 6px;">➔</span>
                    <span style="color: var(--dancheong-green);">${escapeHtml(err.correct_word)}</span>
                  </div>
                  <span class="error-type-tag ${typeClass}" style="font-size: 16px; padding: 2px 10px;">[${escapeHtml(cleanType)}]</span>
                </div>
                <div style="font-size: 17px; color: var(--text-sub);">
                  💡 ${escapeHtml(helpText)}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    card.innerHTML = `
      <div class="result-card-header">${item.sentence_no}번 문장</div>
      
      <div style="margin-bottom: 12px;">
        <span style="font-family: 'Jua', sans-serif; font-size: 19px; color: #EA580C;">✏️ 내가 쓴 문장</span>
        <div class="result-text-box mine">${highlightedWritten}</div>
      </div>

      <div style="margin-bottom: 12px;">
        <span style="font-family: 'Jua', sans-serif; font-size: 19px; color: var(--dancheong-green);">💡 바른 문장</span>
        <div class="result-text-box correct">${highlightedAnswer}</div>
      </div>

      ${errorsHtml}
    `;

    resultCardList.appendChild(card);
  });

  showView("result-section");
}


// ==========================================
// 9. 이벤트 리스너 연결
// ==========================================
function setupEventListeners() {
  // 반 선택
  classButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      selectedClassNo = parseInt(btn.dataset.class, 10);
      currentSelectedClass.textContent = selectedClassNo;
      setSejong("sejong-smile.png", `${selectedClassNo}반이로구나! 번호를 골라 보렴.`, "내 번호를 눌러 주세요");
      showView("number-select-section");
    });
  });

  // 반 다시 고르기
  backToClassBtn.addEventListener("click", () => {
    setSejong("sejong-smile.png", "몇 반인지 다시 골라 보렴.", "우리 반을 먼저 눌러 주세요");
    showView("class-select-section");
  });

  // 키패드
  document.querySelectorAll(".key-btn[data-key]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (currentPin.length < 4) {
        currentPin += btn.dataset.key;
        clearError();
        updatePinDisplay();
      }
    });
  });

  keyClear.addEventListener("click", () => {
    if (currentPin.length > 0) {
      currentPin = currentPin.slice(0, -1);
      clearError();
      updatePinDisplay();
    }
  });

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

  // 계속하기 버튼
  continueBtn.addEventListener("click", () => {
    const saved = Session.getStudent();
    if (saved) {
      currentUser = saved;
      openStudentMenu();
    }
  });

  // 다른 번호로 들어가기
  switchUserBtn.addEventListener("click", () => {
    setSejong("sejong-smile.png", "몇 반인지 다시 골라 보렴.", "우리 반을 먼저 눌러 주세요");
    showView("class-select-section");
  });

  // 상단 번호 바꾸기 (로그아웃)
  btnLogout.addEventListener("click", () => {
    Session.clearStudent();
    currentUser = null;
    setSejong("sejong-smile.png", "몇 반인지 다시 골라 보렴.", "우리 반을 먼저 눌러 주세요");
    showView("class-select-section");
  });

  // 상단 학생 메뉴 버튼
  btnToMenu.addEventListener("click", openStudentMenu);

  // 학생 메뉴 1: 받아쓰기 기록하기
  btnMenuWrite.addEventListener("click", startUnitSelection);

  // 학생 메뉴 2: 받아쓰기 시험 (신규)
  if (btnMenuExam) {
    btnMenuExam.addEventListener("click", () => {
      if (window.Exam) {
        Exam.start("student");
      }
    });
  }

  // 학생 메뉴 3: 듣고 연습하기
  btnMenuPractice.addEventListener("click", () => {
    window.location.href = "practice.html";
  });

  // 단원 화면에서 메뉴로 돌아가기
  backToMenuFromUnits.addEventListener("click", openStudentMenu);

  // 학기 탭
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

  // 번호 선택 화면에서 단원 다시 고르기
  backToUnitsBtn.addEventListener("click", () => {
    startUnitSelection();
  });

  // 입력 화면에서 번호 다시 고르기
  backToNumBtn.addEventListener("click", () => {
    showView("wrong-num-section");
  });

  // 다 맞았어요 버튼
  btnAllCorrect.addEventListener("click", () => {
    setSejong("sejong-clap.png", "참 잘했구나! 이번 받아쓰기는 100점이네요!", "우와! 다 맞았어요!");
    showView("all-correct-section");
  });

  btnCongratsMenu.addEventListener("click", openStudentMenu);

  // 입력하러 가기
  btnGoInput.addEventListener("click", () => {
    if (selectedSentenceNos.size > 0) {
      showSentenceInputView();
    }
  });

  // 제출하기
  btnSubmitSentences.addEventListener("click", submitSentences);

  // 결과 화면에서 메뉴로
  btnResultMenu.addEventListener("click", openStudentMenu);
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

// 시험 모드에서 직접 입력 제출하기로 넘어왔을 때 호출되는 전역 함수
window.goToDictationInput = async function(unitData) {
  if (!unitData) return;
  // 문장 목록이 없으면 먼저 로드
  if (allSentences.length === 0) {
    try {
      const { data, error } = await supabaseClient
        .from("sentences")
        .select("id, semester, unit_no, unit_title, sentence_no, answer_text")
        .order("id", { ascending: true });
      if (!error && data) {
        allSentences = data;
      }
    } catch (e) {
      console.warn("문장 로드 예외:", e);
    }
  }

  // 해당 단원 선택 화면으로 즉시 전환
  onSelectUnit(unitData);
};

document.addEventListener("DOMContentLoaded", initStudent);
