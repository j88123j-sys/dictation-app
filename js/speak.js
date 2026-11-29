// js/speak.js - 공통 음성 합성 (Web Speech API) 모듈
// study.html과 practice.html에서 함께 사용합니다.

const Speak = {
  currentUtterance: null,

  // 1. 브라우저 지원 여부 확인
  isSupported() {
    return ("speechSynthesis" in window) && ("SpeechSynthesisUtterance" in window);
  },

  // 2. 인앱 브라우저(카카오톡, 네이버, 인스타그램 등) 감지
  isInAppBrowser() {
    const ua = (navigator.userAgent || "").toLowerCase();
    return /kakaotalk|naver|instagram|fban|fbav|line|snapchat/.test(ua);
  },

  // 3. 인앱 브라우저 또는 미지원 브라우저 안내 배너 표시
  initNotice(containerSelector = ".container") {
    const container = document.querySelector(containerSelector) || document.body;

    // 브라우저가 음성 합성을 지원하지 않을 때
    if (!this.isSupported()) {
      const banner = document.createElement("div");
      banner.className = "speech-inapp-banner speech-banner-warning";
      banner.innerHTML = `
        <span class="speech-banner-icon">⚠️</span>
        <span>이 브라우저에서는 소리가 나지 않아요. 크롬(Chrome)이나 사파리(Safari) 브라우저를 이용해 주세요.</span>
      `;
      container.prepend(banner);
      return;
    }

    // 카카오톡, 네이버, 인스타그램 인앱 브라우저로 접속했을 때
    if (this.isInAppBrowser()) {
      const banner = document.createElement("div");
      banner.className = "speech-inapp-banner";
      banner.innerHTML = `
        <span class="speech-banner-icon">🔊</span>
        <span>소리를 들으려면 오른쪽 위 메뉴(<strong>⋮</strong> 또는 <strong>···</strong>)에서 <strong>'다른 브라우저로 열기'</strong>를 눌러 주세요.</span>
      `;
      container.prepend(banner);
    }
  },

  // 4. 소리 내어 읽기
  // options: { rate = 0.8, onStart, onEnd, onError }
  speak(text, options = {}) {
    if (!this.isSupported()) {
      const msg = "이 브라우저에서는 소리가 나지 않아요.";
      console.warn(msg);
      if (options.onError) options.onError(new Error(msg));
      if (options.onEnd) options.onEnd();
      return;
    }

    // 말하기 전에 이전 음성 즉시 취소
    window.speechSynthesis.cancel();

    if (!text || String(text).trim() === "") {
      if (options.onEnd) options.onEnd();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(String(text).trim());
    utterance.lang = "ko-KR";
    // rate: 0.8(기본), 0.6(천천히 다시) 등
    utterance.rate = options.rate !== undefined ? options.rate : 0.8;
    utterance.pitch = 1.0;

    // 한국어 목소리 설정 (목록이 비어 있어도 멈추지 않고 기본 음성으로 말함)
    try {
      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        const koVoice = voices.find(v => v.lang && (v.lang.startsWith("ko") || v.lang.includes("KR")));
        if (koVoice) {
          utterance.voice = koVoice;
        }
      }
    } catch (e) {
      console.warn("목소리 목록 조회 예외:", e);
    }

    utterance.onstart = () => {
      if (options.onStart) options.onStart();
    };

    utterance.onend = () => {
      this.currentUtterance = null;
      if (options.onEnd) options.onEnd();
    };

    utterance.onerror = (e) => {
      console.warn("음성 재생 중 오류 발생:", e);
      this.currentUtterance = null;
      if (options.onError) options.onError(e);
      if (options.onEnd) options.onEnd(e);
    };

    this.currentUtterance = utterance;

    // 버튼을 누른 순간 바로 재생
    window.speechSynthesis.speak(utterance);
  },

  // 5. 음성 즉시 멈추기
  stop() {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
      this.currentUtterance = null;
    }
  }
};

window.Speak = Speak;
