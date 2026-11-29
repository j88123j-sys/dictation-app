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
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <!-- 상단 헤더 바 -->
        <div class="exam-topbar">
          <div class="exam-unit-title">📸 공책 사진 확인</div>
          <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 닫기</button>
        </div>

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

    document.getElementById("btn-photo-send").addEventListener("click", () => {
      this.sendPhotoToAi(imageDataUrl);
    });

    document.getElementById("btn-photo-retake").addEventListener("click", () => {
      this.openPhotoCapture();
    });
  },

  // 4) "AI가 글씨를 읽고 있어요…" 기다림 화면 & 서버 전송
  async sendPhotoToAi(imageDataUrl) {
    // 기다림 화면 표시
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <div class="exam-topbar">
          <div class="exam-unit-title">🤖 AI가 글씨를 읽는 중...</div>
          <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 닫기</button>
        </div>

        <div class="photo-loading-card">
          <img 
            src="images/sejong-think.png" 
            alt="세종대왕 생각" 
            style="height: 220px; width: auto; object-fit: contain;"
          >
          <h2 class="photo-loading-text">
            AI가 글씨를 읽고 있어요… ⏳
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
      this.closeOverlay();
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
        let errMsg = "사진을 읽지 못했습니다.";
        try {
          const errData = await res.json();
          if (errData && errData.error) errMsg = errData.error;
        } catch (e) {
          if (res.status === 404) {
            errMsg = "서버 함수(/api/read)를 찾을 수 없습니다. Cloudflare Pages에 배포된 사이트에서 확인해 주세요.";
          }
        }
        alert("⚠️ " + errMsg);
        // 실패 시 미리보기 화면으로 복귀
        this.renderPhotoPreviewStep(imageDataUrl);
        return;
      }

      const readList = await res.json();
      if (!readList || readList.length === 0) {
        alert("사진에서 글자를 찾지 못했습니다. 사진을 더 밝고 선명하게 다시 찍어 주세요.");
        this.renderPhotoPreviewStep(imageDataUrl);
        return;
      }

      // 읽기 성공 -> 결과 화면 렌더링
      this.renderPhotoResultStep(imageDataUrl, readList);

    } catch (err) {
      console.error("사진 전송 통신 오류:", err);
      alert("⚠️ 서버와 통신할 수 없습니다. 배포된 사이트에서 열었는지 확인해 주세요.");
      this.renderPhotoPreviewStep(imageDataUrl);
    }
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
        <div class="exam-topbar">
          <div class="exam-unit-title">📸 공책 사진 읽기 및 잠정 채점 결과</div>
          <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 닫기</button>
        </div>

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

  // [제출하기] 클릭 시 실행 (Storage 업로드 + exam_submissions + exam_lines)
  async submitExamPhoto() {
    const btnSubmit = document.getElementById("btn-submit-exam-photo");
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = `<span>⏳ 사진과 결과를 제출하고 있어요...</span>`;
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

    try {
      // 1. 사진(DataURL)을 Blob으로 변환
      const blob = await (await fetch(this.currentPhotoDataUrl)).blob();

      // 파일 경로: "반/번호/시간.jpg"
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const timeStr = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const photoPath = `${student.classNo}/${student.studentNo}/${timeStr}.jpg`;

      // 2. exam-photos 보관함에 사진 업로드
      const { error: uploadError } = await supabaseClient
        .storage
        .from("exam-photos")
        .upload(photoPath, blob, { contentType: "image/jpeg", upsert: true });

      if (uploadError) {
        console.warn("Storage 사진 업로드 경고:", uploadError);
        // 혹시 스토리지 권한이 없더라도 DB 저장은 계속 시도
      }

      // 3. exam_submissions 한 줄 추가 (status = 'pending')
      const { data: subData, error: subError } = await supabaseClient
        .from("exam_submissions")
        .insert([{
          class_no: student.classNo,
          student_no: student.studentNo,
          semester: this.selectedUnit.semester,
          unit_no: this.selectedUnit.unit_no,
          ai_score: this.currentAiScore,
          photo_path: photoPath,
          status: "pending"
        }])
        .select();

      if (subError) {
        console.error("exam_submissions 저장 실패:", subError);
        alert("제출 정보를 저장하지 못했습니다: " + (subError.message || "권한 오류"));
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = `<span>📤 선생님께 제출하기</span><span>▶</span>`;
        }
        return;
      }

      const submissionId = subData?.[0]?.id;

      // 4. exam_lines 10줄 추가
      const linesToInsert = [];
      for (let no = 1; no <= 10; no++) {
        const item = this.currentItemsMap.get(no) || { no, text: "", unsure: false, student_flag: false };
        const unitSentence = this.unitSentences.find(s => s.sentence_no === no);

        linesToInsert.push({
          submission_id: submissionId,
          sentence_no: no,
          sentence_id: unitSentence ? unitSentence.id : null,
          ai_text: item.text,
          ai_unsure: Boolean(item.unsure),
          student_flag: Boolean(item.student_flag)
        });
      }

      const { error: linesError } = await supabaseClient
        .from("exam_lines")
        .insert(linesToInsert);

      if (linesError) {
        console.warn("exam_lines 저장 경고:", linesError);
      }

      // 5. 완료 화면 렌더링
      this.renderSubmittedCompleteStep();

    } catch (err) {
      console.error("시험 사진 제출 예외:", err);
      alert("제출 중 오류가 발생했습니다: " + err.message);
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `<span>📤 선생님께 제출하기</span><span>▶</span>`;
      }
    }
  },

  // 6) 최종 제출 완료 화면 (sejong-clap.png + 안내)
  renderSubmittedCompleteStep() {
    this.overlayEl.innerHTML = `
      <div class="exam-container">
        <div class="exam-topbar">
          <div class="exam-unit-title">🎉 받아쓰기 시험 제출 완료</div>
          <button class="btn-exam-close" onclick="Exam.closeOverlay()">✕ 닫기</button>
        </div>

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

          <button class="btn-primary-large" style="background-color:var(--dancheong-blue); min-width:240px; font-size:24px; padding:18px 36px;" onclick="Exam.closeOverlay()">
            🏠 학생 메뉴로 돌아가기
          </button>
        </div>
      </div>
    `;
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
