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
let submittedUnitMap = new Map(); // 이미 제출한 단원 맵 (pending/confirmed)
let preferredSubmitMode = "choose"; // "photo" | "typed" | "choose"
let currentViewId = "class-select-section";
let myExamSubmissions = [];      // 내 성적 시험 목록
let myExamLinesByExamId = new Map(); // 내 성적 시험별 줄 데이터
let studentScoreChartInstance = null; // 내 성적 꺾은선 그래프 인스턴스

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
const btnStudentBack = document.getElementById("btn-student-back");
const btnToMenu = document.getElementById("btn-to-menu");
const btnLogout = document.getElementById("btn-logout");
const dailyPracticeBanner = document.getElementById("daily-practice-banner");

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
const btnMenuTypedLink = document.getElementById("btn-menu-typed-link");
const btnMenuGame = document.getElementById("btn-menu-game");
const gameSoonMsg = document.getElementById("game-soon-msg");
const btnMenuPracticeHub = document.getElementById("btn-menu-practice-hub");
const btnMenuScores = document.getElementById("btn-menu-scores");

// 단원 선택
const unitSelectSection = document.getElementById("unit-select-section");
const backToMenuFromUnits = document.getElementById("back-to-menu-from-units");
const tabSem1 = document.getElementById("tab-sem-1");
const tabSem2 = document.getElementById("tab-sem-2");
const unitList = document.getElementById("unit-list");

// 제출 방법 선택 (사진 / 타자)
const submitMethodSection = document.getElementById("submit-method-section");
const methodUnitBadge = document.getElementById("method-unit-badge");
const backToUnitsFromMethod = document.getElementById("back-to-units-from-method");
const btnChoosePhoto = document.getElementById("btn-choose-photo");
const btnChooseTyped = document.getElementById("btn-choose-typed");

// 사진 제출 방식 선택 (선생님 불러줌 / 앱이 불러줌)
const photoModeSection = document.getElementById("photo-mode-section");
const photoModeUnitBadge = document.getElementById("photo-mode-unit-badge");
const backToMethodFromPhoto = document.getElementById("back-to-method-from-photo");
const btnPhotoTeacherRead = document.getElementById("btn-photo-teacher-read");
const btnPhotoAppRead = document.getElementById("btn-photo-app-read");

// 혼자 연습하기 허브
const practiceHubSection = document.getElementById("practice-hub-section");
const backToMenuFromPracticeHub = document.getElementById("back-to-menu-from-practice-hub");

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

// 내 성적 화면
const scoresSection = document.getElementById("scores-section");
const btnBackToMenuFromScores = document.getElementById("btn-back-to-menu-from-scores");
const scoreAvgValue = document.getElementById("score-avg-value");
const scoreCountValue = document.getElementById("score-count-value");
const scoreTop3List = document.getElementById("score-top3-list");
const scoreChartWrap = document.getElementById("score-chart-wrap");
const scoreChartEmpty = document.getElementById("score-chart-empty");
const scoreExamList = document.getElementById("score-exam-list");

const scoreDetailSection = document.getElementById("score-detail-section");
const btnBackToScores = document.getElementById("btn-back-to-scores");
const btnDetailToScores = document.getElementById("btn-detail-to-scores");
const scoreDetailHeader = document.getElementById("score-detail-header");
const scoreDetailPendingBanner = document.getElementById("score-detail-pending-banner");
const scoreDetailLines = document.getElementById("score-detail-lines");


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
  currentViewId = viewId;
  const views = [
    savedUserSection,
    classSelectSection,
    numberSelectSection,
    studentMenuSection,
    unitSelectSection,
    submitMethodSection,
    photoModeSection,
    practiceHubSection,
    wrongNumSection,
    allCorrectSection,
    sentenceInputSection,
    resultSection,
    scoresSection,
    scoreDetailSection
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

  // 왼쪽 위 [← 뒤로] 버튼 제어: 첫 화면(saved-user, class-select, student-menu)에서는 숨김
  const isFirstScreen = (
    viewId === "saved-user-section" ||
    viewId === "class-select-section" ||
    viewId === "student-menu-section"
  );
  if (btnStudentBack) {
    if (isFirstScreen) {
      btnStudentBack.classList.add("hidden");
    } else {
      btnStudentBack.classList.remove("hidden");
    }
  }

  // 로그인 상태 배지 바 제어
  if (currentUser) {
    navClassNo.textContent = currentUser.classNo;
    navStudentNo.textContent = currentUser.studentNo;
    studentNavBar.classList.remove("hidden");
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
    const viewParam = new URLSearchParams(window.location.search).get("view");
    if (viewParam === "menu") {
      openStudentMenu();
      return;
    }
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
  loadDailyPracticeStatus();
}

// 오늘 남은 연습 문제 수 조회 (practice_results, 하루 5문제 기준, attempt 1만 집계)
async function loadDailyPracticeStatus() {
  if (!dailyPracticeBanner || !currentUser || !currentUser.classNo || !currentUser.studentNo) return;

  const DAILY_GOAL = 5;
  dailyPracticeBanner.classList.remove("is-done");
  dailyPracticeBanner.textContent = "🌱 오늘 연습 확인 중...";

  try {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startIso = startOfDay.toISOString();

    const { data, error } = await supabaseClient
      .from("practice_results")
      .select("id, attempt")
      .eq("class_no", currentUser.classNo)
      .eq("student_no", currentUser.studentNo)
      .gte("practiced_at", startIso);

    if (error) {
      console.warn("오늘 연습 조회 오류:", error);
      dailyPracticeBanner.textContent = `🌱 오늘 연습 ${DAILY_GOAL}문제 남았어요`;
      return;
    }

    // 다시 도전(attempt 2 이상)은 빼고 처음 푼 문제(attempt === 1 또는 null)만 세기
    const firstAttemptCount = (data || []).filter(row => row.attempt === 1 || row.attempt === null || row.attempt === undefined).length;
    const remaining = Math.max(0, DAILY_GOAL - firstAttemptCount);

    if (remaining === 0) {
      dailyPracticeBanner.textContent = "오늘 연습 끝! 👏";
      dailyPracticeBanner.classList.add("is-done");
    } else {
      dailyPracticeBanner.textContent = `🌱 오늘 연습 ${remaining}문제 남았어요`;
    }
  } catch (err) {
    console.warn("오늘 연습 조회 예외:", err);
    dailyPracticeBanner.textContent = `🌱 오늘 연습 ${DAILY_GOAL}문제 남았어요`;
  }
}


// ==========================================
// 5. 단원 선택 ("오늘 본 받아쓰기를 골라요")
// ==========================================
async function ensureSentencesLoaded() {
  if (allSentences.length > 0) return true;
  try {
    const { data, error } = await supabaseClient
      .from("sentences")
      .select("id, semester, unit_no, unit_title, sentence_no, answer_text")
      .order("id", { ascending: true });

    if (error) {
      console.error("sentences 로드 오류:", error);
      return false;
    }
    allSentences = data || [];
    return true;
  } catch (err) {
    console.error("통신 오류:", err);
    return false;
  }
}

async function loadSubmittedUnits() {
  submittedUnitMap = new Map();
  if (!currentUser || !currentUser.classNo || !currentUser.studentNo) return;

  try {
    const { data, error } = await supabaseClient
      .from("exam_submissions")
      .select("id, semester, unit_no, status, created_at")
      .eq("class_no", currentUser.classNo)
      .eq("student_no", currentUser.studentNo)
      .in("status", ["pending", "confirmed"]);

    if (error) {
      console.warn("제출 단원 조회 오류:", error);
      return;
    }
    (data || []).forEach(row => {
      submittedUnitMap.set(`${row.semester}_${row.unit_no}`, row);
    });
  } catch (err) {
    console.warn("제출 단원 조회 예외:", err);
  }
}

async function checkAlreadySubmittedUnit(classNo, studentNo, semester, unitNo) {
  try {
    const { data, error } = await supabaseClient
      .from("exam_submissions")
      .select("id, status, created_at")
      .eq("class_no", classNo)
      .eq("student_no", studentNo)
      .eq("semester", semester)
      .eq("unit_no", unitNo)
      .in("status", ["pending", "confirmed"])
      .limit(1);

    if (error) {
      console.warn("중복 제출 확인 오류:", error);
      return null;
    }
    return (data && data.length > 0) ? data[0] : null;
  } catch (err) {
    console.warn("중복 제출 확인 예외:", err);
    return null;
  }
}

function formatMonthDay(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

async function startUnitSelection(mode = preferredSubmitMode) {
  preferredSubmitMode = mode || "choose";
  if (preferredSubmitMode === "typed") {
    setSejong("sejong-smile.png", "글자로 입력할 단원을 골라 보렴.", "글자로 낼 받아쓰기 단원을 골라요");
  } else if (preferredSubmitMode === "photo") {
    setSejong("sejong-smile.png", "공책 사진을 낼 단원을 골라 보렴.", "사진으로 낼 받아쓰기 단원을 골라요");
  } else {
    setSejong("sejong-smile.png", "어떤 단원을 공부했는지 골라 보렴.", "오늘 시험 본 단원을 골라요");
  }
  showView("unit-select-section");

  if (allSentences.length === 0) {
    unitList.innerHTML = `<p style="text-align:center; padding:20px; color:#8F827A;">문장을 불러오는 중입니다...</p>`;
    const ok = await ensureSentencesLoaded();
    if (!ok) {
      unitList.innerHTML = `<p style="color:red; text-align:center;">문장을 불러오지 못했습니다.</p>`;
      return;
    }
  }

  await loadSubmittedUnits();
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

    const submittedInfo = submittedUnitMap.get(`${currentSemester}_${unitNo}`);
    if (submittedInfo) {
      const dateLabel = formatMonthDay(submittedInfo.created_at);
      const datePart = dateLabel ? ` (${dateLabel})` : "";
      btn.classList.add("unit-btn-submitted");
      btn.disabled = true;
      btn.innerHTML = `
        <span>${unitNo}. ${escapeHtml(unitTitle)}</span>
        <span class="unit-submitted-badge">✅ 이미 제출했어요${datePart}</span>
      `;
    } else {
      btn.innerHTML = `
        <span>${unitNo}. ${escapeHtml(unitTitle)}</span>
        <span style="opacity: 0.8;">▶</span>
      `;
      btn.addEventListener("click", () => {
        const unitObj = {
          semester: currentSemester,
          unit_no: unitNo,
          unit_title: unitTitle
        };
        if (preferredSubmitMode === "photo") {
          selectedUnit = unitObj;
          currentUnitSentences = allSentences.filter(
            s => s.semester === unitObj.semester && s.unit_no === unitObj.unit_no
          ).sort((a, b) => a.sentence_no - b.sentence_no);
          if (window.Exam) {
            Exam.startPhotoDirect(selectedUnit, currentUnitSentences);
          }
        } else if (preferredSubmitMode === "typed") {
          onSelectUnit(unitObj);
        } else {
          openSubmitMethodSelect(unitObj);
        }
      });
    }
    unitList.appendChild(btn);
  });
}

function openSubmitMethodSelect(unit) {
  selectedUnit = unit;
  currentUnitSentences = allSentences.filter(
    s => s.semester === unit.semester && s.unit_no === unit.unit_no
  ).sort((a, b) => a.sentence_no - b.sentence_no);

  if (methodUnitBadge) {
    methodUnitBadge.textContent = `${unit.semester} ${unit.unit_no}. ${unit.unit_title}`;
  }
  setSejong("sejong-smile.png", "사진으로 낼지, 타자로 낼지 골라 보렴.", "제출할 방법을 골라 주세요");
  showView("submit-method-section");
}

function openPhotoModeSelect() {
  if (!selectedUnit) return;
  if (photoModeUnitBadge) {
    photoModeUnitBadge.textContent = `${selectedUnit.semester} ${selectedUnit.unit_no}. ${selectedUnit.unit_title}`;
  }
  setSejong("sejong-smile.png", "선생님이 불러 주셨니, 아니면 앱이 불러 줄까?", "사진 제출 방법을 골라 주세요");
  showView("photo-mode-section");
}

function openPracticeHub() {
  setSejong("sejong-smile.png", "여기서 연습하는 건 성적에 안 들어가니 마음껏 연습하렴!", "혼자 연습할 방법을 골라 보세요");
  showView("practice-hub-section");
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
    const examSaved = await saveTypedExamRecord(inputsToSave);
    if (!examSaved) {
      return;
    }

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

// 직접 입력 제출(또는 다 맞았어요) 시 exam_submissions 및 exam_lines 10줄 저장
async function saveTypedExamRecord(wrongInputs = []) {
  if (!currentUser || !selectedUnit) return false;

  const existing = await checkAlreadySubmittedUnit(
    currentUser.classNo,
    currentUser.studentNo,
    selectedUnit.semester,
    selectedUnit.unit_no
  );
  if (existing) {
    alert("이 단원은 이미 제출했어요.");
    return false;
  }

  const finalScore = Math.max(0, 10 - wrongInputs.length);
  const { data: examSubData, error: examSubErr } = await supabaseClient
    .from("exam_submissions")
    .insert([{
      class_no: currentUser.classNo,
      student_no: currentUser.studentNo,
      semester: selectedUnit.semester,
      unit_no: selectedUnit.unit_no,
      source: "typed",
      status: "confirmed",
      final_score: finalScore
    }])
    .select("id");

  if (examSubErr || !examSubData || examSubData.length === 0) {
    if (examSubErr && (examSubErr.code === "23505" || String(examSubErr.message || "").includes("23505"))) {
      alert("이 단원은 이미 제출했어요.");
      return false;
    }
    console.error("exam_submissions 저장 오류:", examSubErr);
    alert("저장하는 중 오류가 발생했습니다.");
    return false;
  }

  const examId = examSubData[0].id;
  const wrongMap = new Map();
  wrongInputs.forEach(item => {
    wrongMap.set(item.sentence_no, item.written_text);
  });

  const linesToInsert = currentUnitSentences
    .slice()
    .sort((a, b) => a.sentence_no - b.sentence_no)
    .map(s => {
      const isWrong = wrongMap.has(s.sentence_no);
      return {
        exam_id: examId,
        sentence_no: Number(s.sentence_no),
        sentence_id: s.id,
        ai_text: "",
        ai_unsure: false,
        student_flag: false,
        final_text: isWrong ? wrongMap.get(s.sentence_no) : s.answer_text.trim(),
        teacher_edited: false,
        is_correct: !isWrong
      };
    });

  const { error: linesErr } = await supabaseClient
    .from("exam_lines")
    .insert(linesToInsert);

  if (linesErr) {
    console.error("exam_lines 저장 오류:", linesErr);
    try {
      await supabaseClient.from("exam_submissions").delete().eq("id", examId);
    } catch (delErr) {
      console.error("exam_submissions 롤백 오류:", delErr);
    }
    alert("저장하는 중 오류가 발생했습니다.");
    return false;
  }

  return true;
}

// "다 맞았어요!" 클릭 처리 (10점 저장)
async function handleAllCorrect() {
  if (!btnAllCorrect) return;
  btnAllCorrect.disabled = true;
  btnAllCorrect.textContent = "저장하는 중...";

  try {
    const saved = await saveTypedExamRecord([]);
    if (!saved) return;

    setSejong("sejong-clap.png", "참 잘했구나! 이번 받아쓰기는 100점이네요!", "우와! 다 맞았어요!");
    showView("all-correct-section");
  } catch (err) {
    console.error("다 맞았어요 저장 예외:", err);
    alert("서버와 통신할 수 없습니다.");
  } finally {
    btnAllCorrect.disabled = false;
    btnAllCorrect.textContent = "다 맞았어요! 🎉";
  }
}


// ==========================================
// 8-2. 📊 내 성적 화면
// ==========================================
function getConfirmedScore10(sub, lines) {
  if (sub.source === "typed" && typeof sub.final_score === "number") {
    return sub.final_score;
  }
  if (Array.isArray(lines) && lines.length > 0 && lines.some(l => typeof l.is_correct === "boolean")) {
    return lines.filter(l => l.is_correct === true).length;
  }
  if (typeof sub.final_score === "number") {
    return sub.final_score > 10 ? Math.round(sub.final_score / 10) : sub.final_score;
  }
  return 0;
}

function getUnitTitle(semester, unitNo) {
  const found = allSentences.find(s => s.semester === semester && s.unit_no === unitNo);
  return found ? found.unit_title : "";
}

async function openMyScores() {
  if (!currentUser) return;

  setSejong("sejong.png", "틀린 곳을 연습하면 금방 늘 것이니라!", "내 받아쓰기 성적과 틀린 유형을 살펴봐요");
  showView("scores-section");

  scoreExamList.innerHTML = `<p class="score-empty-text">성적을 불러오는 중이에요... ⏳</p>`;
  scoreTop3List.innerHTML = `<p class="score-empty-text">틀린 유형을 살펴보는 중이에요...</p>`;

  try {
    await ensureSentencesLoaded();

    const [subsRes, errsRes] = await Promise.all([
      supabaseClient
        .from("exam_submissions")
        .select("*")
        .eq("class_no", currentUser.classNo)
        .eq("student_no", currentUser.studentNo)
        .in("status", ["pending", "confirmed"])
        .order("created_at", { ascending: false }),
      supabaseClient
        .from("errors")
        .select("error_type")
        .eq("class_no", currentUser.classNo)
        .eq("student_no", currentUser.studentNo)
    ]);

    if (subsRes.error) {
      console.error("exam_submissions 조회 오류:", subsRes.error);
      scoreExamList.innerHTML = `<p class="score-empty-text" style="color:var(--dancheong-red);">성적을 불러오지 못했습니다.</p>`;
      return;
    }

    myExamSubmissions = subsRes.data || [];
    myExamLinesByExamId = new Map();

    if (myExamSubmissions.length > 0) {
      const examIds = myExamSubmissions.map(s => s.id);
      const { data: linesData, error: linesErr } = await supabaseClient
        .from("exam_lines")
        .select("*")
        .in("exam_id", examIds)
        .order("sentence_no", { ascending: true });

      if (!linesErr && linesData) {
        linesData.forEach(line => {
          if (!myExamLinesByExamId.has(line.exam_id)) {
            myExamLinesByExamId.set(line.exam_id, []);
          }
          myExamLinesByExamId.get(line.exam_id).push(line);
        });
      }
    }

    const myErrors = (!errsRes.error && errsRes.data) ? errsRes.data : [];

    renderScoreSummaryAndTop3(myErrors);
    renderScoreLineChart();
    renderScoreExamList();
  } catch (err) {
    console.error("openMyScores 예외:", err);
    scoreExamList.innerHTML = `<p class="score-empty-text" style="color:var(--dancheong-red);">서버와 통신할 수 없습니다.</p>`;
  }
}

function renderScoreSummaryAndTop3(myErrors) {
  const confirmedSubs = myExamSubmissions.filter(s => s.status === "confirmed");
  scoreCountValue.textContent = `${myExamSubmissions.length}번`;

  if (confirmedSubs.length > 0) {
    const sum = confirmedSubs.reduce((acc, sub) => {
      const lines = myExamLinesByExamId.get(sub.id) || [];
      return acc + getConfirmedScore10(sub, lines);
    }, 0);
    const avg = sum / confirmedSubs.length;
    const avgText = Number.isInteger(avg) ? `${avg}점` : `${avg.toFixed(1)}점`;
    scoreAvgValue.textContent = avgText;

    if (avg >= 9) {
      setSejong("sejong-clap.png", "참 잘하고 있구나!", "내 받아쓰기 성적과 틀린 유형을 살펴봐요");
    } else {
      setSejong("sejong.png", "틀린 곳을 연습하면 금방 늘 것이니라!", "내 받아쓰기 성적과 틀린 유형을 살펴봐요");
    }
  } else {
    scoreAvgValue.textContent = "- 점";
    setSejong("sejong.png", "틀린 곳을 연습하면 금방 늘 것이니라!", "내 받아쓰기 성적과 틀린 유형을 살펴봐요");
  }

  // 자주 틀리는 유형 TOP 3 (errors 기준, 연습 가능한 8가지 유형)
  const counts = {};
  myErrors.forEach(row => {
    const t = (row.error_type || "").trim();
    if (t && t !== "기타") {
      counts[t] = (counts[t] || 0) + 1;
    }
  });

  const top3 = Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, 3);

  if (top3.length === 0) {
    scoreTop3List.innerHTML = `<p class="score-empty-text">아직 자주 틀리는 유형이 없어요! 참 잘하고 있어요 👏</p>`;
    return;
  }

  scoreTop3List.innerHTML = top3.map((type, idx) => `
    <div class="score-top3-item">
      <div class="score-top3-left">
        <span class="score-rank-badge">${idx + 1}</span>
        <span class="score-type-name">${escapeHtml(type)}</span>
        <span class="score-type-count">(${counts[type]}번)</span>
      </div>
      <a href="practice.html?type=${encodeURIComponent(type)}" class="btn-practice-weak">
        🎧 이 유형 연습하기
      </a>
    </div>
  `).join("");
}

function renderScoreLineChart() {
  const confirmedAsc = myExamSubmissions
    .filter(s => s.status === "confirmed")
    .slice()
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  if (studentScoreChartInstance) {
    studentScoreChartInstance.destroy();
    studentScoreChartInstance = null;
  }

  if (confirmedAsc.length === 0 || typeof Chart === "undefined") {
    scoreChartWrap.classList.add("hidden");
    scoreChartEmpty.classList.remove("hidden");
    return;
  }

  scoreChartWrap.classList.remove("hidden");
  scoreChartEmpty.classList.add("hidden");

  const labels = confirmedAsc.map(sub => {
    const d = new Date(sub.created_at);
    const datePart = isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${d.getDate()}`;
    return `${sub.unit_no}단원${datePart ? ` (${datePart})` : ""}`;
  });

  const scores = confirmedAsc.map(sub => {
    const lines = myExamLinesByExamId.get(sub.id) || [];
    return getConfirmedScore10(sub, lines);
  });

  const ctx = document.getElementById("student-score-chart").getContext("2d");
  studentScoreChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "점수",
        data: scores,
        borderColor: "#1B3B6F",
        backgroundColor: "rgba(27, 59, 111, 0.12)",
        borderWidth: 3,
        fill: true,
        tension: 0.25,
        pointRadius: 6,
        pointHoverRadius: 8,
        pointBackgroundColor: "#C23B22",
        pointBorderColor: "#FFFFFF",
        pointBorderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (item) => ` ${item.raw}점 / 10점`
          }
        }
      },
      scales: {
        y: {
          min: 0,
          max: 10,
          ticks: {
            stepSize: 2,
            font: { size: 14, weight: "bold" },
            callback: (val) => `${val}점`
          }
        },
        x: {
          ticks: { font: { size: 13, weight: "bold" } }
        }
      }
    }
  });
}

function renderScoreExamList() {
  if (myExamSubmissions.length === 0) {
    scoreExamList.innerHTML = `<p class="score-empty-text">아직 본 받아쓰기 시험이 없어요. 시험을 보거나 기록을 남겨 보아요!</p>`;
    return;
  }

  scoreExamList.innerHTML = "";
  myExamSubmissions.forEach(sub => {
    const unitTitle = getUnitTitle(sub.semester, sub.unit_no);
    const fullTitle = `${sub.semester} ${sub.unit_no}단원${unitTitle ? " " + unitTitle : ""}`;
    const dateLabel = formatMonthDay(sub.created_at) || (sub.created_at ? sub.created_at.slice(0, 10) : "-");
    const methodLabel = sub.source === "typed" ? "✏️ 직접" : "📸 사진";

    let scoreBadgeHtml = "";
    if (sub.status === "confirmed") {
      const lines = myExamLinesByExamId.get(sub.id) || [];
      const score10 = getConfirmedScore10(sub, lines);
      scoreBadgeHtml = `<span class="score-badge-confirmed">✅ ${score10}점</span>`;
    } else {
      const aiScore10 = typeof sub.ai_score === "number" ? sub.ai_score : 0;
      scoreBadgeHtml = `<span class="score-badge-pending">⏳ 선생님이 확인 중이에요 (AI 잠정 ${aiScore10}점)</span>`;
    }

    const btn = document.createElement("button");
    btn.className = "score-exam-item";
    btn.innerHTML = `
      <div>
        <div class="score-exam-meta">
          <span>📅 ${escapeHtml(dateLabel)}</span>
          <span class="score-source-pill">${methodLabel}</span>
        </div>
        <div class="score-exam-title">${escapeHtml(fullTitle)}</div>
      </div>
      <div>${scoreBadgeHtml}</div>
    `;
    btn.addEventListener("click", () => openScoreDetail(sub.id));
    scoreExamList.appendChild(btn);
  });
}

function openScoreDetail(examId) {
  const sub = myExamSubmissions.find(s => String(s.id) === String(examId));
  if (!sub) return;

  const lines = myExamLinesByExamId.get(sub.id) || [];
  const lineMap = new Map();
  lines.forEach(l => lineMap.set(Number(l.sentence_no), l));

  const unitTitle = getUnitTitle(sub.semester, sub.unit_no);
  const fullTitle = `${sub.semester} ${sub.unit_no}단원${unitTitle ? " " + unitTitle : ""}`;
  const dateLabel = formatMonthDay(sub.created_at) || "-";
  const methodLabel = sub.source === "typed" ? "✏️ 직접" : "📸 사진";
  const isPending = sub.status === "pending";

  let scoreBadgeHtml = "";
  if (isPending) {
    const aiScore10 = typeof sub.ai_score === "number" ? sub.ai_score : 0;
    scoreBadgeHtml = `<span class="score-badge-pending">⏳ 선생님이 확인 중이에요 (AI 잠정 ${aiScore10}점)</span>`;
    scoreDetailPendingBanner.classList.remove("hidden");
  } else {
    const score10 = getConfirmedScore10(sub, lines);
    scoreBadgeHtml = `<span class="score-badge-confirmed">✅ ${score10}점</span>`;
    scoreDetailPendingBanner.classList.add("hidden");
  }

  scoreDetailHeader.innerHTML = `
    <div>
      <div class="score-exam-meta">
        <span>📅 ${escapeHtml(dateLabel)}</span>
        <span class="score-source-pill">${methodLabel}</span>
      </div>
      <div class="score-exam-title">${escapeHtml(fullTitle)}</div>
    </div>
    <div>${scoreBadgeHtml}</div>
  `;

  const unitSentences = allSentences
    .filter(s => s.semester === sub.semester && s.unit_no === sub.unit_no)
    .sort((a, b) => a.sentence_no - b.sentence_no);

  const cardsHtml = [];
  for (let no = 1; no <= 10; no++) {
    const sentObj = unitSentences.find(s => s.sentence_no === no);
    const answerText = sentObj ? sentObj.answer_text.trim() : "";
    const line = lineMap.get(no);

    const writtenText = isPending
      ? ((line && line.ai_text != null) ? String(line.ai_text).trim() : "")
      : ((line && line.final_text != null) ? String(line.final_text).trim() : ((line && line.ai_text != null) ? String(line.ai_text).trim() : ""));

    let lineCorrect = false;
    if (!isPending && line && typeof line.is_correct === "boolean") {
      lineCorrect = line.is_correct;
    } else if (typeof window.isCorrect === "function") {
      lineCorrect = window.isCorrect(answerText, writtenText);
    } else {
      lineCorrect = (answerText === writtenText);
    }

    if (lineCorrect) {
      cardsHtml.push(`
        <div class="score-line-card line-correct">
          <div class="score-line-top">
            <span class="score-line-no">${no}번 문장</span>
            <span class="score-line-status-ok">⭕ 맞았어요</span>
          </div>
          <div class="score-compare-text">${escapeHtml(answerText || writtenText)}</div>
        </div>
      `);
    } else {
      const errorList = (typeof window.classifySentence === "function")
        ? window.classifySentence(answerText, writtenText)
        : [];

      const wrongWords = errorList.map(e => e.written_word);
      const correctWords = errorList.map(e => e.correct_word);

      const highlightedAnswer = highlightWords(answerText, correctWords, "highlight-correct");
      const highlightedMine = writtenText
        ? highlightWords(writtenText, wrongWords, "highlight-wrong")
        : `<span style="color:var(--text-muted);">(쓰지 않았어요)</span>`;

      let errorsHtml = "";
      if (errorList.length > 0) {
        errorsHtml = `
          <div class="score-line-errors">
            ${errorList.map(err => {
              const cleanType = err.error_type || "기타";
              return `
                <span class="score-error-chip">
                  <span style="color:var(--dancheong-red); text-decoration:line-through;">${escapeHtml(err.written_word || "-")}</span>
                  <span style="color:#94A3B8;">➔</span>
                  <span style="color:var(--dancheong-green);">${escapeHtml(err.correct_word || "-")}</span>
                  <span class="error-type-tag">${escapeHtml(cleanType)}</span>
                </span>
              `;
            }).join("")}
          </div>
        `;
      } else {
        errorsHtml = `
          <div class="score-line-errors">
            <span class="error-type-tag">기타</span>
          </div>
        `;
      }

      cardsHtml.push(`
        <div class="score-line-card line-wrong">
          <div class="score-line-top">
            <span class="score-line-no">${no}번 문장</span>
            <span class="score-line-status-no">❌ 틀렸어요</span>
          </div>
          <div class="score-compare-grid">
            <div class="score-compare-box answer">
              <span class="score-compare-label" style="color:var(--dancheong-green);">💡 바른 문장</span>
              <div class="score-compare-text">${highlightedAnswer}</div>
            </div>
            <div class="score-compare-box mine">
              <span class="score-compare-label" style="color:#EA580C;">✏️ 내가 쓴 문장</span>
              <div class="score-compare-text">${highlightedMine}</div>
            </div>
          </div>
          ${errorsHtml}
        </div>
      `);
    }
  }

  scoreDetailLines.innerHTML = cardsHtml.join("");
  setSejong("sejong-think.png", "틀렸던 문장을 바른 문장과 나란히 살펴보자꾸나.", "1~10번 채점 결과를 자세히 살펴봐요");
  showView("score-detail-section");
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

  // 상단 왼쪽 [← 뒤로] 버튼
  if (btnStudentBack) {
    btnStudentBack.addEventListener("click", () => {
      if (currentViewId === "number-select-section") {
        setSejong("sejong-smile.png", "어서 오너라! 몇 반 누구인지 골라 보렴.", "우리 반을 먼저 눌러 주세요");
        showView("class-select-section");
      } else if (currentViewId === "score-detail-section") {
        openMyScores();
      } else if (currentViewId === "sentence-input-section") {
        showView("wrong-num-section");
      } else if (currentViewId === "wrong-num-section" || currentViewId === "submit-method-section") {
        startUnitSelection(preferredSubmitMode);
      } else if (currentViewId === "photo-mode-section") {
        if (preferredSubmitMode === "photo") {
          startUnitSelection("photo");
        } else if (selectedUnit) {
          openSubmitMethodSelect(selectedUnit);
        } else {
          openStudentMenu();
        }
      } else {
        openStudentMenu();
      }
    });
  }

  // 상단 오른쪽 [🏠 처음으로] 버튼
  if (btnToMenu) {
    btnToMenu.addEventListener("click", () => {
      const isMenuOrLogin = (
        currentViewId === "student-menu-section" ||
        currentViewId === "saved-user-section" ||
        currentViewId === "class-select-section" ||
        currentViewId === "number-select-section"
      );
      if (isMenuOrLogin) {
        window.location.href = "index.html";
      } else {
        openStudentMenu();
      }
    });
  }

  // 학생 메뉴 1: 📸 교실 시험 공책 내기 (사진 제출 흐름)
  btnMenuWrite.addEventListener("click", () => startUnitSelection("photo"));

  // 학생 메뉴 1-보조: 사진이 안 되면 글자로 입력하기 (기존 타자 제출 흐름)
  if (btnMenuTypedLink) {
    btnMenuTypedLink.addEventListener("click", () => startUnitSelection("typed"));
  }

  // 학생 메뉴 2-게임: 곧 열려요 안내
  if (btnMenuGame) {
    btnMenuGame.addEventListener("click", () => {
      if (gameSoonMsg) {
        gameSoonMsg.classList.remove("hidden");
      }
      alert("🎮 곧 열려요! 재미있는 맞춤법 게임을 준비하고 있어요.");
    });
  }

  // 학생 메뉴 2: 혼자 연습하기 (기존 허브 호환 유지)
  if (btnMenuPracticeHub) {
    btnMenuPracticeHub.addEventListener("click", openPracticeHub);
  }

  // 학생 메뉴 3: 내 성적
  if (btnMenuScores) {
    btnMenuScores.addEventListener("click", openMyScores);
  }
  if (btnBackToMenuFromScores) {
    btnBackToMenuFromScores.addEventListener("click", openStudentMenu);
  }
  if (btnBackToScores) {
    btnBackToScores.addEventListener("click", openMyScores);
  }
  if (btnDetailToScores) {
    btnDetailToScores.addEventListener("click", openMyScores);
  }
  if (backToMenuFromPracticeHub) {
    backToMenuFromPracticeHub.addEventListener("click", openStudentMenu);
  }

  // 제출 방법 선택 (사진 / 타자)
  if (backToUnitsFromMethod) {
    backToUnitsFromMethod.addEventListener("click", () => startUnitSelection(preferredSubmitMode));
  }
  if (btnChoosePhoto) {
    btnChoosePhoto.addEventListener("click", () => {
      if (window.Exam && selectedUnit) {
        Exam.startPhotoDirect(selectedUnit, currentUnitSentences);
      }
    });
  }
  if (btnChooseTyped) {
    btnChooseTyped.addEventListener("click", () => {
      if (selectedUnit) {
        onSelectUnit(selectedUnit);
      }
    });
  }

  // 사진 제출 방식 선택 (선생님 불러줌 / 앱이 불러줌)
  if (backToMethodFromPhoto) {
    backToMethodFromPhoto.addEventListener("click", () => {
      if (preferredSubmitMode === "photo") {
        startUnitSelection("photo");
      } else if (selectedUnit) {
        openSubmitMethodSelect(selectedUnit);
      }
    });
  }
  if (btnPhotoTeacherRead) {
    btnPhotoTeacherRead.addEventListener("click", () => {
      if (window.Exam && selectedUnit) {
        Exam.startPhotoDirect(selectedUnit, currentUnitSentences);
      }
    });
  }
  if (btnPhotoAppRead) {
    btnPhotoAppRead.addEventListener("click", () => {
      if (window.Exam && selectedUnit) {
        Exam.startUnitExam(selectedUnit, currentUnitSentences);
      }
    });
  }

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
  btnAllCorrect.addEventListener("click", handleAllCorrect);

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
  await ensureSentencesLoaded();

  if (currentUser) {
    const existing = await checkAlreadySubmittedUnit(
      currentUser.classNo,
      currentUser.studentNo,
      unitData.semester,
      unitData.unit_no
    );
    if (existing) {
      alert("이 단원은 이미 제출했어요.");
      await startUnitSelection();
      return;
    }
  }

  // 해당 단원 선택 화면으로 즉시 전환
  onSelectUnit(unitData);
};

window.openStudentMenu = openStudentMenu;

document.addEventListener("DOMContentLoaded", initStudent);
