// js/exam.js - 받아쓰기 시험 모드 공통 모듈 (교사 화면 & 학생 화면 공용)

const Exam = {
  mode: "student",               // "teacher" | "student"
  overlayEl: null,               // 시험 화면 오버레이 DOM
  allSentences: [],              // 전체 140개 문장 캐시
  currentSemester: "1학기",      // 1학기 / 2학기
  selectedUnit: null,            // { semester, unit_no, unit_title }
  unitSentences: [],             // 현재 단원의 10개 문장
  currentIndex: 0,               // 현재 문장 인덱스 (0~9)
  
  speechTimer: null,             // 3초 대기 타이머
  isSpeechCancelled: false,      // 음성 취소 플래그

  // 1. 시험 모드 시작 진입점
  // mode: "teacher" 또는 "student"
  async start(mode = "student") {
    this.mode = mode;
    this.stopSpeech();
    this.createOverlay();

    // 문장 데이터 로드 (필요시 Supabase에서 조회)
    await this.ensureSentencesLoaded();

    // 1단계: 단원 선택 화면 열기
    this.renderUnitSelectStep();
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
    const isTeacher = this.mode === "teacher";
    const headerTitle = isTeacher ? "📢 교실 받아쓰기 시험 진행" : "📝 혼자 받아쓰기 시험 보기";
    const descText = "시험 볼 단원을 선택해 주세요.";

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        <div class="exam-topbar">
          <div class="exam-unit-title">${headerTitle}</div>
          <div class="exam-top-actions">
            <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 닫기</button>
          </div>
        </div>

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

      btn.innerHTML = `
        <span>${unitNo}. ${this.escapeHtml(unitTitle)}</span>
        <span style="opacity: 0.85;">▶</span>
      `;

      btn.addEventListener("click", () => {
        this.selectUnit(this.currentSemester, unitNo, unitTitle);
      });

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

  // 5. 2단계: "공책에 쓰는 약속" 카드 (학생 모드 전용)
  renderPromiseStep() {
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        <div class="exam-topbar">
          <div class="exam-unit-title">
            🏫 4학년 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원: ${this.escapeHtml(this.selectedUnit.unit_title)}
          </div>
          <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 시험 닫기</button>
        </div>

        <!-- 공책에 쓰는 약속 카드 -->
        <div class="exam-promise-card">
          <h2 class="exam-promise-title">📒 받아쓰기 공책에 쓰는 약속</h2>
          <div class="exam-promise-list">
            <div class="exam-promise-item">
              <span class="exam-promise-num">1</span>
              <span>줄 맨 앞에 번호와 점(1. 2. …)을 꼭 써요</span>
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
            <div class="exam-promise-item">
              <span class="exam-promise-num">5</span>
              <span>개인정보를 위해 이름은 사진에 나오지 않게 해요</span>
            </div>
          </div>

          <div style="text-align: center;">
            <button id="btn-promise-ok" class="btn-primary-large" style="font-size: 26px; padding: 18px 48px; background-color: var(--dancheong-blue);">
              <span>🤙 약속 확인했어요! 시험 시작</span>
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

  // 6. 3단계: 시험 문제 진행 화면 (1~10번 문장)
  renderExamPlayStep() {
    this.stopSpeech();
    const sentenceObj = this.unitSentences[this.currentIndex];
    const sentenceNo = sentenceObj ? sentenceObj.sentence_no : (this.currentIndex + 1);
    const isFirst = this.currentIndex === 0;
    const isLast = this.currentIndex === this.unitSentences.length - 1;

    const isTeacher = this.mode === "teacher";

    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        <div class="exam-topbar">
          <div class="exam-unit-title">
            ${isTeacher ? "📢 [교사용 TV 모드]" : "📝 [받아쓰기 시험]"} ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원: ${this.escapeHtml(this.selectedUnit.unit_title)}
          </div>
          <div class="exam-top-actions">
            <button class="btn-exam-fullscreen" onclick="Exam.toggleFullscreen()">🖥️ 전체 화면</button>
            <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 시험 닫기</button>
          </div>
        </div>

        <!-- 중앙 메인 카드 (문장 글자는 절대 표시하지 않음!) -->
        <div class="exam-main-card">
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
            <button id="btn-exam-repeat" class="btn-exam-repeat" title="한 번 더 읽기">
              <span>🔁 한 번 더</span>
            </button>
            <button id="btn-exam-slow" class="btn-exam-slow" title="천천히 읽기">
              <span>🐢 천천히</span>
            </button>
          </div>

          <!-- 이전 / 다음 문장 이동 네비게이션 -->
          <div class="exam-nav-row">
            <button id="btn-exam-prev" class="btn-exam-prev" ${isFirst ? "disabled" : ""}>
              <span>◀ 이전 문장</span>
            </button>
            <button id="btn-exam-next" class="btn-exam-next">
              <span>${isLast ? "시험 마치기 ▶" : "다음 문장 ▶"}</span>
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
      if (this.currentIndex > 0) {
        this.currentIndex--;
        this.renderExamPlayStep();
      }
    });

    btnNext.addEventListener("click", () => {
      if (isLast) {
        this.renderFinishedStep();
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
    const isTeacher = this.mode === "teacher";

    if (isTeacher) {
      // [교사 모드 종료 화면]
      this.overlayEl.innerHTML = `
        <div class="exam-container">
          <div class="exam-topbar">
            <div class="exam-unit-title">📢 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원 받아쓰기 시험 완료</div>
            <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 시험 닫기</button>
          </div>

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
    } else {
      // [학생 모드 종료 화면]
      this.overlayEl.innerHTML = `
        <div class="exam-container">
          <div class="exam-topbar">
            <div class="exam-unit-title">📝 ${this.selectedUnit.semester} ${this.selectedUnit.unit_no}단원 받아쓰기 시험 완료</div>
            <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 닫기</button>
          </div>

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

      // 사진 제출 클릭 시
      document.getElementById("btn-exam-photo-submit").addEventListener("click", () => {
        alert("📸 '사진으로 제출하기'는 곧 열려요! 조금만 기다려 주세요. ⏳");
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
