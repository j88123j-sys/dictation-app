// 반과 번호(세션 정보)를 한곳에서 관리하는 스크립트

const Session = {
  // 브라우저 저장소(localStorage)에서 사용할 이름표(키)
  KEYS: {
    CLASS_NO: "dictation_class_no",
    STUDENT_NO: "dictation_student_no",
    STUDENT_PIN: "dictation_student_pin",
    TEACHER_CLASS: "dictation_teacher_class"
  },

  // 1. 학생 정보 저장 (반, 번호, 암호)
  saveStudent(classNo, studentNo, pin = "") {
    localStorage.setItem(this.KEYS.CLASS_NO, String(classNo));
    localStorage.setItem(this.KEYS.STUDENT_NO, String(studentNo));
    if (pin) {
      localStorage.setItem(this.KEYS.STUDENT_PIN, String(pin));
    }
  },

  // 2. 저장된 학생 정보 가져오기
  getStudent() {
    const classNo = localStorage.getItem(this.KEYS.CLASS_NO);
    const studentNo = localStorage.getItem(this.KEYS.STUDENT_NO);
    const pin = localStorage.getItem(this.KEYS.STUDENT_PIN);
    if (classNo && studentNo) {
      return {
        classNo: parseInt(classNo, 10),
        studentNo: parseInt(studentNo, 10),
        pin: pin || ""
      };
    }
    return null;
  },

  // 3. 학생 정보 지우기 (로그아웃 / 다른 번호로 들어갈 때)
  clearStudent() {
    localStorage.removeItem(this.KEYS.CLASS_NO);
    localStorage.removeItem(this.KEYS.STUDENT_NO);
    localStorage.removeItem(this.KEYS.STUDENT_PIN);
  },

  // 4. Supabase의 check_student(p_class, p_no, p_pin) 원격 함수 호출
  async checkStudent(classNo, studentNo, pin) {
    if (!supabaseClient) {
      throw new Error("Supabase 연결이 설정되지 않았습니다.");
    }
    return await supabaseClient.rpc("check_student", {
      p_class: parseInt(classNo, 10),
      p_no: parseInt(studentNo, 10),
      p_pin: String(pin)
    });
  },

  // 5. Supabase의 check_teacher(p_class, p_pin) 원격 함수 호출 (교사 화면용)
  async checkTeacher(classNo, pin) {
    if (!supabaseClient) {
      throw new Error("Supabase 연결이 설정되지 않았습니다.");
    }
    return await supabaseClient.rpc("check_teacher", {
      p_class: parseInt(classNo, 10),
      p_pin: String(pin)
    });
  },

  // 6. 교사 로그인 세션 (sessionStorage - 브라우저 닫으면 자동 삭제)
  saveTeacher(classNo, pin) {
    sessionStorage.setItem("teacher_class_no", String(classNo));
    sessionStorage.setItem("teacher_pin", String(pin));
  },

  getTeacher() {
    const classNo = sessionStorage.getItem("teacher_class_no");
    const pin = sessionStorage.getItem("teacher_pin");
    if (classNo && pin) {
      return {
        classNo: parseInt(classNo, 10),
        pin: String(pin)
      };
    }
    return null;
  },

  clearTeacher() {
    sessionStorage.removeItem("teacher_class_no");
    sessionStorage.removeItem("teacher_pin");
  },

  // 7. Supabase의 add_practice_item(p_class, p_pin, p_kind, p_text, p_type) 원격 함수 호출
  async addPracticeItem(classNo, pin, kind, text, type) {
    if (!supabaseClient) {
      throw new Error("Supabase 연결이 설정되지 않았습니다.");
    }
    return await supabaseClient.rpc("add_practice_item", {
      p_class: parseInt(classNo, 10),
      p_pin: String(pin),
      p_kind: String(kind),
      p_text: String(text).trim(),
      p_type: String(type).trim()
    });
  }
};
