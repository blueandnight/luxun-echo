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
  const formatChineseDate = (iso) => {
    const [year, month, day] = iso.split("-").map(Number);
    return `${year} 年 ${month} 月 ${day} 日`;
  };

  function evidenceUrl(id) {
    for (const entry of data.dates) {
      for (const echo of entry.echoes) {
        const item = echo.evidence.find((ev) => ev.id === id);
        if (item) return item.url;
      }
    }
    return "";
  }

  function evidenceLabel(id) {
    for (const entry of data.dates) {
      for (const echo of entry.echoes) {
        const item = echo.evidence.find((ev) => ev.id === id);
        if (item) return item.label;
      }
    }
    return "来源";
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
        `<span class="d-day">${month}.${day}</span>` +
        `<span><span class="d-label">${escapeHtml(entry.season.split(" · ")[0])}</span>` +
        `<span class="d-sub">${year} · ${escapeHtml(entry.weekday)}</span></span>` +
        `<span class="d-arrow">→</span>`;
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
    const relatedIndex = data.dates.findIndex((item) => item.date === entry.related[0]?.date);
    if (entry.related[0] && relatedIndex >= 0) {
      related.textContent = `下一条：${entry.related[0].date} · ${entry.related[0].text}`;
      related.onclick = (event) => {
        event.preventDefault();
        goTo(relatedIndex);
      };
    } else {
      related.textContent = "";
      related.onclick = null;
    }

    renderEchoes(entry);
    $("ask-answer").hidden = true;
    $("ask-input").value = "";
    activeEntity = "";
  }

  function renderEchoes(entry) {
    const list = $("echo-list");
    list.textContent = "";
    const allEvidence = new Set();
    entry.echoes.forEach((echo) => echo.evidence.forEach((ev) => allEvidence.add(ev.id)));
    $("evidence-count").textContent = `${entry.echoes.length} 张回声 · ${allEvidence.size} 个证据来源`;

    entry.echoes.forEach((echo, index) => {
      const card = document.createElement("article");
      card.className = "echo-card";
      card.dataset.echo = echo.id;
      card.dataset.entities = entry.entities
        .filter((entity) => echo.evidence.some((ev) => ev.id === "diary-" + entry.date) || true)
        .map((entity) => entity.name)
        .join("|");

      const top = document.createElement("div");
      top.className = "echo-top";
      top.innerHTML = `<span class="echo-kind">${escapeHtml(echo.eyebrow)}</span><span class="echo-index">0${index + 1}</span>`;
      card.appendChild(top);

      const heading = document.createElement("h3");
      heading.textContent = echo.title;
      card.appendChild(heading);

      const lead = document.createElement("p");
      lead.className = "echo-lead";
      lead.textContent = echo.lead;
      card.appendChild(lead);

      const claimList = document.createElement("ul");
      claimList.className = "claims";
      echo.claims.forEach((claim) => {
        const li = document.createElement("li");
        li.className = "claim";
        const text = document.createElement("span");
        text.textContent = claim.text;
        li.appendChild(text);
        claim.evidence.forEach((evidenceId, citeIndex) => {
          const link = document.createElement("a");
          link.className = "cite";
          link.href = evidenceUrl(evidenceId) || "#";
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = String(citeIndex + 1);
          link.title = evidenceLabel(evidenceId);
          link.setAttribute("aria-label", `证据：${evidenceLabel(evidenceId)}`);
          li.appendChild(link);
        });
        claimList.appendChild(li);
      });
      card.appendChild(claimList);

      const details = document.createElement("details");
      details.className = "evidence-box";
      const summary = document.createElement("summary");
      summary.textContent = `查看 ${echo.evidence.length} 条证据`;
      details.appendChild(summary);
      echo.evidence.forEach((ev, evIndex) => {
        const item = document.createElement("div");
        item.className = "evidence-item";
        item.innerHTML =
          `<span class="evidence-type">${escapeHtml(ev.type)} · ${evIndex + 1}</span>` +
          `<span><span class="evidence-label">${escapeHtml(ev.label)}</span>` +
          `<span class="evidence-quote">“${escapeHtml(ev.quote)}”</span>` +
          `<a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener">打开来源 ↗</a></span>`;
        details.appendChild(item);
      });
      card.appendChild(details);

      const zhihu = document.createElement("a");
      zhihu.className = "zhihu-link";
      zhihu.href = `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(echo.zhihu_query)}`;
      zhihu.target = "_blank";
      zhihu.rel = "noopener";
      zhihu.textContent = `继续去知乎检索「${echo.zhihu_query}」↗`;
      card.appendChild(zhihu);

      list.appendChild(card);
    });
  }

  function goTo(index) {
    if (!data || index < 0 || index >= data.dates.length) return;
    current = index;
    history.replaceState(null, "", `#date=${data.dates[current].date}`);
    renderDateList();
    renderEntry();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function highlightEntity(name) {
    activeEntity = activeEntity === name ? "" : name;
    document.querySelectorAll(".entity-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.entity === activeEntity);
    });
    const cards = document.querySelectorAll(".echo-card");
    cards.forEach((card) => card.classList.remove("is-highlight"));
    if (!activeEntity) return;

    const entry = data.dates[current];
    const normalized = entry.entities.find((entity) => entity.name === activeEntity)?.normalized || activeEntity;
    const matched = [...cards].filter((card) =>
      card.textContent.includes(activeEntity) || card.textContent.includes(normalized)
    );
    matched.forEach((card) => card.classList.add("is-highlight"));
    if (matched[0]) matched[0].scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function answerQuestion(question) {
    const entry = data.dates[current];
    const trimmed = question.trim();
    if (!trimmed) return;

    const entity = entry.entities.find((item) =>
      trimmed.toLowerCase().includes(item.name.toLowerCase()) ||
      (item.normalized && trimmed.toLowerCase().includes(item.normalized.toLowerCase()))
    );

    const output = $("ask-answer");
    output.hidden = false;

    if (!entity) {
      output.innerHTML =
        `<strong>演示版没有收录这个实体。</strong> 当前只回答本页已出现的 ${entry.entities
          .map((item) => escapeHtml(item.name))
          .join("、")}。正式版会接入知乎搜索，并在找不到可靠材料时明确说“资料不足”。`;
      return;
    }

    const echo = entry.echoes.find((item) =>
      item.title.includes(entity.name) || item.lead.includes(entity.name) ||
      (entity.normalized && (item.title.includes(entity.normalized) || item.lead.includes(entity.normalized)))
    ) || entry.echoes[0];

    const claims = echo.claims.slice(0, 2);
    const claimHtml = claims.map((claim) => {
      const cites = claim.evidence.map((id) => {
        const label = evidenceLabel(id);
        return `<a class="cite" href="${escapeHtml(evidenceUrl(id))}" target="_blank" rel="noopener" title="${escapeHtml(label)}">•</a>`;
      }).join("");
      return `<span>${escapeHtml(claim.text)}${cites}</span>`;
    }).join("");

    output.innerHTML =
      `<strong>${escapeHtml(entity.name)}${entity.normalized && entity.normalized !== entity.name ? "（" + escapeHtml(entity.normalized) + "）" : ""}</strong>：` +
      claimHtml +
      `<br><span class="ask-meta">以上结论来自本页证据；演示版不生成未被证据支持的新事实。</span>`;
  }

  function copyCurrent() {
    const entry = data.dates[current];
    const url = `${location.origin}${location.pathname}#date=${entry.date}`;
    const done = () => {
      const button = $("copy-link");
      const old = button.textContent;
      button.textContent = "已复制";
      setTimeout(() => { button.textContent = old; }, 1400);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => window.prompt("复制本页链接", url));
    } else {
      window.prompt("复制本页链接", url);
    }
  }

  async function init() {
    try {
      const response = await fetch("data/echoes.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = await response.json();
      const hashDate = new URLSearchParams(location.hash.slice(1)).get("date");
      const found = data.dates.findIndex((entry) => entry.date === hashDate);
      current = found >= 0 ? found : 0;
      renderDateList();
      renderEntry();
      $("copy-link").addEventListener("click", copyCurrent);
      $("ask-form").addEventListener("submit", (event) => {
        event.preventDefault();
        answerQuestion($("ask-input").value);
      });
    } catch (error) {
      $("date-title").textContent = "载入失败";
      $("entry-title").textContent = "请确认 data/echoes.json 与页面在同一目录下。";
      console.error(error);
    }
  }

  init();
})();
