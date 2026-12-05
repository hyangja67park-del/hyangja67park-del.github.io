/* ==========================================================================
   3부 관계 — 「관계의 양과 질 점검표」
   일곱 가지 지원 영역에 사람과 점수를 넣고,
   양(사람 수 · 채워진 영역 · 쏠림)과 질(평균 · 영역별 든든함)을 계산하며,
   내 점검표 / 강의용 빈 양식을 종이로 인쇄합니다.

   적은 내용은 이 기기의 브라우저(localStorage: superager_part3_relation_v1)에만
   저장되며 서버로 보내지 않습니다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "superager_part3_relation_v1";
  var MAX_PEOPLE = 10;
  var WORDS = { 1: "아주 약함", 2: "약함", 3: "보통", 4: "든든함", 5: "아주 든든함" };

  /* 일곱 가지 지원 영역 — 영역 이름과 질문은 원서 179~182쪽 그대로 ------------- */
  var DOMAINS = [
    {
      key: "safety", no: "1", name: "안전과 보안", short: "안전과<br>보안 점수",
      qs: [
        "한밤중에 겁에 질려 잠에서 깨면 누구에게 전화할 것인가?",
        "위기의 순간에 누구에게 의지할 것인가?"
      ]
    },
    {
      key: "growth", no: "2", name: "학습과 성장", short: "학습과<br>성장",
      qs: [
        "새로운 것을 시도하고, 기회를 잡고, 인생 목표를 추구하라고 격려해 주는 사람은 누구인가?"
      ]
    },
    {
      key: "trust", no: "3", name: "정서적 친밀감과 신뢰", short: "정서적<br>친밀감",
      qs: [
        "당신에 대한 거의 모든 것을 아는 사람은 누구인가?",
        "기분이 우울할 때 누구를 찾아가서 솔직하게 기분을 털어놓고 얘기하는가?",
        "누구에게 조언을 구하는가? 그리고 그 사람의 조언을 신뢰할 수 있는가?"
      ]
    },
    {
      key: "identity", no: "4", name: "정체성 확인 및 경험 공유", short: "정체성·<br>경험 공유",
      qs: [
        "여러분과 많은 경험을 공유하고, 여러분이 누구이며 어디에서 왔는지에 대한 감각을 강화하도록 도와주는 사람이 있는가?"
      ]
    },
    {
      key: "romance", no: "5", name: "낭만적인 친밀감(사랑과 섹스)", short: "낭만적<br>친밀감",
      qs: [
        "살면서 느끼는 낭만적인 친밀감의 정도에 만족하는가?",
        "성적인 관계에 만족하는가?"
      ],
      na: true,
      note: "이 영역은 나이와 상황에 따라 다르게 채워집니다. 원서도 “어떤 사람에게는 낭만적인 사랑이 삶의 필수적인 요소처럼 느껴지지만 어떤 사람에게는 그다지 중요하지 않다”고 적습니다. 지금 나에게 해당하지 않는다면 아래에서 ‘해당 없음’을 골라 주세요 — 빈 영역으로 세지 않습니다."
    },
    {
      key: "practical", no: "6", name: "정보 및 실용적인 도움", short: "정보·<br>실용 도움",
      qs: [
        "전문 지식이 필요하거나 실질적인 문제를 해결하는 데 도움이 필요한 경우 누구에게 의지하는가? (예: 나무 심기, 와이파이 연결 고치기, 건강 보험 신청 등)"
      ]
    },
    {
      key: "fun", no: "7", name: "재미와 휴식", short: "재미와<br>휴식",
      qs: [
        "여러분을 웃게 하는 사람은 누구인가?",
        "영화를 보거나 여행을 가고 싶을 때 누구에게 연락하는가?",
        "느긋하고, 연결된 느낌을 주며, 편안한 기분을 느끼게 해주는 사람은 누구인가?"
      ]
    }
  ];

  /* ── 저장 ──────────────────────────────────────────────────────────── */
  var STORAGE_OK = (function () {
    try {
      window.localStorage.setItem("sap.p3.check", "1");
      window.localStorage.removeItem("sap.p3.check");
      return true;
    } catch (e) { return false; }
  })();

  function blankState() {
    return {
      v: 1,
      people: [{ id: "p1", name: "" }, { id: "p2", name: "" }, { id: "p3", name: "" }],
      scores: {},
      na: {},
      reflect: "",
      savedAt: null
    };
  }

  function loadState() {
    if (!STORAGE_OK) return blankState();
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) return blankState();

    var o = null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== "object") return blankState();

    var s = blankState();

    if (Array.isArray(o.people) && o.people.length) {
      s.people = o.people.slice(0, MAX_PEOPLE).map(function (p, i) {
        return {
          id: (p && p.id != null && String(p.id)) ? String(p.id) : "p" + (i + 1),
          name: String((p && p.name) || "").slice(0, 20)
        };
      });
    }

    if (o.scores && typeof o.scores === "object") {
      s.people.forEach(function (p) {
        var row = o.scores[p.id];
        if (!row || typeof row !== "object") return;
        var out = {};
        DOMAINS.forEach(function (d) {
          var v = Number(row[d.key]);
          if (v >= 1 && v <= 5) out[d.key] = Math.round(v);
        });
        if (Object.keys(out).length) s.scores[p.id] = out;
      });
    }

    if (o.na && typeof o.na === "object") {
      DOMAINS.forEach(function (d) {
        if (d.na && o.na[d.key]) s.na[d.key] = true;
      });
    }

    s.reflect = String(o.reflect || "").slice(0, 300);
    s.savedAt = Number(o.savedAt) || null;
    return s;
  }

  var state = loadState();

  function saveState() {
    if (!STORAGE_OK) return false;
    state.savedAt = Date.now();
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) { return false; }
  }

  /* ── 작은 도구들 ───────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function timeText(d) {
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? "오전" : "오후";
    var hh = h % 12; if (hh === 0) hh = 12;
    return ap + " " + hh + ":" + (m < 10 ? "0" : "") + m;
  }
  function dateText(d) {
    return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일";
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function namedPeople() {
    return state.people.filter(function (p) { return String(p.name || "").trim() !== ""; });
  }
  function personById(id) {
    for (var i = 0; i < state.people.length; i++) {
      if (state.people[i].id === id) return state.people[i];
    }
    return null;
  }
  function personName(id) {
    var p = personById(id);
    return p ? String(p.name).trim() : "";
  }
  function domainByKey(key) {
    for (var i = 0; i < DOMAINS.length; i++) if (DOMAINS[i].key === key) return DOMAINS[i];
    return null;
  }
  function scoreOf(pid, key) {
    var row = state.scores[pid];
    var v = row ? Number(row[key]) : 0;
    return v >= 1 && v <= 5 ? v : 0;
  }
  function setScore(pid, key, val) {
    var row = state.scores[pid];
    if (val > 0) {
      if (!row) row = state.scores[pid] = {};
      row[key] = val;
    } else if (row) {
      delete row[key];
      if (!Object.keys(row).length) delete state.scores[pid];
    }
  }
  function totalFor(pid) {
    var row = state.scores[pid];
    if (!row) return 0;
    var t = 0;
    Object.keys(row).forEach(function (k) { t += Number(row[k]) || 0; });
    return t;
  }
  function nextId() {
    var max = 0;
    state.people.forEach(function (p) {
      var m = /^p(\d+)$/.exec(p.id || "");
      if (m) max = Math.max(max, Number(m[1]));
    });
    var n = max + 1;
    while (personById("p" + n)) n++;
    return "p" + n;
  }

  /* 한 영역의 상태 — 가장 든든한 사람(best)으로 그 자리가 채워졌는지 봅니다 */
  function domainStat(key) {
    var vals = [], best = 0, bestName = "";
    namedPeople().forEach(function (p) {
      var v = scoreOf(p.id, key);
      if (!v) return;
      vals.push(v);
      if (v > best) { best = v; bestName = String(p.name).trim(); }
    });

    var sum = vals.reduce(function (a, b) { return a + b; }, 0);
    var avg = vals.length ? sum / vals.length : 0;
    var level, label, shortLabel;

    if (vals.length) {
      if (best >= 4) { level = "strong"; label = "든든함"; shortLabel = "든든"; }
      else if (best === 3) { level = "ok"; label = "괜찮음"; shortLabel = "괜찮음"; }
      else { level = "weak"; label = "보강 필요"; shortLabel = "보강"; }
    } else if (state.na[key]) {
      level = "na"; label = "해당 없음"; shortLabel = "—";
    } else {
      level = "empty"; label = "비어 있음"; shortLabel = "비어 있음";
    }

    return {
      count: vals.length, sum: sum, avg: avg, best: best, bestName: bestName,
      level: level, label: label, shortLabel: shortLabel
    };
  }

  /* 전체 계산 — 요약과 인쇄가 같은 숫자를 쓰도록 한 곳에 모읍니다 */
  function overall() {
    var people = namedPeople();
    var scoredPeople = people.filter(function (p) { return totalFor(p.id) > 0; });
    var total = 0, cells = 0;

    scoredPeople.forEach(function (p) {
      var row = state.scores[p.id] || {};
      Object.keys(row).forEach(function (k) {
        total += Number(row[k]) || 0;
        cells++;
      });
    });

    var stats = DOMAINS.map(function (d) { return { d: d, st: domainStat(d.key) }; });
    var filled = stats.filter(function (x) {
      return x.st.level === "strong" || x.st.level === "ok";
    }).length;
    var weak = stats.filter(function (x) { return x.st.level === "weak"; }).length;
    var empty = stats.filter(function (x) { return x.st.level === "empty"; }).length;
    var na = stats.filter(function (x) { return x.st.level === "na"; }).length;

    var top = null;
    scoredPeople.forEach(function (p) {
      var t = totalFor(p.id);
      if (!top || t > top.total) top = { name: String(p.name).trim(), total: t };
    });

    var share = total && top ? top.total / total : 0;
    var avg = cells ? total / cells : 0;

    return {
      people: people, scoredPeople: scoredPeople, total: total, cells: cells,
      stats: stats, filled: filled, weak: weak, empty: empty, na: na,
      top: top, share: share, avg: avg,
      denom: DOMAINS.length - na
    };
  }

  /* ── 저장 상태 표시 ────────────────────────────────────────────────── */
  var saveLines = document.querySelectorAll("[data-save-line]");
  var saveTimer = null;

  function status(msg, saved) {
    Array.prototype.forEach.call(saveLines, function (line) {
      var txt = line.querySelector("[data-save-text]");
      if (txt) txt.textContent = msg;
      line.classList.toggle("is-saved", !!saved);
      line.classList.toggle("is-warn", !STORAGE_OK);
    });
  }

  function scheduleSave() {
    if (!STORAGE_OK) {
      status("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 내용이 사라집니다.", false);
      return;
    }
    status("저장하는 중…", false);
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      if (saveState()) status("저장됨 · " + timeText(new Date(state.savedAt)), true);
      else status("저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.", false);
    }, 420);
  }

  /* ── 사람 명부 ─────────────────────────────────────────────────────── */
  var peopleList = document.getElementById("peopleList");
  var peopleCount = document.getElementById("peopleCount");
  var addBtn = document.getElementById("addPerson");

  var NAME_HINTS = ["예: 남편", "예: 언니", "예: 친구 정희", "예: 동호회 선배", "예: 자몽(AI 비서)"];

  function renderPeople() {
    if (!peopleList) return;
    peopleList.innerHTML = "";

    state.people.forEach(function (p, i) {
      var row = document.createElement("div");
      row.className = "person";
      row.setAttribute("data-pid", p.id);

      var no = document.createElement("span");
      no.className = "person-no";
      no.textContent = pad2(i + 1);

      var input = document.createElement("input");
      input.type = "text";
      input.value = p.name;
      input.maxLength = 20;
      input.placeholder = NAME_HINTS[i % NAME_HINTS.length];
      input.setAttribute("aria-label", (i + 1) + "번째 사람 이름");
      input.addEventListener("input", function () {
        p.name = input.value.slice(0, 20);
        touch();
      });

      var del = document.createElement("button");
      del.type = "button";
      del.className = "person-del";
      del.textContent = "×";
      del.setAttribute("aria-label", (String(p.name).trim() || ((i + 1) + "번째 사람")) + " 지우기");
      del.addEventListener("click", function () { removePerson(p.id); });

      row.appendChild(no);
      row.appendChild(input);
      row.appendChild(del);
      peopleList.appendChild(row);
    });

    if (peopleCount) peopleCount.textContent = state.people.length + " / " + MAX_PEOPLE;
    if (addBtn) addBtn.disabled = state.people.length >= MAX_PEOPLE;
  }

  function addPerson() {
    if (state.people.length >= MAX_PEOPLE) return;
    var id = nextId();
    state.people.push({ id: id, name: "" });
    renderPeople();
    touch();
    var input = peopleList ? peopleList.querySelector('[data-pid="' + id + '"] input') : null;
    if (input) input.focus();
  }

  function removePerson(pid) {
    state.people = state.people.filter(function (p) { return p.id !== pid; });
    delete state.scores[pid];
    if (!state.people.length) {
      state.people.push({ id: nextId(), name: "" });
    }
    renderPeople();
    touch();
  }

  /* ── 일곱 영역 카드 ────────────────────────────────────────────────── */
  var domainsEl = document.getElementById("domains");

  function scoreRow(p, d) {
    var row = document.createElement("div");
    row.className = "score-row";
    row.setAttribute("data-pid", p.id);
    row.setAttribute("data-key", d.key);

    var name = document.createElement("span");
    name.className = "score-name";
    name.textContent = String(p.name).trim();
    row.appendChild(name);

    var word = document.createElement("span");
    word.className = "score-word";
    row.appendChild(word);

    var btns = document.createElement("div");
    btns.className = "score-btns";
    btns.setAttribute("role", "group");
    btns.setAttribute("aria-label", String(p.name).trim() + " · " + d.name);

    for (var i = 1; i <= 5; i++) {
      (function (n) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "score-btn";
        b.setAttribute("data-score", String(n));
        b.textContent = String(n);
        b.setAttribute("aria-label", n + " " + WORDS[n]);
        b.addEventListener("click", function () {
          var cur = scoreOf(p.id, d.key);
          setScore(p.id, d.key, cur === n ? 0 : n);
          afterScore(p.id, d.key);
        });
        btns.appendChild(b);
      })(i);
    }
    row.appendChild(btns);

    paintScoreRow(row, scoreOf(p.id, d.key));
    return row;
  }

  /* 한 줄만 다시 칠합니다 — 카드 전체를 다시 그리지 않아 손가락이 튀지 않습니다 */
  function paintScoreRow(row, val) {
    row.classList.toggle("is-set", !!val);

    Array.prototype.forEach.call(row.querySelectorAll(".score-btn"), function (b) {
      var n = Number(b.getAttribute("data-score"));
      b.classList.toggle("is-on", n === val);
      b.setAttribute("aria-pressed", n === val ? "true" : "false");
    });

    var word = row.querySelector(".score-word");
    if (!word) return;
    word.innerHTML = "";
    word.classList.toggle("is-empty", !val);

    if (!val) {
      word.textContent = "아직";
      return;
    }

    word.appendChild(document.createTextNode(val + " · " + WORDS[val]));

    var clr = document.createElement("button");
    clr.type = "button";
    clr.className = "score-clr";
    clr.textContent = "지우기";
    clr.setAttribute("aria-label", "이 점수 지우기");
    clr.addEventListener("click", function () {
      var pid = row.getAttribute("data-pid");
      var key = row.getAttribute("data-key");
      setScore(pid, key, 0);
      afterScore(pid, key);
    });
    word.appendChild(clr);
  }

  /* 점수 하나가 바뀔 때 — 그 줄, 표, 요약만 새로 고칩니다 */
  function afterScore(pid, key) {
    scheduleSave();
    var row = domainsEl
      ? domainsEl.querySelector('.score-row[data-pid="' + pid + '"][data-key="' + key + '"]')
      : null;
    if (row) paintScoreRow(row, scoreOf(pid, key));
    renderMatrix();
    renderSummary();
  }

  function renderDomains() {
    if (!domainsEl) return;
    domainsEl.innerHTML = "";

    var people = namedPeople();

    DOMAINS.forEach(function (d) {
      var card = document.createElement("article");
      card.className = "domain";
      card.id = "d-" + d.key;

      var head = document.createElement("div");
      head.className = "domain-head";

      var no = document.createElement("span");
      no.className = "domain-no";
      no.setAttribute("aria-hidden", "true");
      no.textContent = d.no;

      var h3 = document.createElement("h3");
      h3.textContent = d.name;
      head.appendChild(no);
      head.appendChild(h3);

      if (state.na[d.key]) {
        var chip = document.createElement("span");
        chip.className = "domain-na-chip";
        chip.textContent = "해당 없음";
        head.appendChild(chip);
      }
      card.appendChild(head);

      var qs = document.createElement("div");
      qs.className = "domain-qs";
      d.qs.forEach(function (q) {
        var p = document.createElement("p");
        p.className = "dq";
        p.textContent = q;
        qs.appendChild(p);
      });
      card.appendChild(qs);

      if (d.note) {
        var note = document.createElement("p");
        note.className = "domain-note";
        note.textContent = d.note;
        card.appendChild(note);
      }

      var rows = document.createElement("div");
      rows.className = "score-rows";
      if (!people.length) {
        var empty = document.createElement("p");
        empty.className = "score-empty";
        empty.textContent = "위에서 사람을 먼저 적어 주세요. 한 사람만 적어도 좋습니다 — 지금 떠오르는 사람이면 충분합니다.";
        rows.appendChild(empty);
      } else {
        people.forEach(function (p) { rows.appendChild(scoreRow(p, d)); });
      }
      card.appendChild(rows);

      if (d.na) {
        var lab = document.createElement("label");
        lab.className = "na-toggle";
        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = !!state.na[d.key];
        cb.addEventListener("change", function () {
          state.na[d.key] = cb.checked;
          touch();
        });
        var sp = document.createElement("span");
        sp.textContent = "이 영역은 지금 나에게 해당 없음";
        lab.appendChild(cb);
        lab.appendChild(sp);
        card.appendChild(lab);
      }

      domainsEl.appendChild(card);
    });
  }

  /* ── 표 (STEP B) ───────────────────────────────────────────────────── */
  var matrixEl = document.getElementById("matrix");

  function matrixHTML() {
    var people = namedPeople();
    var h = "";

    h += "<thead><tr>";
    h += '<th class="m-name" scope="col" aria-label="나와의 관계">나와의<br>관계</th>';
    DOMAINS.forEach(function (d) {
      h += '<th scope="col" title="' + esc(d.name) + '" aria-label="' + esc(d.name) + '">' + d.short + "</th>";
    });
    h += "</tr></thead>";

    h += "<tbody>";
    if (!people.length) {
      h += '<tr><td class="m-empty" colspan="' + (DOMAINS.length + 1) + '">' +
        "아직 사람을 적지 않았습니다. " +
        '<a href="#step-3" data-goto="2">STEP A에서 사람과 점수를 넣어 주세요</a>.' +
        "</td></tr>";
    } else {
      people.forEach(function (p) {
        h += "<tr>";
        h += '<th class="m-name" scope="row">' + esc(String(p.name).trim()) + "</th>";
        DOMAINS.forEach(function (d) {
          var v = scoreOf(p.id, d.key);
          var cls = "m-cell" + (v ? " v" + v : "") + (state.na[d.key] && !v ? " is-na" : "");
          h += '<td class="' + cls + '">';
          h += '<button type="button" class="cell" data-pid="' + esc(p.id) + '" data-key="' + d.key + '"' +
            ' aria-label="' + esc(String(p.name).trim()) + " · " + esc(d.name) + " 점수 " + (v ? v : "없음") + '">' +
            (v ? v : "·") + "</button>";
          h += "</td>";
        });
        h += "</tr>";
      });
    }
    h += "</tbody>";

    h += "<tfoot><tr>";
    h += '<th class="m-name" scope="row">영역 평균</th>';
    var o = overall();
    o.stats.forEach(function (x) {
      h += '<td class="m-avg">' + (x.st.count ? x.st.avg.toFixed(1) : "—") + "</td>";
    });
    h += "</tr><tr>";
    h += '<th class="m-name" scope="row">영역 상태</th>';
    o.stats.forEach(function (x) {
      h += '<td class="state-' + x.st.level + '">' + x.st.shortLabel + "</td>";
    });
    h += "</tr></tfoot>";

    return h;
  }

  function renderMatrix() {
    if (!matrixEl) return;
    matrixEl.innerHTML = matrixHTML();
  }

  /* ── 표 안에서 점수 고르기 ─────────────────────────────────────────── */
  var picker = document.getElementById("cellPicker");
  var cpTitle = document.getElementById("cpTitle");
  var pickTarget = null;

  function openPicker(cell) {
    if (!picker) return;
    var pid = cell.getAttribute("data-pid");
    var key = cell.getAttribute("data-key");
    pickTarget = { pid: pid, key: key };

    var d = domainByKey(key);
    cpTitle.textContent = personName(pid) + " · " + (d ? d.name : "");

    var cur = scoreOf(pid, key);
    Array.prototype.forEach.call(picker.querySelectorAll("[data-pick]"), function (b) {
      var v = Number(b.getAttribute("data-pick"));
      b.classList.toggle("is-on", v === cur && v > 0);
      b.setAttribute("aria-pressed", (v === cur && v > 0) ? "true" : "false");
    });

    picker.hidden = false;
    placePicker(cell);

    var focusVal = cur || 3;
    var target = picker.querySelector('[data-pick="' + focusVal + '"]');
    if (target) {
      try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    }
  }

  function placePicker(cell) {
    if (!picker) return;
    var r = cell.getBoundingClientRect();
    var w = Math.min(320, window.innerWidth - 24);
    picker.style.width = w + "px";
    picker.style.top = "0px";

    var left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
    picker.style.left = left + "px";

    var ph = picker.offsetHeight || 90;
    var top = r.bottom + 8;
    if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 8);
    picker.style.top = top + "px";
  }

  function closePicker() {
    if (!picker || picker.hidden) return;
    picker.hidden = true;
    pickTarget = null;
  }

  if (matrixEl) {
    matrixEl.addEventListener("click", function (e) {
      var cell = e.target.closest ? e.target.closest(".cell") : null;
      if (!cell) return;
      openPicker(cell);
    });
  }

  if (picker) {
    picker.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-pick]") : null;
      if (!b || !pickTarget) return;
      var pid = pickTarget.pid, key = pickTarget.key;
      var v = Number(b.getAttribute("data-pick"));
      setScore(pid, key, v);
      closePicker();
      afterScore(pid, key);
      var cell = matrixEl ? matrixEl.querySelector('.cell[data-pid="' + pid + '"][data-key="' + key + '"]') : null;
      if (cell) {
        try { cell.focus({ preventScroll: true }); } catch (err) { cell.focus(); }
      }
    });
  }

  document.addEventListener("click", function (e) {
    if (!picker || picker.hidden) return;
    if (picker.contains(e.target)) return;
    if (e.target.closest && e.target.closest(".cell")) return;
    closePicker();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && picker && !picker.hidden) {
      e.preventDefault();
      closePicker();
    }
  });

  window.addEventListener("resize", closePicker);

  /* ── 양과 질 요약 ──────────────────────────────────────────────────── */
  var dashEl = document.getElementById("dash");

  function dots(n) {
    var s = "";
    for (var i = 1; i <= 5; i++) s += (i <= (n || 0) ? "●" : "○");
    return s;
  }

  /* 요약 카드 둘째 줄 — 보강·비어 있음·해당 없음 */
  function statusBits(o) {
    var bits = [];
    if (o.weak) bits.push("보강 " + o.weak);
    if (o.empty) bits.push("비어 있음 " + o.empty);
    if (!o.weak && !o.empty) bits.push("빈 자리 없음");
    if (o.na) bits.push("해당 없음 " + o.na);
    return bits.join(" · ");
  }

  function dependencyText(o) {
    if (!o.scoredPeople.length) return "";
    if (o.scoredPeople.length === 1) {
      return "지금은 「" + esc(o.top.name) + "」 한 사람에게 모든 지원을 받고 있어요. 그 한 사람이 든든한 것은 큰 힘이지만, 한 사람에게 모든 것을 기대할 수는 없습니다. 하나씩 다른 자리의 인연을 더해 보면 좋겠습니다.";
    }
    if (o.share >= 0.6) {
      return "「" + esc(o.top.name) + "」 한 사람이 전체 지원의 " + Math.round(o.share * 100) + "%를 채우고 있어요. <b>한 분에게 많이 기대고 있어요. 다른 영역의 인연을 넓혀 보면 더 든든해집니다.</b>";
    }
    return "지원이 " + o.scoredPeople.length + "명에게 나뉘어 있어요. 가장 큰 몫도 " + Math.round(o.share * 100) + "%라, 한 사람이 비어도 다른 사람이 받쳐 주는 관계망입니다.";
  }

  function dependencyPlain(o) {
    if (!o.scoredPeople.length) return "—";
    if (o.scoredPeople.length === 1) {
      return o.top.name + " 한 사람에게 모든 지원을 받고 있습니다(100%). 한 사람에게 모든 것을 기대할 수는 없으니 다른 자리의 인연을 더해 보세요.";
    }
    if (o.share >= 0.6) {
      return o.top.name + " 한 사람이 전체 지원의 " + Math.round(o.share * 100) + "%를 채웁니다. 한 분에게 많이 기대고 있어요. 다른 영역의 인연을 넓혀 보면 더 든든해집니다.";
    }
    return o.scoredPeople.length + "명에게 나뉘어 있고, 가장 큰 몫은 " + Math.round(o.share * 100) + "%입니다.";
  }

  function renderSummary() {
    if (!dashEl) return;
    var o = overall();

    if (!o.cells) {
      dashEl.innerHTML =
        '<div class="dash-empty">' +
        "<p>아직 점수가 없습니다. STEP A에서 사람과 점수를 넣으면 이 자리에 나의 관계망이 나타납니다.</p>" +
        '<button class="btn" type="button" data-goto="2">질문으로 가서 넣어 보기 →</button>' +
        "</div>";
      return;
    }

    var h = "";

    h += '<div class="stat-row">';
    h += '<div class="stat"><span class="stat-k">관계의 양</span><b>' + o.scoredPeople.length + "<small>명</small></b>" +
      '<span class="stat-n">지원을 주는 사람</span></div>';
    h += '<div class="stat"><span class="stat-k">채워진 영역</span><b>' + o.filled + "<small> / " + o.denom + "</small></b>" +
      '<span class="stat-n">' + statusBits(o) + "</span></div>";
    h += '<div class="stat"><span class="stat-k">전체 평균</span><b>' + o.avg.toFixed(1) + "<small> / 5.0</small></b>" +
      '<span class="stat-n">적은 점수 ' + o.cells + "개</span></div>";
    h += "</div>";

    h += '<p class="dash-note">' + dependencyText(o) + "</p>";

    h += '<h3 class="sub-title">일곱 영역, 어디가 채워졌나</h3>';
    h += '<div class="bars">';
    o.stats.forEach(function (x) {
      var st = x.st;
      var cls = st.level === "na" ? "is-na" : (st.level === "empty" ? "is-empty" : (st.level === "weak" ? "is-weak" : ""));
      var pct = (st.avg / 5) * 100;
      var val = st.level === "na" ? "해당 없음" : (st.count ? "평균 " + st.avg.toFixed(1) + " · " + st.label : "비어 있음");
      var who = st.level === "na"
        ? "지금은 이 영역을 세지 않습니다"
        : (st.bestName ? "가장 든든한 사람 · " + esc(st.bestName) + " (" + st.best + ")" : "아직 이 자리에 아무도 없습니다");

      h += '<div class="bar-row ' + cls + '">';
      h += '<span class="bar-name"><span>' + x.d.no + "</span>" + esc(x.d.name) + "</span>";
      h += '<span class="bar-val">' + val + "</span>";
      h += '<span class="bar-track"><i style="width:' + pct.toFixed(1) + '%"></i></span>';
      h += '<span class="bar-who">' + who + "</span>";
      h += "</div>";
    });
    h += "</div>";

    var empties = o.stats.filter(function (x) { return x.st.level === "empty"; })
      .map(function (x) { return x.d.name; });
    h += '<p class="hint" style="margin-top:14px">' +
      (empties.length
        ? "지금 비어 있는 자리 — " + empties.map(esc).join(", ") + ". 부족함이 아니라 아직 연락하지 않은 자리입니다. 오늘 한 곳에만 손을 뻗어 보세요."
        : (o.na
          ? "해당 없음으로 둔 자리를 빼고, 나머지 자리가 모두 누군가로 채워져 있습니다. 이제 그 사람들에게 고마움을 전할 차례입니다."
          : "일곱 자리가 모두 누군가로 채워져 있습니다. 이제 그 사람들에게 고마움을 전할 차례입니다.")) +
      "</p>";

    dashEl.innerHTML = h;
  }

  /* ── 한 줄 다짐 ────────────────────────────────────────────────────── */
  var reflectEl = document.getElementById("reflect");
  if (reflectEl) {
    reflectEl.value = state.reflect || "";
    reflectEl.addEventListener("input", function () {
      state.reflect = reflectEl.value.slice(0, 300);
      scheduleSave();
    });
  }

  /* ── 다시 그리기 ───────────────────────────────────────────────────── */
  function touch() {
    scheduleSave();
    renderDomains();
    renderMatrix();
    renderSummary();
  }

  /* ── 인쇄용 종이 ───────────────────────────────────────────────────── */
  function printTable(o, blank) {
    var h = '<table class="p3-table"><thead><tr>';
    h += '<th class="t-name">나와의 관계</th>';
    DOMAINS.forEach(function (d) {
      h += "<th>" + d.short.replace(/<br>/g, " ") + "</th>";
    });
    h += "</tr></thead><tbody>";

    if (blank) {
      for (var r = 0; r < 5; r++) {
        h += '<tr><td class="t-name t-blank"></td>';
        for (var c = 0; c < DOMAINS.length; c++) h += '<td class="t-blank"></td>';
        h += "</tr>";
      }
    } else {
      var people = o.people;
      if (!people.length) {
        h += '<tr><td class="t-name t-blank"></td>';
        for (var c2 = 0; c2 < DOMAINS.length; c2++) h += '<td class="t-blank"></td>';
        h += "</tr>";
      } else {
        people.forEach(function (p) {
          h += '<tr><th class="t-name" scope="row">' + esc(String(p.name).trim()) + "</th>";
          DOMAINS.forEach(function (d) {
            var v = scoreOf(p.id, d.key);
            var cls = v ? "v" + v : (state.na[d.key] ? "na" : "");
            h += '<td class="' + cls + '">' + (v ? v : (state.na[d.key] ? "—" : "·")) + "</td>";
          });
          h += "</tr>";
        });
      }
    }

    h += "</tbody>";

    if (!blank) {
      h += "<tfoot><tr><th class=\"t-name\">영역 평균</th>";
      o.stats.forEach(function (x) {
        h += "<td>" + (x.st.count ? x.st.avg.toFixed(1) : "—") + "</td>";
      });
      h += "</tr><tr><th class=\"t-name\">영역 상태</th>";
      o.stats.forEach(function (x) {
        h += "<td>" + x.st.shortLabel + "</td>";
      });
      h += "</tr></tfoot>";
    }

    h += "</table>";
    return h;
  }

  function footHTML(extra) {
    return '<p class="p3-foot"><b>출처</b> — 로버트 월딩어(Robert Waldinger) · 마크 슐츠(Marc Schulz), ' +
      "『세상에서 가장 긴 행복 탐구 보고서』(The Good Life), 제4장 「사회적 적합성, 좋은 관계 유지하기」 179~183쪽. " +
      "일곱 영역의 이름·질문과 183쪽 「내 삶에 지원을 제공하는 원천」 표는 이 책에서 그대로 가져왔습니다. " +
      "이 점검표는 진단이 아니라 자가 성찰용입니다.<br>" +
      (extra || "") +
      "작성한 내용은 이 기기 브라우저에만 저장되며 서버로 전송되지 않습니다. · 《슈퍼에이저 _80의 나》 3부 관계</p>";
  }

  function buildMine() {
    var o = overall();
    var d = new Date();
    var h = "";

    h += '<p class="p3-kicker">슈퍼에이저 지니 · 3부 관계</p>';
    h += "<h1>관계의 양과 질 점검표</h1>";
    h += '<p class="p3-sub">내 삶에 지원을 제공하는 원천</p>';
    h += '<p class="p3-meta">이름 <b>______________________</b> &nbsp;·&nbsp; ' + dateText(d) + " · 나의 점검표</p>";

    h += "<h2>1. 일곱 가지 지원 영역에 대한 나의 답</h2>";
    h += '<p class="p3-note">원서 179~182쪽의 질문 그대로입니다. 점수는 1 아주 약함 · 2 약함 · 3 보통 · 4 든든함 · 5 아주 든든함.</p>';

    DOMAINS.forEach(function (d0) {
      var st = domainStat(d0.key);
      var answers = [];
      o.people.forEach(function (p) {
        var v = scoreOf(p.id, d0.key);
        if (v) answers.push({ n: String(p.name).trim(), v: v });
      });
      answers.sort(function (a, b) { return b.v - a.v; });

      h += '<div class="p3-dom">';
      h += '<p class="p3-dom-h"><i>' + d0.no + ".</i>" + esc(d0.name) + "</p>";
      h += '<p class="p3-q">' + d0.qs.map(esc).join(" / ") + "</p>";
      h += '<p class="p3-a"><b>내 답</b> — ' +
        (answers.length
          ? answers.map(function (a) { return esc(a.n) + " " + a.v; }).join(" · ")
          : (st.level === "na" ? "해당 없음" : "아직 없음")) + "</p>";
      h += "</div>";
    });

    h += '<h2 class="p3-break">2. 「내 삶에 지원을 제공하는 원천」 표</h2>';
    h += '<p class="p3-note">첫째 열은 나에게 가장 큰 영향을 미친다고 생각하는 관계입니다. 빈칸(·)은 아직 점수가 없는 자리입니다.</p>';
    h += printTable(o, false);

    h += "<h2>3. 양과 질 요약</h2>";
    h += '<ul class="p3-sum">';
    h += "<li><b>관계의 양</b><span>지원을 주는 사람 " + o.scoredPeople.length + "명 · 채워진 영역 " + o.filled + " / " + o.denom + " · 적은 점수 " + o.cells + "개</span></li>";
    h += "<li><b>관계의 질</b><span>전체 평균 " + o.avg.toFixed(1) + " / 5.0</span></li>";
    h += "<li><b>영역별 상태</b><span>" +
      o.stats.map(function (x) {
        return esc(x.d.name) + " " + (x.st.level === "na" ? "해당 없음" : dots(Math.round(x.st.avg)) + " " + (x.st.count ? x.st.avg.toFixed(1) : "—"));
      }).join(" · ") + "</span></li>";
    h += "<li><b>한 사람 의존도</b><span>" + dependencyPlain(o) + "</span></li>";
    h += "</ul>";

    h += "<h2>4. 오늘 먼저 연락해 보고 싶은 한 사람</h2>";
    h += '<div class="p3-reflect">' + (state.reflect ? esc(state.reflect) : "—") + "</div>";

    h += footHTML("나의 점검표 · " + dateText(d) + ". ");

    var sheet = document.getElementById("printSheet");
    if (sheet) sheet.innerHTML = h;
  }

  function buildBlank() {
    var o = overall();
    var h = "";

    h += '<p class="p3-kicker">슈퍼에이저 지니 · 3부 관계</p>';
    h += "<h1>관계의 양과 질 점검표</h1>";
    h += '<p class="p3-sub">내 삶에 지원을 제공하는 원천</p>';
    h += '<p class="p3-meta">이름 <b>______________________</b> &nbsp;·&nbsp; 날짜 <b>______년 ___월 ___일</b> &nbsp;·&nbsp; 강의용 빈 양식</p>';

    h += "<h2>1. 일곱 가지 지원 영역 — 질문에 답해 보세요</h2>";
    h += '<p class="p3-note">한 질문에 한 사람이면 충분합니다. 아무도 떠오르지 않는 영역은 비워 두세요. 정답은 없습니다.</p>';

    DOMAINS.forEach(function (d0) {
      h += '<div class="p3-dom">';
      h += '<p class="p3-dom-h"><i>' + d0.no + ".</i>" + esc(d0.name) + "</p>";
      h += '<p class="p3-q">' + d0.qs.map(esc).join(" / ") + "</p>";
      h += '<span class="p3-blank-line"></span>';
      if (d0.na) {
        h += '<p class="p3-a">지금 나에게 해당하지 않으면 <b>해당 없음</b>으로 두어도 좋습니다.</p>';
      }
      h += "</div>";
    });

    h += '<h2 class="p3-break">2. 「내 삶에 지원을 제공하는 원천」</h2>';
    h += '<p class="p3-note">첫째 열은 나에게 가장 큰 영향을 미친다고 생각하는 관계입니다. 각 칸에 1~5 점수를 적어 주세요.</p>';
    h += printTable(o, true);
    h += '<p class="p3-legend">점수 · 1 아주 약함 · 2 약함 · 3 보통 · 4 든든함 · 5 아주 든든함 &nbsp;|&nbsp; · 은 아직 점수가 없는 자리</p>';

    h += "<h2>3. 양과 질 한눈에</h2>";
    h += '<ul class="p3-sum">';
    h += "<li><b>관계의 양</b><span>지원을 주는 사람 ______명 · 채워진 영역 ______ / 7</span></li>";
    h += "<li><b>관계의 질</b><span>전체 평균 ______ / 5.0 · 한 사람에게 몰려 있는가? (예 / 아니오)</span></li>";
    h += "<li><b>가장 든든한 영역</b><span>______________________________________________</span></li>";
    h += "<li><b>보강할 영역</b><span>______________________________________________</span></li>";
    h += "<li><b>오늘 먼저 연락할 한 사람</b><span>______________________________________</span></li>";
    h += "</ul>";

    h += '<p class="p3-tip">한 사람이 모든 영역을 채울 필요는 없습니다. 비어 있는 자리는 부족함이 아니라 아직 연락하지 않은 자리입니다.<br>' +
      "점수는 진단이 아닙니다. 1~5는 그 자리에서 느끼는 ‘얼마나 든든한가’일 뿐입니다.<br>" +
      "마지막으로, 오늘 먼저 연락할 한 사람에게 오늘 안에 인사를 건네 보세요.</p>";

    h += footHTML("정약용도서관 슈퍼에이저 독서클럽 강의 자료. ");

    var sheet = document.getElementById("printSheet");
    if (sheet) sheet.innerHTML = h;
  }

  function doPrint(mode) {
    if (mode === "blank") buildBlank(); else buildMine();
    try { window.print(); } catch (e) { /* 인쇄 창을 막는 브라우저 */ }
  }

  var printMineBtn = document.getElementById("printMine");
  var printBlankBtn = document.getElementById("printBlank");
  if (printMineBtn) printMineBtn.addEventListener("click", function () { doPrint("mine"); });
  if (printBlankBtn) printBlankBtn.addEventListener("click", function () { doPrint("blank"); });

  /* ── 모두 지우기 ──────────────────────────────────────────────────── */
  var resetBtn = document.getElementById("resetAll");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      var ok = window.confirm("이 기기에 저장된 사람 이름, 점수, 한 줄 다짐을 모두 지웁니다. 계속할까요?");
      if (!ok) return;
      state = blankState();
      try { window.localStorage.removeItem(KEY); } catch (e) { /* 저장이 막힌 브라우저 */ }
      if (reflectEl) reflectEl.value = "";
      renderPeople();
      renderDomains();
      renderMatrix();
      renderSummary();
      status("아직 적지 않았습니다", false);
    });
  }

  /* ── 시작 ─────────────────────────────────────────────────────────── */
  renderPeople();
  renderDomains();
  renderMatrix();
  renderSummary();

  if (!STORAGE_OK) {
    status("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 내용이 사라집니다.", false);
  } else if (state.savedAt && (namedPeople().length || Object.keys(state.scores).length)) {
    status("저장됨 · " + timeText(new Date(state.savedAt)), true);
  } else {
    status("아직 적지 않았습니다", false);
  }

  if (addBtn) addBtn.addEventListener("click", addPerson);

  /* 마지막 글자까지 남기기 */
  function flush() {
    if (!STORAGE_OK) return;
    if (Object.keys(state.scores).length || namedPeople().length || state.reflect) saveState();
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  /* 확인용 창구 — 인쇄 종이만 만들고 인쇄 창은 열지 않는다 */
  window.SUPERAGER_PART3 = {
    buildPrint: function (mode) { if (mode === "blank") buildBlank(); else buildMine(); },
    summary: function () {
      var o = overall();
      return {
        people: o.scoredPeople.length,
        filled: o.filled,
        denom: o.denom,
        avg: Number(o.avg.toFixed(2)),
        cells: o.cells,
        top: o.top ? o.top.name : null,
        share: Number(o.share.toFixed(2)),
        levels: o.stats.map(function (x) { return x.d.key + ":" + x.st.level; })
      };
    }
  };
})();
