/*
 * classify.js — 받아쓰기 틀린 유형 자동 분류
 *
 * 쓰는 법:
 *   const errors = classifySentence("연못이 너무 넓어서", "연못이 너무널어서");
 *   // → [ { correct_word: "너무 넓어서", written_word: "너무널어서", error_type: "띄어쓰기" }, ... ]
 *
 * 브라우저에서 <script src="js/classify.js"></script> 로 불러오면
 * window.classifySentence 를 쓸 수 있습니다.
 *
 * 유형(GEMINI.md와 같음):
 *   문장부호, 띄어쓰기, 헷갈리는 말, 소리 나는 대로, 겹받침, 받침, 된소리, 모음, 기타
 */
(function (global) {
  "use strict";

  // ---------- 한글 자모 분해/조합 ----------
  const CHO = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
  const JUNG = ["ㅏ","ㅐ","ㅑ","ㅒ","ㅓ","ㅔ","ㅕ","ㅖ","ㅗ","ㅘ","ㅙ","ㅚ","ㅛ","ㅜ","ㅝ","ㅞ","ㅟ","ㅠ","ㅡ","ㅢ","ㅣ"];
  const JONG = ["","ㄱ","ㄲ","ㄳ","ㄴ","ㄵ","ㄶ","ㄷ","ㄹ","ㄺ","ㄻ","ㄼ","ㄽ","ㄾ","ㄿ","ㅀ","ㅁ","ㅂ","ㅄ","ㅅ","ㅆ","ㅇ","ㅈ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
  const DOUBLE_JONG = new Set(["ㄳ","ㄵ","ㄶ","ㄺ","ㄻ","ㄼ","ㄽ","ㄾ","ㄿ","ㅀ","ㅄ"]);

  function isHangul(ch) { const c = ch.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3; }
  function split(ch) {
    if (!isHangul(ch)) return null;
    const n = ch.charCodeAt(0) - 0xac00;
    return { cho: CHO[Math.floor(n / 588)], jung: JUNG[Math.floor((n % 588) / 28)], jong: JONG[n % 28] };
  }
  function join(cho, jung, jong) {
    return String.fromCharCode(0xac00 + CHO.indexOf(cho) * 588 + JUNG.indexOf(jung) * 28 + JONG.indexOf(jong || ""));
  }

  // ---------- 소리 나는 대로(표준 발음 근사) ----------
  // 겹받침이 뒤 모음과 만날 때: 앞에 남는 받침, 뒤로 넘어가는 소리
  const DOUBLE_SPLIT = { "ㄳ":["ㄱ","ㅅ"], "ㄵ":["ㄴ","ㅈ"], "ㄶ":["ㄴ","ㅎ"], "ㄺ":["ㄹ","ㄱ"], "ㄻ":["ㄹ","ㅁ"],
    "ㄼ":["ㄹ","ㅂ"], "ㄽ":["ㄹ","ㅅ"], "ㄾ":["ㄹ","ㅌ"], "ㄿ":["ㄹ","ㅍ"], "ㅀ":["ㄹ","ㅎ"], "ㅄ":["ㅂ","ㅅ"] };
  const ASPIRATE = { "ㄱ":"ㅋ", "ㄷ":"ㅌ", "ㅂ":"ㅍ", "ㅈ":"ㅊ" };
  const TENSE = { "ㄱ":"ㄲ", "ㄷ":"ㄸ", "ㅂ":"ㅃ", "ㅅ":"ㅆ", "ㅈ":"ㅉ" };
  // 받침의 대표음
  const REP = { "ㄲ":"ㄱ","ㅋ":"ㄱ","ㄳ":"ㄱ","ㄺ":"ㄱ","ㅅ":"ㄷ","ㅆ":"ㄷ","ㅈ":"ㄷ","ㅊ":"ㄷ","ㅌ":"ㄷ","ㅎ":"ㄷ",
    "ㅍ":"ㅂ","ㅄ":"ㅂ","ㄿ":"ㅂ","ㄵ":"ㄴ","ㄶ":"ㄴ","ㄼ":"ㄹ","ㄽ":"ㄹ","ㄾ":"ㄹ","ㅀ":"ㄹ","ㄻ":"ㅁ" };

  // 두 글자(a, b) 사이의 소리 변화. [[앞, 뒤], ...] 후보 목록, 바뀌지 않으면 null
  function soundChange(a, b) {
    const A = split(a), Bs = split(b);
    if (!A || !Bs || !A.jong) return null;
    let j = A.jong, c = Bs.cho;
    if (c === "ㅇ") {                                   // 연음 (같은 받침이 뒤로 넘어감)
      if (j === "ㅇ") return null;
      if (j === "ㅎ") return null;                      // 낳아요→나아요 는 '받침'으로 봄
      if ((j === "ㄷ" || j === "ㅌ") && Bs.jung === "ㅣ") // 구개음화: 같이→가치, 해돋이→해도지
        return [[join(A.cho, A.jung, ""), join(j === "ㄷ" ? "ㅈ" : "ㅊ", "ㅣ", Bs.jong)]];
      if (j === "ㄶ" || j === "ㅀ") {                    // 많은→마는, 끓이고→끄리고 (ㅎ은 소리 안 남)
        return [[join(A.cho, A.jung, ""), join(j === "ㄶ" ? "ㄴ" : "ㄹ", Bs.jung, Bs.jong)]];
      }
      if (DOUBLE_SPLIT[j]) {
        const [stay, go] = DOUBLE_SPLIT[j];
        const opts = [[join(A.cho, A.jung, stay), join(go, Bs.jung, Bs.jong)]];   // 없이→업시
        if (go === "ㅅ") opts.push([join(A.cho, A.jung, stay), join("ㅆ", Bs.jung, Bs.jong)]); // 없이→업씨
        return opts;
      }
      return [[join(A.cho, A.jung, ""), join(j, Bs.jung, Bs.jong)]];
    }
    if (c === "ㅎ" && (j === "ㄺ" || j === "ㄼ" || j === "ㄵ")) {   // 밝혀→발켜, 앉히다→안치다
      const [stay, go] = DOUBLE_SPLIT[j];
      return [[join(A.cho, A.jung, stay), join(ASPIRATE[go], Bs.jung, Bs.jong)]];
    }
    if (c === "ㅎ" && (j === "ㅈ" || j === "ㅊ")) {     // 맺혔어→매쳤어
      return [[join(A.cho, A.jung, ""), join("ㅊ", Bs.jung, Bs.jong)]];
    }
    if (c === "ㅎ" && ASPIRATE[REP[j] || j]) {            // 격음화: 축하→추카
      const base = REP[j] || j;
      return [[join(A.cho, A.jung, ""), join(ASPIRATE[base], Bs.jung, Bs.jong)]];
    }
    if ((j === "ㅎ" || j === "ㄶ" || j === "ㅀ") && ASPIRATE[c]) { // 놓고→노코, 않고→안코
      const stay = j === "ㅎ" ? "" : (j === "ㄶ" ? "ㄴ" : "ㄹ");
      return [[join(A.cho, A.jung, stay), join(ASPIRATE[c], Bs.jung, Bs.jong)]];
    }
    const r = REP[j] || j;
    if ((c === "ㄴ" || c === "ㅁ") && (r === "ㄱ" || r === "ㄷ" || r === "ㅂ")) { // 비음화: 앞머리→암머리
      const nasal = { "ㄱ":"ㅇ", "ㄷ":"ㄴ", "ㅂ":"ㅁ" }[r];
      return [[join(A.cho, A.jung, nasal), b]];
    }
    if ((j === "ㅁ" || j === "ㅇ") && c === "ㄹ") {     // 정리→정니, 침략→침냑
      return [[a, join("ㄴ", Bs.jung, Bs.jong)]];
    }
    if ((j === "ㄴ" && c === "ㄹ") || (j === "ㄹ" && c === "ㄴ")) {       // 유음화: 실내→실래, 관람→괄람
      return [[join(A.cho, A.jung, "ㄹ"), join("ㄹ", Bs.jung, Bs.jong)]];
    }
    if ((r === "ㄱ" || r === "ㄷ" || r === "ㅂ") && TENSE[c]) {          // 경음화: 먹기→먹끼, 급식→급씩
      return [[a, join(TENSE[c], Bs.jung, Bs.jong)]];
    }
    return null;
  }

  // 낱말에 소리 변화를 "일부 또는 전부" 적용한 모든 형태
  function soundForms(word) {
    const chars = [...word];
    const results = new Set();
    function walk(arr, i, changed) {
      if (i >= arr.length - 1) { if (changed) results.add(arr.join("")); return; }
      walk(arr, i + 1, changed);
      const opts = soundChange(arr[i], arr[i + 1]) || [];
      for (const ch of opts) { const next = arr.slice(); next[i] = ch[0]; next[i + 1] = ch[1]; walk(next, i + 1, true); }
    }
    if (chars.length <= 10) walk(chars, 0, false);
    return results;
  }

  // ---------- 헷갈리는 말 (바른 부분 → 자주 틀리는 부분) ----------
  const CONFUSABLES = [
    ["웬","왠"], ["왠지","웬지"], ["웬만","왠만"],
    ["돼","되"], ["되","돼"], ["됐","됬"], ["될","됄"], ["뒀","됬"],
    ["봬","뵈"], ["뵈","봬"], ["뵐게","뵐께"],
    ["금세","금새"], ["며칠","몇일"], ["안팎","안밖"], ["이파리","잎파리"], ["송두리째","송두리채"],
    ["설레","설레이"], ["이따가","있다가"], ["어떡해","어떻해"], ["걔","개"], ["걔","계"],
    ["든지","던지"], ["던지","든지"], ["든","던"], ["던","든"],
    ["번번이","번번히"], ["천천히","천천이"], ["깨끗이","깨끗히"], ["알다시피","알다싶이"],
    ["하려고","할려고"], ["하려면","할려면"], ["주십시오","주십시요"],
    ["잃","잊"], ["잊","잃"], ["들르","들리"], ["나았","낳았"], ["붙여","부쳐"],
    ["눈곱","눈꼽"], ["서투르","서툴르"], ["윗","웃"], ["나흘째","나흘채"], ["채","체"],
    ["네","니"], ["아기","애기"], ["불려","불러"], ["되므로","돼므로"], ["되어","돼어"]
  ];
  function isConfusable(w, s) {
    return CONFUSABLES.some(([good, bad]) => w.includes(good) && w.replace(good, bad) === s);
  }


  // ---------- 둘 다 표준어로 인정하는 말 (복수 표준어·준말) ----------
  // 바른 문장에 왼쪽이 있고 학생이 오른쪽으로 써도(또는 반대로) 정답
  const ACCEPTED = [
    ["가엾", "가엽"], ["삐뚤빼뚤", "삐뚤삐뚤"], ["여쭈어", "여쭤"], ["되어", "돼"], ["되었", "됐"],
    ["주었", "줬"], ["두었", "뒀"], ["보았", "봤"], ["하였", "했"]
  ];
  function isAcceptedVariant(w, s) {
    return ACCEPTED.some(([a, b]) => (w.includes(a) && w.replace(a, b) === s) || (w.includes(b) && w.replace(b, a) === s));
  }

  // ---------- 낱말 하나 분류 ----------
  const TENSE_PAIRS = new Set(["ㄱㄲ","ㄷㄸ","ㅂㅃ","ㅅㅆ","ㅈㅉ","ㄱㅋ","ㄷㅌ","ㅂㅍ","ㅈㅊ","ㄲㅋ","ㄸㅌ","ㅃㅍ","ㅉㅊ"]);
  const ORDER = ["겹받침", "받침", "된소리", "모음"];

  function classifyWord(w, s) {
    if (w === s) return null;
    if (isAcceptedVariant(w, s)) return null;
    if (isConfusable(w, s)) return "헷갈리는 말";
    if (soundForms(w).has(s)) return "소리 나는 대로";
    const a = [...w], b = [...s];
    if (a.length !== b.length) return "기타";
    const found = new Set();
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      const x = split(a[i]), y = split(b[i]);
      if (!x || !y) return "기타";
      const dc = x.cho !== y.cho, dv = x.jung !== y.jung, dj = x.jong !== y.jong;
      if (dj) found.add(DOUBLE_JONG.has(x.jong) ? "겹받침" : "받침");
      if (dc) {
        if (TENSE_PAIRS.has(x.cho + y.cho) || TENSE_PAIRS.has(y.cho + x.cho)) found.add("된소리");
        else found.add("기타");
      }
      if (dv) found.add("모음");
    }
    for (const t of ORDER) if (found.has(t)) return t;
    return "기타";
  }


  // ---------- 보조용언 띄어쓰기 허용 (한글 맞춤법 제47항) ----------
  // "-아/-어" 뒤의 보조용언(버리다, 주다, 보다, 놓다, 두다, 가다, 오다, 내다, 드리다)은
  // 띄어 써도, 붙여 써도 맞음: 삼켜 버렸지 = 삼켜버렸지, 해 주십시오 = 해주십시오
  const AUX_START = ["버리", "버려", "버렸", "버린", "버릴", "주", "줘", "줬", "준", "줄", "보", "봐", "봤", "본", "볼",
    "놓", "놔", "놨", "두", "둬", "뒀", "둔", "둘", "가", "갔", "간", "갈", "오", "와", "왔", "온", "올",
    "내", "냈", "낸", "낼", "드리", "드려", "드렸"];
  const A_EO_ENDINGS = new Set(["ㅏ", "ㅓ", "ㅕ", "ㅐ", "ㅘ", "ㅝ", "ㅙ", "ㅞ", "ㅔ", "ㅖ"]);
  function endsWithAEo(word) {
    const last = [...word].pop();
    const sp = last && split(last);
    return !!(sp && !sp.jong && A_EO_ENDINGS.has(sp.jung));
  }
  function isAuxSpacing(a, b) {
    // a, b: 같은 글자이고 공백만 다른 두 표기. 공백이 다른 자리가 모두 보조용언 앞이면 true
    const A = a.replace(/\s+/g, " ").trim(), B = b.replace(/\s+/g, " ").trim();
    if (A.replace(/ /g, "") !== B.replace(/ /g, "")) return false;
    const gaps = s => { const g = new Set(); let i = 0; for (const ch of s) { if (ch === " ") g.add(i); else i++; } return g; };
    const ga = gaps(A), gb = gaps(B), chars = [...A.replace(/ /g, "")];
    const diff = [...ga].filter(x => !gb.has(x)).concat([...gb].filter(x => !ga.has(x)));
    if (!diff.length) return false;
    return diff.every(pos => {
      const before = chars.slice(0, pos).join(""), after = chars.slice(pos).join("");
      return endsWithAEo(before) && AUX_START.some(x => after.startsWith(x));
    });
  }

  // ---------- 문장 비교 ----------
  const PUNCT = /[.,?!~·…"'“”‘’]/g;
  function words(t) { return t.trim().split(/\s+/).filter(Boolean); }

  function classifySentence(answer, written) {
    const out = [];
    const A = (answer || "").trim(), W = (written || "").trim();
    if (!A || !W || A === W) return out;

    // 1) 문장부호
    const a0 = A.replace(PUNCT, ""), w0 = W.replace(PUNCT, "");
    if (A.replace(/\s+/g, "") !== W.replace(/\s+/g, "") || A !== W) {
      const pa = (A.match(PUNCT) || []).join(""), pw = (W.match(PUNCT) || []).join("");
      if (pa !== pw) {
        const wa = words(A), wb = words(W);
        let ca = wa[wa.length - 1] || A, cw = wb[wb.length - 1] || W;
        for (let i = 0; i < Math.min(wa.length, wb.length); i++) {
          if (wa[i] !== wb[i] && wa[i].replace(PUNCT, "") === wb[i].replace(PUNCT, "")) { ca = wa[i]; cw = wb[i]; break; }
        }
        out.push({ correct_word: ca, written_word: cw, error_type: "문장부호" });
      }
    }
    if (a0.replace(/\s+/g, " ").trim() === w0.replace(/\s+/g, " ").trim()) return out;

    // 2) 앞뒤로 같은 낱말은 빼고, 다른 부분만 남기기
    let aw = words(a0), ww = words(w0);
    while (aw.length && ww.length && aw[0] === ww[0]) { aw.shift(); ww.shift(); }
    while (aw.length && ww.length && aw[aw.length - 1] === ww[ww.length - 1]) { aw.pop(); ww.pop(); }

    const aJoined = aw.join(" "), wJoined = ww.join(" ");
    if (aJoined.replace(/\s/g, "") === wJoined.replace(/\s/g, "")) {
      const parts = align(aw, ww).filter(([ga, gw]) => !isAuxSpacing(ga.join(" "), gw.join(" ")));
      for (const [ga, gw] of parts) out.push({ correct_word: ga.join(" "), written_word: gw.join(" "), error_type: "띄어쓰기" });
      return out;
    }

    // 3) 낱말끼리 맞춰 보기 (띄어쓰기가 달라 낱말 수가 달라도 맞춰 봄)
    const pairs = align(aw, ww);
    const found = [];
    for (const [ga, gw] of pairs) {
      const ca = ga.join(" "), cw = gw.join(" ");
      if (!ga.length || !gw.length) { found.push({ correct_word: ca, written_word: cw, error_type: "기타" }); continue; }
      if (ga.length !== gw.length && !isAuxSpacing(ca, cw)) found.push({ correct_word: ca, written_word: cw, error_type: "띄어쓰기" });
      const t = classifyWord(ga.join(""), gw.join(""));
      if (t) found.push({ correct_word: ca, written_word: cw, error_type: t });
    }
    // 전혀 다른 문장처럼 모두 '기타'면 하나로 묶어서 교사가 확인
    if (found.length > 1 && found.every(e => e.error_type === "기타")) {
      out.push({ correct_word: aJoined, written_word: wJoined, error_type: "기타" });
      return out;
    }
    return out.concat(found);
  }

  // 낱말 맞추기: 1:1, 2:1, 1:2 로 묶어 보며 가장 비슷한 짝을 찾음
  function align(aw, ww) {
    const n = aw.length, m = ww.length, INF = 1e9;
    const cost = (x, y) => (x === y ? 0 : (classifyWord(x, y) !== "기타" ? 0.3 : 1));
    const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(INF));
    const back = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
    dp[0][0] = 0;
    const moves = [[1, 1, 0], [2, 1, 0.5], [1, 2, 0.5], [1, 0, 1.5], [0, 1, 1.5]];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      if (dp[i][j] === INF) continue;
      for (const [di, dj, extra] of moves) {
        const i2 = i + di, j2 = j + dj;
        if (i2 > n || j2 > m) continue;
        const ga = aw.slice(i, i2).join(""), gw = ww.slice(j, j2).join("");
        const c = dp[i][j] + extra + (di && dj ? cost(ga, gw) : 0);
        if (c < dp[i2][j2]) { dp[i2][j2] = c; back[i2][j2] = [i, j]; }
      }
    }
    const pairs = [];
    let i = n, j = m;
    while (i > 0 || j > 0) {
      const [pi, pj] = back[i][j];
      pairs.unshift([aw.slice(pi, i), ww.slice(pj, j)]);
      i = pi; j = pj;
    }
    return pairs.filter(([a, w]) => a.join(" ") !== w.join(" "));
  }

  // 맞았는지 판단 (보조용언 띄어쓰기 허용 포함)
  function isCorrect(answer, written) { return classifySentence(answer, written).length === 0; }

  const api = { classifySentence, classifyWord, soundForms, isCorrect };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.classifySentence = classifySentence;
  global.classifyWord = classifyWord;
  global.isCorrect = isCorrect;
})(typeof window !== "undefined" ? window : globalThis);
