(() => {
  const EXAMS = window.EXAMS || [];
  const CIRC = ["①", "②", "③", "④", "⑤"];
  const $ = (id) => document.getElementById(id);
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
  };

  // 풀이 기록: { "81s-07": 정답여부(true/false) }
  let log = store.get("khq-log", {});
  let level = store.get("khq-level", "심화");
  let order = "seq";
  let picked = new Set(store.get("khq-picked", []));

  let deck = [], idx = 0, answers = {};

  const qid = (q) => q.img.replace(/\.jpg$/, "");
  const examsOf = (lv) => EXAMS.filter((e) => e.level === lv).sort((a, b) => b.no - a.no);
  const flat = (exams) => exams.flatMap((e) => e.items.map((q) => ({ ...q, no: e.no, level: e.level })));

  function show(view) {
    for (const v of ["setup", "quiz", "result"]) $(v).hidden = v !== view;
    $("stat").hidden = view !== "quiz";
    window.scrollTo(0, 0);
  }

  function renderSetup() {
    document.querySelectorAll("#levels button").forEach((b) => b.classList.toggle("on", b.dataset.level === level));
    document.querySelectorAll("#orders button").forEach((b) => b.classList.toggle("on", b.dataset.order === order));
    const list = examsOf(level);
    const valid = new Set(list.map((e) => e.id));
    picked = new Set([...picked].filter((id) => valid.has(id)));
    if (!picked.size && list[0]) picked.add(list[0].id);

    const box = $("rounds");
    box.innerHTML = "";
    const all = document.createElement("button");
    all.className = "all" + (picked.size === list.length ? " on" : "");
    all.innerHTML = `전체 회차<span class="n">${list.length}회분</span>`;
    all.onclick = () => {
      picked = picked.size === list.length ? new Set([list[0].id]) : new Set(list.map((e) => e.id));
      renderSetup();
    };
    box.append(all);
    for (const e of list) {
      const b = document.createElement("button");
      const solved = e.items.filter((q) => qid(q) in log).length;
      b.className = picked.has(e.id) ? "on" : "";
      b.innerHTML = `<span class="n">${solved ? `${solved}/${e.items.length}` : "—"}</span>${e.no}회`;
      b.onclick = () => {
        picked.has(e.id) ? picked.delete(e.id) : picked.add(e.id);
        renderSetup();
      };
      box.append(b);
    }
    store.set("khq-level", level);
    store.set("khq-picked", [...picked]);
    const wrong = wrongItems();
    $("wrongCount").textContent = wrong.length;
    $("wrongStart").disabled = !wrong.length;
    $("start").disabled = !picked.size;
    const cnt = flat(list.filter((e) => picked.has(e.id))).length;
    $("roundInfo").textContent = `${picked.size}회분 · ${cnt}문항`;
  }

  function wrongItems() {
    return flat(examsOf(level)).filter((q) => log[qid(q)] === false);
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function start(items, title) {
    if (!items.length) return;
    deck = order === "rand" ? shuffle(items.slice()) : items;
    deck.title = title;
    idx = 0;
    answers = {};
    show("quiz");
    renderQ();
  }

  function renderQ() {
    const q = deck[idx];
    const n = q.level === "기본" ? 4 : 5;
    $("qMeta").textContent = `제${q.no}회 ${q.level} ${q.n}번 · ${q.pt}점`;
    $("qPos").textContent = `${idx + 1} / ${deck.length}`;
    $("bar").style.width = `${((idx + 1) / deck.length) * 100}%`;
    $("qImg").src = `img/${q.img}`;
    $("qImg").alt = `제${q.no}회 ${q.level} ${q.n}번 문제`;
    $("src").textContent = `출처: 국사편찬위원회 제${q.no}회 한국사능력검정시험(${q.level})`;
    const ch = $("choices");
    ch.className = "choices" + (n === 4 ? " four" : "");
    ch.innerHTML = "";
    for (let i = 1; i <= n; i++) {
      const b = document.createElement("button");
      b.textContent = CIRC[i - 1];
      b.onclick = () => choose(i);
      ch.append(b);
    }
    $("feedback").hidden = true;
    $("prev").disabled = idx === 0;
    if (answers[idx]) paint(answers[idx]);
    else $("next").disabled = true;
    $("next").textContent = idx === deck.length - 1 ? "결과 보기 →" : "다음 →";
    updateStat();
    // 다음 이미지 미리 받기
    if (deck[idx + 1]) new Image().src = `img/${deck[idx + 1].img}`;
  }

  function choose(i) {
    if (answers[idx]) return;
    const q = deck[idx];
    answers[idx] = i;
    log[qid(q)] = i === q.a;
    store.set("khq-log", log);
    paint(i);
  }

  function paint(i) {
    const q = deck[idx];
    const btns = $("choices").children;
    [...btns].forEach((b, k) => {
      b.disabled = true;
      if (k + 1 === q.a) b.classList.add("ok");
      else if (k + 1 === i) b.classList.add("no");
    });
    const fb = $("feedback");
    fb.hidden = false;
    fb.className = "feedback " + (i === q.a ? "ok" : "no");
    fb.textContent = i === q.a ? "정답" : `오답 · 정답 ${CIRC[q.a - 1]}`;
    $("next").disabled = false;
    updateStat();
  }

  function updateStat() {
    const done = Object.keys(answers).length;
    const right = Object.entries(answers).filter(([k, v]) => deck[k].a === v).length;
    $("stat").textContent = `${right} / ${done} 정답`;
  }

  function finish() {
    const done = Object.entries(answers);
    const right = done.filter(([k, v]) => deck[k].a === v);
    const pts = right.reduce((s, [k]) => s + deck[k].pt, 0);
    const total = deck.reduce((s, q) => s + q.pt, 0);
    $("rTitle").textContent = deck.title;
    $("rScore").textContent = `${deck.length}문항 중 ${right.length}개 정답 · ${pts} / ${total}점`;
    const w = $("rWrongs");
    w.innerHTML = "";
    const wrongIdx = done.filter(([k, v]) => deck[k].a !== v).map(([k]) => +k);
    for (const k of wrongIdx) {
      const b = document.createElement("button");
      b.textContent = `${deck[k].no}회 ${deck[k].n}번`;
      b.onclick = () => { idx = k; show("quiz"); renderQ(); };
      w.append(b);
    }
    if (!wrongIdx.length) w.innerHTML = '<span class="none">없음</span>';
    $("retryWrong").disabled = !wrongIdx.length;
    $("retryWrong").onclick = () => start(wrongIdx.map((k) => deck[k]), "틀린 문제 다시");
    show("result");
  }

  // 이벤트
  $("levels").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    level = b.dataset.level;
    picked = new Set();
    renderSetup();
  };
  $("orders").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    order = b.dataset.order;
    renderSetup();
  };
  $("start").onclick = () => {
    const ex = examsOf(level).filter((e) => picked.has(e.id));
    const title = ex.length === 1 ? `제${ex[0].no}회 ${level}` : `${level} ${ex.length}개 회차`;
    start(flat(ex), title);
  };
  $("wrongStart").onclick = () => start(wrongItems(), `${level} 오답`);
  $("prev").onclick = () => { if (idx > 0) { idx--; renderQ(); } };
  $("next").onclick = () => {
    if (idx < deck.length - 1) { idx++; renderQ(); window.scrollTo(0, 0); }
    else finish();
  };
  $("home").onclick = (e) => { e.preventDefault(); renderSetup(); show("setup"); };
  $("backHome").onclick = () => { renderSetup(); show("setup"); };

  document.addEventListener("keydown", (e) => {
    if ($("quiz").hidden) return;
    if (/^[1-5]$/.test(e.key)) {
      const b = $("choices").children[+e.key - 1];
      if (b && !b.disabled) b.click();
    } else if (e.key === "Enter" || e.key === "ArrowRight") {
      if (!$("next").disabled) $("next").click();
    } else if (e.key === "ArrowLeft") {
      $("prev").click();
    }
  });

  renderSetup();
})();
