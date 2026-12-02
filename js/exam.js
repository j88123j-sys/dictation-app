// js/exam.js - 받아쓰기 시험 모드 공통 모듈 (교사 화면 & 학생 화면 공용)

const Exam = {
  mode: "student",               // "teacher" | "student" | "practice"
  overlayEl: null,               // 시험 화면 오버레이 DOM
  allSentences: [],              // 전체 140개 문장 캐시
  currentSemester: "1학기",      // 1학기 / 2학기
  selectedUnit: null,            // { semester, unit_no, unit_title }
  unitSentences: [],             // 현재 단원의 문장 목록 (기본 10개)
  currentIndex: 0,               // 현재 문장 인덱스
  
  speechTimer: null,             // 3초 대기 타이머
  isSpeechCancelled: false,      // 음성 취소 플래그
  submittedUnitMap: new Map(),   // 이미 제출한 단원 맵 (pending/confirmed)

  // 혼자 시험처럼 연습하기(practice) 전용 상태
  practiceAnswerMode: "typed",   // "typed" | "photo"
  allPracticeSentences: [],      // 단원의 원래 10개 문장 보관
  isRetryRound: false,           // 틀린 문장만 다시 풀기 여부
  typedAnswers: {},              // { [sentence_no]: string }
  practiceCallbacks: {},         // { onChooseAnotherUnit }
  practiceLineResults: [],       // 채점된 줄 목록
  practiceResultsSaved: false,   // practice_results 중복 저장 방지 플래그

  // 1. 시험 모드 시작 진입점
  // mode: "teacher" 또는 "student"
  async start(mode = "student") {
    this.mode = mode;
    this.stopSpeech();
    this.createOverlay();

    // 문장 데이터 로드 (필요시 Supabase에서 조회)
    await this.ensureSentencesLoaded();

    // 학생 모드일 때는 이미 제출한 단원 확인
    if (this.mode === "student") {
      await this.loadSubmittedUnits();
    } else {
      this.submittedUnitMap = new Map();
    }

    // 1단계: 단원 선택 화면 열기
    this.renderUnitSelectStep();
  },

  // 학생이 이미 제출(pending/confirmed)한 단원 목록 조회
  async loadSubmittedUnits() {
    this.submittedUnitMap = new Map();
    const student = (typeof Session !== "undefined" && Session.getStudent) ? Session.getStudent() : null;
    if (!student || !student.classNo || !student.studentNo || !supabaseClient) return;

    try {
      const { data, error } = await supabaseClient
        .from("exam_submissions")
        .select("semester, unit_no, status, created_at")
        .eq("class_no", student.classNo)
        .eq("student_no", student.studentNo)
        .in("status", ["pending", "confirmed"]);

      if (error) {
        console.warn("제출 단원 조회 오류:", error);
        return;
      }
      (data || []).forEach(row => {
        const key = `${row.semester}_${row.unit_no}`;
        this.submittedUnitMap.set(key, row);
      });
    } catch (err) {
      console.warn("제출 단원 조회 예외:", err);
    }
  },

  // 날짜를 '12월 2일' 형태로 변환
  formatMonthDay(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "";
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  },

  // 2. 전체 문장 데이터 로드
  async ensureSentencesLoaded() {
    if (this.allSentences && this.allSentences.length > 0) return;

    try {
      const { data, error } = await supabaseClient
        .from("sentences")
        .select("id, semester, unit_no, unit_title, sentence_no, answer_text")
        .order("id", { ascending: true });

      if (error) {
        console.error("문장 조회 실패:", error);
        alert("교과서 문장을 불러오지 못했습니다.");
        return;
      }
      this.allSentences = data || [];
    } catch (err) {
      console.error("통신 오류:", err);
      alert("서버와 통신할 수 없습니다.");
    }
  },

  // 3. 오버레이 컨테이너 생성 및 초기화
  createOverlay() {
    if (this.overlayEl) {
      this.overlayEl.remove();
    }

    const overlay = document.createElement("div");
    overlay.id = "exam-modal-overlay";
    overlay.className = "exam-overlay";
    document.body.appendChild(overlay);
    this.overlayEl = overlay;
  },

  // 오버레이 닫기
  closeOverlay() {
    this.stopSpeech();
    if (this.overlayEl) {
      this.overlayEl.remove();
      this.overlayEl = null;
    }
  },

  // 오버레이 닫고 학생 메뉴로 바로 돌아가기
  goToStudentMenu() {
    this.closeOverlay();
    if (typeof window.openStudentMenu === "function") {
      window.openStudentMenu();
    } else {
      window.location.href = "student.html?view=menu";
    }
  },

  // 혼자 시험처럼 연습하기 시작 (study.html 전용)
  startPractice(unitData, unitSentences, answerMode = "typed", callbacks = {}) {
    if (!unitData || !unitSentences || unitSentences.length === 0) {
      alert("해당 단원의 문장 데이터를 찾을 수 없습니다.");
      return;
    }
    this.mode = "practice";
    this.enteredDirectPhoto = false;
    this.practiceAnswerMode = answerMode;
    this.selectedUnit = unitData;
    this.allPracticeSentences = unitSentences.slice().sort((a, b) => a.sentence_no - b.sentence_no);
    this.unitSentences = this.allPracticeSentences.slice();
    this.isRetryRound = false;
    this.typedAnswers = {};
    this.practiceCallbacks = callbacks || {};
    this.practiceLineResults = [];
    this.practiceResultsSaved = false;

    this.stopSpeech();
    this.createOverlay();

    if (answerMode === "photo") {
      this.renderPromiseStep();
    } else {
      this.currentIndex = 0;
      this.renderExamPlayStep();
    }
  },

  // 학생이 이미 고른 단원으로 [앱이 불러 주세요] 시험 시작
  startUnitExam(unitData, unitSentences) {
    if (!unitData || !unitSentences || unitSentences.length === 0) {
      alert("해당 단원의 문장 데이터를 찾을 수 없습니다.");
      return;
    }
    this.mode = "student";
    this.enteredDirectPhoto = false;
    this.selectedUnit = unitData;
    this.unitSentences = unitSentences.slice().sort((a, b) => a.sentence_no - b.sentence_no);
    this.stopSpeech();
    this.createOverlay();
    this.renderPromiseStep();
  },

  // 학생이 이미 고른 단원으로 [선생님이 불러 주셨어요] 바로 사진 찍기 시작
  startPhotoDirect(unitData, unitSentences) {
    if (!unitData || !unitSentences || unitSentences.length === 0) {
      alert("해당 단원의 문장 데이터를 찾을 수 없습니다.");
      return;
    }
    this.mode = "student";
    this.enteredDirectPhoto = true;
    this.currentStep = "photoDirect";
    this.selectedUnit = unitData;
    this.unitSentences = unitSentences.slice().sort((a, b) => a.sentence_no - b.sentence_no);
    this.stopSpeech();
    this.createOverlay();

    // 사진 선택을 취소하더라도 빈 화면이 나오지 않게 안내 카드 먼저 표시
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        ${this.renderExamTopbar(`📸 ${this.escapeHtml(unitData.semester)} ${unitData.unit_no}단원 공책 사진 찍기`)}
        <div class="guide-banner" style="margin-bottom: 16px;">
          <span class="guide-icon">👩‍🏫</span>
          <span>선생님이 불러 준 받아쓰기를 공책에 쓰고 사진을 찍어 보내요</span>
        </div>
        <div class="photo-preview-card">
          <h2 style="font-family:'Jua',sans-serif; font-size:28px; color:var(--dancheong-blue); margin-bottom:12px;">
            공책에 쓴 시험지를 사진으로 찍어 주세요
          </h2>
          <p style="font-size:19px; color:var(--text-sub); margin-bottom:24px;">
            줄 맨 앞 번호(1. 2. ...)가 잘 보이게 위에서 똑바로 찍어요.
          </p>
          <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
            <button class="btn-primary-large" style="background-color:#8B5CF6; max-width:340px;" onclick="Exam.openPhotoCapture()">
              📷 사진 찍기 / 사진 고르기
            </button>
          </div>
        </div>
      </div>
    `;

    // 클릭 흐름 안에서 즉시 카메라/파일 선택 열기
    this.openPhotoCapture();
  },

  // 공통 상단 바 렌더링 (왼쪽 위: ← 뒤로, 오른쪽 위: 🏠 처음으로)
  renderExamTopbar(titleHtml, includeFullscreen = false, showBack = true) {
    const homeOnclick = this.mode === "teacher" ? "Exam.closeOverlay()" : "Exam.goToStudentMenu()";
    return `
      <div class="app-top-nav">
        ${showBack ? `<button class="btn-top-back" onclick="Exam.handleTopBack()">← 뒤로</button>` : ""}
        <button class="btn-top-home" onclick="${homeOnclick}">🏠 처음으로</button>
      </div>
      <div class="exam-topbar">
        <div class="exam-unit-title">${titleHtml}</div>
        ${includeFullscreen ? `
        <div class="exam-top-actions">
          <button class="btn-exam-fullscreen" onclick="Exam.toggleFullscreen()">🖥️ 전체 화면</button>
        </div>` : ""}
      </div>
    `;
  },

  // 상단 [← 뒤로] 동작 처리
  handleTopBack() {
    this.stopSpeech();
    if (this.currentStep === "finished") {
      this.currentIndex = Math.max(0, this.unitSentences.length - 1);
      this.renderExamPlayStep();
      return;
    }
    if (this.currentStep === "photoPreview" || this.currentStep === "photoRetry") {
      if (this.enteredDirectPhoto) {
        this.closeOverlay();
      } else {
        this.renderFinishedStep();
      }
      return;
    }
    if (this.currentStep === "play") {
      if (this.mode === "teacher") {
        this.renderUnitSelectStep();
      } else if (this.mode === "practice" && this.practiceAnswerMode === "typed") {
        this.closeOverlay();
      } else {
        this.renderPromiseStep();
      }
      return;
    }
    if (this.currentStep === "promise") {
      if (this.mode === "practice") {
        this.closeOverlay();
      } else {
        this.renderUnitSelectStep();
      }
      return;
    }
    this.closeOverlay();
  },

  // 전체 화면 토글
  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.warn("전체 화면 전환 실패:", err);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  },

  // 4. 1단계: 학기 및 단원 선택 화면
  renderUnitSelectStep() {
    this.enteredDirectPhoto = false;
    this.currentStep = "unitSelect";
    const isTeacher = this.mode === "teacher";
    const headerTitle = isTeacher ? "📢 교실 받아쓰기 시험 진행" : "📝 혼자 받아쓰기 시험 보기";
    const descText = "시험 볼 단원을 선택해 주세요.";

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        ${this.renderExamTopbar(headerTitle)}

        <!-- 단원 선택 카드 -->
        <div class="card" style="padding: 30px 24px; text-align: center;">
          <h2 class="section-title" style="margin-bottom: 8px;">어떤 단원을 시험 볼까요?</h2>
          <p style="color: var(--text-sub); font-size: 19px; margin-bottom: 24px;">${descText}</p>

          <!-- 학기 탭 -->
          <div class="semester-tabs" style="margin-bottom: 24px;">
            <button id="exam-tab-sem1" class="semester-tab ${this.currentSemester === "1학기" ? "active" : ""}">1학기</button>
            <button id="exam-tab-sem2" class="semester-tab ${this.currentSemester === "2학기" ? "active" : ""}">2학기</button>
          </div>

          <!-- 단원 목록 버튼 -->
          <div id="exam-unit-grid" style="display: flex; flex-direction: column; gap: 12px; max-width: 600px; margin: 0 auto;">
            <!-- 자바스크립트로 렌더링 -->
          </div>
        </div>
      </div>
    `;

    // 학기 탭 이벤트
    const tabSem1 = document.getElementById("exam-tab-sem1");
    const tabSem2 = document.getElementById("exam-tab-sem2");

    tabSem1.addEventListener("click", () => {
      this.currentSemester = "1학기";
      tabSem1.classList.add("active");
      tabSem2.classList.remove("active");
      this.renderUnitButtonsList();
    });

    tabSem2.addEventListener("click", () => {
      this.currentSemester = "2학기";
      tabSem2.classList.add("active");
      tabSem1.classList.remove("active");
      this.renderUnitButtonsList();
    });

    this.renderUnitButtonsList();
  },

  // 단원 버튼 목록 렌더링
  renderUnitButtonsList() {
    const container = document.getElementById("exam-unit-grid");
    if (!container) return;
    container.innerHTML = "";

    const semesterSentences = this.allSentences.filter(s => s.semester === this.currentSemester);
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

      if (unitTitle.includes("자주 틀리는 맞춤법") || unitNo === 7) {
        btn.classList.add("special-unit");
      }

      const subKey = `${this.currentSemester}_${unitNo}`;
      const submittedInfo = (this.mode === "student") ? this.submittedUnitMap.get(subKey) : null;

      if (submittedInfo) {
        const dateLabel = this.formatMonthDay(submittedInfo.created_at);
        const datePart = dateLabel ? ` (${dateLabel})` : "";
        btn.classList.add("unit-btn-submitted");
        btn.disabled = true;
        btn.innerHTML = `
          <span>${unitNo}. ${this.escapeHtml(unitTitle)}</span>
          <span class="unit-submitted-badge">✅ 이미 제출했어요${datePart}</span>
        `;
      } else {
        btn.innerHTML = `
          <span>${unitNo}. ${this.escapeHtml(unitTitle)}</span>
          <span style="opacity: 0.85;">▶</span>
        `;

        btn.addEventListener("click", () => {
          this.selectUnit(this.currentSemester, unitNo, unitTitle);
        });
      }

      container.appendChild(btn);
    });
  },

  // 단원 선택 시
  selectUnit(semester, unitNo, unitTitle) {
    this.selectedUnit = {
      semester,
      unit_no: unitNo,
      unit_title: unitTitle
    };

    // 해당 단원의 문장들 필터링 (sentence_no 1~10)
    this.unitSentences = this.allSentences
      .filter(s => s.semester === semester && s.unit_no === unitNo)
      .sort((a, b) => a.sentence_no - b.sentence_no);

    if (this.unitSentences.length === 0) {
      alert("해당 단원의 문장 데이터를 찾을 수 없습니다.");
      return;
    }

    // 학생 모드인 경우 "공책에 쓰는 약속" 화면을 먼저 보여줌
    if (this.mode === "student") {
      this.renderPromiseStep();
    } else {
      // 교사 모드는 바로 시험 시작
      this.currentIndex = 0;
      this.renderExamPlayStep();
    }
  },

  // 5. 2단계: "공책에 쓰는 약속" 카드 (학생 시험 & 연습 사진 모드)
  renderPromiseStep() {
    this.currentStep = "promise";
    const isPractice = this.mode === "practice";
    const startLabel = isPractice ? "🤙 확인했어요! 연습 시작" : "🤙 약속 확인했어요! 시험 시작";
    const rule1 = (isPractice && this.isRetryRound)
      ? "틀렸던 문장 번호와 점(예: 2. 5. …)을 줄 맨 앞에 꼭 써요"
      : "줄 맨 앞에 번호와 점(1. 2. …)을 꼭 써요";

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        ${this.renderExamTopbar(`🏫 4학년 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원: ${this.escapeHtml(this.selectedUnit.unit_title)}`)}

        <!-- 공책에 쓰는 약속 카드 -->
        <div class="exam-promise-card">
          <h2 class="exam-promise-title">📒 받아쓰기 공책에 쓰는 약속</h2>
          <div class="exam-promise-list">
            <div class="exam-promise-item">
              <span class="exam-promise-num">1</span>
              <span>${rule1}</span>
            </div>
            <div class="exam-promise-item">
              <span class="exam-promise-num">2</span>
              <span>한 줄에 한 문장만 쓰고, 사이에 한 줄을 비워요</span>
            </div>
            <div class="exam-promise-item">
              <span class="exam-promise-num">3</span>
              <span>연필로 바르고 진하게 또박또박 써요</span>
            </div>
            <div class="exam-promise-item">
              <span class="exam-promise-num">4</span>
              <span>사진은 위에서 똑바로, 그림자 없이 밝은 곳에서 찍어요</span>
            </div>
            ${isPractice ? "" : `
            <div class="exam-promise-item">
              <span class="exam-promise-num">5</span>
              <span>개인정보를 위해 이름은 사진에 나오지 않게 해요</span>
            </div>`}
          </div>

          <div style="text-align: center;">
            <button id="btn-promise-ok" class="btn-primary-large" style="font-size: 26px; padding: 18px 48px; background-color: var(--dancheong-blue);">
              <span>${startLabel}</span>
              <span>▶</span>
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-promise-ok").addEventListener("click", () => {
      this.currentIndex = 0;
      this.renderExamPlayStep();
    });
  },

  // 6. 3단계: 시험 문제 진행 화면 (1~10번 문장, 문장 글자 절대 미표시)
  renderExamPlayStep() {
    this.stopSpeech();
    this.currentStep = "play";
    const sentenceObj = this.unitSentences[this.currentIndex];
    const sentenceNo = sentenceObj ? sentenceObj.sentence_no : (this.currentIndex + 1);
    const isFirst = this.currentIndex === 0;
    const isLast = this.currentIndex === this.unitSentences.length - 1;

    const isTeacher = this.mode === "teacher";
    const isPractice = this.mode === "practice";
    const isTypedPractice = isPractice && this.practiceAnswerMode === "typed";

    let topTitlePrefix = "📝 [받아쓰기 시험]";
    if (isTeacher) {
      topTitlePrefix = "📢 [교사용 TV 모드]";
    } else if (isPractice) {
      topTitlePrefix = this.practiceAnswerMode === "typed"
        ? "🎧 [시험처럼 연습 · ⌨️ 타자]"
        : "🎧 [시험처럼 연습 · 📸 사진]";
    }

    let progressBadge = "";
    if (isPractice) {
      const stepLabel = this.isRetryRound
        ? `틀린 문장 다시 풀기 (${this.currentIndex + 1}/${this.unitSentences.length})`
        : `진행 ${this.currentIndex + 1}/${this.unitSentences.length}`;
      progressBadge = `
        <div class="practice-top-pill" style="margin-bottom: 10px; padding: 6px 14px; font-size: 15px;">
          💡 연습이라 성적에 들어가지 않아요 · <strong>${stepLabel}</strong>
        </div>
      `;
    }

    const savedTyped = isTypedPractice ? (this.typedAnswers[sentenceNo] || "") : "";
    const typedInputHtml = isTypedPractice ? `
      <div class="exam-typed-wrap">
        <input
          type="text"
          id="exam-typed-input"
          class="writing-input exam-typed-input"
          placeholder="들은 문장을 여기에 적어요"
          value="${this.escapeHtml(savedTyped)}"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
        >
      </div>
    ` : "";

    let nextBtnLabel = "다음 문장 ▶";
    if (isTypedPractice) {
      nextBtnLabel = isLast ? "📝 채점하기" : "다음 ▶";
    } else if (isLast) {
      nextBtnLabel = isPractice ? "사진 찍으러 가기 ▶" : "시험 마치기 ▶";
    }

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        ${this.renderExamTopbar(`${topTitlePrefix} ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원: ${this.escapeHtml(this.selectedUnit.unit_title)}`, true)}

        <!-- 중앙 메인 카드 (문장 글자는 절대 표시하지 않음!) -->
        <div class="exam-main-card">
          ${progressBadge}
          <!-- 멀리서도 보이는 초대형 문장 번호 -->
          <div class="exam-big-number">
            ${sentenceNo}번 문장
          </div>

          <!-- 음성 재생 상태 알림 뱃지 -->
          <div id="exam-status-badge" class="exam-status-badge idle">
            <span>🔊 [불러 주기] 버튼을 누르면 문장을 읽어 줍니다.</span>
          </div>

          <!-- 대형 소리 조작 버튼들 -->
          <div class="exam-audio-row">
            <button id="btn-exam-speak" class="btn-exam-speak" title="두 번 연속 읽어 줍니다">
              <span>🔊 불러 주기 (2번 연속)</span>
            </button>
            <button id="btn-exam-repeat" class="btn-exam-repeat ${isPractice ? "btn-exam-repeat-lg" : ""}" title="다시 듣기">
              <span>🔁 다시 듣기</span>
            </button>
            <button id="btn-exam-slow" class="btn-exam-slow" title="천천히 읽기">
              <span>🐢 천천히</span>
            </button>
          </div>

          ${typedInputHtml}

          <!-- 이전 / 다음 문장 이동 네비게이션 -->
          <div class="exam-nav-row">
            <button id="btn-exam-prev" class="btn-exam-prev" ${isFirst ? "disabled" : ""}>
              <span>◀ 이전 문장</span>
            </button>
            <button id="btn-exam-next" class="btn-exam-next" ${isTypedPractice && isLast ? 'style="background-color: var(--dancheong-green);"' : ""}>
              <span>${nextBtnLabel}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    // 이벤트 바인딩
    const btnSpeak = document.getElementById("btn-exam-speak");
    const btnRepeat = document.getElementById("btn-exam-repeat");
    const btnSlow = document.getElementById("btn-exam-slow");
    const btnPrev = document.getElementById("btn-exam-prev");
    const btnNext = document.getElementById("btn-exam-next");
    const typedInputEl = document.getElementById("exam-typed-input");

    if (typedInputEl) {
      typedInputEl.addEventListener("input", (e) => {
        this.typedAnswers[sentenceNo] = e.target.value;
      });
    }

    btnSpeak.addEventListener("click", () => {
      this.playTwiceWithInterval(sentenceObj.answer_text);
    });

    btnRepeat.addEventListener("click", () => {
      this.playOnce(sentenceObj.answer_text, 0.8);
    });

    btnSlow.addEventListener("click", () => {
      this.playOnce(sentenceObj.answer_text, 0.6);
    });

    btnPrev.addEventListener("click", () => {
      if (typedInputEl) {
        this.typedAnswers[sentenceNo] = typedInputEl.value;
      }
      if (this.currentIndex > 0) {
        this.currentIndex--;
        this.renderExamPlayStep();
      }
    });

    btnNext.addEventListener("click", () => {
      if (typedInputEl) {
        this.typedAnswers[sentenceNo] = typedInputEl.value;
      }
      if (isLast) {
        if (isTypedPractice) {
          this.finishTypedPractice();
        } else {
          this.renderFinishedStep();
        }
      } else {
        this.currentIndex++;
        this.renderExamPlayStep();
      }
    });

    // 화면에 들어왔을 때 자동으로 두 번 읽어주기 실행!
    this.playTwiceWithInterval(sentenceObj.answer_text);
  },

  // 7. 음성 연속 2회 재생 (사이에 3초 대기)
  playTwiceWithInterval(text) {
    this.stopSpeech();
    this.isSpeechCancelled = false;

    const badge = document.getElementById("exam-status-badge");

    const updateStatus = (msg, stateClass = "") => {
      if (badge) {
        badge.className = `exam-status-badge ${stateClass}`;
        badge.innerHTML = `<span>${msg}</span>`;
      }
    };

    updateStatus("🔊 문장을 읽어 주고 있어요 (1번째 / 2회)...");

    Speak.speak(text, {
      rate: 0.8,
      onEnd: () => {
        if (this.isSpeechCancelled) return;

        updateStatus("⏳ 3초 뒤 한 번 더 읽어 줍니다...", "waiting");

        // 3초 카운트다운 타이머
        this.speechTimer = setTimeout(() => {
          if (this.isSpeechCancelled) return;

          updateStatus("🔊 다시 한 번 읽어 주고 있어요 (2번째 / 2회)...");

          Speak.speak(text, {
            rate: 0.8,
            onEnd: () => {
              if (this.isSpeechCancelled) return;
              updateStatus("✏️ 공책에 바른 글씨로 또박또박 적어 보세요.", "idle");
            }
          });
        }, 3000);
      }
    });
  },

  // 1회 단독 재생 (보통 또는 천천히)
  playOnce(text, rate = 0.8) {
    this.stopSpeech();
    this.isSpeechCancelled = false;

    const badge = document.getElementById("exam-status-badge");
    const label = rate < 0.8 ? "🐢 천천히 읽어 주고 있어요..." : "🔁 한 번 더 읽어 주고 있어요...";

    if (badge) {
      badge.className = "exam-status-badge";
      badge.innerHTML = `<span>${label}</span>`;
    }

    Speak.speak(text, {
      rate: rate,
      onEnd: () => {
        if (this.isSpeechCancelled) return;
        if (badge) {
          badge.className = "exam-status-badge idle";
          badge.innerHTML = `<span>✏️ 공책에 바른 글씨로 적어 보세요.</span>`;
        }
      }
    });
  },

  // 소리 및 타이머 즉시 정지
  stopSpeech() {
    this.isSpeechCancelled = true;
    if (this.speechTimer) {
      clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    Speak.stop();
  },

  // 8. 4단계: 10번 이후 시험 완료 화면
  renderFinishedStep() {
    this.stopSpeech();
    this.currentStep = "finished";
    const isTeacher = this.mode === "teacher";

    if (isTeacher) {
      // [교사 모드 종료 화면]
      this.overlayEl.innerHTML = `
        <div class="exam-container">
          ${this.renderExamTopbar(`📢 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원 받아쓰기 시험 완료`)}

          <div class="exam-finish-card">
            <img src="images/sejong-clap.png" alt="세종대왕 박수" style="height: 180px; width: auto; object-fit: contain; margin-bottom: 12px;">
            <h1 class="exam-finish-title">
              다 썼나요?<br>
              이제 공책 사진을 찍어 제출해요! 📸
            </h1>
            <p style="font-size: 22px; color: var(--text-sub); margin-bottom: 32px;">
              학생들이 공책을 바르게 제출할 수 있도록 안내해 주세요.
            </p>

            <div style="display: flex; gap: 14px; justify-content: center; flex-wrap: wrap;">
              <button class="btn-primary-large" style="background-color: var(--dancheong-blue); min-width: 220px;" onclick="Exam.restartFromBeginning()">
                <span>🔁 1번부터 다시 확인하기</span>
              </button>
              <button class="btn-primary-large" style="background-color: var(--dancheong-green); min-width: 220px;" onclick="Exam.closeOverlay()">
                <span>🚪 시험 마치고 교사 화면으로</span>
              </button>
            </div>
          </div>
        </div>
      `;
    } else if (this.mode === "practice") {
      // [혼자 연습 - 사진 모드 종료 화면]
      this.overlayEl.innerHTML = `
        <div class="exam-container">
          ${this.renderExamTopbar(`🎧 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원 연습 완료`)}

          <div class="exam-finish-card">
            <img src="images/sejong-clap.png" alt="세종대왕 박수" style="height: 180px; width: auto; object-fit: contain; margin-bottom: 12px;">
            <h1 class="exam-finish-title">
              다 썼나요?<br>
              이제 공책 사진을 찍어 채점해 봐요! 📸
            </h1>
            <p style="font-size: 21px; color: var(--text-sub); margin-bottom: 32px;">
              공책 사진 한 장을 찍으면 AI가 글씨를 읽고 바로 채점해 줘요.
            </p>

            <div style="display: flex; flex-direction: column; gap: 14px; max-width: 440px; margin: 0 auto;">
              <button id="btn-practice-photo-capture" class="btn-primary-large" style="background-color: #8B5CF6; font-size: 24px; padding: 18px 24px;">
                <span>📸 공책 사진 찍어서 채점하기</span>
              </button>
            </div>
          </div>
        </div>
      `;

      document.getElementById("btn-practice-photo-capture").addEventListener("click", () => {
        this.openPhotoCapture();
      });
    } else {
      // [학생 모드 종료 화면]
      this.overlayEl.innerHTML = `
        <div class="exam-container">
          ${this.renderExamTopbar(`📝 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원 받아쓰기 시험 완료`)}

          <div class="exam-finish-card">
            <img src="images/sejong-clap.png" alt="세종대왕 박수" style="height: 180px; width: auto; object-fit: contain; margin-bottom: 12px;">
            <h1 class="exam-finish-title">
              10번까지 다 썼나요?<br>
              정말 수고 많았어요! 👏
            </h1>
            <p style="font-size: 21px; color: var(--text-sub); margin-bottom: 32px;">
              이제 공책에 쓴 내용을 선생님께 제출해 볼까요?
            </p>

            <div style="display: flex; flex-direction: column; gap: 14px; max-width: 440px; margin: 0 auto;">
              <!-- 1) 사진으로 제출하기 -->
              <button id="btn-exam-photo-submit" class="btn-primary-large" style="background-color: #8B5CF6; font-size: 24px; padding: 18px 24px;">
                <span>📸 사진으로 제출하기</span>
              </button>

              <!-- 2) 직접 입력해서 제출하기 (같은 단원으로 바로 이동) -->
              <button id="btn-exam-manual-submit" class="btn-primary-large" style="background-color: var(--dancheong-blue); font-size: 24px; padding: 18px 24px;">
                <span>✏️ 직접 입력해서 제출하기</span>
                <span>▶</span>
              </button>
            </div>
          </div>
        </div>
      `;

      // 사진 제출 클릭 시 -> 8-2 "📸 사진으로 제출하기" 시작
      document.getElementById("btn-exam-photo-submit").addEventListener("click", () => {
        this.openPhotoCapture();
      });

      // 직접 입력 제출 클릭 시
      document.getElementById("btn-exam-manual-submit").addEventListener("click", () => {
        const unitData = this.selectedUnit;
        this.closeOverlay();
        // student.html의 받아쓰기 기록하기로 해당 단원을 넘겨 이동
        if (typeof window.goToDictationInput === "function") {
          window.goToDictationInput(unitData);
        } else {
          // student.html로 리다이렉트 (파라미터 전달)
          window.location.href = `student.html?unit_no=${unitData.unit_no}&semester=${encodeURIComponent(unitData.semester)}`;
        }
      });
    }
  },

  // ==========================================
  // 9. 📸 사진으로 제출하기 (8-2)
  // ==========================================

  // 1) 카메라 열기 및 사진 선택
  openPhotoCapture() {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.capture = "environment"; // 모바일 후면 카메라 기본 실행
    fileInput.style.display = "none";
    document.body.appendChild(fileInput);

    fileInput.onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      fileInput.remove();
      if (!file) return;

      // 브라우저에서 사진을 긴 쪽 1600px, JPEG 품질 0.85로 리사이징
      try {
        const resizedDataUrl = await this.resizeImage(file, 1600, 0.85);
        this.renderPhotoPreviewStep(resizedDataUrl);
      } catch (err) {
        console.error("사진 변환 오류:", err);
        alert("사진을 불러오지 못했습니다. 다시 시도해 주세요.");
      }
    };

    fileInput.click();
  },

  // 2) 브라우저 Canvas를 이용한 이미지 리사이징 (긴 쪽 최대 1600px, JPEG 0.85)
  resizeImage(file, maxDimension = 1600, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          // 긴 쪽이 maxDimension보다 클 때 비율 맞춰 축소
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

          // JPEG base64 데이터 URL로 반환
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve(dataUrl);
        };
        img.onerror = reject;
        img.src = event.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  // 3) 찍은 사진 미리보기 화면 ([이 사진으로 보내기] [다시 찍기])
  renderPhotoPreviewStep(imageDataUrl) {
    this.currentStep = "photoPreview";
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        ${this.renderExamTopbar("📸 공책 사진 확인")}

        <!-- 사진 미리보기 카드 -->
        <div class="photo-preview-card">
          <h2 style="font-family:'Jua',sans-serif; font-size:28px; color:var(--dancheong-blue); margin-bottom:10px;">
            공책 사진이 선명하게 잘 나왔나요?
          </h2>
          <p style="font-size:18px; color:var(--text-sub); margin-bottom:20px;">
            글씨가 또렷하고 번호가 잘 보이는지 확인해 주세요.
          </p>

          <div class="photo-preview-wrap">
            <img src="${imageDataUrl}" class="photo-preview-img" alt="공책 사진 미리보기">
          </div>

          <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
            <button id="btn-photo-send" class="btn-primary-large" style="background-color:var(--dancheong-blue); font-size:24px; padding:16px 36px;">
              <span>📤 이 사진으로 보내기</span>
            </button>
            <button id="btn-photo-retake" class="btn-primary-card" style="font-size:22px; padding:16px 28px;">
              <span>📷 다시 찍기</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const btnSend = document.getElementById("btn-photo-send");
    const btnRetake = document.getElementById("btn-photo-retake");

    btnSend.addEventListener("click", () => {
      btnSend.disabled = true;
      btnRetake.disabled = true;
      btnSend.innerHTML = `<span>⏳ 보내는 중...</span>`;
      this.sendPhotoToAi(imageDataUrl);
    });

    btnRetake.addEventListener("click", () => {
      this.openPhotoCapture();
    });
  },

  // 4) "세종대왕이 글씨를 읽고 있어요…" 기다림 화면 & 서버 전송
  async sendPhotoToAi(imageDataUrl) {
    // 기다림 화면 표시 (움직이는 표시 포함)
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        ${this.renderExamTopbar("🤖 AI가 글씨를 읽는 중...")}

        <div class="photo-loading-card">
          <img 
            src="images/sejong-think.png" 
            alt="세종대왕 생각" 
            style="height: 220px; width: auto; object-fit: contain;"
          >
          <div class="ai-loading-indicator">
            <div class="ai-loading-spinner"></div>
            <div class="ai-loading-dots"><span></span><span></span><span></span></div>
          </div>
          <h2 class="photo-loading-text">
            세종대왕이 글씨를 읽고 있어요… (10초쯤 걸려요)
          </h2>
          <p style="font-size: 21px; color: var(--text-sub); margin-top: 10px;">
            공책에 적힌 글자를 하나하나 꼼꼼하게 살펴보고 있어요.<br>
            잠시만 기다려 주세요!
          </p>
        </div>
      </div>
    `;

    // 학생 인증 정보 가져오기
    const student = Session.getStudent();
    if (!student || !student.classNo || !student.studentNo) {
      alert("학생 정보를 찾을 수 없습니다. 학생 화면에서 다시 로그인해 주세요.");
      this.closeOverlay();
      return;
    }

    if (!student.pin) {
      alert("학생 확인용 암호가 저장되지 않았습니다. 번호 바꾸기로 다시 로그인해 주세요.");
      this.renderPhotoPreviewStep(imageDataUrl);
      return;
    }

    try {
      const res = await fetch("/api/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_no: student.classNo,
          student_no: student.studentNo,
          student_pin: student.pin,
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

        // 오류 시 친절한 재시도 화면 제공 (찍은 사진 유지, 버튼 다시 누를 수 있음)
        this.renderPhotoRetryStep(imageDataUrl);
        return;
      }

      const readList = await res.json();
      if (!readList || readList.length === 0) {
        console.error("글씨 인식 결과 없음 (빈 배열)");
        this.renderPhotoRetryStep(imageDataUrl);
        return;
      }

      // 읽기 성공 -> 모드에 따라 결과 화면 렌더링
      if (this.mode === "practice") {
        await this.finishPhotoPractice(imageDataUrl, readList);
      } else {
        this.renderPhotoResultStep(imageDataUrl, readList);
      }

    } catch (err) {
      console.error("사진 전송 통신 오류:", err);
      // 네트워크 예외 등 오류 시 재시도 화면 제공 (버튼 다시 활성화)
      this.renderPhotoRetryStep(imageDataUrl);
    }
  },

  // 4-1) AI 바쁨 / 오류 시 재시도 화면 (사진 보존, 버튼 다시 활성화)
  renderPhotoRetryStep(imageDataUrl) {
    this.currentStep = "photoRetry";
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        ${this.renderExamTopbar("🤖 AI 글씨 읽기 안내")}

        <div class="photo-loading-card" style="padding: 40px 24px; text-align: center;">
          <img 
            src="images/sejong-think.png" 
            alt="세종대왕 생각" 
            style="height: 200px; width: auto; object-fit: contain; margin-bottom: 16px;"
          >
          <h2 style="font-family:'Jua',sans-serif; font-size:26px; color:var(--dancheong-red); margin-bottom:12px; line-height:1.4;">
            AI 선생님이 지금 바빠요.<br>1분 뒤에 [다시 보내기]를 눌러 주세요.
          </h2>
          <p style="font-size: 19px; color: var(--text-sub); margin-bottom: 28px;">
            찍어둔 사진은 안전하게 보관되어 있으니 다시 찍지 않아도 돼요.
          </p>

          <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
            <button id="btn-photo-resend" class="btn-primary-large" style="background-color:var(--dancheong-blue); font-size:22px; padding:14px 32px;">
              <span>🔁 다시 보내기</span>
            </button>
            <button id="btn-photo-retry-retake" class="btn-primary-card" style="font-size:20px; padding:14px 24px;" onclick="Exam.openPhotoCapture()">
              <span>📷 사진 다시 찍기</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const btnResend = document.getElementById("btn-photo-resend");
    const btnRetryRetake = document.getElementById("btn-photo-retry-retake");
    btnResend.addEventListener("click", () => {
      btnResend.disabled = true;
      btnRetryRetake.disabled = true;
      btnResend.innerHTML = `<span>⏳ 다시 보내는 중...</span>`;
      this.sendPhotoToAi(imageDataUrl);
    });
  },

  // 5) 결과 화면: 자동 채점 잠정 점수, 줄별 [🙋 AI가 잘못 읽었어요], 최종 [제출하기]
  renderPhotoResultStep(imageDataUrl, readList) {
    // 1~10번 목록 구성 및 채점
    const itemsMap = new Map();
    readList.forEach(item => {
      itemsMap.set(item.no, {
        no: item.no,
        text: (item.text || "").trim(),
        unsure: Boolean(item.unsure),
        student_flag: false
      });
    });

    let aiScore = 0;
    const lineResults = [];

    for (let no = 1; no <= 10; no++) {
      const item = itemsMap.get(no) || { no, text: "(글자를 찾지 못했어요)", unsure: true, student_flag: false };
      itemsMap.set(no, item);

      // 해당 번호의 정답 문장 조회
      const unitSentence = this.unitSentences.find(s => s.sentence_no === no);
      const answerText = unitSentence ? unitSentence.answer_text.trim() : "";
      const writtenText = item.text.trim();

      // isCorrect 검사
      let isLineCorrect = false;
      let errorList = [];

      if (typeof window.isCorrect === "function") {
        isLineCorrect = window.isCorrect(answerText, writtenText);
      } else if (typeof window.classifySentence === "function") {
        errorList = window.classifySentence(answerText, writtenText);
        isLineCorrect = errorList.length === 0;
      } else {
        isLineCorrect = (answerText === writtenText);
      }

      if (!isLineCorrect && typeof window.classifySentence === "function" && errorList.length === 0) {
        errorList = window.classifySentence(answerText, writtenText);
      }

      if (isLineCorrect) {
        aiScore++;
      }

      lineResults.push({
        no,
        item,
        unitSentence,
        answerText,
        writtenText,
        isLineCorrect,
        errorList
      });
    }

    // 결과 렌더링 헬퍼
    const renderListItems = () => {
      return lineResults.map(({ no, item, isLineCorrect, errorList }) => {
        const isUnsure = item.unsure || item.text.includes("[?]");
        const isFlagged = item.student_flag;

        let itemClass = "photo-text-item";
        if (isFlagged || isUnsure) {
          itemClass += " unsure";
        }

        // 틀린 낱말 및 유형 표시
        let errorHintHtml = "";
        if (!isLineCorrect && errorList && errorList.length > 0) {
          const badges = errorList.map(err => {
            const ww = this.escapeHtml(err.written_word || "");
            const et = this.escapeHtml(err.error_type || "맞춤법");
            return `<span style="background:#FEE2E2; color:#DC2626; padding:2px 8px; border-radius:4px; font-size:14px; font-weight:700;">${ww} ➔ [${et}]</span>`;
          }).join(" ");
          errorHintHtml = `<div class="line-error-hint">틀린 낱말: ${badges}</div>`;
        }

        return `
          <div class="${itemClass}" id="exam-line-item-${no}">
            <div style="flex:1;">
              <div class="photo-text-content">
                <span class="photo-text-no">${no}.</span>
                <span class="photo-text-body">${this.escapeHtml(item.text)}</span>
                ${isLineCorrect ? `<span style="color:#059669; font-weight:800; font-size:18px; margin-left:6px;">⭕ 맞음</span>` : `<span style="color:#DC2626; font-weight:800; font-size:18px; margin-left:6px;">❌ 틀림</span>`}
              </div>
              ${errorHintHtml}
            </div>

            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
              ${isUnsure ? `<span class="photo-unsure-badge">⚠️ 선생님이 확인할 거예요</span>` : ""}
              <button 
                class="btn-ai-flag ${isFlagged ? "active" : ""}" 
                id="btn-flag-${no}" 
                onclick="Exam.toggleStudentFlag(${no})"
                title="AI가 공책과 다르게 읽었을 때 눌러 주세요"
              >
                ${isFlagged ? "🙋 확인 요청됨" : "🙋 AI가 잘못 읽었어요"}
              </button>
            </div>
          </div>
        `;
      }).join("");
    };

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        ${this.renderExamTopbar("📸 공책 사진 읽기 및 잠정 채점 결과")}

        <!-- 잠정 점수 안내 큰 상자 -->
        <div class="exam-ai-score-banner">
          <div class="exam-ai-score-title">
            AI가 읽은 글자로는 10문제 중 <span style="color:var(--dancheong-red); font-size:1.3em;">${aiScore}</span>문제 맞았어요!
          </div>
          <p class="exam-ai-score-sub">
            선생님이 확인하면 점수가 최종 확정돼요. AI가 글씨를 잘못 읽은 줄이 있다면 아래 버튼을 눌러 알려 주세요!
          </p>
        </div>

        <!-- 좌우 2열 그리드 (왼쪽: 사진, 오른쪽: AI가 읽은 글자) -->
        <div class="photo-result-grid">
          <!-- 왼쪽: 내가 찍은 사진 -->
          <div class="photo-result-left">
            <h3>
              <span>📷 내가 찍은 공책 사진</span>
            </h3>
            <div class="photo-preview-wrap" style="flex:1; max-height:none; min-height:360px;">
              <img src="${imageDataUrl}" class="photo-preview-img" alt="내 공책 사진" style="max-height:540px;">
            </div>
          </div>

          <!-- 오른쪽: 1~10번 목록 -->
          <div class="photo-result-right">
            <h3>
              <span>🤖 AI가 읽은 글자</span>
              <span style="font-size:14px; color:var(--text-sub); font-family:'Noto Sans KR',sans-serif;">(1~10번)</span>
            </h3>
            <div class="photo-text-list" id="photo-text-list-wrap">
              ${renderListItems()}
            </div>
          </div>
        </div>

        <!-- 하단 제출하기 영역 -->
        <div style="background:#FFFFFF; border:3px solid var(--card-border); border-radius:var(--radius-lg); padding:24px; text-align:center; box-shadow:var(--shadow-sm); margin-bottom:20px;">
          <p style="font-size:19px; color:var(--text-main); margin-bottom:16px;">
            확인이 끝났으면 아래 <strong>[제출하기]</strong>를 눌러 공책 사진을 선생님께 보내 주세요.
          </p>
          <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
            <button id="btn-submit-exam-photo" class="btn-primary-large" style="background-color:var(--dancheong-red); font-size:26px; padding:18px 48px; box-shadow:0 4px 14px rgba(197,60,50,0.35);">
              <span>📤 선생님께 제출하기</span>
              <span>▶</span>
            </button>
            <button class="btn-primary-card" style="font-size:20px; padding:16px 24px;" onclick="Exam.openPhotoCapture()">
              <span>📷 사진 다시 찍기</span>
            </button>
          </div>
          <!-- 오류 안내 영역 (①, ② 실패 시 표시) -->
          <div id="submit-error-msg-box" style="margin-top:16px; display:none; background:#FEF2F2; border:1px solid #FCA5A5; border-radius:8px; padding:12px 16px;">
            <div style="color:#DC2626; font-size:19px; font-weight:700;">
              저장하지 못했어요. 다시 눌러 주세요.
            </div>
            <div id="submit-error-detail" style="font-size:14px; color:#64748B; margin-top:4px; font-family:monospace;"></div>
          </div>
        </div>
      </div>
    `;

    // 인스턴스에 현재 상태 저장
    this.currentPhotoDataUrl = imageDataUrl;
    this.currentItemsMap = itemsMap;
    this.currentAiScore = aiScore;

    // 제출하기 버튼 이벤트 바인딩
    document.getElementById("btn-submit-exam-photo").addEventListener("click", () => {
      this.submitExamPhoto();
    });
  },

  // 줄마다 [🙋 AI가 잘못 읽었어요] 토글 핸들러
  toggleStudentFlag(no) {
    if (!this.currentItemsMap) return;
    const item = this.currentItemsMap.get(no);
    if (!item) return;

    item.student_flag = !item.student_flag;

    const btn = document.getElementById(`btn-flag-${no}`);
    const lineItem = document.getElementById(`exam-line-item-${no}`);

    if (btn) {
      if (item.student_flag) {
        btn.classList.add("active");
        btn.textContent = "🙋 확인 요청됨";
      } else {
        btn.classList.remove("active");
        btn.textContent = "🙋 AI가 잘못 읽었어요";
      }
    }

    if (lineItem) {
      if (item.student_flag || item.unsure) {
        lineItem.classList.add("unsure");
      } else {
        lineItem.classList.remove("unsure");
      }
    }
  },

  // [제출하기] 클릭 시 실행 (순서: ① exam_submissions -> ② exam_lines -> ③ Storage 사진 업로드)
  async submitExamPhoto() {
    const btnSubmit = document.getElementById("btn-submit-exam-photo");
    const errorBox = document.getElementById("submit-error-msg-box");
    const errorDetail = document.getElementById("submit-error-detail");

    // 오류 표시 초기화
    if (errorBox) errorBox.style.display = "none";

    // 8. 제출하기 버튼 비활성화 (두 번 저장 방지)
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = `<span>⏳ 저장 중...</span>`;
    }

    const student = Session.getStudent();
    if (!student || !student.classNo || !student.studentNo) {
      alert("학생 로그인 정보가 없습니다. 다시 로그인해 주세요.");
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `<span>📤 선생님께 제출하기</span><span>▶</span>`;
      }
      return;
    }

    const showSubmitFailure = (stepName, errMessage) => {
      if (errorBox && errorDetail) {
        errorBox.style.display = "block";
        errorDetail.textContent = `[${stepName}] ${errMessage || "알 수 없는 오류"}`;
      }
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `<span>📤 선생님께 제출하기</span><span>▶</span>`;
      }
    };

    try {
      // ----------------------------------------------------
      // 0) 제출 직전 중복 제출 여부 확인
      // ----------------------------------------------------
      const { data: existingSubs, error: existErr } = await supabaseClient
        .from("exam_submissions")
        .select("id")
        .eq("class_no", student.classNo)
        .eq("student_no", student.studentNo)
        .eq("semester", this.selectedUnit.semester)
        .eq("unit_no", this.selectedUnit.unit_no)
        .in("status", ["pending", "confirmed"])
        .limit(1);

      if (!existErr && existingSubs && existingSubs.length > 0) {
        alert("이 단원은 이미 제출했어요.");
        showSubmitFailure("중복 제출", "이 단원은 이미 제출했어요.");
        return;
      }

      // ----------------------------------------------------
      // ① exam_submissions 한 줄 저장 (먼저 photo_path 는 비워서 null)
      // ----------------------------------------------------
      const { data: subData, error: subError } = await supabaseClient
        .from("exam_submissions")
        .insert([{
          class_no: student.classNo,
          student_no: student.studentNo,
          semester: this.selectedUnit.semester,
          unit_no: this.selectedUnit.unit_no,
          source: "photo",
          ai_score: this.currentAiScore,
          photo_path: null, // 비워서 먼저 저장
          status: "pending"
        }])
        .select();

      if (subError || !subData || subData.length === 0) {
        if (subError && (subError.code === "23505" || String(subError.message || "").includes("23505"))) {
          alert("이 단원은 이미 제출했어요.");
          showSubmitFailure("중복 제출", "이 단원은 이미 제출했어요.");
          return;
        }
        const msg = subError ? subError.message : "반환된 데이터가 없습니다.";
        console.error("1단계 실패 (exam_submissions):", subError);
        showSubmitFailure("1단계: exam_submissions 저장", msg);
        return;
      }

      const submissionId = subData[0].id;

      // ----------------------------------------------------
      // ② exam_lines 10줄 저장
      // 표의 칸: id(자동), exam_id, sentence_no, sentence_id,
      // ai_text, ai_unsure, student_flag, final_text, teacher_edited, is_correct
      // ----------------------------------------------------
      const linesToInsert = [];
      for (let no = 1; no <= 10; no++) {
        const item = this.currentItemsMap.get(no) || { no, text: "", unsure: false, student_flag: false };
        const unitSentence = this.unitSentences.find(s => s.sentence_no === no);

        linesToInsert.push({
          exam_id: submissionId, // exam_submissions 표의 id
          sentence_no: Number(no),
          sentence_id: unitSentence ? unitSentence.id : null, // sentences 표의 id
          ai_text: String(item.text || ""),
          ai_unsure: Boolean(item.unsure),
          student_flag: Boolean(item.student_flag),
          final_text: null,
          teacher_edited: false,
          is_correct: null
        });
      }

      const { error: linesError } = await supabaseClient
        .from("exam_lines")
        .insert(linesToInsert);

      if (linesError) {
        console.error("2단계 실패 (exam_lines):", linesError);

        // 4. exam_lines 저장 실패 시 방금 만든 exam_submissions 한 줄 삭제 (반쪽짜리 기록 방지)
        try {
          await supabaseClient
            .from("exam_submissions")
            .delete()
            .eq("id", submissionId);
        } catch (delErr) {
          console.error("exam_submissions 롤백 삭제 오류:", delErr);
        }

        // 3. 실패 시 "저장하지 못했어요" + error.message 안내
        showSubmitFailure("2단계: exam_lines 저장", linesError.message);
        return;
      }

      // ----------------------------------------------------
      // ③ 사진을 exam-photos 보관함에 "반/번호/시간.jpg" 로 올리기
      //    (성공하면 exam_submissions.photo_path 업데이트)
      // ----------------------------------------------------
      try {
        const blob = await (await fetch(this.currentPhotoDataUrl)).blob();
        const now = new Date();
        const pad = n => String(n).padStart(2, '0');
        const timeStr = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
        const photoPath = `${student.classNo}/${student.studentNo}/${timeStr}.jpg`;

        const { error: uploadError } = await supabaseClient
          .storage
          .from("exam-photos")
          .upload(photoPath, blob, { contentType: "image/jpeg", upsert: true });

        if (!uploadError) {
          // 사진 업로드 성공 시 photo_path 업데이트
          const { error: updateErr } = await supabaseClient
            .from("exam_submissions")
            .update({ photo_path: photoPath })
            .eq("id", submissionId);

          if (updateErr) {
            console.error("photo_path 업데이트 실패:", updateErr);
          }
        } else {
          console.error("3단계 사진 업로드 실패 (계속 진행):", uploadError);
        }
      } catch (photoErr) {
        console.error("3단계 사진 처리 예외 (계속 진행):", photoErr);
      }

      // 6. 사진 올리기(③)가 실패해도 ①②가 됐으면 "제출했어요!" 로 처리
      this.renderSubmittedCompleteStep();

    } catch (err) {
      console.error("시험 제출 전체 예외:", err);
      showSubmitFailure("제출 처리 오류", err.message);
    }
  },

  // 6) 최종 제출 완료 화면 (sejong-clap.png + 안내)
  renderSubmittedCompleteStep() {
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        ${this.renderExamTopbar("🎉 받아쓰기 시험 제출 완료")}

        <div class="exam-finish-card">
          <img 
            src="images/sejong-clap.png" 
            alt="세종대왕 박수" 
            style="height: 220px; width: auto; object-fit: contain; margin-bottom: 14px;"
          >
          <h1 class="exam-finish-title" style="color:var(--dancheong-blue);">
            제출했어요!<br>
            선생님이 확인하면 결과가 기록돼요. 👏
          </h1>
          <p style="font-size: 21px; color: var(--text-sub); margin-bottom: 36px; line-height: 1.5;">
            오늘도 열심히 공부했구나!<br>
            선생님께서 공책 사진을 검토하신 뒤 최종 점수를 매겨 주실 거란다.
          </p>

          <button class="btn-primary-large" style="background-color:var(--dancheong-blue); min-width:240px; font-size:24px; padding:18px 36px;" onclick="Exam.goToStudentMenu()">
            🏠 학생 메뉴로
          </button>
        </div>
      </div>
    `;
  },

  // ==========================================
  // 10. 🎧 혼자 시험처럼 연습하기 - 채점, 저장, 결과 화면
  // ==========================================

  // 한 줄 채점 (isCorrect / classifySentence 사용, 빈 답안 방어 포함)
  gradePracticeLine(sentenceObj, rawWrittenText) {
    const answerText = (sentenceObj.answer_text || "").trim();
    const trimmed = (rawWrittenText || "").trim();
    const hasWritten = trimmed.length > 0 && trimmed !== "(글자를 찾지 못했어요)";

    let errorList = [];
    let isLineCorrect = false;

    if (hasWritten) {
      if (typeof window.classifySentence === "function") {
        errorList = window.classifySentence(answerText, trimmed);
      }
      if (typeof window.isCorrect === "function") {
        isLineCorrect = window.isCorrect(answerText, trimmed);
      } else {
        isLineCorrect = errorList.length > 0 ? false : (answerText === trimmed);
      }
    } else {
      isLineCorrect = false;
      errorList = [];
    }

    const firstErrorType = isLineCorrect
      ? null
      : (errorList.length > 0 ? (errorList[0].error_type || "기타") : "기타");

    return {
      no: sentenceObj.sentence_no,
      sentenceId: sentenceObj.id,
      sentenceObj,
      answerText,
      writtenText: hasWritten ? trimmed : "",
      isLineCorrect,
      errorList,
      firstErrorType,
      aiMisread: false
    };
  },

  // ⌨️ 타자로 연습 채점 및 저장
  async finishTypedPractice() {
    this.stopSpeech();
    this.practiceLineResults = this.unitSentences.map(s =>
      this.gradePracticeLine(s, this.typedAnswers[s.sentence_no] || "")
    );
    await this.savePracticeResults(this.practiceLineResults);
    this.renderPracticeResultStep(null);
  },

  // 📸 사진으로 연습 채점 및 저장
  async finishPhotoPractice(imageDataUrl, readList) {
    this.stopSpeech();
    const itemsMap = new Map();
    readList.forEach(item => {
      itemsMap.set(item.no, (item.text || "").trim());
    });

    // 다시 풀기일 때 학생이 원래 번호(예: 2, 5) 대신 1, 2로 썼을 경우 대비
    const hasOriginalNoMatch = this.unitSentences.some(s => itemsMap.has(s.sentence_no));

    this.practiceLineResults = this.unitSentences.map((s, idx) => {
      let text = "";
      if (itemsMap.has(s.sentence_no)) {
        text = itemsMap.get(s.sentence_no);
      } else if (this.isRetryRound && !hasOriginalNoMatch && itemsMap.has(idx + 1)) {
        text = itemsMap.get(idx + 1);
      }
      return this.gradePracticeLine(s, text);
    });

    await this.savePracticeResults(this.practiceLineResults);
    this.renderPracticeResultStep(imageDataUrl);
  },

  // practice_results 테이블에만 줄마다 저장 (성적 테이블에는 저장하지 않음)
  async savePracticeResults(lineResults) {
    if (this.practiceResultsSaved) return;
    if (!supabaseClient || !lineResults || lineResults.length === 0) return;

    const student = (typeof Session !== "undefined" && Session.getStudent) ? Session.getStudent() : null;
    if (!student || !student.classNo || !student.studentNo) return;

    const rows = lineResults.map(r => ({
      class_no: student.classNo,
      student_no: student.studentNo,
      activity: "exam_practice",
      answer_mode: this.practiceAnswerMode,
      sentence_id: r.sentenceId,
      prompt_text: r.answerText,
      written_text: r.writtenText,
      is_correct: Boolean(r.isLineCorrect),
      error_type: r.isLineCorrect ? null : (r.firstErrorType || "기타")
    }));

    try {
      const { error } = await supabaseClient
        .from("practice_results")
        .insert(rows);

      if (error) {
        console.error("practice_results 저장 실패:", error);
      } else {
        this.practiceResultsSaved = true;
      }
    } catch (err) {
      console.error("practice_results 저장 예외:", err);
    }
  },

  // 연습 채점 결과 화면 렌더링
  renderPracticeResultStep(imageDataUrl = null) {
    this.currentStep = "practiceResult";
    if (imageDataUrl !== undefined) {
      this.currentPracticePhotoUrl = imageDataUrl;
    }

    const activeLines = this.practiceLineResults.filter(l => !l.aiMisread);
    const totalScored = activeLines.length;
    const correctScored = activeLines.filter(l => l.isLineCorrect).length;
    const excludedCount = this.practiceLineResults.length - totalScored;
    const wrongActiveLines = activeLines.filter(l => !l.isLineCorrect);

    const isPhoto = this.practiceAnswerMode === "photo";
    const isAllRight = totalScored > 0 && correctScored === totalScored;
    const sejongSrc = "images/sejong-clap.png";
    const sejongAlt = "세종대왕 칭찬";
    const praiseLine = isAllRight
      ? "참 잘했구나! 모두 맞힌 네가 정말 자랑스러워. 👏"
      : "끝까지 다 풀었구나! 스스로 공부한 네가 참 대견해. 👏";

    const linesHtml = this.practiceLineResults.map(r => {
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

      // 틀린 줄일 때: 바른 문장 · 쓴 문장 · 유형 이름표
      let bodyHtml = "";
      if (r.aiMisread) {
        bodyHtml = `
          <div class="practice-line-row">
            <span class="practice-line-label">바른 문장</span>
            <span class="practice-line-sentence" style="color:var(--text-sub);">${this.escapeHtml(r.answerText)}</span>
          </div>
          <div class="practice-line-row" style="margin-top:4px;">
            <span class="practice-line-label">AI가 읽은 글자</span>
            <span class="practice-line-sentence" style="color:var(--text-sub);">${this.escapeHtml(r.writtenText || "(적지 않았어요)")}</span>
          </div>
        `;
      } else if (r.isLineCorrect) {
        bodyHtml = `
          <div class="practice-line-row">
            <span class="practice-line-label">바른 문장</span>
            <span class="practice-line-sentence" style="color:#166534;">${this.escapeHtml(r.answerText)}</span>
          </div>
        `;
      } else {
        const typeTags = (r.errorList && r.errorList.length > 0)
          ? r.errorList.map(err => `<span class="error-type-tag">${this.escapeHtml(err.error_type || "기타")}</span>`).join(" ")
          : `<span class="error-type-tag">기타</span>`;

        const wordDiffsHtml = (r.errorList && r.errorList.length > 0)
          ? r.errorList.map(err => {
              const ww = err.written_word ? this.escapeHtml(err.written_word) : "(빠짐)";
              const cw = err.correct_word ? this.escapeHtml(err.correct_word) : "(없음)";
              return `<span class="word-diff-chip"><span class="word-diff-wrong">${ww}</span> <span class="word-diff-arrow">➔</span> <span class="word-diff-correct">${cw}</span></span>`;
            }).join(" ")
          : "";

        bodyHtml = `
          <div class="practice-line-row">
            <span class="practice-line-label answer">바른 문장</span>
            <span class="practice-line-sentence" style="color:#166534;">${this.escapeHtml(r.answerText)}</span>
          </div>
          <div class="practice-line-row" style="margin-top:6px;">
            <span class="practice-line-label mine">내가 쓴 문장</span>
            <span class="practice-line-sentence" style="color:#9A3412;">${this.escapeHtml(r.writtenText || "(적지 않았어요)")}</span>
          </div>
          ${wordDiffsHtml ? `
            <div class="practice-line-diffs">
              <span style="font-size:16px; font-weight:700; color:var(--text-sub);">틀린 단어 ➔ 정답:</span>
              ${wordDiffsHtml}
            </div>
          ` : ""}
          <div class="practice-line-tags">
            <span style="font-size:16px; font-weight:700; color:var(--text-sub);">틀린 유형:</span>
            ${typeTags}
          </div>
        `;
      }

      const flagBtnHtml = isPhoto ? `
        <button
          class="btn-ai-flag ${r.aiMisread ? "active" : ""}"
          onclick="Exam.togglePracticeAiMisread(${r.no})"
        >
          ${r.aiMisread ? "↩️ 다시 점수에 넣기" : "🙋 AI가 잘못 읽었어요"}
        </button>
      ` : "";

      return `
        <div class="${cardClass}" id="practice-result-item-${r.no}">
          <div class="practice-line-head">
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <span class="practice-line-no">${r.no}번</span>
              ${statusHtml}
            </div>
            ${flagBtnHtml}
          </div>
          ${bodyHtml}
        </div>
      `;
    }).join("");

    const aiNoticeHtml = isPhoto ? `
      <div class="practice-ai-notice">
        🤖 <strong>AI가 글씨를 잘못 읽었을 수도 있어요.</strong><br>
        공책에 쓴 글씨와 다르게 읽힌 줄이 있다면 <strong>[🙋 AI가 잘못 읽었어요]</strong>를 눌러 점수에서 뺄 수 있어요.
      </div>
    ` : "";

    const excludedNoteHtml = excludedCount > 0
      ? `<div style="font-size:18px; color:#92400E; font-weight:700; margin-top:6px;">(AI가 잘못 읽은 ${excludedCount}문제는 점수에서 뺐어요)</div>`
      : "";

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        ${this.renderExamTopbar(`🎧 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원 연습 결과`)}

        <div class="practice-top-pill" style="margin-bottom: 14px;">
          💡 연습이라 성적에 들어가지 않아요
        </div>

        <div class="card" style="margin-bottom: 24px;">
          <div style="text-align: center; padding-bottom: 18px; border-bottom: 2px dashed var(--card-border); margin-bottom: 20px;">
            <img
              src="${sejongSrc}"
              alt="${sejongAlt}"
              style="height: 150px; width: auto; object-fit: contain; margin-bottom: 10px;"
              onerror="this.style.display='none';"
            >
            <p style="font-family:'Jua',sans-serif; font-size:22px; color:var(--dancheong-green); margin-bottom:8px;">
              ${praiseLine}
            </p>
            <div class="practice-score-headline" id="practice-score-headline">
              ${totalScored}문제 중 <span style="color:var(--dancheong-red);">${correctScored}</span>문제!
            </div>
            ${excludedNoteHtml}
          </div>

          ${aiNoticeHtml}

          <div class="practice-result-list">
            ${linesHtml}
          </div>

          <!-- 끝 화면 버튼들 -->
          <div class="practice-end-actions">
            ${wrongActiveLines.length > 0 ? `
              <button id="btn-practice-retry-wrong" class="btn-primary-large" style="background-color: var(--dancheong-red);">
                <span>🔁 틀린 문장만 다시 (${wrongActiveLines.length}문제)</span>
              </button>
            ` : ""}
            <button id="btn-practice-other-unit" class="btn-primary-large" style="background-color: var(--dancheong-blue);">
              <span>📚 다른 단원</span>
            </button>
            <button id="btn-practice-to-menu" class="btn-primary-large" style="background-color: var(--dancheong-green);">
              <span>🏠 학생 메뉴로</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const btnRetry = document.getElementById("btn-practice-retry-wrong");
    if (btnRetry) {
      btnRetry.addEventListener("click", () => this.retryWrongPractice());
    }
    document.getElementById("btn-practice-other-unit").addEventListener("click", () => this.chooseAnotherUnit());
    document.getElementById("btn-practice-to-menu").addEventListener("click", () => this.goToStudentMenu());
  },

  // 사진 연습 결과에서 [🙋 AI가 잘못 읽었어요] 토글 (점수에서 빼기/넣기)
  togglePracticeAiMisread(sentenceNo) {
    const line = this.practiceLineResults.find(l => l.no === sentenceNo);
    if (!line) return;
    line.aiMisread = !line.aiMisread;
    this.renderPracticeResultStep(this.currentPracticePhotoUrl);
  },

  // [틀린 문장만 다시] 클릭 시
  retryWrongPractice() {
    const wrongSentences = this.practiceLineResults
      .filter(l => !l.aiMisread && !l.isLineCorrect)
      .map(l => l.sentenceObj)
      .filter(Boolean);

    if (wrongSentences.length === 0) return;

    this.unitSentences = wrongSentences;
    this.isRetryRound = true;
    this.typedAnswers = {};
    this.practiceLineResults = [];
    this.practiceResultsSaved = false;
    this.currentIndex = 0;

    if (this.practiceAnswerMode === "photo") {
      this.renderPromiseStep();
    } else {
      this.renderExamPlayStep();
    }
  },

  // [다른 단원] 클릭 시
  chooseAnotherUnit() {
    this.closeOverlay();
    if (this.practiceCallbacks && typeof this.practiceCallbacks.onChooseAnotherUnit === "function") {
      this.practiceCallbacks.onChooseAnotherUnit();
    }
  },

  // 1번 문장부터 다시 시작
  restartFromBeginning() {
    this.currentIndex = 0;
    this.renderExamPlayStep();
  },

  // HTML XSS 방지 유틸리티
  escapeHtml(text) {
    if (!text) return "";
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
};

window.Exam = Exam;
