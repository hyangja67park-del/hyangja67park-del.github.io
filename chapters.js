/* ==========================================================================
   『80세 슈퍼에이저 프로젝트』 — 지금 쓰고 있는 장 (목차 데이터)

   ▶ 새 장이 완성되면 이 파일만 고치면 됩니다. (index.html 은 건드리지 않음)
   ▶ 넣는 방법
       parts 안에서 해당 파트의 chapters 배열에 한 줄을 추가하세요.

       {
         title : "장 제목",                       ← 필수
         status: "다듬는 중",                     ← 필수 (아래에 쓰인 말 아무거나)
         url   : "https://claude.ai/artifact/…",  ← 새 창으로 열릴 주소 (없으면 비워두세요)
         note  : "한 줄 소개 (선택)"
       },

   ▶ status 색은 글자에 따라 자동으로 정해집니다.
       "…완성"            → 금색   (견본 완성)
       "다듬…" "고치는…"   → 남색   (다듬는 중)
       "쓰는…" "집필…"     → 청록   (쓰는 중)
       "…예정" "…채움" "준비" → 회색 (12월에 채움)
     다른 색을 원하면 tone: "gold" | "ink" | "sea" | "muted" 를 함께 적으면 됩니다.
   ▶ 새 파트를 만들려면 parts 배열에 { id, label, line, chapters: [] } 를 추가하세요.
     chapters 가 비어 있으면 "아직 공개 전" 안내가 자동으로 표시됩니다.
   ========================================================================== */

window.SUPERAGER_BOOK = {
  // 화면에 표시할 파트 순서 (그대로 노출됩니다)
  parts: [
    {
      id: "prologue",
      label: "프롤로그",
      line: "80세의 나를 먼저 만나는 자리",
      chapters: [
        {
          title: "2046년, 80세의 나를 먼저 만나다",
          status: "다듬는 중",
          url: "./book/prologue/",
          note: "2046년의 나와 나의 기록 ①~④ 수록 · 빈칸 채우는 중"
        }
      ]
    },
    {
      id: "brain",
      label: "1부 뇌",
      line: "배우고, 기억하고, 호기심을 잃지 않는 삶",
      chapters: [
        {
          title: "60세에 컴퓨터를 배우고 81세에 앱을 만든 여자",
          status: "다듬는 중",
          url: "./book/part1-wakamiya/",
          note: "와카미야 마사코·AI 첫 만남·도서관 배움 이야기 · 유튜브 영상 수록"
        },
        {
          title: "마사 스튜어트의 책과 나의 앱 사이에 있는 것",
          status: "다듬는 중",
          url: "./book/part1-martha/",
          note: "마사 스튜어트·배움의 하루·거절 챌린지 앱 이야기 · 유튜브 영상 수록"
        }
      ]
    },
    {
      id: "body",
      label: "2부 몸",
      line: "움직이고, 먹고, 회복하며 혼자 설 수 있는 삶",
      chapters: [
        {
          title: "일주일, 숫자는 거의 그대로였습니다",
          status: "다듬는 중",
          url: "./book/part2-fasting/"
        }
      ]
    },
    {
      id: "people",
      label: "3부 관계",
      line: "친구, 가족, 새로운 만남과 함께 늙어 가는 삶",
      chapters: [
        {
          title: "관계의 양과 질 점검표",
          status: "다듬는 중",
          url: "./book/part3-relation/",
          note: "내 삶에 지원을 제공하는 원천 · 일곱 영역 점검, 내 점검표 인쇄·PDF, 강의용 빈 양식"
        },
        {
          title: "나만의 미니 하버드 연구 — 모래 위에 다시 쓰는 관계",
          status: "쓰는 중",
          url: "./book/part3-harvard/",
          note: "1988년 대학 1학년 사진 · 미니 하버드 연구 7문항 · 밑줄 3개 · 빈칸 채우는 중"
        },
        {
          title: "일곱 명이면 충분합니다",
          status: "다듬는 중",
          url: "./book/part3-seven/"
        },
        {
          title: "사람을 채우는 일, 나를 채우는 일",
          status: "다듬는 중",
          url: "./book/part3-jeju/",
          note: "제주 2박 3일 · 북두칠성 일곱 명과의 관계편 · 사진 18컷과 3주차 롱폼 영상"
        },
        {
          title: "마지막 인사, 가장 오래된 관계",
          status: "다듬는 중",
          url: "./book/part3-mother/",
          note: "어머님 · 2026년 12월 1일~3일 삼천포에서 국립산청호국원까지 · 「나의 사랑하는 어머니」 수록 · 빈칸 채우는 중"
        },
        {
          title: "큰곰자리 같은 큰오빠와 새언니 — 마음 가는 곳에 돈이 간다",
          status: "쓰는 중",
          url: "./book/part3-bigbrother/",
          note: "삼천포 큰오빠 · 일본인 새언니 · 조카 분유 · 김해 김치공장 · 큰곰자리 · 빈칸 채우는 중"
        },
        {
          title: "언니와 함께 걷는 삶 — 받은 마음을 건네는 법",
          status: "쓰는 중",
          url: "./book/part3-sister/",
          note: "엄마 같은 언니 · 이성과 감성의 팀플 · 별내 클럽 · 청평 파크골프 · 속초의 바다 · 빈칸 채우는 중"
        }
      ]
    },
    {
      id: "work",
      label: "4부 삶과 일",
      line: "일, 돈, AI, 창작으로 다시 현역이 되는 삶",
      chapters: [
        {
          title: "AI로 앱을 만들고 150만 원을 지킨 날",
          status: "쓰는 중",
          url: "./book/part4-ai-app/",
          note: "셀톡스온·노트북 150만 원·하이닥터 30만 원 기록 수록 · 빈칸 채우는 중"
        },
        {
          title: "온기웹의 시작 — 사랑하는 사람에게 해줄 수 있는 것",
          status: "쓰는 중",
          url: "./book/part4-ongiweb/",
          note: "샛별조명·서귀어린이집 선물에서 시작된 온기웹 이야기"
        },
        {
          title: "음치에 박치인 내가, 노래를 만듭니다",
          status: "견본 완성",
          url: "./book/part4-music/"
        }
      ]
    },
    {
      id: "meaning",
      label: "5부 의미",
      line: "누군가에게 필요한 사람으로 남는 삶",
      chapters: [
        {
          title: "샛별조명에서 시작된 일 — 작은 기술로 이웃을 살리다",
          status: "쓰는 중",
          url: "./book/part5-neighbors/",
          note: "샛별조명·그린기획(셋째 오빠)·쌍송딸기농장 · 왜 계속 돕고 싶은가 · 빈칸 채우는 중"
        },
        {
          title: "80세의 내가 남길 한 줄 — 북극성처럼",
          status: "쓰는 중",
          url: "./book/part5-meaning/",
          note: "2046년 80세의 나 · 정약용도서관 AI 수업 · 북극성 심우도 · 빈칸 채우는 중"
        }
      ]
    }
  ]
};
