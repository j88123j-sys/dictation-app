// 맞춤법 산성비(game.html)와 앱(Session, Supabase)을 연결하는 스크립트

(function () {
  function getLoggedInStudent() {
    if (typeof Session === "undefined" || !Session.getStudent) return null;
    const student = Session.getStudent();
    if (!student || !student.classNo || !student.studentNo) return null;
    return student;
  }

  // 로그인이 안 되어 있으면 학생 로그인 화면으로 보냄
  const initialStudent = getLoggedInStudent();
  if (!initialStudent) {
    window.location.replace("student.html");
    return;
  }

  window.GAME_HOOKS = {
    // 현재 로그인한 학생의 { class_no, student_no } 반환
    me() {
      const student = getLoggedInStudent();
      if (!student) {
        window.location.replace("student.html");
        return null;
      }
      return {
        class_no: student.classNo,
        student_no: student.studentNo
      };
    },

    // 이번 판 점수를 Supabase add_game_score RPC로 저장
    async saveScore(score) {
      const student = getLoggedInStudent();
      if (!student || !student.pin) {
        throw new Error("학생 로그인 정보가 없습니다.");
      }
      if (typeof supabaseClient === "undefined" || !supabaseClient) {
        throw new Error("Supabase 연결이 설정되지 않았습니다.");
      }

      const { error } = await supabaseClient.rpc("add_game_score", {
        p_class: student.classNo,
        p_no: student.studentNo,
        p_pin: String(student.pin),
        p_score: Math.round(Number(score) || 0)
      });

      if (error) {
        throw error;
      }
    },

    // 이번 주 우리 반 순위 [{ student_no, best }] 반환
    async loadRanking() {
      const student = getLoggedInStudent();
      if (!student) {
        window.location.replace("student.html");
        throw new Error("학생 로그인 정보가 없습니다.");
      }
      if (typeof supabaseClient === "undefined" || !supabaseClient) {
        throw new Error("Supabase 연결이 설정되지 않았습니다.");
      }

      const { data, error } = await supabaseClient.rpc("get_game_ranking", {
        p_class: student.classNo
      });

      if (error) {
        throw error;
      }

      return data || [];
    }
  };
})();
