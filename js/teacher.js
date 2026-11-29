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
  closeKeypad();
}

function showDashboard() {
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  dashClassNo.textContent = teacherClassNo;
  fetchClassData();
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
  // 나가기 버튼
  teacherLogoutBtn.addEventListener("click", () => {
    Session.clearTeacher();
    teacherClassNo = null;
    showLogin();
  });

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

// 전역 함수로 노출 (onclick 속성에서 접근 가능)
window.updateErrorType = updateErrorType;
window.confirmCurrentType = confirmCurrentType;
window.addAiItem = addAiItem;
window.toggleEditAiCard = toggleEditAiCard;
window.submitEditedAiItem = submitEditedAiItem;
window.discardAiCard = discardAiCard;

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
