(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  let daysData = null;
  let curatedData = null;
  let days = [];
  let byDate = new Map();
  let curatedByDate = new Map();
  let currentDate = "";
  let activeEntity = "";

  const escapeHtml = (value) => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

  const formatDate = (iso) => iso.replaceAll("-", ".");
  const monthKey = (iso) => iso.slice(0, 7);
  const monthLabel = (key) => {
    const [year, month] = key.split("-");
    return `${year} 年 ${Number(month)} 月`;
  };

  function evidenceOf(id) {
    for (const entry of curatedData.dates) {
      for (const echo of entry.echoes) {
        const item = echo.evidence.find((ev) => ev.id === id);
        if (item) return item;
      }
    }
    return null;
  }

  function renderMonthOptions() {
    const select = $("month-select");
    select.textContent = "";
    const months = [...new Set(days.map((day) => monthKey(day.date)))];
    months.forEach((key) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = monthLabel(key);
      select.appendChild(option);
    });
    select.addEventListener("change", () => {
      const first = days.find((day) => day.date.startsWith(select.value));
      if (first) showDate(first.date);
    });
  }

  function renderCalendar() {
    const calendar = $("calendar");
    calendar.textContent = "";
    const key = monthKey(currentDate);
    const first = new Date(`${key}-01T00:00:00`);
    const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const leading = (first.getDay() + 6) % 7;

    ["一", "二", "三", "四", "五", "六", "日"].forEach((label) => {
      const cell = document.createElement("div");
      cell.className = "cal-week";
      cell.textContent = label;
      calendar.appendChild(cell);
    });

    for (let i = 0; i < leading; i += 1) {
      const empty = document.createElement("span");
      empty.className = "cal-cell is-empty";
      calendar.appendChild(empty);
    }

    for (let number = 1; number <= daysInMonth; number += 1) {
      const date = `${key}-${String(number).padStart(2, "0")}`;
      const day = byDate.get(date);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cal-cell";
      button.textContent = String(number);
      if (!day) {
        button.classList.add("is-empty");
      } else {
        if (day.has_echo) button.classList.add("has-echo");
        if (date === currentDate) button.classList.add("is-active");
        button.title = day.has_echo ? "精选回声日期" : "原文日期";
        button.addEventListener("click", () => showDate(date));
      }
      calendar.appendChild(button);
    }
  }

  function renderCurated() {
    const list = $("curated-list");
    list.textContent = "";
    curatedData.dates.forEach((entry) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "curated-chip" + (entry.date === currentDate ? " is-active" : "");
      button.textContent = formatDate(entry.date);
      button.addEventListener("click", () => showDate(entry.date));
      list.appendChild(button);
    });
  }

  function renderDay() {
    const day = byDate.get(currentDate);
    const index = days.findIndex((item) => item.date === currentDate);
    const curated = curatedByDate.get(currentDate);

    $("season").textContent = `第 ${index + 1} / ${days.length} 天`;
    $("weekday").textContent = day.weekday || "";
    $("date-title").textContent = formatDate(day.date);
    $("entry-title").textContent = curated ? curated.title : "本日原文";
    $("original-text").textContent = day.original_text;
    $("source-link").href = day.source.url;
    $("source-label").textContent = day.source.label;
    $("source-record").textContent = `馆方记录 ${day.source.record_id || "—"} · ${day.source.citation}`;

    const entityList = $("entity-list");
    entityList.textContent = "";
    if (!day.entities.length) {
      const empty = document.createElement("span");
      empty.className = "entity-empty";
      empty.textContent = "未识别到人物或作品";
      entityList.appendChild(empty);
    } else {
      day.entities.forEach((entity) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "entity-chip";
        button.dataset.entity = entity.name;
        button.innerHTML = `<span class="e-type">${escapeHtml(entity.type)}</span>${escapeHtml(entity.name)}`;
        button.addEventListener("click", () => highlightEntity(entity.name));
        entityList.appendChild(button);
      });
    }

    const nextIndex = index + 1;
    const related = $("related-link");
    if (nextIndex < days.length) {
      const next = days[nextIndex];
      related.textContent = `下一天：${formatDate(next.date)}`;
      related.href = `#date=${next.date}`;
      related.onclick = (event) => {
        event.preventDefault();
        showDate(next.date, true);
      };
    } else {
      related.textContent = "已到最后一天";
      related.removeAttribute("href");
      related.onclick = null;
    }

    activeEntity = "";
    renderEchoes(day, curated);
    renderCalendar();
    renderCurated();
    $("month-select").value = monthKey(currentDate);
  }

  function renderEchoes(day, curated) {
    const list = $("echo-list");
    list.textContent = "";
    const count = $("evidence-count");
    const note = $("section-note");

    if (!curated) {
      count.textContent = "原文日条";
      note.textContent = "本日原文已收录；精选回声尚未整理。";
      const empty = document.createElement("article");
      empty.className = "echo-empty";
      empty.innerHTML =
        '<span class="echo-kind">NO SELECTED ECHO</span>' +
        '<h3>本日暂未整理精选回声</h3>' +
        '<p>391 天原文和实体线索都可以浏览；目前只有 5 个日期提供经过证据校验的精选回声。</p>' +
        '<p class="empty-hint">精选日期：' +
        curatedData.dates.map((entry) => `<button type="button" class="inline-date" data-date="${entry.date}">${formatDate(entry.date)}</button>`).join("、") +
        "</p>";
      empty.querySelectorAll(".inline-date").forEach((button) => {
        button.addEventListener("click", () => showDate(button.dataset.date, true));
      });
      list.appendChild(empty);
      return;
    }

    const evidence = new Set();
    curated.echoes.forEach((echo) => echo.evidence.forEach((ev) => evidence.add(ev.id)));
    count.textContent = `${evidence.size} 个来源`;
    note.textContent = "点开证据可查看来源；知乎材料由搜索 API 预生成。";

    curated.echoes.forEach((echo) => {
      const row = document.createElement("article");
      row.className = "echo-row";
      const kind = document.createElement("span");
      kind.className = "echo-kind";
      kind.textContent = echo.eyebrow;
      row.appendChild(kind);
      const heading = document.createElement("h3");
      heading.textContent = echo.title;
      row.appendChild(heading);

      const claims = document.createElement("ul");
      claims.className = "claims";
      echo.claims.slice(0, 1).forEach((claim) => {
        const item = document.createElement("li");
        item.className = "claim";
        const text = document.createElement("span");
        text.textContent = claim.text;
        item.appendChild(text);
        claim.evidence.forEach((evidenceId, citeIndex) => {
          const ev = evidenceOf(evidenceId);
          if (!ev) return;
          const link = document.createElement("a");
          link.className = "cite";
          link.href = ev.url;
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = String(citeIndex + 1);
          link.title = ev.label;
          item.appendChild(link);
        });
        claims.appendChild(item);
      });
      row.appendChild(claims);

      const details = document.createElement("details");
      details.className = "evidence-box";
      const summary = document.createElement("summary");
      summary.textContent = `证据 ${echo.evidence.length} 条`;
      details.appendChild(summary);
      echo.evidence.forEach((ev, index) => {
        const item = document.createElement("div");
        item.className = "evidence-item";
        const typeLabel = ev.type === "知乎回答" ? "知乎回答 · 搜索 API" : ev.type;
        const metaBits = [];
        if (ev.meta?.author) metaBits.push(`作者 ${ev.meta.author}`);
        if (ev.meta?.vote_up != null) metaBits.push(`赞同 ${ev.meta.vote_up}`);
        if (ev.meta?.authority) metaBits.push(`权威等级 ${ev.meta.authority}`);
        const metaHtml = metaBits.length ? `<span class="evidence-meta">${escapeHtml(metaBits.join(" · "))}</span>` : "";
        item.innerHTML =
          `<span class="evidence-type">${escapeHtml(typeLabel)} ${index + 1}</span>` +
          `<span><span class="evidence-label">${escapeHtml(ev.label)}</span>` +
          `<span class="evidence-quote">“${escapeHtml(ev.quote)}”</span>` +
          metaHtml +
          `<a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer">来源 ↗</a></span>`;
        details.appendChild(item);
      });
      row.appendChild(details);
      list.appendChild(row);
    });
  }

  function showDate(date, scroll) {
    if (!date || !byDate.has(date)) return;
    currentDate = date;
    const index = days.findIndex((item) => item.date === date);
    history.replaceState(null, "", `#date=${date}`);
    renderDay();
    if (scroll) {
      $("date-title").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function stepMonth(delta) {
    const select = $("month-select");
    const options = [...select.options];
    const next = options.findIndex((option) => option.value === select.value) + delta;
    if (next < 0 || next >= options.length) return;
    select.value = options[next].value;
    const first = days.find((day) => day.date.startsWith(select.value));
    if (first) showDate(first.date);
  }

  function highlightEntity(name) {
    activeEntity = activeEntity === name ? "" : name;
    document.querySelectorAll(".entity-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.entity === activeEntity);
    });
    document.querySelectorAll(".echo-row").forEach((row) => row.classList.remove("is-highlight"));
    if (!activeEntity) return;
    const rows = [...document.querySelectorAll(".echo-row")].filter((row) => row.textContent.includes(activeEntity));
    rows.forEach((row) => row.classList.add("is-highlight"));
    if (rows[0]) rows[0].scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function copyCurrent() {
    const url = `${location.origin}${location.pathname}#date=${currentDate}`;
    const button = $("copy-link");
    const done = () => {
      const old = button.textContent;
      button.textContent = "已复制";
      setTimeout(() => { button.textContent = old; }, 1200);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => window.prompt("复制本页链接", url));
    } else {
      window.prompt("复制本页链接", url);
    }
  }

  async function init() {
    try {
      const [daysResponse, curatedResponse] = await Promise.all([
        fetch("data/days.json?v=4", { cache: "no-store" }),
        fetch("data/echoes.json?v=8", { cache: "no-store" })
      ]);
      if (!daysResponse.ok || !curatedResponse.ok) throw new Error("data load failed");
      daysData = await daysResponse.json();
      curatedData = await curatedResponse.json();
      days = daysData.days;
      days.forEach((day) => byDate.set(day.date, day));
      curatedData.dates.forEach((entry) => curatedByDate.set(entry.date, entry));
      const hashDate = new URLSearchParams(location.hash.slice(1)).get("date");
      currentDate = byDate.has(hashDate) ? hashDate : days[0].date;
      renderMonthOptions();
      renderDay();
      $("prev-month").addEventListener("click", () => stepMonth(-1));
      $("next-month").addEventListener("click", () => stepMonth(1));
      $("copy-link").addEventListener("click", copyCurrent);
    } catch (error) {
      $("date-title").textContent = "载入失败";
      $("entry-title").textContent = "请检查 data/days.json。";
      console.error(error);
    }
  }

  init();
})();
