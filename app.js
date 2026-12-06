(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  let data = null;
  let current = 0;
  let activeEntity = "";

  const escapeHtml = (value) => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

  const formatDate = (iso) => iso.replaceAll("-", ".");

  function findEvidence(id) {
    for (const entry of data.dates) {
      for (const echo of entry.echoes) {
        const item = echo.evidence.find((ev) => ev.id === id);
        if (item) return item;
      }
    }
    return null;
  }

  function renderDateList() {
    const list = $("date-list");
    list.textContent = "";
    data.dates.forEach((entry, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "date-button" + (index === current ? " is-active" : "");
      button.setAttribute("aria-current", index === current ? "true" : "false");
      const [year, month, day] = entry.date.split("-");
      button.innerHTML =
        `<span class="d-date">${month}.${day}</span>` +
        `<span class="d-sub">${year} · ${escapeHtml(entry.season.split(" · ")[0])}</span>`;
      button.addEventListener("click", () => goTo(index));
      list.appendChild(button);
    });
  }

  function renderEntry() {
    const entry = data.dates[current];
    $("season").textContent = entry.season;
    $("weekday").textContent = entry.weekday;
    $("date-title").textContent = formatDate(entry.date);
    $("entry-title").textContent = entry.title;
    $("original-text").textContent = entry.original_text;
    $("source-link").href = entry.source.url;
    $("source-label").textContent = entry.source.label;
    $("source-record").textContent = `馆方记录 ${entry.source.record_id} · ${entry.source.citation}`;

    const entityList = $("entity-list");
    entityList.textContent = "";
    entry.entities.forEach((entity) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "entity-chip";
      button.dataset.entity = entity.name;
      button.innerHTML =
        `<span class="e-type">${escapeHtml(entity.type)}</span>` +
        `<span>${escapeHtml(entity.name)}</span>` +
        (entity.normalized && entity.normalized !== entity.name
          ? `<span class="e-type">→ ${escapeHtml(entity.normalized)}</span>`
          : "");
      button.title = entity.note || "";
      button.addEventListener("click", () => highlightEntity(entity.name));
      entityList.appendChild(button);
    });

    const related = $("related-link");
    const relatedDate = entry.related[0]?.date;
    const relatedIndex = data.dates.findIndex((item) => item.date === relatedDate);
    if (entry.related[0] && relatedIndex >= 0) {
      related.textContent = `下一条：${relatedDate}`;
      related.href = `#date=${relatedDate}`;
      related.onclick = (event) => {
        event.preventDefault();
        goTo(relatedIndex);
      };
    } else {
      related.textContent = "";
      related.removeAttribute("href");
      related.onclick = null;
    }

    activeEntity = "";
    renderEchoes(entry);
  }

  function renderEchoes(entry) {
    const list = $("echo-list");
    list.textContent = "";
    const evidence = new Set();
    entry.echoes.forEach((echo) => echo.evidence.forEach((ev) => evidence.add(ev.id)));
    $("evidence-count").textContent = `${evidence.size} 个来源`;

    entry.echoes.forEach((echo) => {
      const row = document.createElement("article");
      row.className = "echo-row";
      row.dataset.echo = echo.id;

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
          const ev = findEvidence(evidenceId);
          if (!ev) return;
          const link = document.createElement("a");
          link.className = "cite";
          link.href = ev.url;
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = String(citeIndex + 1);
          link.title = ev.label;
          link.setAttribute("aria-label", `证据：${ev.label}`);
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
        item.innerHTML =
          `<span class="evidence-type">${escapeHtml(ev.type)} ${index + 1}</span>` +
          `<span><span class="evidence-label">${escapeHtml(ev.label)}</span>` +
          `<span class="evidence-quote">“${escapeHtml(ev.quote)}”</span>` +
          `<a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener">来源 ↗</a></span>`;
        details.appendChild(item);
      });
      row.appendChild(details);

      const zhihu = document.createElement("a");
      zhihu.className = "zhihu-link";
      zhihu.href = `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(echo.zhihu_query)}`;
      zhihu.target = "_blank";
      zhihu.rel = "noopener";
      zhihu.textContent = `知乎检索：${echo.zhihu_query} ↗`;
      row.appendChild(zhihu);

      list.appendChild(row);
    });
  }

  function goTo(index) {
    if (!data || index < 0 || index >= data.dates.length) return;
    current = index;
    history.replaceState(null, "", `#date=${data.dates[current].date}`);
    renderDateList();
    renderEntry();
    $("date-title").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function highlightEntity(name) {
    activeEntity = activeEntity === name ? "" : name;
    document.querySelectorAll(".entity-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.entity === activeEntity);
    });
    document.querySelectorAll(".echo-row").forEach((row) => row.classList.remove("is-highlight"));
    if (!activeEntity) return;

    const entry = data.dates[current];
    const normalized = entry.entities.find((entity) => entity.name === activeEntity)?.normalized || activeEntity;
    const rows = [...document.querySelectorAll(".echo-row")].filter((row) =>
      row.textContent.includes(activeEntity) || row.textContent.includes(normalized)
    );
    rows.forEach((row) => row.classList.add("is-highlight"));
    if (rows[0]) rows[0].scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function copyCurrent() {
    const entry = data.dates[current];
    const url = `${location.origin}${location.pathname}#date=${entry.date}`;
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
      const response = await fetch("data/echoes.json?v=3", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = await response.json();
      const hashDate = new URLSearchParams(location.hash.slice(1)).get("date");
      const found = data.dates.findIndex((entry) => entry.date === hashDate);
      current = found >= 0 ? found : 0;
      renderDateList();
      renderEntry();
      $("copy-link").addEventListener("click", copyCurrent);
    } catch (error) {
      $("date-title").textContent = "载入失败";
      $("entry-title").textContent = "请检查 data/echoes.json。";
      console.error(error);
    }
  }

  init();
})();
