// 교사 화면 (teacher.js) 메인 스크립트

// 1. 유형 목록 및 전용 색상
const ALL_ERROR_TYPES = [
  "겹받침", "받침", "소리 나는 대로", "된소리",
  "모음", "헷갈리는 말", "띄어쓰기", "문장부호", "기타"
];

const TYPE_COLORS = {
  "겹받침": "#8b5cf6",
  "받침": "#3b82f6",
  "소리 나는 대로": "#f97316",
  "된소리": "#ef4444",
  "모음": "#10b981",
  "헷갈리는 말": "#06b6d4",
  "띄어쓰기": "#6366f1",
  "문장부호": "#d97706",
  "기타": "#64748b"
};

// DataLabels 플러그인 등록
if (window.ChartDataLabels) {
  Chart.register(ChartDataLabels);
}

// 2. 상태 변수
let teacherClassNo = null;         // 현재 로그인한 반 번호 (1~5)
let selectedLoginClass = null;     // 로그인 창에서 선택한 반
let currentTeacherPin = "";        // 6자리 암호
let currentPeriod = "7d";          // '7d', 'month', 'all'
let classErrors = [];              // 현재 반의 조건별 오류 목록
let selectedStudentDetailNo = null;// 현재 선택된 학생 번호

let classChartInstance = null;     // 반 전체 Chart 인스턴스
let studentChartInstance = null;   // 학생 Chart 인스턴스

// 8-3 사진 제출 검토 관련 상태 변수
let pendingExamSubmissions = [];    // 미확인 시험 제출 목록
let currentReviewSubmission = null; // 현재 검토 중인 제출건
let currentReviewLines = [];        // 현재 검토 중인 10개 줄 데이터

// DOM 요소
const loginSection = document.getElementById("teacher-login-section");
const dashboardSection = document.getElementById("teacher-dashboard-section");
const classButtons = document.querySelectorAll(".teacher-class-btn");

const keypadModal = document.getElementById("teacher-keypad-modal");
const modalTeacherClass = document.getElementById("modal-teacher-class");
const teacherErrorMsg = document.getElementById("teacher-error-msg");
const tKeyClear = document.getElementById("t-key-clear");
const tKeySubmit = document.getElementById("t-key-submit");
const tKeypadCancel = document.getElementById("t-keypad-cancel");

const dashClassNo = document.getElementById("dash-class-no");
const teacherLogoutBtn = document.getElementById("teacher-logout-btn");
const btnStartExamTeacher = document.getElementById("btn-start-exam-teacher");
const periodButtons = document.querySelectorAll(".period-btn");

const statTotalErrors = document.getElementById("stat-total-errors");
const statStudentsCount = document.getElementById("stat-students-count");
const statUnconfirmedCount = document.getElementById("stat-unconfirmed-count");

const top5WordList = document.getElementById("top5-word-list");
const studentFilterGrid = document.getElementById("student-filter-grid");
const studentDetailPanel = document.getElementById("student-detail-panel");
const studentDetailTitle = document.getElementById("student-detail-title");
const studentRecentTbody = document.getElementById("student-recent-tbody");

const badgeCheckCount = document.getElementById("badge-check-count");
const checkTableTbody = document.getElementById("check-table-tbody");

// AI 문제 만들기 관련 요소
const aiTypeSelect = document.getElementById("ai-type-select");
const aiKindSelect = document.getElementById("ai-kind-select");
const aiCountSelect = document.getElementById("ai-count-select");
const btnGenerateAi = document.getElementById("btn-generate-ai");
const aiResultArea = document.getElementById("ai-result-area");
const aiCardsList = document.getElementById("ai-cards-list");
const badgeAiCount = document.getElementById("badge-ai-count");
const aiAddedTbody = document.getElementById("ai-added-tbody");

// 8-3 사진 제출 확인 및 AI 정확도 관련 요소
const badgePhotoCount = document.getElementById("badge-photo-count");
const photoPendingTbody = document.getElementById("photo-pending-tbody");
const aiAccuracyPercent = document.getElementById("ai-accuracy-percent");
const aiAccuracyDetails = document.getElementById("ai-accuracy-details");

const examReviewModal = document.getElementById("exam-review-modal");
const btnCloseReviewModal = document.getElementById("btn-close-review-modal");
const btnCancelReview = document.getElementById("btn-cancel-review");
const btnConfirmReviewDone = document.getElementById("btn-confirm-review-done");
const modalReviewPhoto = document.getElementById("modal-review-photo");
const modalReviewSubinfo = document.getElementById("modal-review-subinfo");
const modalConfirmedScore = document.getElementById("modal-confirmed-score");
const modalTempScoreBadge = document.getElementById("modal-temp-score-badge");
const modalReviewLinesContainer = document.getElementById("modal-review-lines-container");

// 교사 3단 메뉴 & 하위 화면 전환 요소
const btnTeacherBackMenu = document.getElementById("btn-teacher-back-menu");
const btnTeacherHome = document.getElementById("btn-teacher-home");
let currentTeacherView = "menu";
const teacherHomeMenu = document.getElementById("teacher-home-menu");
const teacherHeroPendingBtn = document.getElementById("teacher-hero-pending-btn");
const heroPendingCount = document.getElementById("hero-pending-count");
const teacherHeroEmptyBox = document.getElementById("teacher-hero-empty-box");
const btnTeacherViewTypes = document.getElementById("btn-teacher-view-types");
const btnTeacherViewStudents = document.getElementById("btn-teacher-view-students");
const btnTeacherViewAi = document.getElementById("btn-teacher-view-ai");

const teacherViewPhotos = document.getElementById("teacher-view-photos");
const teacherViewTypes = document.getElementById("teacher-view-types");
const teacherViewStudents = document.getElementById("teacher-view-students");
const teacherViewAi = document.getElementById("teacher-view-ai");


// ==========================================
// 3. 초기화 및 세션 확인
// ==========================================
function initTeacher() {
  setupLoginEvents();
  setupDashboardEvents();
  checkTeacherSession();
}

// 브라우저 닫으면 사라지는 sessionStorage 확인
function checkTeacherSession() {
  const teacher = Session.getTeacher();
  if (teacher && teacher.classNo) {
    teacherClassNo = teacher.classNo;
    showDashboard();
  } else {
    showLogin();
  }
}

function showLogin() {
  loginSection.classList.remove("hidden");
  dashboardSection.classList.add("hidden");
  if (btnTeacherBackMenu) btnTeacherBackMenu.classList.add("hidden");
  closeKeypad();
}

function showDashboard() {
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  dashClassNo.textContent = teacherClassNo;
  showTeacherView("menu");
  fetchClassData();
}

// 교사 화면 뷰 전환 ("menu" | "photos" | "types" | "students" | "ai")
function showTeacherView(viewName) {
  currentTeacherView = viewName || "menu";
  const views = [teacherHomeMenu, teacherViewPhotos, teacherViewTypes, teacherViewStudents, teacherViewAi];
  views.forEach(v => {
    if (v) v.classList.add("hidden");
  });

  if (viewName === "photos" && teacherViewPhotos) {
    teacherViewPhotos.classList.remove("hidden");
  } else if (viewName === "types" && teacherViewTypes) {
    teacherViewTypes.classList.remove("hidden");
  } else if (viewName === "students" && teacherViewStudents) {
    teacherViewStudents.classList.remove("hidden");
  } else if (viewName === "ai" && teacherViewAi) {
    teacherViewAi.classList.remove("hidden");
  } else if (teacherHomeMenu) {
    teacherHomeMenu.classList.remove("hidden");
  }

  if (btnTeacherBackMenu) {
    if (viewName === "menu") {
      btnTeacherBackMenu.classList.add("hidden");
    } else {
      btnTeacherBackMenu.classList.remove("hidden");
    }
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}


// ==========================================
// 4. 교사 로그인 & 6자리 암호 키패드
// ==========================================
function setupLoginEvents() {
  // 1~5반 선택 버튼
  classButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      selectedLoginClass = parseInt(btn.dataset.class, 10);
      modalTeacherClass.textContent = selectedLoginClass;
      currentTeacherPin = "";
      updatePin6Display();
      clearTeacherError();
      keypadModal.classList.remove("hidden");
    });
  });

  // 숫자 키 클릭
  document.querySelectorAll(".key-btn[data-tkey]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (currentTeacherPin.length < 6) {
        currentTeacherPin += btn.dataset.tkey;
        clearTeacherError();
        updatePin6Display();
      }
    });
  });

  // 지우기
  tKeyClear.addEventListener("click", () => {
    if (currentTeacherPin.length > 0) {
      currentTeacherPin = currentTeacherPin.slice(0, -1);
      clearTeacherError();
      updatePin6Display();
    }
  });

  // 확인
  tKeySubmit.addEventListener("click", submitTeacherPin);
  tKeypadCancel.addEventListener("click", closeKeypad);

  // 컴퓨터 키보드 지원
  window.addEventListener("keydown", (e) => {
    if (keypadModal.classList.contains("hidden")) return;
    if (e.key >= "0" && e.key <= "9") {
      if (currentTeacherPin.length < 6) {
        currentTeacherPin += e.key;
        clearTeacherError();
        updatePin6Display();
      }
    } else if (e.key === "Backspace") {
      if (currentTeacherPin.length > 0) {
        currentTeacherPin = currentTeacherPin.slice(0, -1);
        clearTeacherError();
        updatePin6Display();
      }
    } else if (e.key === "Enter") {
      submitTeacherPin();
    } else if (e.key === "Escape") {
      closeKeypad();
    }
  });
}

function closeKeypad() {
  keypadModal.classList.add("hidden");
  currentTeacherPin = "";
  clearTeacherError();
}

function updatePin6Display() {
  for (let i = 0; i < 6; i++) {
    const dot = document.getElementById(`t-dot-${i}`);
    if (i < currentTeacherPin.length) {
      dot.classList.add("filled");
    } else {
      dot.classList.remove("filled");
    }
  }
}

function showTeacherError(msg) {
  teacherErrorMsg.textContent = msg;
}

function clearTeacherError() {
  teacherErrorMsg.textContent = "";
}

// check_teacher RPC 호출
async function submitTeacherPin() {
  if (currentTeacherPin.length < 6) {
    showTeacherError("6자리 암호를 모두 입력해 주세요.");
    return;
  }

  tKeySubmit.disabled = true;
  tKeySubmit.textContent = "확인 중...";

  try {
    const { data, error } = await Session.checkTeacher(selectedLoginClass, currentTeacherPin);

    if (error) {
      console.error("check_teacher 오류:", error);
      showTeacherError("확인 중 오류가 발생했습니다.");
      currentTeacherPin = "";
      updatePin6Display();
      return;
    }

    if (data === true) {
      // 맞으면 sessionStorage에 저장 (브라우저 닫으면 자동 로그아웃)
      Session.saveTeacher(selectedLoginClass, currentTeacherPin);
      teacherClassNo = selectedLoginClass;
      closeKeypad();
      showDashboard();
    } else {
      showTeacherError("암호가 맞지 않아요.");
      currentTeacherPin = "";
      updatePin6Display();
    }
  } catch (err) {
    console.error("통신 예외:", err);
    showTeacherError("서버와 통신할 수 없습니다.");
  } finally {
    tKeySubmit.disabled = false;
    tKeySubmit.textContent = "확인";
  }
}


// ==========================================
// 5. 대시보드 이벤트 및 데이터 조회
// ==========================================
function setupDashboardEvents() {
  // 교사 메뉴 상단 바: 왼쪽 [← 뒤로], 오른쪽 [🏠 처음으로]
  if (btnTeacherBackMenu) {
    btnTeacherBackMenu.addEventListener("click", () => showTeacherView("menu"));
  }
  if (btnTeacherHome) {
    btnTeacherHome.addEventListener("click", () => {
      const isLoggedOut = dashboardSection.classList.contains("hidden");
      if (isLoggedOut || currentTeacherView === "menu") {
        window.location.href = "index.html";
      } else {
        showTeacherView("menu");
      }
    });
  }
  if (teacherHeroPendingBtn) {
    teacherHeroPendingBtn.addEventListener("click", () => showTeacherView("photos"));
  }
  if (btnTeacherViewTypes) {
    btnTeacherViewTypes.addEventListener("click", () => showTeacherView("types"));
  }
  if (btnTeacherViewStudents) {
    btnTeacherViewStudents.addEventListener("click", () => showTeacherView("students"));
  }
  if (btnTeacherViewAi) {
    btnTeacherViewAi.addEventListener("click", () => showTeacherView("ai"));
  }

  // 나가기 버튼
  if (teacherLogoutBtn) {
    teacherLogoutBtn.addEventListener("click", () => {
      Session.clearTeacher();
      teacherClassNo = null;
      showLogin();
    });
  }

  // 기간 선택 버튼들
  periodButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      periodButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentPeriod = btn.dataset.period;
      fetchClassData();
    });
  });

  // 🤖 AI 문제 만들기 버튼
  if (btnGenerateAi) {
    btnGenerateAi.addEventListener("click", handleGenerateAi);
  }

  // 📢 받아쓰기 시험 진행 버튼 (교실 TV 모드)
  if (btnStartExamTeacher) {
    btnStartExamTeacher.addEventListener("click", () => {
      if (window.Exam) {
        Exam.start("teacher");
      }
    });
  }

  // 8-3 사진 제출 검토 모달 이벤트
  if (btnCloseReviewModal) {
    btnCloseReviewModal.addEventListener("click", closeExamReviewModal);
  }
  if (btnCancelReview) {
    btnCancelReview.addEventListener("click", closeExamReviewModal);
  }
  if (modalReviewPhoto) {
    modalReviewPhoto.addEventListener("click", () => {
      modalReviewPhoto.classList.toggle("is-zoomed");
    });
  }
  if (btnConfirmReviewDone) {
    btnConfirmReviewDone.addEventListener("click", confirmExamReviewDone);
  }
}

// 기간 날짜 계산
function getPeriodStartDate(period) {
  const now = new Date();
  if (period === "7d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d.toISOString().split("T")[0];
  } else if (period === "month") {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}-01`;
  }
  return null; // 'all'
}

// 우리 반 기록만 조회
async function fetchClassData() {
  try {
    let query = supabaseClient
      .from("errors")
      .select("*")
      .eq("class_no", teacherClassNo)
      .order("test_date", { ascending: false });

    const startDate = getPeriodStartDate(currentPeriod);
    if (startDate) {
      query = query.gte("test_date", startDate);
    }

    const { data, error } = await query;

    if (error) {
      console.error("errors 조회 오류:", error);
      alert("데이터를 불러오는 중 오류가 발생했습니다.");
      return;
    }

    classErrors = data || [];

    // 1) 요약 카드 갱신
    updateSummaryStats();
    // 2) 반 전체 가로 막대그래프
    renderClassChart();
    // 3) 다시 가르칠 낱말 TOP 5
    renderTop5Words();
    // 4) 학생 1~30번 번호판 렌더링
    renderStudentFilter();
    // 5) 선생님 확인 목록 테이블
    renderCheckTable();
    // 6) 우리 반이 추가한 AI 문제 목록
    await fetchAiAddedItems();
    // 7) 8-3 사진 제출 확인 목록 조회
    await fetchPendingExamSubmissions();
    // 8) 8-3 AI 글씨 읽기 정확도 통계 조회
    await fetchAiAccuracyStats();

  } catch (err) {
    console.error("통신 예외:", err);
  }
}

// 요약 통계 갱신
function updateSummaryStats() {
  statTotalErrors.textContent = `${classErrors.length}건`;

  const studentSet = new Set(classErrors.map(e => e.student_no));
  statStudentsCount.textContent = `${studentSet.size}명`;

  const unconfirmed = classErrors.filter(e => e.error_type === "기타" || !e.teacher_checked);
  statUnconfirmedCount.textContent = `${unconfirmed.length}건`;
  badgeCheckCount.textContent = `${unconfirmed.length}건`;
}


// ==========================================
// 6. 반 전체 보기 (가로 막대그래프 & TOP 5)
// ==========================================
function renderClassChart() {
  const ctx = document.getElementById("classTypeChart").getContext("2d");

  // 유형별 집계
  const countMap = {};
  ALL_ERROR_TYPES.forEach(t => countMap[t] = 0);
  classErrors.forEach(e => {
    const t = e.error_type || "기타";
    countMap[t] = (countMap[t] || 0) + 1;
  });

  // 많은 순으로 정렬
  const sortedTypes = ALL_ERROR_TYPES.slice().sort((a, b) => countMap[b] - countMap[a]);
  const sortedCounts = sortedTypes.map(t => countMap[t]);
  const sortedColors = sortedTypes.map(t => TYPE_COLORS[t] || "#64748b");

  if (classChartInstance) {
    classChartInstance.destroy();
  }

  const maxVal = Math.max(...sortedCounts, 1);

  classChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: sortedTypes,
      datasets: [{
        label: "오답 건수",
        data: sortedCounts,
        backgroundColor: sortedColors,
        borderRadius: 6,
        barThickness: 20
      }]
    },
    options: {
      indexAxis: "y", // 가로 막대그래프
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (item) => ` ${item.raw}건`
          }
        },
        datalabels: {
          anchor: "end",
          align: "right",
          color: "#1e293b",
          font: { weight: "bold", size: 13 },
          formatter: (value) => (value > 0 ? `${value}건` : "")
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          suggestedMax: maxVal + 1,
          ticks: { stepSize: 1, precision: 0 }
        },
        y: {
          ticks: { font: { size: 14, weight: "bold" } }
        }
      }
    }
  });
}

// 다시 가르칠 낱말 TOP 5
function renderTop5Words() {
  top5WordList.innerHTML = "";

  const wordCount = {};
  classErrors.forEach(e => {
    const word = (e.correct_word || "").trim();
    if (word) {
      wordCount[word] = (wordCount[word] || 0) + 1;
    }
  });

  const sortedWords = Object.keys(wordCount).sort((a, b) => wordCount[b] - wordCount[a]);
  const top5 = sortedWords.slice(0, 5);

  if (top5.length === 0) {
    top5WordList.innerHTML = `<li class="empty-state">해당 기간에 발견된 오답이 없습니다.</li>`;
    return;
  }

  top5.forEach((word, index) => {
    const count = wordCount[word];
    const li = document.createElement("li");
    li.className = "top5-item";
    li.innerHTML = `
      <div>
        <span class="top5-rank">${index + 1}</span>
        <span class="top5-word">${escapeHtml(word)}</span>
      </div>
      <span class="top5-count">${count}회 틀림</span>
    `;
    top5WordList.appendChild(li);
  });
}


// ==========================================
// 7. 학생 한 명 보기
// ==========================================
function renderStudentFilter() {
  studentFilterGrid.innerHTML = "";

  // 현재 기간 내 오답이 있는 학생 번호 목록
  const studentErrorMap = new Map();
  classErrors.forEach(e => {
    const no = e.student_no;
    studentErrorMap.set(no, (studentErrorMap.get(no) || 0) + 1);
  });

  for (let i = 1; i <= 30; i++) {
    const count = studentErrorMap.get(i) || 0;
    const btn = document.createElement("button");
    btn.className = "student-tag-btn";
    btn.textContent = i;
    btn.dataset.no = i;

    if (count > 0) {
      btn.classList.add("has-data");
      btn.title = `${i}번 학생 (${count}건의 오답 기록)`;
    } else {
      btn.title = `${i}번 학생 (기록 없음)`;
    }

    if (selectedStudentDetailNo === i) {
      btn.classList.add("active");
    }

    btn.addEventListener("click", () => {
      document.querySelectorAll(".student-tag-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      selectedStudentDetailNo = i;
      renderStudentDetail(i);
    });

    studentFilterGrid.appendChild(btn);
  }

  // 이전에 선택된 학생이 있었다면 유지, 없으면 첫 번째 기록 있는 학생 자동 선택
  if (selectedStudentDetailNo) {
    renderStudentDetail(selectedStudentDetailNo);
  } else {
    const firstHasData = Array.from(studentErrorMap.keys())[0];
    if (firstHasData) {
      const targetBtn = studentFilterGrid.querySelector(`.student-tag-btn[data-no="${firstHasData}"]`);
      if (targetBtn) {
        targetBtn.classList.add("active");
        selectedStudentDetailNo = firstHasData;
        renderStudentDetail(firstHasData);
      }
    } else {
      studentDetailPanel.classList.add("hidden");
    }
  }
}

// 특정 학생 상세 정보 렌더링
function renderStudentDetail(studentNo) {
  studentDetailPanel.classList.remove("hidden");
  studentDetailTitle.textContent = `${studentNo}번 학생 오답 분석`;

  const studentErrors = classErrors.filter(e => e.student_no === studentNo);

  // 1) 학생 유형별 차트
  const countMap = {};
  ALL_ERROR_TYPES.forEach(t => countMap[t] = 0);
  studentErrors.forEach(e => {
    const t = e.error_type || "기타";
    countMap[t] = (countMap[t] || 0) + 1;
  });

  // 0건 제외한 유형만 표시 (깔끔한 도넛 또는 막대)
  const activeTypes = ALL_ERROR_TYPES.filter(t => countMap[t] > 0);
  const activeCounts = activeTypes.map(t => countMap[t]);
  const activeColors = activeTypes.map(t => TYPE_COLORS[t] || "#64748b");

  const sCtx = document.getElementById("studentTypeChart").getContext("2d");
  if (studentChartInstance) {
    studentChartInstance.destroy();
  }

  if (activeTypes.length === 0) {
    studentChartInstance = new Chart(sCtx, {
      type: "bar",
      data: {
        labels: ["오답 없음"],
        datasets: [{ data: [0], backgroundColor: ["#cbd5e1"] }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  } else {
    studentChartInstance = new Chart(sCtx, {
      type: "bar",
      data: {
        labels: activeTypes,
        datasets: [{
          data: activeCounts,
          backgroundColor: activeColors,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            anchor: "end",
            align: "top",
            font: { weight: "bold", size: 12 },
            formatter: (v) => `${v}건`
          }
        },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } }
        }
      }
    });
  }

  // 2) 최근 틀린 낱말 목록 테이블
  studentRecentTbody.innerHTML = "";
  if (studentErrors.length === 0) {
    studentRecentTbody.innerHTML = `<tr><td colspan="3" class="empty-state">오답 기록이 없습니다.</td></tr>`;
    return;
  }

  studentErrors.slice(0, 15).forEach(err => {
    const tr = document.createElement("tr");
    const cleanType = err.error_type || "기타";
    const typeClass = "type-" + cleanType.replace(/\s+/g, "-");

    tr.innerHTML = `
      <td>${err.test_date || "-"}</td>
      <td>
        <span style="color:#dc2626; text-decoration:line-through; font-weight:700;">${escapeHtml(err.written_word)}</span>
        <span style="color:#94a3b8; margin: 0 4px;">➔</span>
        <span style="color:#16a34a; font-weight:800;">${escapeHtml(err.correct_word)}</span>
      </td>
      <td>
        <span class="error-type-tag ${typeClass}" style="font-size:13px; padding:2px 8px;">
          [${escapeHtml(cleanType)}]
        </span>
      </td>
    `;
    studentRecentTbody.appendChild(tr);
  });
}


// ==========================================
// 8. 선생님 확인 목록 (검토 및 수정)
// ==========================================
function renderCheckTable() {
  checkTableTbody.innerHTML = "";

  // error_type이 '기타'이거나 teacher_checked가 false인 항목
  const targetErrors = classErrors.filter(e => e.error_type === "기타" || !e.teacher_checked);

  if (targetErrors.length === 0) {
    checkTableTbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state" style="padding:40px;">
          🎉 확인이 필요한 오답이 없습니다. 모든 분류가 완료되었어요!
        </td>
      </tr>
    `;
    return;
  }

  targetErrors.forEach(err => {
    const tr = document.createElement("tr");
    tr.id = `err-row-${err.id}`;

    // 유형 드롭다운 옵션 생성
    const selectOptions = ALL_ERROR_TYPES.map(t => {
      const selected = (t === err.error_type) ? "selected" : "";
      return `<option value="${t}" ${selected}>${t}</option>`;
    }).join("");

    tr.innerHTML = `
      <td>${err.test_date || "-"}</td>
      <td><strong>${err.student_no}번</strong></td>
      <td>
        <span style="color:#dc2626; font-weight:700;">${escapeHtml(err.written_word)}</span>
        <span style="color:#94a3b8; margin: 0 4px;">➔</span>
        <span style="color:#16a34a; font-weight:800;">${escapeHtml(err.correct_word)}</span>
      </td>
      <td>
        <select class="type-select" id="select-type-${err.id}">
          ${selectOptions}
        </select>
      </td>
      <td>
        <div style="display: flex; gap: 6px;">
          <button class="btn-confirm-edit" onclick="updateErrorType(${err.id})">변경</button>
          <button class="btn-confirm-ok" onclick="confirmCurrentType(${err.id})">맞아요</button>
        </div>
      </td>
    `;
    checkTableTbody.appendChild(tr);
  });
}

// 유형 변경 저장 (error_type = 고른 유형, teacher_checked = true, auto_classified = false)
async function updateErrorType(errorId) {
  const selectEl = document.getElementById(`select-type-${errorId}`);
  if (!selectEl) return;
  const newType = selectEl.value;

  try {
    const { error } = await supabaseClient
      .from("errors")
      .update({
        error_type: newType,
        teacher_checked: true,
        auto_classified: false
      })
      .eq("id", errorId);

    if (error) {
      console.error("오류 업데이트 실패:", error);
      alert("수정하지 못했습니다.");
      return;
    }

    // 성공 시 전체 데이터 다시 조회 및 화면 갱신
    await fetchClassData();

  } catch (err) {
    console.error("통신 예외:", err);
  }
}

// "맞아요" 버튼 (유형은 그대로 두고 teacher_checked = true)
async function confirmCurrentType(errorId) {
  try {
    const { error } = await supabaseClient
      .from("errors")
      .update({
        teacher_checked: true
      })
      .eq("id", errorId);

    if (error) {
      console.error("확인 저장 실패:", error);
      alert("처리하지 못했습니다.");
      return;
    }

    // 성공 시 전체 데이터 다시 조회 및 화면 갱신
    await fetchClassData();

  } catch (err) {
    console.error("통신 예외:", err);
  }
}

// ==========================================
// 8. 🤖 AI로 새 연습 문제 만들기 및 우리 반 추가 문제
// ==========================================

// AI 문제 생성 요청
async function handleGenerateAi() {
  const teacher = Session.getTeacher();
  if (!teacher || !teacher.classNo || !teacher.pin) {
    alert("선생님 로그인 정보가 없습니다. 다시 로그인해 주세요.");
    return;
  }

  const errorType = aiTypeSelect.value;
  const kind = aiKindSelect.value; // 'sentence' 또는 'word'
  const count = parseInt(aiCountSelect.value, 10) || 3;

  btnGenerateAi.disabled = true;
  btnGenerateAi.innerHTML = `<span>⏳ AI가 문제를 만드는 중...</span>`;

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        class_no: teacher.classNo,
        teacher_pin: teacher.pin,
        error_type: errorType,
        kind: kind,
        count: count
      })
    });

    if (!res.ok) {
      let errMsg = "문제를 생성하지 못했습니다.";
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errMsg = errJson.error;
      } catch (e) {
        if (res.status === 404) {
          errMsg = "서버 함수(/api/generate)를 찾을 수 없습니다. 배포된 Cloudflare Pages 사이트에서 확인해 주세요.";
        }
      }
      alert("⚠️ " + errMsg);
      return;
    }

    const items = await res.json();
    if (!items || items.length === 0) {
      alert("AI가 문제를 생성하지 못했습니다. 다시 시도해 주세요.");
      return;
    }

    // 결과 카드 렌더링
    renderAiCards(items, errorType, kind);

  } catch (err) {
    console.error("AI 생성 통신 예외:", err);
    alert("⚠️ 서버와 통신할 수 없습니다. 배포된 사이트에서 열었는지 확인해 주세요.");
  } finally {
    btnGenerateAi.disabled = false;
    btnGenerateAi.innerHTML = `<span>🤖 문제 만들기</span>`;
  }
}

// 생성된 카드들 렌더링
function renderAiCards(items, errorType, kind) {
  aiResultArea.classList.remove("hidden");
  aiCardsList.innerHTML = "";

  items.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "ai-item-card";
    card.id = `ai-card-${idx}`;

    let displayText = escapeHtml(item.text);
    if (item.target_word) {
      const escapedTarget = escapeHtml(item.target_word);
      displayText = displayText.replace(escapedTarget, `<span class="ai-target-highlight">${escapedTarget}</span>`);
    }

    card.innerHTML = `
      <div class="ai-card-content">
        <div class="ai-card-text" id="ai-text-${idx}">${displayText}</div>
        <button class="btn-speak-one" onclick="Speak.speak('${escapeForSpeech(item.text)}', { rate: 0.8 });" title="소리 듣기">
          🔊
        </button>
      </div>
      <div class="ai-card-actions">
        <button class="btn-ai-add" onclick="addAiItem('${kind}', '${escapeForSpeech(item.text)}', '${escapeForSpeech(errorType)}', 'ai-card-${idx}')">
          ✅ 추가
        </button>
        <button class="btn-ai-edit" onclick="toggleEditAiCard(${idx})">
          ✏️ 고쳐서 추가
        </button>
        <button class="btn-ai-discard" onclick="discardAiCard('ai-card-${idx}')">
          ❌ 버리기
        </button>
      </div>
      <div id="ai-editor-${idx}" class="ai-inline-editor hidden">
        <label style="font-size:14px; font-weight:700; color:#475569;">✏️ 문장/낱말 수정하기:</label>
        <input type="text" id="ai-edit-input-${idx}" class="ai-edit-input" value="${escapeHtml(item.text)}">
        <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:8px;">
          <button class="btn-ai-add" onclick="submitEditedAiItem(${idx}, '${kind}', '${escapeForSpeech(errorType)}')">
            💾 고친 내용으로 추가
          </button>
          <button class="btn-ai-edit" onclick="toggleEditAiCard(${idx})">
            취소
          </button>
        </div>
      </div>
    `;

    aiCardsList.appendChild(card);
  });
}

// 인라인 에디터 열고 닫기
function toggleEditAiCard(idx) {
  const editor = document.getElementById(`ai-editor-${idx}`);
  if (editor) {
    editor.classList.toggle("hidden");
  }
}

// 고쳐서 추가 제출
async function submitEditedAiItem(idx, kind, errorType) {
  const input = document.getElementById(`ai-edit-input-${idx}`);
  if (!input) return;
  const editedText = input.value.trim();
  if (!editedText) {
    alert("문장 또는 낱말을 입력해 주세요.");
    return;
  }
  await addAiItem(kind, editedText, errorType, `ai-card-${idx}`);
}

// 카드 버리기
function discardAiCard(cardId) {
  const card = document.getElementById(cardId);
  if (card) {
    card.remove();
  }
  if (aiCardsList.children.length === 0) {
    aiResultArea.classList.add("hidden");
  }
}

// Supabase add_practice_item RPC로 저장
async function addAiItem(kind, text, errorType, cardId) {
  const teacher = Session.getTeacher();
  if (!teacher || !teacher.classNo || !teacher.pin) {
    alert("선생님 로그인 정보가 없습니다.");
    return;
  }

  try {
    const { data, error } = await Session.addPracticeItem(
      teacher.classNo,
      teacher.pin,
      kind,
      text,
      errorType
    );

    if (error) {
      console.error("add_practice_item 오류:", error);
      alert("문제를 추가하지 못했습니다: " + (error.message || error.details || ""));
      return;
    }

    // 성공 시 카드 애니메이션 후 제거
    const card = document.getElementById(cardId);
    if (card) {
      card.style.transition = "all 0.3s ease";
      card.style.opacity = "0";
      card.style.transform = "translateX(30px)";
      setTimeout(() => {
        card.remove();
        if (aiCardsList.children.length === 0) {
          aiResultArea.classList.add("hidden");
        }
      }, 300);
    }

    alert(`🎉 [${errorType}] 새 연습 문제가 추가되었습니다!`);

    // 우리 반이 추가한 AI 문제 목록 새로고침
    await fetchAiAddedItems();

  } catch (err) {
    console.error("문제 추가 예외:", err);
    alert("문제를 추가하는 중 오류가 발생했습니다.");
  }
}

// 우리 반이 추가한 AI 문제 목록 조회
async function fetchAiAddedItems() {
  if (!teacherClassNo) return;

  try {
    const { data, error } = await supabaseClient
      .from("practice_items")
      .select("*")
      .eq("source", "ai")
      .eq("added_by_class", teacherClassNo)
      .order("id", { ascending: false });

    if (error) {
      console.warn("우리 반 AI 문제 조회 실패:", error);
      aiAddedTbody.innerHTML = `<tr><td colspan="5" class="empty-state">목록을 불러오지 못했습니다.</td></tr>`;
      return;
    }

    const items = data || [];
    badgeAiCount.textContent = `${items.length}건`;

    if (items.length === 0) {
      aiAddedTbody.innerHTML = `
        <tr>
          <td colspan="5" class="empty-state">
            아직 우리 반에서 추가한 AI 문제가 없습니다.<br>
            위에서 'AI로 새 연습 문제 만들기'를 해보세요!
          </td>
        </tr>
      `;
      return;
    }

    aiAddedTbody.innerHTML = items.map(item => {
      const promptText = (item.prompt_text || item.text || item.answer_text || "").trim();
      const errorType = item.error_type || item.type || "맞춤법";
      const kindLabel = (item.item_type === "word" || item.kind === "word" || !promptText.includes(" ")) ? "낱말" : "문장";
      const dateStr = item.created_at ? item.created_at.slice(0, 10) : "-";

      return `
        <tr>
          <td>
            <span style="background:#F1F5F9; color:#475569; padding:2px 8px; border-radius:4px; font-size:13px; font-weight:700;">
              ${kindLabel}
            </span>
          </td>
          <td>
            <span class="badge-class" style="background:#EEF2FF; color:#4338CA; font-size:13px;">
              ${escapeHtml(errorType)}
            </span>
          </td>
          <td style="font-weight:700; font-size:16px;">
            ${escapeHtml(promptText)}
          </td>
          <td style="text-align:center;">
            <button class="btn-speak-one" style="width:36px; height:36px; font-size:16px; margin:0 auto;" onclick="Speak.speak('${escapeForSpeech(promptText)}', { rate: 0.8 });" title="소리 듣기">
              🔊
            </button>
          </td>
          <td style="font-size:13px; color:#64748B;">
            ${dateStr}
          </td>
        </tr>
      `;
    }).join("");

  } catch (err) {
    console.error("fetchAiAddedItems 예외:", err);
  }
}

// ==========================================
// 8-3. 📸 사진 제출 확인 및 상세 검토 모달
// ==========================================

// 우리 반 사진 제출 대기 목록 조회
async function fetchPendingExamSubmissions() {
  if (!photoPendingTbody) return;

  try {
    const { data: subs, error } = await supabaseClient
      .from("exam_submissions")
      .select(`
        id, class_no, student_no, semester, unit_no, ai_score, photo_path, status, created_at,
        exam_lines(sentence_no, ai_unsure, student_flag)
      `)
      .eq("class_no", teacherClassNo)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (error) {
      // exam_lines 외래키 릴레이션이 직접 연결되지 않은 경우 대비 fallback
      console.warn("exam_submissions 조인 조회 오류, 단일 쿼리로 대체:", error);
      const { data: plainSubs, error: plainErr } = await supabaseClient
        .from("exam_submissions")
        .select("*")
        .eq("class_no", teacherClassNo)
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (plainErr) {
        console.error("plainSubs 오류:", plainErr);
        photoPendingTbody.innerHTML = `
          <tr>
            <td colspan="6" class="empty-state">사진 제출 데이터를 불러오지 못했습니다.</td>
          </tr>
        `;
        return;
      }
      renderPendingSubmissionsTable(plainSubs || []);
      return;
    }

    renderPendingSubmissionsTable(subs || []);
  } catch (err) {
    console.error("fetchPendingExamSubmissions 예외:", err);
  }
}

// 사진 제출 대기 테이블 렌더링 & 교사 첫 화면 맨 위 버튼 상태 반영
function renderPendingSubmissionsTable(subs) {
  pendingExamSubmissions = subs;
  if (badgePhotoCount) {
    badgePhotoCount.textContent = `${subs.length}건`;
  }
  if (heroPendingCount) {
    heroPendingCount.textContent = subs.length;
  }
  if (teacherHeroPendingBtn && teacherHeroEmptyBox) {
    if (subs.length > 0) {
      teacherHeroPendingBtn.classList.remove("hidden");
      teacherHeroEmptyBox.classList.add("hidden");
    } else {
      teacherHeroPendingBtn.classList.add("hidden");
      teacherHeroEmptyBox.classList.remove("hidden");
    }
  }

  if (subs.length === 0) {
    photoPendingTbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          확인할 공책이 없어요 👍
        </td>
      </tr>
    `;
    return;
  }

  photoPendingTbody.innerHTML = subs.map(sub => {
    const lines = sub.exam_lines || [];
    const attentionLines = lines.filter(l => l.ai_unsure || l.student_flag);
    const attentionCount = attentionLines.length;

    let attentionBadge = `<span style="color:#10B981; font-weight:700;">정상</span>`;
    if (attentionCount > 0) {
      attentionBadge = `<span class="badge-review-flag" style="font-size:12px; padding:3px 8px;">⚠️ ${attentionCount}줄 주의</span>`;
    }

    // 6. 사진 없음(AI 글자만 확인) 배지 표시
    let noPhotoBadge = "";
    if (!sub.photo_path) {
      noPhotoBadge = `<div style="margin-top:4px;"><span class="badge-review-flag" style="background:#F1F5F9; color:#475569; border:1px solid #CBD5E1; font-size:11px; padding:2px 6px;">사진 없음 (AI 글자만 확인)</span></div>`;
    }

    const createdStr = sub.created_at ? sub.created_at.replace("T", " ").slice(0, 16) : "-";
    const aiScoreStr = typeof sub.ai_score === "number" ? `${sub.ai_score} / 10` : "-";
    const tempScoreBadge = (sub.status !== "confirmed")
      ? `<span class="ai-temp-score-badge">AI 임시 점수</span>`
      : "";

    return `
      <tr>
        <td style="font-size: 13px; color: #64748B;">${createdStr}</td>
        <td><strong>${sub.student_no}번</strong></td>
        <td>
          ${sub.semester}학기 ${sub.unit_no}단원
          ${noPhotoBadge}
        </td>
        <td style="font-weight: 700; color: #1E3A8A;">
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
            <span>${aiScoreStr}</span>
            ${tempScoreBadge}
          </div>
        </td>
        <td>${attentionBadge}</td>
        <td style="text-align: center;">
          <div class="photo-action-group">
            <button class="btn-review-action" onclick="openExamReviewModal('${sub.id}')">
              검토하기 ▶
            </button>
            ${sub.status === "pending" ? `
              <button class="btn-reopen-exam" onclick="reopenPendingExam('${sub.id}', ${sub.student_no}, '${escapeForSpeech(sub.semester)}', ${sub.unit_no})">
                🔁 다시 제출하게 하기
              </button>
            ` : ""}
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// pending 시험을 다시 제출 가능(reopened)하게 되돌리고 보관함 사진 삭제
async function reopenPendingExam(submissionId, studentNo, semester, unitNo) {
  const ok = confirm(
    `${studentNo}번 학생의 ${semester} ${unitNo}단원 제출을 취소하고 다시 제출하게 할까요?\n(보관함에 있는 공책 사진도 함께 삭제됩니다.)`
  );
  if (!ok) return;

  try {
    let sub = pendingExamSubmissions.find(s => String(s.id) === String(submissionId));
    if (!sub) {
      const { data, error } = await supabaseClient
        .from("exam_submissions")
        .select("id, status, photo_path")
        .eq("id", submissionId)
        .single();
      if (error || !data) {
        alert("시험 제출 정보를 찾지 못했습니다.");
        return;
      }
      sub = data;
    }

    if (sub.status !== "pending") {
      alert("이미 확인이 끝난 시험은 다시 제출하게 할 수 없습니다.");
      return;
    }

    const photoPath = sub.photo_path;

    const { error: updateErr } = await supabaseClient
      .from("exam_submissions")
      .update({
        status: "reopened",
        photo_path: null
      })
      .eq("id", submissionId)
      .eq("status", "pending");

    if (updateErr) {
      console.error("exam_submissions reopened 변경 오류:", updateErr);
      alert("다시 제출하게 처리하지 못했습니다: " + updateErr.message);
      return;
    }

    if (photoPath) {
      try {
        const { error: delErr } = await supabaseClient.storage
          .from("exam-photos")
          .remove([photoPath]);
        if (delErr) {
          console.warn("Storage 사진 삭제 오류:", delErr);
        }
      } catch (storageErr) {
        console.warn("Storage 사진 삭제 예외:", storageErr);
      }
    }

    alert(`${studentNo}번 학생이 ${semester} ${unitNo}단원을 다시 제출할 수 있도록 열었습니다.`);
    await fetchPendingExamSubmissions();
  } catch (err) {
    console.error("reopenPendingExam 예외:", err);
    alert("처리 중 오류가 발생했습니다.");
  }
}

// 상세 검토 모달 열기
async function openExamReviewModal(submissionId) {
  if (!examReviewModal) return;

  // 1) 대상 submission 확인
  let sub = pendingExamSubmissions.find(s => s.id === submissionId);
  if (!sub) {
    const { data, error } = await supabaseClient
      .from("exam_submissions")
      .select("*")
      .eq("id", submissionId)
      .single();
    if (error || !data) {
      alert("시험 제출 정보를 찾을 수 없습니다.");
      return;
    }
    sub = data;
  }
  currentReviewSubmission = sub;

  // 2) 모달 헤더 정보 표시 (확인 전이면 'AI 임시 점수' 표시, 확인 완료 후에는 숨김)
  const createdStr = sub.created_at ? sub.created_at.replace("T", " ").slice(0, 16) : "";
  modalReviewSubinfo.textContent = `(${sub.student_no}번 학생 / ${sub.semester}학기 ${sub.unit_no}단원 / ${createdStr})`;
  modalConfirmedScore.textContent = `계산 중...`;
  if (modalTempScoreBadge) {
    if (sub.status === "confirmed") {
      modalTempScoreBadge.classList.add("hidden");
    } else {
      modalTempScoreBadge.classList.remove("hidden");
    }
  }

  // 3) 공책 사진 불러오기 (Storage Signed URL 발급) 또는 사진 없음 안내 표시
  modalReviewPhoto.src = "";
  modalReviewPhoto.classList.remove("is-zoomed");

  const photoPane = modalReviewPhoto.parentElement;
  let placeholder = photoPane ? photoPane.querySelector(".no-photo-placeholder") : null;

  if (sub.photo_path) {
    modalReviewPhoto.style.display = "block";
    if (placeholder) placeholder.style.display = "none";

    try {
      const { data: signedData, error: sErr } = await supabaseClient
        .storage
        .from("exam-photos")
        .createSignedUrl(sub.photo_path, 3600);

      if (sErr) {
        console.error("사진 서명 URL 오류:", sErr);
      } else if (signedData && signedData.signedUrl) {
        modalReviewPhoto.src = signedData.signedUrl;
      }
    } catch (photoErr) {
      console.error("사진 로드 예외:", photoErr);
    }
  } else {
    // 사진 없음 안내 표시 (AI 글자만 확인)
    modalReviewPhoto.style.display = "none";
    if (!placeholder && photoPane) {
      placeholder = document.createElement("div");
      placeholder.className = "no-photo-placeholder";
      placeholder.style.cssText = "display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:280px; background:#F8FAFC; border:2px dashed #CBD5E1; border-radius:12px; padding:24px; text-align:center;";
      photoPane.insertBefore(placeholder, photoPane.firstChild);
    }
    if (placeholder) {
      placeholder.style.display = "flex";
      placeholder.innerHTML = `
        <span style="font-size:42px; margin-bottom:12px;">📷❌</span>
        <strong style="font-size:20px; color:#334155;">사진 없음 (AI 글자만 확인)</strong>
        <p style="font-size:15px; color:#64748B; margin-top:8px; line-height:1.5;">
          공책 사진이 업로드되지 않은 시험입니다.<br>
          오른쪽에서 AI가 읽은 글자를 확인하고 점수를 매겨 주세요.
        </p>
      `;
    }
  }

  // 모달창 띄우기
  examReviewModal.classList.remove("hidden");
  modalReviewLinesContainer.innerHTML = `<div style="text-align:center; padding:30px; color:#64748B;">문장 데이터를 불러오는 중...</div>`;

  try {
    // 4) 바른 정답 문장 목록 가져오기
    const { data: sentences, error: sentErr } = await supabaseClient
      .from("sentences")
      .select("id, sentence_no, answer_text")
      .eq("semester", sub.semester)
      .eq("unit_no", sub.unit_no)
      .order("sentence_no");

    if (sentErr || !sentences) {
      alert("정답 문장을 불러오지 못했습니다.");
      return;
    }

    const sentenceMap = {};
    sentences.forEach(s => {
      sentenceMap[s.sentence_no] = s;
    });

    // 5) exam_lines 가져오기
    const { data: lines, error: lineErr } = await supabaseClient
      .from("exam_lines")
      .select("*")
      .eq("exam_id", submissionId)
      .order("sentence_no");

    if (lineErr || !lines) {
      alert("학생이 쓴 문장 데이터를 불러오지 못했습니다.");
      return;
    }

    // 6) 데이터 조합 및 상태 객체 구성
    currentReviewLines = lines.map(line => {
      const sentObj = sentenceMap[line.sentence_no] || {};
      const answer = (sentObj.answer_text || "").trim();
      const currentText = (line.final_text || line.ai_text || "").trim();
      const isAttention = !!(line.ai_unsure || line.student_flag);

      return {
        id: line.id,
        sentence_no: line.sentence_no,
        sentence_id: line.sentence_id || sentObj.id,
        answer_text: answer,
        ai_text: line.ai_text || "",
        current_text: currentText,
        ai_unsure: !!line.ai_unsure,
        student_flag: !!line.student_flag,
        is_attention: isAttention
      };
    });

    // 7) 주의 줄(ai_unsure 또는 student_flag)을 맨 위로 정렬
    const sortedLines = [...currentReviewLines].sort((a, b) => {
      if (a.is_attention && !b.is_attention) return -1;
      if (!a.is_attention && b.is_attention) return 1;
      return a.sentence_no - b.sentence_no;
    });

    // 8) 렌더링
    renderReviewLines(sortedLines);
    updateReviewAllEvals();
    updateReviewTotalScore();

  } catch (err) {
    console.error("openExamReviewModal 예외:", err);
    alert("검토 데이터를 준비하는 중 오류가 발생했습니다.");
  }
}

// 검토 모달 닫기
function closeExamReviewModal() {
  if (examReviewModal) {
    examReviewModal.classList.add("hidden");
  }
  currentReviewSubmission = null;
  currentReviewLines = [];
}

// 문장 줄 카드 목록 렌더링
function renderReviewLines(linesToRender) {
  modalReviewLinesContainer.innerHTML = linesToRender.map(item => {
    let flagBadges = "";
    if (item.student_flag) {
      flagBadges += `<span class="badge-review-flag" style="background:#FEE2E2; color:#DC2626;">🙋 학생이 오류 신고</span>`;
    }
    if (item.ai_unsure) {
      flagBadges += `<span class="badge-review-flag" style="background:#FEF3C7; color:#92400E;">⚠️ AI 인식 불확실</span>`;
    }

    return `
      <div class="review-line-card ${item.is_attention ? 'has-attention' : ''}" id="review-card-${item.sentence_no}">
        <div class="review-line-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="review-line-no">${item.sentence_no}번 문장</span>
            ${flagBadges}
          </div>
          <div id="review-eval-${item.sentence_no}" style="display:flex; align-items:center; gap:6px;">
            <!-- 채점 평가 배지 -->
          </div>
        </div>

        <div class="review-answer-row">
          <span style="color:#64748B; font-size:14px; min-width:40px;">정답:</span>
          <strong style="color:#1E293B;">${escapeHtml(item.answer_text)}</strong>
        </div>

        <div style="display:flex; align-items:center; gap:8px;">
          <span style="color:#64748B; font-size:14px; min-width:40px;">입력:</span>
          <input 
            type="text" 
            class="review-line-input" 
            data-sno="${item.sentence_no}" 
            value="${escapeHtml(item.current_text)}"
            oninput="handleReviewLineChange(${item.sentence_no}, this.value)"
            placeholder="공책에 쓴 문장을 입력하세요"
          >
        </div>
      </div>
    `;
  }).join("");
}

// 교사가 텍스트를 수정했을 때 실시간 재채점
function handleReviewLineChange(sentenceNo, newText) {
  const line = currentReviewLines.find(l => l.sentence_no === sentenceNo);
  if (!line) return;

  line.current_text = newText;
  updateReviewLineEval(line);
  updateReviewTotalScore();
}

// 단일 줄 채점 상태 렌더링
function updateReviewLineEval(line) {
  const evalEl = document.getElementById(`review-eval-${line.sentence_no}`);
  const cardEl = document.getElementById(`review-card-${line.sentence_no}`);
  if (!evalEl) return;

  const answer = (line.answer_text || "").trim();
  const written = (line.current_text || "").trim();

  const isRight = (typeof window.isCorrect === "function")
    ? window.isCorrect(answer, written)
    : (answer === written);

  if (isRight) {
    evalEl.innerHTML = `<span class="eval-correct">⭕ 맞음</span>`;
    if (cardEl) {
      cardEl.classList.remove("has-wrong");
    }
  } else {
    // 오답 유형 분석
    const errors = (typeof window.classifySentence === "function")
      ? window.classifySentence(answer, written)
      : [];

    let errorTagsHtml = "";
    if (errors.length > 0) {
      errorTagsHtml = errors.map(err => `
        <span class="badge-error-tag">
          [${escapeHtml(err.error_type)}] ${escapeHtml(err.written_word)}→${escapeHtml(err.correct_word)}
        </span>
      `).join("");
    } else {
      errorTagsHtml = `<span class="badge-error-tag">[오답]</span>`;
    }

    evalEl.innerHTML = `
      <span class="eval-wrong">❌ 틀림</span>
      <div style="display:inline-flex; flex-wrap:wrap; gap:4px;">${errorTagsHtml}</div>
    `;
    if (cardEl) {
      cardEl.classList.add("has-wrong");
    }
  }
}

// 모든 줄 채점 평가 갱신
function updateReviewAllEvals() {
  currentReviewLines.forEach(line => {
    updateReviewLineEval(line);
  });
}

// 총점 계산 및 표시
function updateReviewTotalScore() {
  if (!modalConfirmedScore) return;

  let correctCount = 0;
  currentReviewLines.forEach(line => {
    const answer = (line.answer_text || "").trim();
    const written = (line.current_text || "").trim();
    const isRight = (typeof window.isCorrect === "function")
      ? window.isCorrect(answer, written)
      : (answer === written);
    if (isRight) correctCount++;
  });

  modalConfirmedScore.textContent = `${correctCount} / 10문제 맞음 (${correctCount * 10}점)`;
}

// [✅ 확인 완료 및 저장] 처리
async function confirmExamReviewDone() {
  if (!currentReviewSubmission || currentReviewLines.length === 0) return;

  const ok = confirm("검토를 완료하고 학생 기록에 반영할까요?\n(틀린 문제는 우리 반 오답 분석 통계에 즉시 반영되고, 사진은 보관함에서 삭제됩니다.)");
  if (!ok) return;

  btnConfirmReviewDone.disabled = true;
  btnConfirmReviewDone.textContent = "저장 중...";

  try {
    const sub = currentReviewSubmission;
    const testDate = sub.created_at ? sub.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const photoPath = sub.photo_path;

    let correctCount = 0;
    const wrongLines = [];

    // 1) 줄별 최종 채점 및 업데이트 준비
    for (const line of currentReviewLines) {
      const answer = (line.answer_text || "").trim();
      const finalVal = (line.current_text || "").trim();
      const isRight = (typeof window.isCorrect === "function")
        ? window.isCorrect(answer, finalVal)
        : (answer === finalVal);

      if (isRight) {
        correctCount++;
      } else {
        wrongLines.push({
          sentence_id: line.sentence_id,
          answer_text: answer,
          final_text: finalVal
        });
      }

      const teacherEdited = (finalVal !== (line.ai_text || "").trim());

      // exam_lines 행 업데이트
      const { error: lineUpErr } = await supabaseClient
        .from("exam_lines")
        .update({
          final_text: finalVal,
          teacher_edited: teacherEdited,
          is_correct: isRight
        })
        .eq("id", line.id);

      if (lineUpErr) {
        console.error("exam_lines 업데이트 오류:", lineUpErr);
      }
    }

    // 2) exam_submissions 상태 confirmed 로 업데이트 (photo_path 는 null 로 정리)
    const { error: subUpErr } = await supabaseClient
      .from("exam_submissions")
      .update({
        final_score: correctCount * 10,
        status: "confirmed",
        photo_path: null
      })
      .eq("id", sub.id);

    if (subUpErr) {
      console.error("exam_submissions 업데이트 오류:", subUpErr);
    }

    // 3) 틀린 줄만 submissions 및 errors 테이블에 저장 (교사 그래프에 즉시 반영)
    for (const wLine of wrongLines) {
      const { data: subData, error: subErr } = await supabaseClient
        .from("submissions")
        .insert([{
          class_no: teacherClassNo,
          student_no: sub.student_no,
          test_date: testDate,
          sentence_id: wLine.sentence_id,
          written_text: wLine.final_text
        }])
        .select();

      if (subErr) {
        console.error("submissions 저장 오류:", subErr);
        continue;
      }

      if (subData && subData.length > 0) {
        const newSubmissionId = subData[0].id;
        const classifiedErrors = (typeof window.classifySentence === "function")
          ? window.classifySentence(wLine.answer_text, wLine.final_text)
          : [];

        if (classifiedErrors.length > 0) {
          const errorsToInsert = classifiedErrors.map(err => ({
            submission_id: newSubmissionId,
            class_no: teacherClassNo,
            student_no: sub.student_no,
            test_date: testDate,
            correct_word: err.correct_word,
            written_word: err.written_word,
            error_type: err.error_type,
            auto_classified: true,
            teacher_checked: true
          }));

          const { error: errInsertErr } = await supabaseClient
            .from("errors")
            .insert(errorsToInsert);

          if (errInsertErr) {
            console.error("errors 저장 오류:", errInsertErr);
          }
        } else {
          // 자동 분류에서 오차가 포착되지 않은 경우 기타로 1건 저장
          await supabaseClient
            .from("errors")
            .insert([{
              submission_id: newSubmissionId,
              class_no: teacherClassNo,
              student_no: sub.student_no,
              test_date: testDate,
              correct_word: wLine.answer_text,
              written_word: wLine.final_text,
              error_type: "기타",
              auto_classified: true,
              teacher_checked: true
            }]);
        }
      }
    }

    // 4) Storage exam-photos 보관함에서 사진 삭제
    if (photoPath) {
      try {
        await supabaseClient.storage.from("exam-photos").remove([photoPath]);
      } catch (delErr) {
        console.warn("Storage 사진 삭제 예외:", delErr);
      }
    }

    if (modalTempScoreBadge) {
      modalTempScoreBadge.classList.add("hidden");
    }

    alert(`확인이 완료되었습니다! 🎉\n${sub.student_no}번 학생 점수: ${correctCount * 10}점\n(틀린 문제는 우리 반 오답 분석에 반영되었습니다.)`);

    closeExamReviewModal();
    // 대시보드 새로고침
    await fetchClassData();

  } catch (err) {
    console.error("confirmExamReviewDone 예외:", err);
    alert("저장 중 오류가 발생했습니다: " + err.message);
  } finally {
    btnConfirmReviewDone.disabled = false;
    btnConfirmReviewDone.textContent = "✅ 확인 완료 및 저장";
  }
}

// 8) 🤖 AI 글씨 읽기 정확도 통계 조회
async function fetchAiAccuracyStats() {
  if (!aiAccuracyPercent || !aiAccuracyDetails) return;

  try {
    // 우리 반의 확인 완료된 exam_submissions 목록 조회
    const { data: confSubs, error: subErr } = await supabaseClient
      .from("exam_submissions")
      .select("id")
      .eq("class_no", teacherClassNo)
      .eq("status", "confirmed");

    if (subErr || !confSubs || confSubs.length === 0) {
      aiAccuracyPercent.textContent = "- %";
      aiAccuracyDetails.textContent = "확인된 시험이 아직 없습니다";
      return;
    }

    const subIds = confSubs.map(s => s.id);

    // 해당 시험들의 exam_lines 조회
    const { data: lines, error: lineErr } = await supabaseClient
      .from("exam_lines")
      .select("teacher_edited")
      .in("exam_id", subIds);

    if (lineErr || !lines || lines.length === 0) {
      aiAccuracyPercent.textContent = "- %";
      aiAccuracyDetails.textContent = "확인된 시험이 아직 없습니다";
      return;
    }

    const totalLines = lines.length;
    const correctLines = lines.filter(l => l.teacher_edited === false).length;
    const rate = Math.round((correctLines / totalLines) * 100);

    aiAccuracyPercent.textContent = `${rate}%`;
    aiAccuracyDetails.textContent = `전체 ${totalLines}줄 중 ${correctLines}줄을 수정 없이 정확히 읽었어요.`;

  } catch (err) {
    console.error("fetchAiAccuracyStats 예외:", err);
  }
}

// 전역 함수로 노출 (onclick 속성에서 접근 가능)
window.updateErrorType = updateErrorType;
window.confirmCurrentType = confirmCurrentType;
window.addAiItem = addAiItem;
window.toggleEditAiCard = toggleEditAiCard;
window.submitEditedAiItem = submitEditedAiItem;
window.discardAiCard = discardAiCard;

// 8-3 검토 모달 관련 전역 노출
window.openExamReviewModal = openExamReviewModal;
window.closeExamReviewModal = closeExamReviewModal;
window.handleReviewLineChange = handleReviewLineChange;
window.confirmExamReviewDone = confirmExamReviewDone;
window.reopenPendingExam = reopenPendingExam;

function escapeForSpeech(text) {
  if (!text) return "";
  return String(text).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// XSS 방지 치환 함수
function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// 로드 시 초기화
document.addEventListener("DOMContentLoaded", initTeacher);
