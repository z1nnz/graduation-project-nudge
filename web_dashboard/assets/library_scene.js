(function (root) {
  "use strict";
  const { el, mount } = root.NudgeFacilityScene,
    world = root.NudgeGrowthWorld,
    core = root.NudgeLibrarySceneCore;
  const recent = document.getElementById("libraryRecent");
  const earlier = document.getElementById("libraryEarlier");
  const archive = document.getElementById("libraryEarlierList");
  const shortDate = value => value.slice(5).split("-").map(Number).join("/");
  const weekLabel = book => shortDate(book.start) + " – " + shortDate(book.end);
  const bookView = document.getElementById("libraryBook");
  const bookContent = document.getElementById("libraryBookContent");
  const bookTitle = document.getElementById("libraryBookTitle");
  const selectedWeek = new URLSearchParams(root.location.search).get("week");
  if (selectedWeek) document.body.dataset.libraryView = "week";
  const scene = mount({
    title: "紀錄館・每週藏書",
    background: "assets/scenes/library/library_wide.webp",
    npc: "inky",
    content: null,
    host: document.getElementById("libraryScene"),
    objects: [],
  });
  const status = document.getElementById("growthStatus");
  status.className = "facility-status";
  bookView.hidden = !selectedWeek;
  let ctx = null,
    version = 0;
  function clear() {
    ++version;
    recent.replaceChildren();
    archive.replaceChildren();
    earlier.hidden = true;
    bookContent.replaceChildren();
    bookTitle.textContent = "每週紀錄";
  }
  document.addEventListener("growth-clear", clear);
  function bookPage(book, maxima) {
    const spread = el("div", null, { class: "library-spread" }),
      left = el("section", null, { class: "library-leaf" }),
      right = el("section", null, { class: "library-leaf" });
    left.append(el("h3", "每天的專注"));
    const max = Math.max(1, ...book.days.map((d) => d.focus)),
      days = el("div", null, { class: "library-days" });
    for (const d of book.days) {
      const day = el("div", null, { class: "library-day" }),
        stack = el("span", null, {
          class: "library-stack" + (d.focus ? "" : " is-empty"),
          "aria-hidden": "true",
        });
      for (
        let i = 0;
        i < (d.focus ? Math.min(8, Math.floor(1 + (7 * d.focus) / max)) : 0);
        i++
      )
        stack.append(el("i"));
      day.append(
        stack,
        el("time", d.date.slice(5), { datetime: d.date }),
        el("span", d.recorded ? d.focus + " 分" : "—"),
        el("span", d.tasks ? "★ " + d.tasks + " 件委託" : ""),
      );
      days.append(day);
    }
    left.append(days);
    right.append(el("h3", "本週統計"));
    for (const [k, label, unit] of [
      ["focus", "專注／學習", "分鐘"],
      ["sleep", "已記錄睡眠", "小時"],
      ["steps", "步數", "步"],
    ]) {
      const figure = el("figure", null, { class: "library-metric" }),
        drawing = el("canvas", null, {
          "aria-hidden": "true",
          class: "library-metric-icon",
          width: 96,
          height: 96,
        }),
        g = drawing.getContext("2d"),
        ratio = book[k] / maxima[k],
        css = getComputedStyle(document.documentElement),
        ink = css.getPropertyValue("--w-wood-deep"),
        gold = css.getPropertyValue("--w-gold"),
        paper = css.getPropertyValue("--w-parchment-hi");
      g.imageSmoothingEnabled = false;
      g.fillStyle = ink;
      if (k === "focus") {
        g.fillRect(18, 10, 60, 6);
        g.fillRect(18, 80, 60, 6);
        g.lineWidth = 4;
        g.strokeStyle = ink;
        g.beginPath();
        g.moveTo(24, 16);
        g.lineTo(72, 16);
        g.lineTo(24, 80);
        g.lineTo(72, 80);
        g.closePath();
        g.stroke();
        g.save();
        g.clip();
        g.fillStyle = gold;
        g.fillRect(20, 80 - Math.round(ratio * 60), 56, Math.round(ratio * 60));
        g.restore();
      } else if (k === "sleep") {
        g.fillStyle = gold;
        g.beginPath();
        g.arc(48, 48, 32, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = paper;
        g.beginPath();
        g.arc(48 + Math.round(ratio * 65), 48, 32, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(48, 48, 32, 0, Math.PI * 2);
        g.stroke();
      } else {
        for (let i = 0; i < 8; i++) {
          g.globalAlpha = i < Math.ceil(ratio * 8) ? 1 : 0.15;
          const x = 18 + (i % 2) * 38,
            y = 10 + Math.floor(i / 2) * 20;
          g.fillRect(x, y + 5, 10, 12);
          g.fillRect(x + 2, y, 4, 4);
          g.fillRect(x + 8, y + 1, 4, 4);
        }
      }
      g.globalAlpha = 1;
      figure.append(
        drawing,
        el(
          "figcaption",
          label + " " + Math.round(book[k] * 100) / 100 + " " + unit,
        ),
      );
      right.append(figure);
    }
    right.append(el("p", "運動 " + book.exercise + " 分鐘・委託 " + book.tasks + " 件"));
    spread.append(left, right);
    return spread;
  }
  async function load() {
    clear();
    const own = version,
      scope = ctx;
    if (!scope?.user) {
      status.textContent = "登入後即可查看紀錄。";
      (selectedWeek ? bookContent : recent).append(
        el("a", "登入", { href: "login.html?next=personal", class: "w-btn" }),
      );
      return;
    }
    status.textContent = "正在載入紀錄…";
    try {
      const now = new Date(),
        range = core.range(now),
        rows = await world.sessions(scope, range.start, range.end);
      if (!scope.alive() || own !== version) return;
      const model = core.shelf(rows, now);
      if (selectedWeek) {
        const book = model.books.find(entry => entry.start === selectedWeek);
        status.textContent = "";
        if (!book) {
          bookContent.append(el("p", "這一週的紀錄已不在書架上。"));
          return;
        }
        bookTitle.textContent = book.start + " 至 " + book.end;
        bookContent.append(book.empty
          ? el("p", "這週還沒有紀錄。")
          : bookPage(book, model.maxima));
        return;
      }
      const latest = [...model.books].sort((left, right) => right.start.localeCompare(left.start));
      for (const [index, book] of latest.entries()) {
        const link = el("a", null, {
          href: "personal.html?week=" + encodeURIComponent(book.start),
          class: "library-week",
          "aria-label": weekLabel(book) + (book.empty ? "，無紀錄" : "，查看紀錄"),
        });
        link.append(el("strong", weekLabel(book)), el("small", index === 0 ? "本週" : (book.empty ? "無紀錄" : "查看")));
        (index < 4 ? recent : archive).append(link);
      }
      earlier.hidden = latest.length <= 4;
      const comparison = root.NudgeGrowthReview.summarize(
        rows,
        root.NudgeGrowthReview.period("week", now),
      );
      scene.setGuideLine(
        "本週已確認專注／學習 " +
          comparison.current.focusMinutes +
          " 分鐘；上期同期 " +
          comparison.previous.focusMinutes +
          " 分鐘。每一筆真實的行動，都留在自己的書裡。",
      );
      status.textContent = "";
    } catch (_) {
      if (!scope.alive() || own !== version) return;
      clear();
      status.textContent = "無法載入紀錄，請再試一次。";
      const retry = el("button", "重新讀取", {
        type: "button",
        class: "w-btn",
      });
      retry.addEventListener("click", load);
      (selectedWeek ? bookContent : recent).append(retry);
    }
  }
  world.connect((c) => {
    ctx = c;
    load();
    return clear;
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
