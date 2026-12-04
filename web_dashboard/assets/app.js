const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function loadWindowModule(globalKey, source, errorMessage) {
  if (window[globalKey]) {
    return Promise.resolve(window[globalKey]);
  }
  window.nudgeModulePromises ||= {};
  if (window.nudgeModulePromises[globalKey]) {
    return window.nudgeModulePromises[globalKey];
  }

  window.nudgeModulePromises[globalKey] = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = source;
    script.onload = () => resolve(window[globalKey]);
    script.onerror = () => reject(new Error(errorMessage));
    document.head.appendChild(script);
  }).catch(error => {
    delete window.nudgeModulePromises[globalKey];
    throw error;
  });
  return window.nudgeModulePromises[globalKey];
}

function loadRelationshipCapabilities() {
  return loadWindowModule(
    "NudgeRelationshipCapabilities",
    "assets/relationship_capabilities.js?v=2",
    "角色能力模組載入失敗",
  );
}

function loadRelationshipMembershipContract() {
  return loadWindowModule(
    "NudgeRelationshipMembershipContract",
    "assets/relationship_membership_contract.js?v=1",
    "Membership 契約模組載入失敗",
  );
}

function loadRelationshipOutcomeContract() {
  return loadWindowModule(
    "NudgeRelationshipOutcomeContract",
    "assets/relationship_outcome_contract.js?v=1",
    "關係成果契約模組載入失敗",
  );
}

function loadDisciplineIdentityContract() {
  return loadWindowModule(
    "NudgeDisciplineIdentityContract",
    "assets/discipline_identity_contract.js?v=1",
    "自律人格契約模組載入失敗",
  );
}

function loadFamilyLinkContract() {
  return loadWindowModule(
    "NudgeFamilyLinkContract",
    "assets/family_link_contract.js?v=1",
    "家庭連結契約模組載入失敗",
  );
}

function loadGroupContract() {
  return loadWindowModule(
    "NudgeGroupContract",
    "assets/group_contract.js?v=3",
    "團體契約模組載入失敗",
  );
}

function loadRoomActivitySessionContract() {
  return loadWindowModule(
    "NudgeRoomActivitySessionContract",
    "assets/room_activity_session_contract.js?v=2",
    "活動房紀錄契約模組載入失敗",
  );
}

function loadActivityLedgerClient() {
  return loadWindowModule(
    "NudgeActivityLedgerClient",
    "assets/activity_ledger_client.js?v=1",
    "活動紀錄載入失敗，請重新整理",
  );
}

function isPreviewMode() {
  return localStorage.getItem("nudgePreviewMode") === "true";
}

function relationshipContextKey(userId) {
  return `nudgeRelationshipContext:${userId || "anonymous"}`;
}

function activeRelationshipContext(data = {}) {
  const previewRole = localStorage.getItem("nudgePreviewRole") || "personal";
  if (isPreviewMode()) {
    if (["guardian", "child"].includes(previewRole)) return "family";
    if (["groupManager", "groupMember"].includes(previewRole)) return "group";
    return "personal";
  }
  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  const saved = localStorage.getItem(relationshipContextKey(userId));
  if (["personal", "family", "group"].includes(saved)) return saved;
  if (["guardian", "child"].includes(data.userRole)) return "family";
  if (["group", "enterprise", "tutor", "school"].includes(data.userRole)) {
    return "group";
  }
  return "personal";
}

function setActiveRelationshipContext(scope, userId) {
  if (!["personal", "family", "group"].includes(scope)) {
    throw new Error("不支援的關係情境");
  }
  localStorage.setItem(relationshipContextKey(userId), scope);
}

function buildPreviewProfile() {
  const previewRole = localStorage.getItem("nudgePreviewRole") || "personal";
  const isGroupPreview = previewRole === "groupManager" || previewRole === "groupMember";
  const isFamilyPreview = previewRole === "guardian" || previewRole === "child";
  const rawRole = isGroupPreview ? "group" : previewRole;

  return {
    nickname: "展示使用者",
    myNudgeId: "NDG-PREVIEW",
    username: "NDG-PREVIEW",
    signature: "目前正在查看不會寫入資料的展示介面",
    accentColor: "purple",
    disciplineCoins: 100,
    planetCount: 1,
    userRole: rawRole,
    groupId: isGroupPreview ? "PREVIEW-GROUP" : null,
    groupName: isGroupPreview ? "自律同行示範團" : null,
    isGroupOwner: previewRole === "groupManager",
    webToolsState: isFamilyPreview
      ? {
          guardianInvite: { relativeId: "NDG-FAMILY" },
          guardianInviteStatus: { status: "linked" },
        }
      : {},
  };
}

function buildRelationshipCapabilityInput(data = {}) {
  const preview = isPreviewMode();
  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  const canonicalMember =
    !preview &&
    groupLoaded &&
    Boolean(activeWebMembership("group", activeWebGroup?.id, userId));
  const groupMembership = activeWebMembership(
    "group",
    activeWebGroup?.id,
    userId,
  );
  const familyMembership = activeWebMembership(
    "family",
    activeFamilyLink?.id,
    userId,
  );
  const page = document.body.dataset.page;
  const pageContext = page === "guardian" ? "family" :
    page === "groups" ? "group" : null;

  return {
    rawRole: data.userRole,
    activeContext: (!preview && pageContext) || activeRelationshipContext(data),
    familyLinked:
      Boolean(activeFamilyLink) ||
      (preview && ["guardian", "child"].includes(data.userRole)),
    hasGroup: preview ? Boolean(data.groupId) : Boolean(canonicalMember),
    isGroupOwner: preview
      ? Boolean(data.isGroupOwner)
      : groupMembership?.role === "manager",
    isFamilyGuardian: preview
      ? data.userRole === "guardian"
      : familyMembership?.role === "guardian",
    isFamilyChild: preview
      ? data.userRole === "child"
      : familyMembership?.role === "child",
    isAuthenticated: localStorage.getItem("nudgeWebLoggedIn") === "true",
    isPreview: preview,
  };
}

function resolveWebCapabilities(data = {}) {
  const resolver =
    window.NudgeRelationshipCapabilities?.resolveRelationshipCapabilities;
  if (!resolver) {
    throw new Error("角色能力模組尚未就緒");
  }

  return resolver(buildRelationshipCapabilityInput(data));
}

function resolveWebRoleGateRedirect(path, data = {}) {
  const resolver =
    window.NudgeRelationshipCapabilities?.resolveRoleGateRedirect;
  if (!resolver) {
    throw new Error("角色能力模組尚未就緒");
  }

  return resolver(path, buildRelationshipCapabilityInput(data));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// For values passed as string arguments inside inline handlers such as
// onclick="fn(...)": the browser HTML-decodes the attribute before running it,
// so escapeHtml alone would let a quote break out of the JS string.
function jsStringArg(value) {
  return escapeHtml(JSON.stringify(String(value ?? "")));
}

const modules = [
  ["town", "夥伴小鎮", "town.html"],
  ["home", "總覽入口", "dashboard.html"],
  ["personal", "個人進階分析", "personal.html"],
  ["guardian", "家長陪伴中心", "guardian.html"],
  ["groups", "團體 / 教育管理", "groups.html"],
  ["rooms", "我的活動房", "rooms.html"],
  ["operations", "商城頁", "operations.html"],
  ["research", "研究中心", "research.html"],
  ["friend", "好友功能", "friend.html"],
  ["planet", "自律星球", "planet.html"],
  ["presentation", "專題發表流程", "presentation.html"],
  ["profile", "個人名片", "profile.html"],
  ["notifications", "通知與邀請", "notifications.html"],
  ["privacy", "隱私與資料", "privacy.html"],
];

// Authentication Check
const pathName = window.location.pathname;
const isPublicPage = pathName.endsWith("/") || pathName.endsWith("index.html") || pathName.endsWith("dashboard.html") || pathName.endsWith("town.html") || pathName.endsWith("weekly-planner.html") || pathName.endsWith("login.html") || pathName.includes("admin_dashboard.html");
if (!isPublicPage && localStorage.getItem("nudgeWebLoggedIn") !== "true") {
  localStorage.setItem("nudgePostLoginRedirect", (pathName.split("/").pop() || "dashboard.html") + window.location.search);
}


function injectModuleMenu() {
  if (window.location.pathname.includes('admin_dashboard.html')) return;
  const sidebar = $(".sidebar");
  if (!sidebar) return;

  const nav = sidebar.querySelector(".nav");
  if (!nav) return;

  // Determine active category based on URL
  let activeKey = "home";
  const path = window.location.pathname;
  for (const [key, label, href] of modules) {
    if (path.includes(key) || path.includes(href)) {
      activeKey = key;
    }
  }
  if (path.includes("dashboard.html")) {
    activeKey = "home";
  }

  // Populate navigation dynamically
  nav.innerHTML = modules
    .map(([key, label, href]) => `<a href="${href}" class="${key === activeKey ? 'active' : ''}">${label}</a>`)
    .join("");

  // 登出按鈕邏輯：如果目前是登入狀態，就在選單最後面加入「登出」按鈕
  if (localStorage.getItem("nudgeWebLoggedIn") === "true") {
    const logoutBtn = document.createElement("a");
    logoutBtn.href = "#";
    logoutBtn.style.marginTop = "16px";
    logoutBtn.style.color = "var(--red)"; // 使用現有的紅色彩色變數
    logoutBtn.textContent = "登出帳號";
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("nudgeWebLoggedIn");
      localStorage.removeItem("nudgeActiveDemoUserId");

      if (typeof firebase !== 'undefined' && firebase.auth) {
        const auth = firebase.auth();
        const revokeWebPush = localStorage.getItem("nudgeWebPushOwner") === auth.currentUser?.uid
          ? loadWindowModule("NudgeWebPush", "assets/web_push.js?v=1", "Push module unavailable")
            .then(push => push.revoke(auth.currentUser, functions)).catch(() => {})
          : Promise.resolve();
        revokeWebPush.then(() => auth.signOut()).then(() => {
          window.location.href = "dashboard.html"; // 登出後回到總覽頁面
        }).catch(err => {
          console.error("Firebase sign out failed:", err);
          window.location.href = "dashboard.html";
        });
      } else {
        window.location.href = "dashboard.html";
      }
    });
    nav.appendChild(logoutBtn);
  } else {
    // 若未登入，也可選擇顯示「登入」按鈕
    const loginBtn = document.createElement("a");
    loginBtn.href = "login.html";
    loginBtn.style.marginTop = "16px";
    loginBtn.style.color = "var(--page-accent)";
    loginBtn.textContent = "登入 / 註冊";
    nav.appendChild(loginBtn);
  }

  // Remove the old drop-down module switcher if it exists
  const switcher = $(".module-switcher");
  if (switcher) switcher.remove();
}

function injectDisplayModeControls() {
  const sidebar = $(".sidebar");
  if (!sidebar || $(".mode-toggle")) return;
  const actions = document.createElement("section");
  actions.className = "sidebar-actions";
  actions.innerHTML = `
    <button class="button ghost mode-toggle" data-mode-toggle type="button">展示模式</button>
  `;
  sidebar.appendChild(actions);

  if (!$(".floating-mode-button")) {
    const floating = document.createElement("button");
    floating.className = "floating-mode-button";
    floating.type = "button";
    floating.dataset.modeToggle = "true";
    floating.textContent = "退出展示模式";
    document.body.appendChild(floating);
  }

  const savedMode = localStorage.getItem("nudgeWebFocusMode") === "true";
  document.body.classList.toggle("focus-mode", savedMode);
  $$("[data-mode-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const next = !document.body.classList.contains("focus-mode");
      document.body.classList.toggle("focus-mode", next);
      localStorage.setItem("nudgeWebFocusMode", String(next));
      toast(next ? "已進入展示模式" : "已退出展示模式");
      setTimeout(bootCharts, 120);
    });
  });
}

function animateCounters() {
  $$("[data-count]").forEach((node) => {
    const target = Number(node.dataset.count || 0);
    const suffix = node.dataset.suffix || "";
    if (node.dataset.animateCount !== "true") {
      node.textContent = `${target}${suffix}`;
      return;
    }
    const duration = 900;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const value = Math.round(target * (1 - Math.pow(1 - progress, 3)));
      node.textContent = `${value}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function drawLineChart(canvas, values, color = "#22c7bb") {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;
  ctx.scale(ratio, ratio);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const pad = 26;
  const max = Math.max(...values, 100);
  const min = Math.min(...values, 0);
  const step = (rect.width - pad * 2) / (values.length - 1);
  const toY = (v) => rect.height - pad - ((v - min) / (max - min || 1)) * (rect.height - pad * 2);

  ctx.strokeStyle = "rgba(255,255,255,.1)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = pad + i * ((rect.height - pad * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(rect.width - pad, y);
    ctx.stroke();
  }

  const gradient = ctx.createLinearGradient(0, pad, 0, rect.height - pad);
  // Simple hack to get a semi-transparent version of the color (if it's hex)
  gradient.addColorStop(0, color === "#22c7bb" ? "rgba(34,199,187,0.4)" : color === "#8d7aff" ? "rgba(141,122,255,0.4)" : "rgba(93,140,255,0.4)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");

  // Draw Filled Area
  ctx.beginPath();
  values.forEach((value, i) => {
    const x = pad + i * step;
    const y = toY(value);
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      const prevX = pad + (i - 1) * step;
      const prevY = toY(values[i - 1]);
      const cpX = (prevX + x) / 2;
      ctx.bezierCurveTo(cpX, prevY, cpX, y, x, y);
    }
  });
  ctx.lineTo(rect.width - pad, rect.height - pad);
  ctx.lineTo(pad, rect.height - pad);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Draw Neon Line
  ctx.beginPath();
  values.forEach((value, i) => {
    const x = pad + i * step;
    const y = toY(value);
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      const prevX = pad + (i - 1) * step;
      const prevY = toY(values[i - 1]);
      const cpX = (prevX + x) / 2;
      ctx.bezierCurveTo(cpX, prevY, cpX, y, x, y);
    }
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.stroke();

  // Reset shadow for points
  ctx.shadowBlur = 0;

  // Draw Data Points
  values.forEach((value, i) => {
    const x = pad + i * step;
    const y = toY(value);

    // Outer glow dot
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Inner white dot
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();

    // Values text (only for every other point or if few points to avoid clutter)
    if (values.length <= 10 || i % 2 === 0 || i === values.length - 1) {
      ctx.fillStyle = "#fff";
      ctx.font = "11px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(value, x, y - 12);
    }
  });
}

function drawDonut(canvas, values, colors) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;
  ctx.scale(ratio, ratio);
  const cx = rect.width / 2;
  const cy = rect.height / 2;
  const radius = Math.min(rect.width, rect.height) * 0.32;
  const total = values.reduce((a, b) => a + b, 0);
  let start = -Math.PI / 2;
  const gap = 0.08; // gap between segments

  values.forEach((value, index) => {
    const angle = (value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start + gap/2, start + angle - gap/2);
    ctx.lineWidth = 20;
    ctx.lineCap = "round";
    ctx.strokeStyle = colors[index];

    // Add glowing effect
    ctx.shadowColor = colors[index];
    ctx.shadowBlur = 12;

    ctx.stroke();
    // Reset shadow for next draw to avoid compounding issues
    ctx.shadowBlur = 0;
    start += angle;
  });

  // Center text
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 36px 'Inter', system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${total}`, cx, cy - 8);

  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.font = "600 14px 'Inter', system-ui";
  ctx.fillText("總樣本", cx, cy + 20);
}

const FIREBASE_UNAVAILABLE_MESSAGE = "連線服務暫時無法載入，帳號資料不會更新。請檢查網路後重新整理頁面。";

function toast(message) {
  let node = $(".toast");
  if (!node) {
    node = document.createElement("div");
    node.className = "toast";
    document.body.appendChild(node);
  }
  node.textContent = message;
  node.classList.add("show");
  setTimeout(() => node.classList.remove("show"), 2200);
}

function bindDemoButtons() {
  $$("[data-toast]").forEach((button) => {
    button.addEventListener("click", () => toast(button.dataset.toast));
  });
  $$("[data-toggle-active]").forEach((button) => {
    button.addEventListener("click", () => {
      button.classList.toggle("primary");
      button.classList.toggle("ghost");
    });
  });
}

function bootCharts() {
  drawLineChart($("#trendChart"), [62, 68, 71, 73, 76, 81, 84, 88, 86, 91, 94, 96]);
  if (!window.location.pathname.endsWith("guardian-report.html")) {
    drawLineChart($("#sleepChart"), [5.8, 6.1, 5.6, 6.8, 7.0, 6.4, 7.2], "#8d7aff");
  }
  drawLineChart($("#groupChart"), [42, 55, 61, 70, 76, 82, 89], "#5d8cff");
  drawDonut($("#sourceDonut"), [34, 22, 18, 16, 10], ["#22c7bb", "#5d8cff", "#8d7aff", "#ffad2f", "#ff62a7"]);
}

function bindPlanet() {
  const buttons = $$("[data-planet-mode]");
  const label = $("#planetLabel");
  const hud = $("#planetHud");
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("primary"));
      button.classList.add("primary");
      if (label) label.textContent = button.dataset.planetMode;
      if (hud) hud.textContent = button.dataset.planetMode;
      toast(`已切換成「${button.dataset.planetMode}」展示資料`);
    });
  });

  const viewButtons = $$("[data-view]");
  const solarView = $(".view-solar-system");
  const cityView = $(".view-city");
  const hudDesc = $("#hudDesc");

  // New elements for text swapping
  const hudTitle = $("#hudTitle");
  const planetHud = $("#planetHud");
  const navSolar = $("#navSolar");
  const navGalaxy = $("#navGalaxy");
  const navUniverse = $("#navUniverse");

  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      viewButtons.forEach((b) => b.classList.remove("active"));
      button.classList.add("active");
      const view = button.dataset.view;
      if (view === 'solar-system') {
        if (solarView) solarView.style.display = 'block';
        if (hudDesc) hudDesc.textContent = "任務完成會即時點亮星星與軌道";
        if (hudTitle) hudTitle.textContent = "COSMIC EVOLUTION";
        if (planetHud) planetHud.textContent = "太陽系";
        if (navSolar) navSolar.textContent = "太陽系";
        if (navGalaxy) navGalaxy.textContent = "銀河系";
        if (navUniverse) navUniverse.textContent = "宇宙";
      }
    });
  });
}

function saveDemoState(key, payload) {
  const current = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
  current[key] = {
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem("nudgeWebTools", JSON.stringify(current));
  if (isPreviewMode()) return;

  // Sync to Firestore if user logged in
  const activeUserId = localStorage.getItem("nudgeActiveDemoUserId");
  if (activeUserId && typeof db !== 'undefined' && db) {
    db.collection("users").doc(activeUserId).update({
      [`webToolsState.${key}`]: current[key]
    }).catch(e => console.warn("Firestore update error:", e));

  }
}

function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function bindExtensionTools() {
  const templateTool = $('[data-tool="template-builder"]');
  const guardianTool = $('[data-tool="guardian-invite"]');
  const challengeTool = $('[data-tool="challenge-builder"]');
  const campaignTool = $('[data-tool="campaign-builder"]');
  const scenarioTool = $('[data-tool="scenario-builder"]');
  const planetTool = $('[data-tool="planet-builder"]');
  const capsuleTool = $('[data-tool="time-capsule"]');
  const encouragementTool = $('[data-tool="encouragement-card"]');
  const studyScheduleTool = $('[data-tool="study-schedule"]');
  const futureLetterTool = $('[data-tool="future-letter"]');

  const setOutput = (root, html) => {
    const output = $('[data-output]', root);
    if (output) output.innerHTML = html;
  };

  let templateText = "";
  templateTool?.querySelector('[data-action="generate-template"]')?.addEventListener("click", () => {
    const type = $('[data-template-type]', templateTool).value;
    const days = Number($('[data-template-days]', templateTool).value || 7);
    const effort = $('[data-template-effort]', templateTool).value;
    const pressure = $('[data-template-pressure]', templateTool).value;
    const phase = pressure === "截止日前" ? "先拆交付物、再安排檢查日" : "前段建立節奏，中段執行，最後回顧調整";
    templateText = `${type} ${days} 日任務規劃\n每日投入：${effort}\n策略：${phase}\n\nDay 1：整理目標與資料\nDay ${Math.ceil(days / 2)}：完成主要進度\nDay ${days}：回顧、補強與提交`;
    setOutput(
      templateTool,
      `<strong>${escapeHtml(type)} ${days} 日模板</strong><p>每日 ${escapeHtml(effort)}，${escapeHtml(phase)}。已產生可匯入 App 的分段任務草稿。</p>`,
    );
    saveDemoState("template", { type, days, effort, pressure });
    toast("已產生任務規劃");
  });
  templateTool?.querySelector('[data-action="download-template"]')?.addEventListener("click", () => {
    downloadTextFile("nudge-task-template.txt", templateText || "請先產生任務規劃。");
  });

  guardianTool?.querySelector('[data-action="preview-guardian"]')?.addEventListener("click", () => {
    const goal = $('[data-guardian-goal]', guardianTool).value;
    const message = $('[data-guardian-message]', guardianTool).value.trim();
    setOutput(
      guardianTool,
      `<strong>${escapeHtml(goal)}</strong><p>陪伴訊息：「${escapeHtml(message)}」孩子接受後才會匯入任務；資料分享範圍仍由孩子控制。</p>`,
    );
    toast("目標預覽已更新");
  });
  guardianTool?.querySelector('[data-action="send-guardian"]')?.addEventListener("click", async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    const goal = $('[data-guardian-goal]', guardianTool).value;
    const message = $('[data-guardian-message]', guardianTool).value.trim();
    try {
      await sendWebFamilyGoal(goal, message);
      toast("共同目標已送出，等待孩子決定");
    } catch (error) {
      console.error(error);
      toast(error.message || "共同目標送出失敗");
    } finally { button.disabled = false; }
  });

  if (challengeTool) {
    const publish = $('[data-action="generate-challenge"]', challengeTool);
    const daysInput = $('[data-challenge-days]', challengeTool);
    const readChallenge = () => ({
      group: activeWebGroup?.name || $('[data-challenge-group]', challengeTool).value.trim() || "目前團體",
      type: $('[data-challenge-type]', challengeTool).value,
      days: Number(daysInput.value),
      reward: $('[data-challenge-reward]', challengeTool).value,
    });
    publish.addEventListener("click", async () => {
      if (publish.disabled || !daysInput.reportValidity()) return;
      const challenge = readChallenge();
      publish.dataset.pending = "";
      publish.disabled = true;
      try {
        if (isPreviewMode()) saveDemoState("challenge", challenge);
        else await publishCanonicalWebGroupChallenge(challenge);
        setOutput(challengeTool, `<strong>${escapeHtml(challenge.type)} · ${challenge.days} 天</strong>
          <p>${isPreviewMode() ? "預覽已更新。" : "成員可在團體頁加入挑戰。"} 目標獎勵：${escapeHtml(challenge.reward)}</p>`);
        toast(isPreviewMode() ? "挑戰預覽已更新" : "團體挑戰已發布");
      } catch (error) {
        console.error(error);
        toast(error.message || "團體挑戰發布失敗");
      } finally {
        delete publish.dataset.pending;
        refreshGroupPublishControls();
      }
    });
    $('[data-action="download-challenge"]', challengeTool)?.addEventListener("click", () => {
      if (!daysInput.reportValidity()) return;
      const challenge = readChallenge();
      const rules = [`${challenge.group}｜${challenge.type}`, `期間：${challenge.days} 天`,
        `目標獎勵：${challenge.reward}`, "成員在團體頁選擇加入，完成任務後可查看自己的進度。"];
      downloadTextFile("nudge-group-challenge.txt", rules.join("\n"));
    });
  }


  campaignTool?.querySelector('[data-action="generate-campaign"]')?.addEventListener("click", () => {
    const name = $('[data-campaign-name]', campaignTool).value.trim() || "未命名套裝";
    const rarity = $('[data-campaign-rarity]', campaignTool).value;
    const price = Number($('[data-campaign-price]', campaignTool).value || 0);
    const days = Number($('[data-campaign-days]', campaignTool).value || 7);
    const health = price <= 40 ? "新手友善" : price <= 90 ? "價格健康" : "適合活動限定";
    setOutput(
      campaignTool,
      `<span class="card-icon">🎁</span><div class="card-content"><strong>${escapeHtml(name)}：${escapeHtml(rarity)} / ${price} 枚</strong><p>${days} 天活動，${health}。以每日 15 枚、每月 400 枚上限估算，兌換壓力合理。</p></div>`,
    );
    saveDemoState("campaign", { name, rarity, price, days, health });
    toast("價格檢查完成");
  });
  campaignTool?.querySelector('[data-action="save-campaign"]')?.addEventListener("click", () => {
    toast("已排程上架 Demo");
  });

  $$("[data-review-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = button.closest(".review-item");
      const action = button.dataset.reviewAction;
      item?.classList.add("reviewed");
      item?.querySelector(".compact-actions")?.replaceChildren(Object.assign(document.createElement("span"), {
        className: "status-tag",
        textContent: `已${action}`,
      }));
      toast(`申請已${action}`);
    });
  });

  let scenarioText = "";
  scenarioTool?.querySelector('[data-action="generate-scenario"]')?.addEventListener("click", () => {
    const type = $('[data-scenario-type]', scenarioTool).value;
    const privacy = $('[data-scenario-privacy]', scenarioTool).value;
    const focus = $('[data-scenario-focus]', scenarioTool).value.trim();
    scenarioText = `${type}\n隱私層級：${privacy}\n展示重點：${focus}\n\n展示順序：App 狀態 → Web 分析 → 自律星球視覺化 → 研究價值結論。`;
    setOutput(
      scenarioTool,
      `<span class="card-icon">📝</span><div class="card-content"><strong>${escapeHtml(type)}</strong><p>${escapeHtml(privacy)}。展示順序：App 狀態 → Web 分析 → 自律星球視覺化 → 研究價值結論。</p></div>`,
    );
    saveDemoState("scenario", { type, privacy, focus });
    toast("展示腳本已產生");
  });
  scenarioTool?.querySelector('[data-action="download-scenario"]')?.addEventListener("click", () => {
    downloadTextFile("nudge-demo-scenario.txt", scenarioText || "請先產生展示腳本。");
  });

  planetTool?.querySelector('[data-action="generate-planet"]')?.addEventListener("click", () => {
    const building = $('[data-planet-building]', planetTool).value;
    const condition = $('[data-planet-condition]', planetTool).value;
    const event = $('[data-planet-event]', planetTool).value.trim();
    setOutput(
      planetTool,
      `<strong>${escapeHtml(building)}建築計畫</strong><p>解鎖條件：${escapeHtml(condition)}。${escapeHtml(event)}</p>`,
    );
    saveDemoState("planetBuilding", { building, condition, event });
    toast("星球建築已規劃");
  });
  planetTool?.querySelector('[data-action="save-planet"]')?.addEventListener("click", async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    const uid = window.firebase?.auth().currentUser?.uid;
    if (!uid || !db) { toast("登入後才能儲存星球目標"); return; }
    const goal = {
      building: $('[data-planet-building]', planetTool).value,
      condition: $('[data-planet-condition]', planetTool).value,
      event: $('[data-planet-event]', planetTool).value.trim(),
      updatedAt: new Date().toISOString(),
    };
    button.disabled = true;
    try {
      await db.collection("users").doc(uid).update({ "webToolsState.planetGoal": goal });
      if (window.firebase.auth().currentUser?.uid === uid) toast("已設為下週星球目標");
    } catch (error) {
      console.warn("Unable to save planet goal", error);
      toast("星球目標未儲存，請稍後再試");
    } finally { button.disabled = false; }
  });

  const renderSavedList = (selector, key, fallback) => {
    const list = $(selector);
    if (!list) return;
    const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
    const preview = isPreviewMode();
    const study = key === "studySchedules";
    const items = study && !preview && !activeWebGroup ? [] : (store[key] || []);

    if (!items.length) {
      list.innerHTML = fallback;
      return;
    }
    if (study) {
      const canDelete = preview || canManageWebGroup();
      list.innerHTML = items.map((item, index) => {
        const buttonClass = !preview && item.id ? "delete-group-schedule-btn" : "delete-btn";
        const remove = canDelete && (preview || item.id)
          ? `<button type="button" class="group-button group-danger ${buttonClass}"
              data-key="${key}" data-index="${index}" data-schedule-id="${escapeHtml(item.id || "")}"
              aria-label="刪除「${escapeHtml(item.title)}」">刪除</button>`
          : "";
        return `<article class="group-schedule-row"><div><strong>${escapeHtml(item.title)}</strong>${webStudyScheduleMeta(item.meta)}</div>${remove}</article>`;
      }).join("");
      return;
    }
    list.innerHTML = items
      .map((item, index) => `
        <article style="position: relative;">
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.meta)}</span>
          <button class="delete-btn" data-key="${key}" data-index="${index}" style="position: absolute; right: 10px; top: 10px; background: transparent; border: none; color: #ff3b3b; cursor: pointer; font-family: monospace;">[刪除]</button>
        </article>
      `)
      .join("");
  };
  window.renderSavedList = renderSavedList;

  // Delegate delete events globally
  document.body.addEventListener("click", (e) => {
    if (e.target.matches(".delete-group-schedule-btn")) {
      const button = e.target;
      if (button.disabled) return;
      button.disabled = true;
      deleteCanonicalWebStudySchedule(button.dataset.scheduleId)
        .then(() => toast("已刪除團體自律時段"))
        .catch(error => {
          console.error(error);
          toast(error.message || "時段刪除失敗");
        }).finally(() => { button.disabled = false; });
      return;
    }
    if (e.target.matches(".delete-btn")) {
      const key = e.target.dataset.key;
      const index = parseInt(e.target.dataset.index, 10);
      const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
      if (store[key]) {
        store[key].splice(index, 1);
        saveToolCollection(key, store[key]);
        // Re-render the specific list based on the key
        let selector, fallback;
        if (key === "capsules") { selector = "[data-capsule-list]"; fallback = "<article><strong>尚未保存</strong><span>建立第一個時間膠囊後會出現在這裡。</span></article>"; }
        else if (key === "encouragements") { selector = "[data-encourage-list]"; fallback = "<article><strong>尚未送出</strong><span>送出鼓勵卡後會出現在這裡。</span></article>"; }
        else if (key === "studySchedules") { selector = "[data-study-list]"; fallback = "<article><strong>尚未排程</strong><span>新增讀書時段後會出現在這裡。</span></article>"; }
        if (selector) renderSavedList(selector, key, fallback);
      }
    }
  });

  const savedTools = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
  const saveToolCollection = (key, items) => {
    const current = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
    current[key] = items;
    current[`${key}UpdatedAt`] = new Date().toISOString();
    localStorage.setItem("nudgeWebTools", JSON.stringify(current));
    if (isPreviewMode()) return;

    // Sync to Firestore if user logged in
    const activeUserId = localStorage.getItem("nudgeActiveDemoUserId");
    if (activeUserId && typeof db !== 'undefined' && db) {
      db.collection("users").doc(activeUserId).update({
        [`webToolsCollection.${key}`]: items,
        [`webToolsCollection.${key}UpdatedAt`]: current[`${key}UpdatedAt`]
      }).catch(e => console.warn("Firestore update error:", e));

    }
  };

  renderSavedList("[data-capsule-list]", "capsules", "<article><strong>尚未保存</strong><span>建立第一個時間膠囊後會出現在這裡。</span></article>");
  renderSavedList("[data-encourage-list]", "encouragements", "<article><strong>尚未送出</strong><span>送出鼓勵卡後會出現在這裡。</span></article>");
  renderSavedList("[data-study-list]", "studySchedules", "<article><strong>尚未排程</strong><span>新增讀書時段後會出現在這裡。</span></article>");

  let capsuleText = "";
  capsuleTool?.querySelector('[data-action="save-capsule"]')?.addEventListener("click", (e) => {
    const title = $('[data-capsule-title]', capsuleTool).value.trim() || "未命名時間膠囊";
    const date = $('[data-capsule-date]', capsuleTool).value || "未設定";
    const message = $('[data-capsule-message]', capsuleTool).value.trim();
    capsuleText = `${title}\n解鎖日：${date}\n\n${message}`;
    setOutput(capsuleTool, `<strong>${escapeHtml(title)}</strong><p>將於 ${escapeHtml(date)} 解鎖。內容已存在這台裝置的示範資料裡。</p>`);
    const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
    const capsules = store.capsules || [];
    capsules.unshift({ title, meta: `${date} 解鎖`, message });
    saveToolCollection("capsules", capsules.slice(0, 50));

    // Elf Capsule Throw Animation
    const btn = e.currentTarget;
    const targetEl = $("[data-capsule-list]");
    if (btn && targetEl) {
      const rect = btn.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const startX = rect.left + rect.width / 2;
      const startY = rect.top + rect.height / 2;
      const endX = targetRect.left + targetRect.width / 2;
      const endY = targetRect.top + targetRect.height / 2;

      const capsule = document.createElement("div");
      capsule.className = "elf-capsule";
      capsule.style.left = startX - 12 + "px";
      capsule.style.top = startY - 12 + "px";
      document.body.appendChild(capsule);

      // Animate throwing arc
      const duration = 600;
      const startTime = performance.now();

      const animateThrow = (now) => {
        const elapsed = now - startTime;
        let progress = elapsed / duration;
        if (progress > 1) progress = 1;

        // Quadratic bezier arc
        const controlX = startX + (endX - startX) / 2;
        const controlY = Math.min(startY, endY) - 200;

        const x = (1 - progress) * (1 - progress) * startX + 2 * (1 - progress) * progress * controlX + progress * progress * endX;
        const y = (1 - progress) * (1 - progress) * startY + 2 * (1 - progress) * progress * controlY + progress * progress * endY;

        capsule.style.transform = `translate(${x - startX}px, ${y - startY}px) rotate(${progress * 720}deg)`;

        if (progress < 1) {
          requestAnimationFrame(animateThrow);
        } else {
          // Burst effect
          const burst = document.createElement("div");
          burst.className = "capsule-burst";
          burst.style.left = endX + "px";
          burst.style.top = endY + "px";
          document.body.appendChild(burst);

          setTimeout(() => burst.remove(), 400);
          capsule.remove();

          renderSavedList("[data-capsule-list]", "capsules", "<article><strong>尚未保存</strong><span>建立第一個時間膠囊後會出現在這裡。</span></article>");
          toast("時間膠囊已保存");
        }
      };
      requestAnimationFrame(animateThrow);
    } else {
      renderSavedList("[data-capsule-list]", "capsules", "<article><strong>尚未保存</strong><span>建立第一個時間膠囊後會出現在這裡。</span></article>");
      toast("時間膠囊已保存");
    }
  });
  capsuleTool?.querySelector('[data-action="download-capsule"]')?.addEventListener("click", () => {
    downloadTextFile("nudge-time-capsule.txt", capsuleText || "請先保存時間膠囊。");
  });

  const previewEncouragement = () => {
    const type = $('[data-encourage-type]', encouragementTool)?.value || "今天也辛苦了";
    const msg = $('[data-encourage-message]', encouragementTool)?.value.trim() || "";
    $('[data-output="encourage-preview"] strong', encouragementTool).textContent = type;
    $('[data-output="encourage-preview"] p', encouragementTool).textContent = msg;
    return { type, msg };
  };
  encouragementTool?.querySelector('[data-action="preview-encouragement"]')?.addEventListener("click", previewEncouragement);
  encouragementTool?.querySelector('[data-action="send-encouragement"]')?.addEventListener("click", async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    const card = encouragementTool.querySelector('.generated-card');
    if (card) {
      card.classList.add("toss-animation");
      setTimeout(() => {
        card.classList.remove("toss-animation");
      }, 400);
    }

    const { type, msg } = previewEncouragement();
    try {
      await sendWebFamilyEncouragement(type, msg);
      toast("鼓勵卡已同步到孩子 App");
    } catch (error) {
      console.error(error);
      toast(error.message || "鼓勵卡送出失敗");
    } finally { button.disabled = false; }
  });

  studyScheduleTool?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter || studyScheduleTool.querySelector('[data-action="save-study-schedule"]');
    if (button.disabled || !studyScheduleTool.reportValidity()) return;
    const title = $('[data-study-title]', studyScheduleTool).value.trim();
    const time = $('[data-study-time]', studyScheduleTool).value;
    if (!title) { toast("請輸入名稱"); return; }
    const duration = $('[data-study-duration]', studyScheduleTool).value;
    const room = $('[data-study-room]', studyScheduleTool).value;
    const meta = `${time} / ${duration} / ${room}`;
    if (isPreviewMode()) {
      const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
      const studySchedules = store.studySchedules || [];
      studySchedules.unshift({ title, meta });
      saveToolCollection("studySchedules", studySchedules.slice(0, 50));
      renderSavedList("[data-study-list]", "studySchedules", "<article><strong>尚未排程</strong><span>新增讀書時段後會出現在這裡。</span></article>");
      toast("展示模式：讀書時段已建立");
      return;
    }
    button.dataset.pending = "";
    button.disabled = true;
    try {
      await publishCanonicalWebStudySchedule({ title, meta });
      studyScheduleTool.reset();
      toast("讀書時段已發布");
    } catch (error) {
      console.error(error);
      toast(error.message || "讀書時段發布失敗");
    } finally {
      delete button.dataset.pending;
      refreshGroupPublishControls();
    }
  });

  let futureLetterText = "";
  futureLetterTool?.querySelector('[data-action="generate-letter"]')?.addEventListener("click", () => {
    const state = $('[data-letter-state]', futureLetterTool).value;
    const action = $('[data-letter-action]', futureLetterTool).value.trim() || "完成一個小任務";
    const note = $('[data-letter-note]', futureLetterTool).value.trim();
    futureLetterText = `一週後的你想說：\n\n我知道你現在是「${state}」。但你不用今天就解決全部事情。先做「${action}」，讓自己重新回到軌道。\n\n你留給自己的提醒：${note}`;
    const output = $('[data-letter-output]', futureLetterTool);
    if (output) {
      output.innerHTML = `<strong>一週後的你想說</strong><p>我知道你現在是「${escapeHtml(state)}」。先做「${escapeHtml(action)}」，你會感覺事情開始變小。</p><p>${escapeHtml(note)}</p>`;
    }
    saveDemoState("futureLetter", { state, action, note });
    toast("未來的信已產生");
  });
  futureLetterTool?.querySelector('[data-action="download-letter"]')?.addEventListener("click", () => {
    downloadTextFile("nudge-future-letter.txt", futureLetterText || "請先產生未來的信。");
  });
}

function bindTilt() {
  $$("[data-tilt]").forEach((node) => {
    node.addEventListener("pointermove", (event) => {
      const rect = node.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      node.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`;
    });
    node.addEventListener("pointerleave", () => {
      node.style.transform = "";
    });
  });
}

const demoSlides = [
  {
    title: "問題與定位",
    script:
      "現在很多人會下載任務或番茄鐘 App，但問題是完成後的回饋很短暫，很難形成長期動機。Nudge 想做的是把任務、健康、專注與社交整合，讓自律不只是打勾，而是一個可以被累積、被看見、被陪伴的生活系統。",
    items: [
      ["使用者痛點", "想自律，但回饋不夠持久。"],
      ["Nudge 定位", "自律 App + 社交陪伴 + 遊戲化成長。"],
      ["核心差異", "不是只記錄，而是讓資料產生下一步行動。"],
    ],
  },
  {
    title: "App 每日行動",
    script:
      "App 端負責每天最直接的自律行動：建立任務、開始專注、同步健康資料、進入自律房。使用者不用先看很多報表，而是每天打開就知道下一步該做什麼。",
    items: [
      ["任務系統", "一般任務、自動追蹤、截止日任務分工明確。"],
      ["專注與健康", "專注分鐘、睡眠、步數、運動可自動成為任務依據。"],
      ["今日建議", "把資料轉成可直接執行的行動入口。"],
    ],
  },
  {
    title: "自律分數與自律幣",
    script:
      "Nudge 用加權自律分數衡量每日完成度，再依百分比門檻給自律幣。這樣可以避免任務亂設造成獎勵失衡，也能讓健康、專注、自律房這些高價值行為被看見。",
    items: [
      ["加權分數", "不同任務來源有不同重要性。"],
      ["幣上限", "日、週、月都有上限，避免刷幣。"],
      ["截止日獎勵", "額外獎勵獨立處理，不擠壓每日上限。"],
    ],
  },
  {
    title: "社交與換裝",
    script:
      "自律幣不是只是一個數字，而是能換成角色造型。好友公開頁、自律房與角色展示讓努力成果被朋友看見，形成一種比較柔和的社交動機。",
    items: [
      ["角色換裝", "完成任務後兌換衣服與造型。"],
      ["好友展示", "朋友看得到你的穿搭、狀態與活躍房間。"],
      ["自律房", "多人一起讀書、睡眠、運動或步數挑戰。"],
    ],
  },
  {
    title: "Web 延伸平台",
    script:
      "Web 版不是複製 App，而是提供大螢幕才適合的延伸功能：個人長期分析、家長陪伴、團體教育管理、營運後台和研究展示。這讓 Nudge 從 App 變成完整服務。",
    items: [
      ["個人分析", "月度趨勢、壓力雷達、自律天氣、技能樹。"],
      ["家長陪伴", "看趨勢、送鼓勵、共同目標、權限分級。"],
      ["團體與營運", "企業挑戰、補習班後台、商城與活動管理。"],
    ],
  },
  {
    title: "自律星球亮點",
    script:
      "最後用自律星球把整個系統收起來：專注任務蓋圖書館、健康任務蓋公園、睡眠點亮住宅區、自律房出現朋友角色。這讓抽象分數變成看得見的世界。",
    items: [
      ["可視化成果", "任務成果變成建築與星球成長。"],
      ["社交展示", "朋友角色可以共同建設星球。"],
      ["發表亮點", "老師能一眼理解遊戲化與資料整合價值。"],
    ],
  },
];

function renderDemoSlide(index) {
  const title = $("#demoTitle");
  const script = $("#demoScript");
  const checklist = $("#demoChecklist");
  const steps = $$("[data-demo-step]");
  const slide = demoSlides[index % demoSlides.length];
  if (!title || !script || !checklist) return;
  title.textContent = slide.title;
  script.textContent = slide.script;
  checklist.innerHTML = slide.items
    .map(([head, body]) => `<li><strong>${head}</strong><span>${body}</span></li>`)
    .join("");
  steps.forEach((step, stepIndex) => {
    step.classList.toggle("active", stepIndex === index % demoSlides.length);
  });
}

function bindPresentation() {
  if (!document.body.matches('[data-page="presentation"]')) return;
  let demoIndex = 0;
  renderDemoSlide(demoIndex);
  $$("[data-demo-next]").forEach((button) => {
    button.addEventListener("click", () => {
      demoIndex = (demoIndex + 1) % demoSlides.length;
      renderDemoSlide(demoIndex);
      toast(`已切換到第 ${demoIndex + 1} 段：${demoSlides[demoIndex].title}`);
    });
  });
  $$("[data-demo-step]").forEach((step, index) => {
    step.addEventListener("click", () => {
      demoIndex = index;
      renderDemoSlide(demoIndex);
    });
  });
}

function injectAINavigator() {
  const container = document.getElementById("questBoardAssistant");
  if (!container) return;
  container.innerHTML = `
    <div class="town-assistant-messages" id="aiChatBody" role="log">
      <p class="ai-msg">找不到功能？問我怎麼走。</p>
    </div>
    <form class="town-assistant-form">
      <label for="aiInput">你的問題</label>
      <input type="text" placeholder="例如：去哪裡找好友？" id="aiInput" required />
      <button type="submit">送出</button>
    </form>
  `;
  const form = container.querySelector("form");
  const input = $("#aiInput", container);
  const body = $("#aiChatBody", container);

  const appendMessage = (text, className = "ai-msg") => {
    const message = document.createElement("div");
    message.className = className;
    message.textContent = text;
    body.appendChild(message);
    body.scrollTop = body.scrollHeight;
    return message;
  };

  // Model output is untrusted (task titles in the prompt can carry injected
  // instructions), so actions that change data wait for an explicit click.
  const appendActionConfirm = (message, label, onConfirm) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ai-action-confirm";
    button.textContent = label;
    button.addEventListener("click", () => {
      button.disabled = true;
      onConfirm();
    }, { once: true });
    message.appendChild(document.createElement("br"));
    message.appendChild(button);
  };

  const sendMsg = async () => {
    const text = input.value.trim();
    if (!text) return;

    appendMessage(text, "ai-msg user");
    input.value = "";

    const loadingMsg = appendMessage("正在回覆…");

    const tasksContext = (currentUserTasks && currentUserTasks.length > 0)
      ? `目前使用者的自律任務列表如下：\n` + currentUserTasks.map(t => `- 任務名稱: "${t.title}" (ID: ${t.id}, 狀態: ${t.isDone || t.done ? '已完成' : '未完成'})`).join('\n')
      : `目前無活躍任務。`;

    const summariesContext = (currentUserDailySummaries && currentUserDailySummaries.length > 0)
      ? `近期每日自律數據摘要如下：\n` + currentUserDailySummaries.slice(-5).map(s => `- 日期: ${s.date}, 步數: ${s.steps}, 睡眠: ${s.sleepHours}小時, 專注: ${s.focusMinutes}分鐘, 完成任務: ${s.completedTasks}/${s.totalTasks}`).join('\n')
      : `無近期數據。`;

    const systemText = `你是一個名為 Nudge 的智慧助理，同時也是溫和且專業的「Nudge 自律導師」。你負責協助使用者理解目前頁面、整理自律資料，並提供下一步時間管理與自律任務建議。回答要簡潔、有操作性，不要給出落落長的文章。
如果使用者想專注或倒數計時，請提醒他在 Nudge App 開始。
如果使用者要求新增任務，請加上：[ACTION:ADD_TASK:任務名稱]
如果使用者要求前往某個頁面(例如總覽、家長中心、營運後台等)，請加上：[ACTION:NAVIGATE:該頁面網址.html] (頁面包含: dashboard.html, personal.html, guardian.html, groups.html, operations.html, planet.html, friend.html)。
如果使用者說他完成了某個任務，或者要求你幫他完成（例如「我完成了準備期中報告的任務」、「我剛剛去跑步了」，或者「幫我完成看書任務」），請在回覆中包含：[ACTION:COMPLETE_TASK:任務ID]。請務必使用對應任務的 ID。

${tasksContext}

${summariesContext}

用繁體中文，說明要去哪一頁、按哪個按鈕。`;

    try {
      const apiHost = window.location.protocol === 'file:' ? 'http://127.0.0.1:5001' : '';
      const response = await fetch(`${apiHost}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemText }]
          },
          contents: [{ parts: [{ text: text }] }]
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "API 請求失敗：" + response.status);
      }

      const data = await response.json();
      let reply = data.candidates[0].content.parts[0].text;

      const focusMatch = reply.match(/\[ACTION:START_FOCUS:(\d+)\]/);
      if (focusMatch) {
        reply = reply.replace(focusMatch[0], '要開始時，打開 Nudge App 的「專注」。');
      }

      const taskMatch = reply.match(/\[ACTION:ADD_TASK:([^\]\n]+)\]/);
      let addTaskTitle = "";
      if (taskMatch) {
        reply = reply.replace(taskMatch[0], '');
        addTaskTitle = taskMatch[1].trim().slice(0, 80);
      }

      const completeMatch = reply.match(/\[ACTION:COMPLETE_TASK:([^\]\n]+)\]/);
      let completeTask = null;
      if (completeMatch) {
        reply = reply.replace(completeMatch[0], '');
        const taskId = completeMatch[1].trim();
        completeTask = (currentUserTasks || []).find(task => String(task.id) === taskId) || null;
      }

      const navMatch = reply.match(/\[ACTION:NAVIGATE:([a-zA-Z0-9_-]+\.html)\]/);
      if (navMatch) {
        reply = reply.replace(navMatch[0], '');
        setTimeout(() => {
          window.location.href = navMatch[1];
        }, 1500);
      }

      loadingMsg.textContent = reply.trim();

      if (addTaskTitle) {
        appendActionConfirm(loadingMsg, `新增任務「${addTaskTitle}」`, () => {
          if (!db && isPreviewMode()) {
            const tasks = JSON.parse(localStorage.getItem('nudge_tasks') || '[]');
            tasks.push(addTaskTitle);
            localStorage.setItem('nudge_tasks', JSON.stringify(tasks));
            if (window.bindMissions) {
              window.bindMissions(); // re-render if on planet page
            }
          } else {
            addFirestoreTask(addTaskTitle);
          }
        });
      }

      if (completeTask && typeof db !== 'undefined' && db) {
        appendActionConfirm(loadingMsg, `完成任務「${completeTask.title}」`, () => {
          completeFirestoreTask(completeTask.id);
        });
      }
    } catch (error) {
      loadingMsg.textContent = "助手暫時連不上，請稍後再試。";
      loadingMsg.style.color = '#ff3333';
    }
    body.scrollTop = body.scrollHeight;
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    sendMsg();
  });
}

window.bindMissions = function() {
  const list = document.getElementById("dynamicMissionList");
  if (!list) return; // Not on planet page

  const defaultTasks = [
    "完成 2 小時讀書",
    "步行超過 6000 步",
    "運動 30 分鐘",
    "晚上 11:30 前睡覺",
    "準備期中報告"
  ];
  const tasks = JSON.parse(localStorage.getItem('nudge_tasks')) || defaultTasks;
  // Initialize default if empty in localStorage just for the first time
  if (!localStorage.getItem('nudge_tasks')) {
    localStorage.setItem('nudge_tasks', JSON.stringify(tasks));
  }

  list.innerHTML = "";
  tasks.slice(0, 36).forEach((task, index) => {
    const sId = "s" + (index + 1);

    // Classify task type
    let taskType = "general";
    if (/(專案|期末|大考|挑戰)/.test(task)) {
      taskType = "skyscraper";
    } else if (/(書|讀|作業|考試|專注|報告)/.test(task)) {
      taskType = "study";
    } else if (/(健康|水|睡|運動|步)/.test(task)) {
      taskType = "health";
    }

    list.innerHTML += `
      <li class="mission-item" data-id="${index}">
        <label>
          <input type="checkbox" class="mission-check" data-satellite="${sId}" data-task-type="${taskType}" />
          <span></span>
        </label>
        <div class="mission-meta">
          <div class="energy-bar-container">
            <div class="energy-bar" id="energy-${index}" style="width: 100%;"></div>
          </div>
          <div class="mission-actions">
            <button class="cyber-btn micro-split-btn">微型拆解</button>
            <button class="cyber-btn sos-btn bypass" style="display: none;">發送 SOS</button>
          </div>
        </div>
      </li>
    `;
  });
  // Task titles are user/AI text: fill them as text, never as HTML.
  list.querySelectorAll('.mission-item > label > span').forEach((span, index) => {
    span.textContent = String(tasks[index] ?? '');
  });

  // Bind Micro-split buttons
  $$('.micro-split-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const item = e.target.closest('.mission-item');
      const span = item.querySelector('span');
      const taskName = span.textContent;

      const ul = document.createElement('ul');
      ul.className = 'micro-steps';
      ul.innerHTML = `
        <li><label><input type="checkbox" class="micro-check"> 準備環境與文件</label></li>
        <li><label><input type="checkbox" class="micro-check"> 規劃大綱與步驟</label></li>
        <li><label><input type="checkbox" class="micro-check"> 專注執行 15 分鐘</label></li>
      `;
      const strong = document.createElement('strong');
      strong.textContent = taskName;
      span.replaceChildren(strong, ul);
      e.target.style.display = 'none'; // hide split button
    });
  });

  // Bind SOS buttons
  $$('.sos-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      btn.innerText = "求救信號已發出！";
      btn.style.color = "#0f0";
      btn.style.borderColor = "#0f0";
      btn.style.boxShadow = "inset 0 0 5px rgba(0, 255, 0, 0.2)";
      btn.disabled = true;

      // Remove critical glitch state since friend was notified
      const item = e.target.closest('.mission-item');
      item.classList.remove('critical-glitch');
      const idx = item.dataset.id;
      const sId = "s" + (parseInt(idx) + 1);
      const sat = $("." + sId);
      if (sat) sat.classList.remove('critical-glitch-planet');

      // Refill energy slightly
      const bar = item.querySelector('.energy-bar');
      if (bar) bar.style.width = '50%';
      bar.style.background = '#0f0';
    });
  });

  // Dev Trigger for Decay
  const devDecayBtn = document.getElementById("devDecayBtn");
  if (devDecayBtn) {
    devDecayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      // Find all unchecked mission items and drop their energy to critical
      $$('.mission-item').forEach(item => {
        const check = item.querySelector('.mission-check');
        if (check && check.checked) return; // Skip completed ones

        const bar = item.querySelector('.energy-bar');
        if (bar) {
          bar.style.width = '10%';
          bar.style.background = '#f00';
        }
        item.classList.add('critical-glitch');

        const sosBtn = item.querySelector('.sos-btn');
        if (sosBtn) sosBtn.style.display = 'inline-block';

        const idx = item.dataset.id;
        const sId = "s" + (parseInt(idx) + 1);
        const sat = $("." + sId);
        if (sat) sat.classList.add('critical-glitch-planet');
      });
    });
  }

  // Dev Cheat: Unlock everything with dramatic cascade
  const devCheatBtn = document.getElementById("devCheatBtn");
  if (devCheatBtn) {
    devCheatBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      localStorage.removeItem('nudge_planet_states');
      localStorage.removeItem('nudge_auto_galaxy');
      localStorage.removeItem('nudge_auto_universe');
      planetStates = Array(36).fill(null);
      const allChecks = $$(".mission-check");
      allChecks.forEach(c => {
        if (c.checked) {
          c.checked = false;
          c.dispatchEvent(new Event('change'));
        }
      });
      const viewSolar = document.querySelector('.view-solar-system');
      const viewGalaxy = document.querySelector('.view-galaxy');
      const viewUniverse = document.querySelector('.view-universe');

      let startIdx = 0;
      let endIdx = 36;
      if (viewSolar && viewSolar.style.display !== 'none') {
        startIdx = 0;
        endIdx = 12;
      } else if (viewGalaxy && viewGalaxy.style.display !== 'none') {
        startIdx = 0;
        endIdx = 24;
      } else if (viewUniverse && viewUniverse.style.display !== 'none') {
        startIdx = 0;
        endIdx = 36;
      }

      let i = startIdx;
      const interval = setInterval(() => {
        if (i >= endIdx || i >= allChecks.length) {
          clearInterval(interval);
          return;
        }
        if (!allChecks[i].checked) {
          allChecks[i].checked = true;
          allChecks[i].dispatchEvent(new Event('change'));
        }
        i++;
      }, 50);
    });
  }

  // Direct cinematic test buttons
  const btnForceBlackhole = document.getElementById("btnForceBlackhole");
  if (btnForceBlackhole) {
    btnForceBlackhole.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerBlackHoleSuction(true);
    });
  }

  const btnForceExplosion = document.getElementById("btnForceExplosion");
  if (btnForceExplosion) {
    btnForceExplosion.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerUniverseExplosion(true);
    });
  }

  // Toggle Panel Logic (Orb System)
  const orbBtn = document.getElementById("missionOrbBtn");
  const logPanel = document.getElementById("missionLogPanel");
  if (orbBtn && logPanel) {
    orbBtn.addEventListener("click", () => {
      logPanel.classList.toggle("active");
    });
  }

  const checks = $$(".mission-check");
  let currentCombo = 0;
  const comboContainer = $("#comboContainer");

  let planetStates = JSON.parse(localStorage.getItem('nudge_planet_states')) || Array(36).fill(null);

  // Position galaxy planets on their orbits (4 planets per orbit)
  const galaxyPlanets = document.querySelectorAll('.galaxy-planet');
  galaxyPlanets.forEach((p, i) => {
    const angle = (i % 4) * 90 * (Math.PI / 180); // 0, 90, 180, 270 degrees
    p.style.left = `calc(50% + ${Math.cos(angle) * 50}%)`;
    p.style.top = `calc(50% + ${Math.sin(angle) * 50}%)`;
  });

  // Position universe planets on their orbits (3 planets per orbit)
  const universePlanets = document.querySelectorAll('.universe-planet');
  universePlanets.forEach((p, i) => {
    const angle = (i % 3) * 120 * (Math.PI / 180);
    p.style.left = `calc(50% + ${Math.cos(angle) * 50}%)`;
    p.style.top = `calc(50% + ${Math.sin(angle) * 50}%)`;
  });

  function triggerBlackHoleSuction(force = false) {
    const viewGalaxy = document.querySelector('.view-galaxy');
    if (!viewGalaxy || viewGalaxy.style.display === 'none') return;

    const overlay = document.getElementById('blackholeOverlay');
    if (!overlay) return;
    overlay.classList.add('active');

    // Suck in all active planets and UI elements
    const elements = document.querySelectorAll('.mission-satellite.active, .galaxy-planet.active, .stage-hud, .mission-log-panel');
    elements.forEach(el => el.classList.add('sucked-in'));

    setTimeout(() => {
      overlay.classList.remove('active');
      elements.forEach(el => el.classList.remove('sucked-in'));
    }, 3000);
  }

  function triggerUniverseExplosion(force = false) {
    const viewUniverse = document.querySelector('.view-universe');
    if (!viewUniverse || viewUniverse.style.display === 'none') return;

    const overlay = document.getElementById('explosionOverlay');
    if (!overlay) return;
    overlay.classList.add('active');

    // Screen shake
    document.body.classList.add('shake-screen');

    // Generate debris
    const debrisContainer = document.getElementById('debrisContainer');
    if (debrisContainer) {
      debrisContainer.innerHTML = '';
      for(let i=0; i<30; i++) {
        const d = document.createElement('div');
        d.className = 'debris-particle';
        const angle = Math.random() * Math.PI * 2;
        const dist = 300 + Math.random() * 500;
        d.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
        d.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
        d.style.transform = `rotate(${angle}rad)`;
        debrisContainer.appendChild(d);
      }
    }

    // Blast away all UI elements
    const elements = document.querySelectorAll('.mission-satellite.active, .galaxy-planet.active, .universe-planet.active, .stage-hud, .mission-log-panel');
    elements.forEach(el => el.classList.add('exploded-out'));

    setTimeout(() => {
      overlay.classList.remove('active');
      document.body.classList.remove('shake-screen');
      if (debrisContainer) debrisContainer.innerHTML = '';
      elements.forEach(el => el.classList.remove('exploded-out'));
    }, 5500);
  }

  function triggerMeteorShower() {
    const viewSolar = document.querySelector('.view-solar-system');
    if (!viewSolar || viewSolar.style.display === 'none') return;

    const container = document.getElementById("meteorShower");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 20; i++) {
      const meteor = document.createElement("div");
      meteor.className = "meteor";
      meteor.style.left = Math.random() * 100 + "vw";
      meteor.style.top = (Math.random() * 50 - 50) + "vh";
      meteor.style.animation = `meteorFall ${Math.random() * 1 + 0.5}s linear forwards`;
      meteor.style.animationDelay = Math.random() * 2 + "s";
      container.appendChild(meteor);
    }
  }

  function checkEvolution() {
    const unlockedCount = planetStates.filter(s => s !== null).length;

    // Unlock Galaxy at 12
    if (unlockedCount >= 12) {
      document.getElementById('navGalaxy').style.display = 'inline-block';
    }

    // Unlock Universe at 24
    if (unlockedCount >= 24) {
      document.getElementById('navUniverse').style.display = 'inline-block';
    }
  }

  function showCombo(isSpecial) {
    currentCombo++;
    if (!comboContainer) return;
    const comboEl = document.createElement("div");
    comboEl.className = "combo-text";
    if (isSpecial) {
      comboEl.innerText = `RARE UNLOCKED!`;
      comboEl.style.color = "#0ff";
      comboEl.style.textShadow = "0 0 20px #0ff";
    } else {
      comboEl.innerText = `COMBO x${currentCombo}!`;
    }
    const rot = (Math.random() - 0.5) * 20;
    comboEl.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    comboContainer.appendChild(comboEl);
    setTimeout(() => {
      comboEl.remove();
    }, 2500);
  }

  checks.forEach((check, index) => {
    check.addEventListener("change", (e) => {
      const satClass = e.target.dataset.satellite;
      const taskType = e.target.dataset.taskType || "general";
      const plot = satClass ? $("." + satClass.replace("s", "p")) : null; // for city view

      if (e.target.checked) {
        if (plot) {
          plot.classList.add("built");
          plot.classList.add("built-" + taskType);
        }
        showCombo(false);
      } else {
        if (plot) {
          plot.classList.remove("built", "built-study", "built-health", "built-general", "built-skyscraper");
        }
        currentCombo = 0;
      }
    });
  });

  // Stage Navigation Binding
  const btnSolar = document.getElementById('navSolar');
  const btnGalaxy = document.getElementById('navGalaxy');
  const btnUniverse = document.getElementById('navUniverse');
  const viewSolar = document.querySelector('.view-solar-system');
  const viewGalaxy = document.querySelector('.view-galaxy');
  const viewUniverse = document.querySelector('.view-universe');

  function switchStage(stage) {
    if (viewSolar) viewSolar.style.display = 'none';
    if (viewGalaxy) viewGalaxy.style.display = 'none';
    if (viewUniverse) viewUniverse.style.display = 'none';

    let targetView = null;
    let displayStyle = 'block';

    if (stage === 'solar') {
      targetView = viewSolar;
      displayStyle = 'block';
    } else if (stage === 'galaxy') {
      targetView = viewGalaxy;
      displayStyle = 'flex';
    } else if (stage === 'universe') {
      targetView = viewUniverse;
      displayStyle = 'block';
    }

    if (targetView) {
      targetView.style.display = displayStyle;

      // Force browser reflow to restart CSS animations (prevents Safari/Chrome 3D transform display:none freeze bug)
      const animatedEls = targetView.querySelectorAll('.starfield, .orbit-line, .mission-satellite, .asteroid, .galaxy-orbit-line, .galaxy-planet, .universe-orbit-line, .universe-planet, .unlocked-planet-node');
      animatedEls.forEach(el => {
        const originalStyle = el.style.animation;
        el.style.animation = 'none';
        void el.offsetHeight; // Force reflow
        el.style.animation = originalStyle;
      });
    }
  }

  if (btnSolar) btnSolar.addEventListener('click', () => switchStage('solar'));
  if (btnGalaxy) btnGalaxy.addEventListener('click', () => switchStage('galaxy'));
  if (btnUniverse) btnUniverse.addEventListener('click', () => switchStage('universe'));

  // Initial UI check for Evolution buttons based on history
  const unlockedCount = planetStates.filter(s => s !== null).length;
  if (unlockedCount >= 12 && btnGalaxy) btnGalaxy.style.display = 'inline-block';
  if (unlockedCount >= 24 && btnUniverse) btnUniverse.style.display = 'inline-block';
  // Mouse Wheel Zoom for City View
  const cityView = document.querySelector('.view-city');
  const neighborhoodScene = document.querySelector('.neighborhood-scene');
  if (cityView && neighborhoodScene) {
    let zoomLevel = 1;
    cityView.addEventListener('wheel', (e) => {
      e.preventDefault(); // Prevent page scrolling
      if (e.deltaY < 0) {
        zoomLevel = Math.min(zoomLevel + 0.1, 3); // zoom in (max 3x)
      } else {
        zoomLevel = Math.max(zoomLevel - 0.1, 0.5); // zoom out (min 0.5x)
      }
      neighborhoodScene.style.transform = `scale(${zoomLevel})`;
      neighborhoodScene.style.transformOrigin = 'center center';
      neighborhoodScene.style.transition = 'transform 0.1s ease-out';
    }, { passive: false });
  }

};

function bindExamTemplates() {
  const list = $("[data-template-list]");
  if (!list) return;
  const form = $("[data-template-form]");
  const add = form.querySelector('[data-action="add-template"]');

  function renderExamTemplates(templates = []) {
    const canDelete = canManageWebGroup();
    list.innerHTML = templates.length ? templates.map(template => {
      const remove = canDelete && template.id
        ? `<button type="button" class="group-button group-danger" data-template-id="${escapeHtml(template.id)}" aria-label="刪除「${escapeHtml(template.type)}」">刪除</button>`
        : "";
      return `<article class="group-schedule-row"><div>
        <strong>${escapeHtml(template.type || "未命名模板")}</strong>
        <span>${escapeHtml(template.days || 7)} 天 · ${escapeHtml(template.effort || "")}</span>
        <span>${escapeHtml(template.strategy || "")}</span>
      </div>${remove}</article>`;
    }).join("") : '<p class="group-muted">還沒有發布的模板</p>';
  }
  window.renderCanonicalGroupTemplates = renderExamTemplates;
  renderExamTemplates();

  list.addEventListener("click", async event => {
    const button = event.target.closest("[data-template-id]");
    if (!button || button.disabled || !canManageWebGroup()) return;
    button.disabled = true;
    try {
      await deleteCanonicalWebGroupTemplate(button.dataset.templateId);
      toast("已刪除團體模板");
    } catch (error) {
      console.error(error);
      toast(error.message || "模板刪除失敗");
    } finally {
      button.disabled = false;
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (add.disabled || !form.reportValidity()) return;
    const payload = {
      type: $("[data-template-title]", form).value.trim(),
      days: Number($("[data-template-days]", form).value),
      effort: $("[data-template-desc]", form).value.trim(),
      strategy: $("[data-template-strategy]", form).value.trim(),
    };
    if (!payload.type || !payload.effort || !payload.strategy) {
      toast("請填寫模板名稱、核心任務與複習安排");
      return;
    }
    if (isPreviewMode()) {
      toast("模板預覽已建立");
      return;
    }
    add.dataset.pending = "";
    add.disabled = true;
    try {
      await publishCanonicalWebGroupTemplate(payload);
      form.reset();
      toast("團體模板已發布");
    } catch (error) {
      console.error(error);
      toast(error.message || "模板發布失敗");
    } finally {
      delete add.dataset.pending;
      refreshGroupPublishControls();
    }
  });
}


window.addEventListener("DOMContentLoaded", () => {
  if (document.querySelector("[data-growth-museum], [data-town-gate], [data-town-tool]")) return;
  try { injectSidebarControls(); } catch(e){}
  try { injectModuleMenu(); } catch(e){}
  try { injectAdminSwitch(); } catch(e){ console.warn("Admin switch init failed:", e); }
  try { injectDisplayModeControls(); } catch(e){}
  try { injectAINavigator(); } catch(e){}
  try { animateCounters(); } catch(e){}
  try { bootCharts(); } catch(e){}
  try { bindDemoButtons(); } catch(e){}
  try { bindPlanet(); } catch(e){}
  try { bindExtensionTools(); } catch(e){}
  try { bindTilt(); } catch(e){}
  try { bindPresentation(); } catch(e){}
  try { bindExamTemplates(); } catch(e){}
  bindWebGroupActions();
  bindWebRelationshipAction("webRelativeBindBtn", "webRelativeIdInput", "請輸入有效的 Nudge ID", sendWebGuardianRequest);
  try { renderCanonicalGroupRanking(); } catch(e){}
  try { renderCanonicalWebGroupMembers(); } catch(e){}
  try { if (window.bindMissions) window.bindMissions(); } catch(e){}
});

window.addEventListener("resize", bootCharts);

function injectSidebarControls() {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;

  // 1. Inject Floating Toggle Button & Backdrop
  if (!document.getElementById("sidebarToggleBtn")) {
    const toggleBtn = document.createElement("button");
    toggleBtn.id = "sidebarToggleBtn";
    toggleBtn.className = "sidebar-toggle";
    toggleBtn.setAttribute("aria-label", "Toggle Sidebar");
    toggleBtn.innerHTML = `
      <span></span>
      <span></span>
      <span></span>
    `;
    document.body.appendChild(toggleBtn);

    const backdrop = document.createElement("div");
    backdrop.id = "sidebarBackdrop";
    backdrop.className = "sidebar-backdrop";
    document.body.appendChild(backdrop);

    toggleBtn.addEventListener("click", () => {
      if (window.innerWidth <= 980) {
        document.body.classList.toggle("sidebar-open");
      } else {
        document.body.classList.toggle("sidebar-collapsed");
        const collapsed = document.body.classList.contains("sidebar-collapsed");
        localStorage.setItem("nudgeSidebarCollapsed", collapsed ? "true" : "false");
      }
    });

    backdrop.addEventListener("click", () => {
      document.body.classList.remove("sidebar-open");
    });
  }

  // 2. Inject Desktop Close Button (Inner Collapse) next to brand logo
  const brand = sidebar.querySelector(".brand");
  if (brand && !sidebar.querySelector(".sidebar-close-inner")) {
    const headerRow = document.createElement("div");
    headerRow.className = "sidebar-header-row";
    brand.parentNode.insertBefore(headerRow, brand);
    headerRow.appendChild(brand);

    const closeBtn = document.createElement("button");
    closeBtn.className = "sidebar-close-inner";
    closeBtn.title = "收折選單";
    closeBtn.innerHTML = "◀";
    headerRow.appendChild(closeBtn);

    closeBtn.addEventListener("click", () => {
      document.body.classList.add("sidebar-collapsed");
      localStorage.setItem("nudgeSidebarCollapsed", "true");
    });
  }

  // 3. Restore saved layout preference
  const savedCollapsed = localStorage.getItem("nudgeSidebarCollapsed");
  if (savedCollapsed === "true" && window.innerWidth > 980) {
    document.body.classList.add("sidebar-collapsed");
  }
}






function injectAdminSwitch() {
  if (window.__nudgeAdminSwitchInitialized) return;
  window.__nudgeAdminSwitchInitialized = true;

  const existingBtn1 = document.querySelector('.admin-switch-btn');
  if (existingBtn1) existingBtn1.remove();
  const existingBtn2 = document.querySelector('.exit-admin-btn');
  if (existingBtn2) existingBtn2.remove();

  const isAdminPage = window.location.pathname.includes('admin_dashboard.html');

  if (!document.getElementById('globalAdminSwitchStyle')) {
    const style = document.createElement('style');
    style.id = 'globalAdminSwitchStyle';
    style.innerHTML = `
    .global-admin-switch-btn {
      position: fixed;
      top: 1.5rem;
      right: 1.5rem;
      background: transparent;
      border: none;
      color: #F3F4F6;
      font-weight: 700;
      font-size: 1.1rem;
      cursor: pointer;
      z-index: 1000;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      text-shadow: 0 1px 4px rgba(0,0,0,0.6);
      transition: opacity 0.2s;
    }
    .global-admin-switch-btn:hover {
      opacity: 0.8;
    }
    .global-login-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.3s ease;
    }
    .global-login-modal-overlay.active {
      opacity: 1;
      pointer-events: auto;
    }
    .global-login-modal {
      background: var(--c-panel-bg);
      padding: 2.5rem;
      border-radius: 20px;
      width: 100%;
      max-width: 400px;
      box-shadow: 0 24px 48px var(--shadow-color);
      transform: translateY(20px);
      transition: transform 0.3s ease;
      border: 1px solid var(--c-border);
      color: var(--c-text);
    }
    .global-login-modal-overlay.active .global-login-modal {
      transform: translateY(0);
    }
    .global-login-modal h2 { margin-top: 0; margin-bottom: 1.5rem; font-size: 1.5rem; }
    .global-form-group { margin-bottom: 1.25rem; text-align: left; }
    .global-form-group label { display: block; font-size: 0.875rem; margin-bottom: 0.5rem; color: var(--c-text-muted); }
    .global-form-group input { width: 100%; padding: 0.75rem 1rem; border-radius: 8px; border: 1px solid var(--c-border); background: var(--c-bg); color: var(--c-text); box-sizing: border-box; }
    .global-login-actions { display: flex; justify-content: flex-end; gap: 1rem; margin-top: 2rem; }
    .global-btn-cancel { background: transparent; border: 1px solid var(--c-border); color: var(--c-text); padding: 0.6rem 1.2rem; border-radius: 8px; cursor: pointer; }
    .global-btn-submit { background: var(--c-primary); border: none; color: white; padding: 0.6rem 1.2rem; border-radius: 8px; cursor: pointer; font-weight: 600; }
    .global-error-msg { color: #ef4444; font-size: 0.875rem; margin-top: 0.5rem; display: none; text-align: left; }
    `;
    document.head.appendChild(style);
  }

  const main = document.querySelector('.main');
  if (main) main.style.position = 'relative';
  const btnContainer = main || document.body;

  if (isAdminPage) {
    const btn = document.createElement('button');
    btn.className = 'global-admin-switch-btn';
    btn.innerHTML = '⚙ 切回前台';
    btn.onclick = () => window.location.href = 'dashboard.html';
    btnContainer.appendChild(btn);
  } else {
    window.showAdminLoginModal = function() {
      let overlay = document.getElementById('globalLoginModal');
      if (!overlay) {
        const modalHtml = `
          <div class="global-login-modal-overlay" id="globalLoginModal">
            <div class="global-login-modal">
              <h2>後台登入</h2>
              <div class="global-form-group">
                <label>帳號</label>
                <input type="text" id="gAdminUsername" placeholder="請先登入帳號" />
              </div>
              <div class="global-form-group">
                <label>密碼</label>
                <input type="password" id="gAdminPassword" placeholder="請輸入後台帳號密碼" />
              </div>
              <div class="global-error-msg" id="gLoginError">請輸入帳號與密碼。</div>
              <div class="global-login-actions">
                <button class="global-btn-cancel" onclick="document.getElementById('globalLoginModal').classList.remove('active')">取消</button>
                <button class="global-btn-submit" id="gAdminSubmitBtn" onclick="gAttemptLogin()">登入</button>
              </div>
            </div>
          </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        // Enter key to login
        document.getElementById('gAdminPassword').addEventListener('keypress', function(e) {
          if (e.key === 'Enter') gAttemptLogin();
        });
      }

      document.getElementById('globalLoginModal').classList.add('active');
      document.getElementById('gAdminUsername').focus();
    };

    window.gAttemptLogin = async function() {
      const user = document.getElementById('gAdminUsername').value.trim();
      const pass = document.getElementById('gAdminPassword').value;
      const errorNode = document.getElementById('gLoginError');
      const submitBtn = document.getElementById('gAdminSubmitBtn');
      if (!user || !pass) {
        errorNode.textContent = '請輸入帳號與密碼。';
        errorNode.style.display = 'block';
        return;
      }

      try {
        errorNode.style.display = 'none';
        submitBtn.disabled = true;
        submitBtn.textContent = '登入中...';

        await loadFirebaseSDKs();
        if (typeof firebase === 'undefined' || !firebase.auth) {
          throw new Error('還沒連上雲端，請確認網路後再試。');
        }
        if (!firebase.apps.length) {
          firebase.initializeApp(firebaseConfig);
        }

        const auth = firebase.auth();
        await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        const credential = await auth.signInWithEmailAndPassword(user, pass);
        localStorage.setItem('nudgeWebLoggedIn', 'true');
        localStorage.setItem('nudgeActiveDemoUserId', credential.user.uid);
        localStorage.removeItem('nudgePostLoginRedirect');
        window.location.href = 'admin_dashboard.html';
      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = '登入';
        errorNode.textContent = '後台登入失敗：' + err.message;
        errorNode.style.display = 'block';
      }
    };

    // Secret entry triggers:

    // 1. Double Click Brand Mark
    const brandMark = document.querySelector('.brand-mark');
    if (brandMark) {
      brandMark.addEventListener('dblclick', () => {
        window.showAdminLoginModal();
      });
    }

    // 2. Keyboard Shortcut: Ctrl + Shift + A (or Cmd + Shift + A)
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        window.showAdminLoginModal();
      }
    });

    // 3. Query Parameter: ?admin or ?ops
    if (window.location.search.includes('admin') || window.location.search.includes('ops')) {
      setTimeout(() => window.showAdminLoginModal(), 200);
    }
  }
}

async function bootFirebaseBackedData() {
  if (document.querySelector("[data-growth-museum], [data-town-gate], [data-town-tool]")) {
    initializeFirebaseWeb();
    return;
  }
  try {
    await Promise.all([
      loadRelationshipCapabilities(),
      loadRelationshipMembershipContract(),
      loadRelationshipOutcomeContract(),
      loadDisciplineIdentityContract(),
      loadFamilyLinkContract(),
      loadGroupContract(),
    ]);
  } catch (error) {
    console.error(error);
    return;
  }

  setTimeout(() => {
    try { injectAdminSwitch(); } catch(e){ console.warn("Admin switch init failed:", e); }
  }, 100);

  if (isPreviewMode()) {
    const previewData = buildPreviewProfile();
    updateSidebarProfile(previewData);
    injectPreviewRoleBanner(previewData);
  }

  try { initializeFirebaseWeb(); } catch(e){}
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootFirebaseBackedData);
} else {
  bootFirebaseBackedData();
}

// ─── Firebase / Firestore Real-time Sync Integration ──────────────────────────

const firebaseConfig = {
  apiKey: "AIzaSyCsvP-r0EygpkhH0Zwzfrl4uFzy6LcbsTQ",
  authDomain: "nudge-discipline-app.firebaseapp.com",
  projectId: "nudge-discipline-app",
  storageBucket: "nudge-discipline-app.firebasestorage.app",
  messagingSenderId: "497972469632",
  appId: "1:497972469632:web:cb87819a70c7cb8f2f6b65"
};

function loadWebRuntimeConfig() {
  if (window.nudgeRuntimeConfigPromise) {
    return window.nudgeRuntimeConfigPromise;
  }
  if (window.NUDGE_RUNTIME_CONFIG) {
    return Promise.resolve(window.NUDGE_RUNTIME_CONFIG);
  }
  window.nudgeRuntimeConfigPromise = new Promise(resolve => {
    const source = "assets/runtime-config.js";
    const existing = document.querySelector(`script[src="${source}"]`);
    if (existing) {
      existing.addEventListener(
        "load",
        () => resolve(window.NUDGE_RUNTIME_CONFIG || {}),
        { once: true },
      );
      existing.addEventListener("error", () => resolve({}), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = source;
    script.onload = () => resolve(window.NUDGE_RUNTIME_CONFIG || {});
    script.onerror = () => {
      console.warn(
        "Web runtime config is missing; App Check protected features are disabled.",
      );
      resolve({});
    };
    document.head.appendChild(script);
  });
  return window.nudgeRuntimeConfigPromise;
}

function configureFirebaseAppCheckDebugToken() {
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(
    window.location.hostname,
  );
  const token = window.NUDGE_FIREBASE_APP_CHECK_DEBUG_TOKEN;
  const validToken =
    token === true ||
    (typeof token === "string" && token.trim().length >= 8);
  if (!localHost || !validToken) {
    return false;
  }
  self.FIREBASE_APPCHECK_DEBUG_TOKEN =
    token === true ? true : token.trim();
  console.info("Firebase App Check debug provider enabled for localhost.");
  return true;
}

function loadFirebaseSDKs() {
  if (window.nudgeFirebaseSdkPromise) {
    return window.nudgeFirebaseSdkPromise;
  }
  const loadScript = (source, isReady) => {
    if (isReady()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${source}"]`);
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = source;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  };
  const sdk = "https://www.gstatic.com/firebasejs/9.22.0";
  window.nudgeFirebaseSdkPromise = (async () => {
    await loadScript(
      `${sdk}/firebase-app-compat.js`,
      () => Boolean(window.firebase),
    );
    await loadScript(
      `${sdk}/firebase-auth-compat.js`,
      () => Boolean(window.firebase?.auth),
    );
    await loadScript(
      `${sdk}/firebase-firestore-compat.js`,
      () => Boolean(window.firebase?.firestore),
    );
    await loadScript(
      `${sdk}/firebase-storage-compat.js`,
      () => Boolean(window.firebase?.storage),
    );
    await loadScript(
      `${sdk}/firebase-functions-compat.js`,
      () => Boolean(window.firebase?.functions),
    );
    await loadScript(
      `${sdk}/firebase-app-check-compat.js`,
      () => Boolean(window.firebase?.appCheck),
    );
  })();
  return window.nudgeFirebaseSdkPromise;
}

let db = null;
let storage = null;
let functions = null;
const CURRENT_PRIVACY_POLICY_VERSION = "2026-07-29";
let webActivityLedgerOutbox = null;
let webPrivacyConsentSub = null;
let currentWebPrivacyConsent = null;
let webPrivacyDataRequestSub = null;
let currentWebPrivacyDataRequests = [];
let webPrivacyDataRequestUpdating = false;
let webNotificationPreferenceSub = null;
let currentWebNotificationPreferences = null;
let webNotificationPreferenceUpdating = false;
let webUserNotificationSub = null;
let currentWebUserNotifications = [];
const WEB_NOTIFICATION_CHANNELS = {
  tasks: {
    title: "任務提醒",
    description: "提醒尚未完成的今日可執行任務。",
    enabled: true,
    timeLabel: "20:30",
  },
  sleep: {
    title: "睡眠提醒",
    description: "睡前提醒，幫助健康任務穩定累積。",
    enabled: true,
    timeLabel: "23:00",
  },
  rooms: {
    title: "自律房提醒",
    description: "提醒你回到正在共同進步的活動房。",
    enabled: true,
    timeLabel: "19:30",
  },
  deadline: {
    title: "截止日提醒",
    description: "截止日前提醒拆任務與驗收。",
    enabled: true,
    timeLabel: "09:00",
  },
};
const WEB_NOTIFICATION_TIME_OPTIONS = [
  "07:30",
  "09:00",
  "12:30",
  "18:30",
  "19:30",
  "20:30",
  "22:30",
  "23:00",
];
let activeFamilyLink = null;
let activeFamilyLinks = [];
let discoveredFamilyLinks = [];
let currentFamilySummary = null;
let currentFamilyRelationshipOutcome = null;
let currentFamilyRelationshipMemories = [];
let currentWebUserData = null;
let webUserProfileSub = null;
let webProfileUserId = null;
let familyLinkLoaded = false;
let activeWebGroup = null;
let activeWebGroups = [];
let discoveredWebGroups = [];
let formalWebMemberships = [];
let relationshipMembershipsLoaded = false;
let activeWebGroupSummaries = [];
let activeWebGroupChallengeParticipants = [];
let currentGroupRelationshipOutcome = null;
let groupLoaded = false;
let familyLinkSub = null;
let relationshipMembershipSub = null;
let familyEncouragementSub = null;
let familyGoalSub = null;
let familySummarySub = null;
let familyOutcomeSub = null;
let familyMemoriesSub = null;
let groupDocSub = null;
let groupChallengeSub = null;
let groupChallengeParticipantsSub = null;
let groupSchedulesSub = null;
let groupTemplatesSub = null;
let groupMemberSummariesSub = null;
let groupOutcomeSub = null;
let listeningWebGroupId = undefined;
let projectedWebGroupId = null;
let webRoomsSub = null;
let webRoomMemberSub = null;
let webRoomSessionsSub = null;
let webRoomContributionsSub = null;
let webRoomMessagesSub = null;
let webRoomEventsSub = null;
let webRoomResonancePreferenceSub = null;
let webRoomResonanceSignalsSub = null;
let activeWebRoom = null;
let activeWebRoomMember = null;
let activeWebRoomMembers = [];
let activeWebRoomSession = null;
let activeWebRoomContribution = null;
let activeWebRoomResonancePreference = null;
let activeWebRoomResonanceSignals = [];
let webRoomCommandPending = false;
let webRoomChatSending = false;
let webRoomReadMarkerSub = null;
let activeWebRoomReadMarker = null;
let activeWebRoomMessages = [];
let webRoomHiddenPreviewSub = null;
let hiddenWebRoomPreview = null;
let webRoomLastAnnouncedMessageId = null;

function isWebRoomChatPage() {
  return document.body.dataset.page === "room-chat";
}

function renderWebRoomChatContext() {
  const approved = activeWebRoomMember?.approvalStatus === "approved";
  const title = $("[data-room-chat-title]");
  const status = $("[data-room-chat-status]");
  if (title) title.textContent = activeWebRoom?.name || "選擇活動房";
  if (status) {
    status.textContent = !activeWebRoom
      ? "選擇一間已加入的活動房。"
      : approved
        ? "你是已核准成員，可以與夥伴互相鼓勵。"
        : "正在確認成員資格；未核准前不能查看或傳送訊息。";
  }
  const roomQuery = activeWebRoom ? `?room=${encodeURIComponent(activeWebRoom.id)}` : "";
  const back = $("[data-room-chat-back]");
  if (back) back.href = `rooms.html${roomQuery}`;
  const chatLink = $("[data-room-chat-link]");
  if (chatLink) {
    chatLink.href = `room-chat.html${roomQuery}`;
    chatLink.hidden = !approved;
  }
  const disabled = !approved || webRoomChatSending;
  const input = $("[data-room-message-input]");
  if (input) input.disabled = !approved;
  const send = $("[data-room-message-send]");
  if (send) send.disabled = disabled;
  $$("[data-room-sticker], [data-room-encouragement]").forEach(button => {
    button.disabled = disabled;
  });
}

function renderWebRoomUnread() {
  const badge = $("[data-room-unread]");
  if (!badge) return;
  const userId = firebase.auth().currentUser?.uid;
  const count = window.NudgeRoomReadState?.unreadCount(
    hiddenWebRoomPreview ? activeWebRoomMessages.filter(message => !hiddenWebRoomPreview.has(message.id)) : activeWebRoomMessages,
    activeWebRoomReadMarker,
    userId,
  ) || 0;
  badge.hidden = count === 0;
  badge.textContent = window.NudgeRoomReadState?.badgeText(count) || "";
}

// Writes the member-owned Cloud read marker only on the chat page while the
// tab is visible, so a background tab never marks messages as read.
async function markWebRoomMessagesRead() {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom || !isWebRoomChatPage()) return;
  if (document.visibilityState === "hidden") return;
  if (activeWebRoomMember?.approvalStatus !== "approved") return;
  const contract = window.NudgeRoomReadState;
  const marker = contract?.nextMarker({
    roomId: activeWebRoom.id,
    userId,
    newestMessage: activeWebRoomMessages[0],
    current: activeWebRoomReadMarker,
  });
  if (!marker) return;
  try {
    await db.collection("room_read_markers")
      .doc(contract.markerId(activeWebRoom.id, userId))
      .set(marker);
  } catch (error) {
    console.warn("Room read marker was not saved:", error);
  }
}

const webRoomResonanceCueLabels = Object.freeze({
  gentle_restart: "我正溫柔地重新開始",
  open_to_company: "想找人一起做一小段",
  starting_small: "我準備從小步驟開始",
  completed_step: "我完成了一個小步驟",
});
const webRoomResonanceResponseLabels = Object.freeze({
  with_you: "我陪你",
  cheer: "替你加油",
  take_your_time: "慢慢來也可以",
});

// Date.now() ticks in milliseconds, so two ids created in the same tick
// collide and Cloud treats the second write as a replay. Always add entropy.
function webUniqueSuffix() {
  const random = globalThis.crypto?.randomUUID?.().replaceAll("-", "").slice(0, 12) ||
    Math.random().toString(36).slice(2, 14);
  return `${Date.now()}_${random}`;
}

function webRoomResonanceRequestId() {
  const suffix = globalThis.crypto?.randomUUID?.() || webUniqueSuffix();
  return `resonance_${suffix}`;
}

function visibleWebRoomResonanceSignals() {
  const contract = window.NudgeRoomResonanceContract;
  return activeWebRoomResonanceSignals.filter(signal =>
    contract.isVisible(signal, new Date())
  );
}

function renderWebRoomResonance() {
  const toggle = $("[data-room-resonance-enabled]");
  const cues = $("[data-room-resonance-cues]");
  const list = $("[data-room-resonance-list]");
  if (!toggle || !cues || !list) return;
  const userId = firebase.auth().currentUser?.uid;
  const approved = activeWebRoomMember?.approvalStatus === "approved";
  const enabled = activeWebRoomResonancePreference?.enabled === true;
  toggle.checked = enabled;
  toggle.disabled = !approved;
  toggle.onchange = async () => {
    const next = toggle.checked;
    toggle.disabled = true;
    try {
      await manageWebRoomResonance("set_preference", { enabled: next });
    } catch (error) {
      toast(error.message || "近況分享設定失敗");
      toggle.checked = enabled;
    } finally {
      toggle.disabled = !approved;
    }
  };
  if (!approved || !userId || !activeWebRoom) {
    cues.innerHTML = "";
    list.innerHTML =
      `<p class="room-inline-empty">成員資格核准後才能選擇分享。</p>`;
    return;
  }
  const signals = visibleWebRoomResonanceSignals();
  const ownSignal = signals.find(signal => signal.ownerUserId === userId);
  cues.innerHTML = !enabled
    ? ""
    : ownSignal
      ? `<article class="room-resonance-card">
          <small>你目前分享</small>
          <strong>${escapeHtml(webRoomResonanceCueLabels[ownSignal.cueKey])}</strong>
          <button class="room-resonance-withdraw" type="button" data-room-resonance-withdraw>立即撤回</button>
        </article>`
      : window.NudgeRoomResonanceContract.cueKeys.map(cueKey =>
          `<button type="button" data-room-resonance-cue="${cueKey}">${escapeHtml(webRoomResonanceCueLabels[cueKey])}</button>`
        ).join("");
  $$('[data-room-resonance-cue]', cues).forEach(button => {
    button.addEventListener("click", () => {
      manageWebRoomResonance("publish", {
        cueKey: button.dataset.roomResonanceCue,
      }).catch(error => toast(error.message || "近況沒有送出，請再試一次"));
    });
  });
  $("[data-room-resonance-withdraw]", cues)?.addEventListener("click", () => {
    manageWebRoomResonance("withdraw")
      .catch(error => toast(error.message || "近況沒有撤回，請再試一次"));
  });

  const peers = signals.filter(signal => signal.ownerUserId !== userId);
  list.innerHTML = peers.length
    ? peers.map(signal => {
        const member = activeWebRoomMembers.find(
          candidate => candidate.memberId === signal.ownerUserId,
        );
        const displayName = member?.displayName || "自律夥伴";
        return `<article class="room-resonance-card">
          <small>${escapeHtml(displayName)}</small>
          <strong>${escapeHtml(webRoomResonanceCueLabels[signal.cueKey])}</strong>
          <div class="room-resonance-actions">
            ${window.NudgeRoomResonanceContract.responseKeys.map(responseKey =>
              `<button type="button" data-room-resonance-ack="${responseKey}" data-owner-user-id="${escapeHtml(signal.ownerUserId)}" data-generation-id="${escapeHtml(signal.generationId)}">${escapeHtml(webRoomResonanceResponseLabels[responseKey])}</button>`
            ).join("")}
          </div>
          <span>${signal.acknowledgementCount} 個支持回應</span>
        </article>`;
      }).join("")
    : `<p class="room-inline-empty">目前還沒有人分享近況。</p>`;
  $$('[data-room-resonance-ack]', list).forEach(button => {
    button.addEventListener("click", () => {
      manageWebRoomResonance("acknowledge", {
        ownerUserId: button.dataset.ownerUserId,
        generationId: button.dataset.generationId,
        responseKey: button.dataset.roomResonanceAck,
      }).catch(error => toast(error.message || "支持回應失敗"));
    });
  });
}

async function manageWebRoomResonance(action, fields = {}) {
  const userId = firebase.auth().currentUser?.uid;
  if (!functions || !userId || !activeWebRoom) {
    throw new Error("請先登入並選擇活動房");
  }
  if (activeWebRoomMember?.approvalStatus !== "approved") {
    throw new Error("成員資格尚未核准");
  }
  const response = await functions.httpsCallable("manageRoomResonance")({
    action,
    roomId: activeWebRoom.id,
    sourceSurface: "web",
    clientRequestId: webRoomResonanceRequestId(),
    ...fields,
  });
  const result = response?.data || {};
  const contract = window.NudgeRoomResonanceContract;
  if (action === "set_preference") {
    activeWebRoomResonancePreference = contract.parsePreference(
      activeWebRoom.id,
      userId,
      result.preference,
    );
    if (!activeWebRoomResonancePreference.enabled) {
      activeWebRoomResonanceSignals = activeWebRoomResonanceSignals.filter(
        signal => signal.ownerUserId !== userId,
      );
    }
  } else {
    const signal = contract.parseSignal(activeWebRoom.id, result.signal);
    activeWebRoomResonanceSignals = activeWebRoomResonanceSignals
      .filter(item => item.ownerUserId !== signal.ownerUserId)
      .concat(signal);
  }
  renderWebRoomResonance();
  return result;
}

function stopWebRoomResonanceListeners() {
  if (webRoomResonancePreferenceSub) webRoomResonancePreferenceSub();
  if (webRoomResonanceSignalsSub) webRoomResonanceSignalsSub();
  webRoomResonancePreferenceSub = null;
  webRoomResonanceSignalsSub = null;
  activeWebRoomResonancePreference = null;
  activeWebRoomResonanceSignals = [];
  renderWebRoomResonance();
}

function listenToWebRoomResonance(roomId) {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !roomId || webRoomResonancePreferenceSub) return;
  webRoomResonancePreferenceSub = db
    .collection("room_resonance_preferences")
    .doc(`${roomId}--${userId}`)
    .onSnapshot(snapshot => {
      try {
        activeWebRoomResonancePreference = snapshot.exists
          ? window.NudgeRoomResonanceContract.parsePreference(
              roomId,
              userId,
              snapshot.data(),
            )
          : null;
      } catch (error) {
        console.warn("Room resonance preference is invalid:", error);
        activeWebRoomResonancePreference = null;
      }
      renderWebRoomResonance();
    }, error => console.warn("Room resonance preference sync failed:", error));
  webRoomResonanceSignalsSub = db
    .collection("room_resonance_signals")
    .where("roomId", "==", roomId)
    .onSnapshot(snapshot => {
      activeWebRoomResonanceSignals = snapshot.docs.flatMap(document => {
        try {
          return [window.NudgeRoomResonanceContract.parseSignal(
            roomId,
            document.data(),
          )];
        } catch (error) {
          console.warn("Skipping invalid room resonance signal:", error);
          return [];
        }
      });
      renderWebRoomResonance();
    }, error => console.warn("Room resonance signal sync failed:", error));
}

function configuredAppCheckSiteKey() {
  return String(
    window.NUDGE_RUNTIME_CONFIG?.firebaseAppCheckSiteKey ||
    window.NUDGE_FIREBASE_APP_CHECK_SITE_KEY ||
    document.querySelector('meta[name="firebase-app-check-site-key"]')?.content ||
    "",
  ).trim();
}

// Local multi-account verification only. Requires an explicit, uncommitted
// runtime-config flag AND a loopback host, so a deployed page can never be
// redirected to emulators. Ports match firebase.json.
function connectLocalFirebaseEmulators() {
  const loopback = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (window.NUDGE_RUNTIME_CONFIG?.useLocalEmulators !== true || !loopback) {
    return false;
  }
  firebase.auth().useEmulator("http://127.0.0.1:9099");
  db.useEmulator("127.0.0.1", 8180);
  functions?.useEmulator("127.0.0.1", 5001);
  // Pages also call the regional instance directly; point it at the emulator too.
  try { firebase.app().functions("asia-east1").useEmulator("127.0.0.1", 5001); } catch (_) { /* already connected */ }
  console.warn("Nudge Web is connected to local Firebase emulators.");
  return true;
}

function initializeFirebaseAppCheck() {
  const siteKey = configuredAppCheckSiteKey();
  if (!firebase.appCheck || !siteKey) {
    console.warn(
      "Firebase App Check site key is not configured; protected Cloud ingestion will remain queued.",
    );
    return false;
  }
  try {
    firebase.appCheck().activate(
      new firebase.appCheck.ReCaptchaEnterpriseProvider(siteKey),
      true,
    );
    return true;
  } catch (error) {
    if (!String(error?.message || "").includes("already been activated")) {
      console.warn("Firebase App Check initialization failed:", error);
      return false;
    }
    return true;
  }
}

async function ensureWebActivityLedgerOutbox() {
  if (webActivityLedgerOutbox) return webActivityLedgerOutbox;
  const ledger = await loadActivityLedgerClient();
  webActivityLedgerOutbox = ledger.createActivityLedgerOutbox({
    storage: localStorage,
    getActorId: () => firebase.auth().currentUser?.uid || null,
    call: async payload => {
      if (!functions || !firebase.auth().currentUser) {
        const error = new Error("還沒有連上雲端，請確認已經登入。");
        error.code = "functions/unauthenticated";
        throw error;
      }
      if (!configuredAppCheckSiteKey()) {
        const error = new Error(
          "活動紀錄暫時無法同步，請稍後再試。",
        );
        error.code = "functions/unavailable";
        throw error;
      }
      const response = await functions.httpsCallable("recordActivity")(payload);
      return response.data;
    },
  });
  return webActivityLedgerOutbox;
}

async function recordWebRoomLedgerTransition({
  session,
  previousStatus = null,
  nextStatus,
}) {
  const ledger = await loadActivityLedgerClient();
  const evidence = ledger.buildRoomActivityEvidence({
    session,
    previousStatus,
    nextStatus,
  });
  const actorUserId = firebase.auth().currentUser?.uid;
  if (!functions || !actorUserId) {
    throw new Error("請先登入再操作活動房");
  }
  if (!configuredAppCheckSiteKey()) {
    throw new Error("活動房暫時無法使用，請稍後再試");
  }
  const response = await functions.httpsCallable("recordActivity")({
    evidence: {
      ...evidence,
      actorUserId,
      roomSession: session,
    },
  });
  const result = response?.data;
  if (!result || !["accepted", "settled"].includes(result.status)) {
    throw new Error("活動狀態未同步，請稍後再試");
  }
  return result;
}

async function recordWebRoomEventBestEffort(roomRef, event) {
  try {
    await roomRef.collection("events").doc(event.id).set(event);
  } catch (error) {
    console.warn(
      "Room activity was accepted by Cloud, but its activity-feed event was not written:",
      error,
    );
  }
}

window.queueWebStandaloneFocusLedgerEvent = async ({
  sessionId,
  eventType,
  elapsedSeconds,
  occurredAt = new Date(),
}) => {
  const ledger = await loadActivityLedgerClient();
  const evidence = ledger.buildStandaloneFocusEvidence({
    sessionId,
    eventType,
    elapsedSeconds,
    occurredAt,
  });
  const outbox = await ensureWebActivityLedgerOutbox();
  await outbox.enqueue(evidence);
  outbox.flush().then(report => {
    if (report.retryBlocked) {
      toast("專注事件已離線保存，登入或連線恢復後會自動同步");
    }
  }).catch(error => {
    console.warn("Standalone focus Ledger flush failed:", error);
  });
  return { queued: true };
};

function webActivityDateKey(occurredAt = new Date()) {
  const shifted = new Date(occurredAt.getTime() + 3 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

window.queueWebTaskLedgerEvent = async ({
  userId,
  taskId,
  completed,
  occurredAt = new Date(),
}) => {
  const authenticatedUserId = firebase.auth().currentUser?.uid || "";
  if (!authenticatedUserId || authenticatedUserId !== userId) {
    throw new Error("只能同步目前登入帳號自己的任務活動。");
  }
  const ledger = await loadActivityLedgerClient();
  const evidence = ledger.buildTaskCompletionEvidence({
    userId: authenticatedUserId,
    taskId,
    activityDateKey: webActivityDateKey(occurredAt),
    completed,
    occurredAt,
  });
  const outbox = await ensureWebActivityLedgerOutbox();
  await outbox.enqueue(evidence);
  outbox.flush().then(report => {
    if (report.retryBlocked) {
      toast("任務已暫存，恢復連線後會自動同步");
    }
  }).catch(error => {
    console.warn("Task Activity Ledger flush failed:", error);
  });
  return { queued: true };
};

function roomUsesTrustedHealthAdapter(room = {}) {
  return Boolean(
    window.NudgeRoomActivitySessionContract
      ?.requiresTrustedHealthAdapter(room),
  );
}

function roomActivityKind(room = {}) {
  const roomType = String(room.roomType || "study");
  if (roomType === "study") return "focus";
  if (["sleep", "exercise", "steps", "custom"].includes(roomType)) {
    return roomType;
  }
  return "custom";
}

function roomMetricUnit(room = {}) {
  const source = String(room.goalSourceType || "");
  if (source === "sleepHours") return "hours";
  if (source === "steps") return "steps";
  if (source === "exerciseMinutes") return "minutes";
  return "minutes";
}

function roomSessionTargetValue(room = {}) {
  const value = Math.max(0.1, Number(room.dailyGoalValue || 1));
  return room.goalSourceType === "studyRoom" ? value * 60 : value;
}

function roomTypeLabel(room = {}) {
  return ({
    study: "專注",
    sleep: "睡眠",
    exercise: "運動",
    steps: "步數",
    custom: "自訂自律",
  })[room.roomType] || "自律";
}

function roomSessionStatusLabel(status) {
  return ({
    active: "進行中",
    paused: "已暫停",
    completed: "已完成",
    cancelled: "已取消",
    verified: "已確認",
  })[status] || "尚未開始";
}

function renderWebRoomSessionPanel() {
  if (document.body.dataset.page === "rooms") {
    document.body.dataset.roomView = activeWebRoom ? "room" : "index";
    const title = $("[data-room-page-title]");
    if (title) title.textContent = activeWebRoom?.name || "專注塔";
    const thanks = $("[data-thanks-focus]");
    if (thanks && activeWebRoom?.id) {
      thanks.href = "rooms.html?room=" + encodeURIComponent(activeWebRoom.id)
        + "&view=roster#roomThanksMembers";
    }
  }
  if (window.NudgeFocusRound) {
    const viewerId = db ? firebase.auth().currentUser?.uid : null;
    const roomId = activeWebRoom?.id;
    window.NudgeFocusRound.sync(
      viewerId && roomId && activeWebRoomMember?.approvalStatus === "approved" &&
      roomActivityKind(activeWebRoom) === "focus"
        ? {
            roomId, userId: viewerId, db,
            canJoin: () => !webRoomCommandPending &&
              !["active", "paused"].includes(activeWebRoomSession?.status),
            startOwnActivity: async () => {
              if (activeWebRoom?.id !== roomId || webRoomCommandPending) {
                throw new Error("請確認目前所在房間和活動狀態。");
              }
              webRoomCommandPending = true;
              renderWebRoomSessionPanel();
              try {
                await startWebRoomSession();
              } finally {
                webRoomCommandPending = false;
                renderWebRoomSessionPanel();
              }
            },
            getServerTime: async () => {
              const result = await functions.httpsCallable("getFocusRoundServerTime")({});
              return result.data.serverMillis;
            },
          }
        : null,
    );
  }
  if (window.NudgeVoiceRoom) {
    const uid = db ? firebase.auth().currentUser?.uid : null;
    window.NudgeVoiceRoom.sync(uid && activeWebRoomMember?.approvalStatus === "approved" && activeWebRoom
      ? {
          db, uid, room: db.collection("rooms").doc(activeWebRoom.id),
          owner: uid === activeWebRoom.ownerId,
          enabled: activeWebRoom.voiceEnabled === true,
          eligible: id => activeWebRoomMembers.some(member => member.memberId === id && member.approvalStatus === "approved"),
          names: id => activeWebRoomMembers.find(member => member.memberId === id)?.displayName || "夥伴",
        }
      : null);
  }
  const panel = $("[data-room-session-panel]");
  if (!panel) return;
  if (!activeWebRoom) {
    panel.innerHTML = `
      <div class="room-empty-state">
        <span>選擇一個活動房</span>
        <strong>你的活動節奏由你決定</strong>
        <p>從左側選擇已加入的房間，再開始自己的紀錄。</p>
      </div>`;
    return;
  }

  const memberApproved = activeWebRoomMember?.approvalStatus === "approved";
  const trustedHealthOnly = roomUsesTrustedHealthAdapter(activeWebRoom);
  const canonicalStatus = activeWebRoomSession?.status;
  const status =
    activeWebRoomContribution &&
    (!canonicalStatus || ["completed", "cancelled"].includes(canonicalStatus))
      ? "verified"
      : canonicalStatus;
  const metricValue = Number(
    activeWebRoomContribution?.metricValue ??
    activeWebRoomSession?.metricValue ??
    0,
  );
  const unit =
    activeWebRoomContribution?.metricUnit ||
    activeWebRoomSession?.metricUnit ||
    roomMetricUnit(activeWebRoom);
  const target = Number(
    activeWebRoomSession?.targetValue ||
    activeWebRoom.dailyGoalValue ||
    1,
  );
  const progress = Math.min(100, Math.max(0, target > 0 ? metricValue / target * 100 : 0));
  const controls = !memberApproved
    ? `<div class="room-approval-note">${activeWebRoomMember ? "等房主核准後就能開始。" : "正在確認房間成員…"} </div>`
    : trustedHealthOnly
      ? `<div class="room-approval-note">請在 App 同步健康紀錄。</div>`
    : !status || ["completed", "cancelled", "verified"].includes(status)
      ? `<button class="primary-btn" type="button" data-room-start>開始我的紀錄</button>`
      : `
        ${status === "active"
          ? `<button class="secondary-btn" type="button" data-room-transition="paused">暫停</button>`
          : `<button class="primary-btn" type="button" data-room-transition="active">繼續</button>`}
        <button class="primary-btn" type="button" data-room-transition="completed">完成</button>
        <button class="secondary-btn" type="button" data-room-transition="cancelled">取消本輪</button>`;

  panel.innerHTML = `
    <div class="room-session-heading">
      <div>
        <h2>${escapeHtml(activeWebRoom.name || "未命名活動房")}</h2>
        ${activeWebRoom.description ? `<p>${escapeHtml(activeWebRoom.description)}</p>` : ""}
      </div>
      <span class="room-session-status status-${escapeHtml(status || "idle")}">${escapeHtml(roomSessionStatusLabel(status))}</span>
    </div>
    <div class="room-progress-card">
      <div><span>我的進度</span><strong>${metricValue.toLocaleString("zh-TW")} / ${target.toLocaleString("zh-TW")} ${escapeHtml(unit)}</strong></div>
      <div class="room-progress-track"><span style="width:${progress}%"></span></div>
    </div>
    ${!trustedHealthOnly && memberApproved && ["active", "paused"].includes(status) ? `
      <label class="room-metric-input">
        <span>這一輪的進度（${escapeHtml(unit)}）</span>
        <input type="number" min="${metricValue}" step="0.1" value="${metricValue}" data-room-metric-value />
      </label>` : ""}
    <div class="room-session-controls">${controls}</div>`;

  $$("[data-room-start], [data-room-transition]", panel).forEach(button => {
    button.disabled = webRoomCommandPending;
  });
  $("[data-room-start]", panel)?.addEventListener("click", () => {
    runWebRoomCommand(startWebRoomSession, "無法開始活動");
  });
  $$("[data-room-transition]", panel).forEach(button => {
    button.addEventListener("click", () => {
      runWebRoomCommand(
        () => transitionWebRoomSession(button.dataset.roomTransition),
        "無法更新活動",
      );
    });
  });
}

function stopWebRoomInteractionListeners() {
  window.NudgeChat?.stop();
  webRoomHiddenPreviewSub?.();
  webRoomHiddenPreviewSub = null;
  hiddenWebRoomPreview = null;
  if (webRoomMessagesSub) webRoomMessagesSub();
  if (webRoomEventsSub) webRoomEventsSub();
  if (webRoomReadMarkerSub) webRoomReadMarkerSub();
  webRoomMessagesSub = null;
  webRoomEventsSub = null;
  webRoomReadMarkerSub = null;
  activeWebRoomMessages = [];
  activeWebRoomReadMarker = null;
  webRoomLastAnnouncedMessageId = null;
  renderWebRoomUnread();
  const announcement = $("[data-room-chat-announcement]");
  if (announcement) announcement.textContent = "";
  const messageList = $("[data-room-message-list]");
  const eventList = $("[data-room-event-list]");
  if (messageList) {
    messageList.innerHTML =
      `<p class="room-inline-empty">選擇已核准的活動房後即可查看對話。</p>`;
  }
  if (eventList) {
    eventList.innerHTML =
      `<p class="room-inline-empty">選擇已核准的活動房後即可查看歷程。</p>`;
  }
}

function stopWebRoomDetailListeners() {
  window.NudgeFocusRound?.stop();
  window.NudgeStudyHall?.stop();
  if (webRoomMemberSub) webRoomMemberSub();
  if (webRoomSessionsSub) webRoomSessionsSub();
  if (webRoomContributionsSub) webRoomContributionsSub();
  webRoomMemberSub = null;
  webRoomSessionsSub = null;
  webRoomContributionsSub = null;
  stopWebRoomInteractionListeners();
  stopWebRoomResonanceListeners();
}

function renderWebRoomScene() {
  const stage = $("[data-room-stage]");
  if (!stage || !window.NudgeRoomScene) return;
  stage.classList.remove("is-study-hall");
  const userId = firebase.auth().currentUser?.uid || null;
  const scene = window.NudgeRoomScene.buildScene({
    members: activeWebRoom ? activeWebRoomMembers : [],
    viewerId: userId,
    memberLimit: activeWebRoom?.memberLimit,
  });
  const count = $("[data-room-stage-count]");
  const detail = $("[data-room-stage-detail]");
  const seatButton = $("[data-room-seat-toggle]");
  const leaveButton = $("[data-room-leave]");
  if (count) {
    count.textContent = !activeWebRoom
      ? "選擇活動房"
      : scene.viewerApproved
        ? `${scene.approvedCount} 位夥伴 · ${scene.focusingCount} 位專注中`
        : "資格確認中";
  }
  if (seatButton) {
    seatButton.hidden = !scene.viewerApproved;
    seatButton.disabled = webRoomCommandPending;
    seatButton.textContent = scene.viewerSeated ? "起身離座" : "入座";
    seatButton.dataset.nextPresence = scene.viewerSeated ? "offline" : "resting";
  }
  if (leaveButton) {
    leaveButton.hidden = !activeWebRoom || !activeWebRoomMember;
    leaveButton.disabled = webRoomCommandPending;
  }
  if (!activeWebRoom) {
    window.NudgeStudyHall?.stop();
    stage.innerHTML = `<p class="room-inline-empty">選擇房間後，座位會在這裡出現。</p>`;
    if (detail) detail.textContent = "";
    return;
  }
  if (!scene.viewerApproved) {
    window.NudgeStudyHall?.stop();
    stage.innerHTML = `<p class="room-inline-empty">房間管理者核准你的資格後，才會看見房內座位。</p>`;
    if (detail) detail.textContent = "";
    return;
  }
  window.NudgeStudyHall?.render({ db, room: activeWebRoom, scene, stage, detail });
}

async function setOwnWebRoomPresence(presenceStatus) {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom || !presenceStatus) return;
  if (activeWebRoomMember?.approvalStatus !== "approved") {
    throw new Error("成員資格尚未核准");
  }
  if (activeWebRoomMember.presenceStatus === presenceStatus) return;
  await db.collection("rooms").doc(activeWebRoom.id)
    .collection("members").doc(userId)
    .update({ presenceStatus, updatedAt: new Date().toISOString() });
}

async function publishOwnWebRoomPresenceBestEffort(nextStatus) {
  const presence = window.NudgeRoomScene?.presenceAfterTransition(nextStatus);
  try {
    await setOwnWebRoomPresence(presence);
  } catch (error) {
    console.warn("Room activity was accepted, but presence was not updated:", error);
  }
}

async function leaveWebRoom() {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom) throw new Error("尚未選擇活動房");
  const decision = window.NudgeRoomScene.leaveDecision({
    room: activeWebRoom,
    viewerId: userId,
    sessionStatus: activeWebRoomSession?.status || null,
  });
  if (!decision.allowed) {
    throw new Error(({
      session_running: "請先完成或取消自己進行中的活動，再離開房間",
      owner_must_transfer: "房內還有其他成員，請先移交房主再離開",
    })[decision.reason] || "目前無法離開這個房間");
  }
  const roomName = activeWebRoom.name || "活動房";
  const confirmText = decision.mode === "close"
    ? `你是最後一位成員，離開會關閉「${roomName}」，歷程會保留。確定嗎？`
    : `確定離開「${roomName}」嗎？離開後將無法再讀取房內訊息。`;
  if (!window.confirm(confirmText)) return;
  const roomRef = db.collection("rooms").doc(activeWebRoom.id);
  const now = new Date().toISOString();
  if (activeWebRoomMember?.approvalStatus === "approved") {
    // The leave event must be written while this member is still approved.
    await recordWebRoomEventBestEffort(
      roomRef,
      buildWebRoomEvent("leave", `${activeWebRoomMember.displayName || "成員"} 離開房間`),
    );
  }
  if (decision.mode === "close") {
    await roomRef.update({ status: "closed", updatedAt: now });
  } else {
    const batch = db.batch();
    batch.update(roomRef, {
      memberIds: firebase.firestore.FieldValue.arrayRemove(userId),
      updatedAt: now,
    });
    batch.delete(roomRef.collection("members").doc(userId));
    await batch.commit();
  }
  // Drop every room-scoped listener and cached record immediately instead of
  // waiting for the room list snapshot to notice the removal.
  resetWebRoomState();
  toast(decision.mode === "close" ? "房間已關閉" : "已離開房間");
}

function resetWebRoomState() {
  activeWebRoom = null;
  activeWebRoomMember = null;
  activeWebRoomMembers = [];
  activeWebRoomSession = null;
  activeWebRoomContribution = null;
  webRoomCommandPending = false;
  webRoomChatSending = false;
  stopWebRoomDetailListeners();
  renderWebRoomChatContext();
  renderWebRoomMembers();
  renderWebRoomSessionPanel();
}

async function runWebRoomCommand(command, fallbackMessage) {
  if (webRoomCommandPending) return;
  webRoomCommandPending = true;
  renderWebRoomSessionPanel();
  renderWebRoomScene();
  try {
    await command();
  } catch (error) {
    toast(error.message || fallbackMessage);
  } finally {
    webRoomCommandPending = false;
    renderWebRoomSessionPanel();
    renderWebRoomScene();
  }
}

function bindWebRoomSceneControls() {
  const seatButton = $("[data-room-seat-toggle]");
  if (seatButton && seatButton.dataset.bound !== "true") {
    seatButton.dataset.bound = "true";
    seatButton.addEventListener("click", () => {
      runWebRoomCommand(
        () => setOwnWebRoomPresence(seatButton.dataset.nextPresence),
        "座位狀態更新失敗",
      );
    });
  }
  const leaveButton = $("[data-room-leave]");
  if (leaveButton && leaveButton.dataset.bound !== "true") {
    leaveButton.dataset.bound = "true";
    leaveButton.addEventListener("click", () => {
      runWebRoomCommand(leaveWebRoom, "離開房間失敗");
    });
  }
}

function renderWebRoomMembers() {
  renderWebRoomScene();
  const list = $("[data-room-member-list]");
  if (!list) return;
  const userId = typeof firebase === "undefined" ? null : firebase.auth().currentUser?.uid;
  const isOwner = Boolean(userId && activeWebRoom?.ownerId === userId && activeWebRoomMember?.approvalStatus === "approved");
  const safetyManage = $("[data-safety-room-manage]");
  if (safetyManage) {
    safetyManage.hidden = !isOwner;
    if (isOwner) safetyManage.href = `rooms.html?room=${encodeURIComponent(activeWebRoom.id)}&view=manage`;
  }
  window.NudgeSafety?.setRoomManagement?.(isOwner ? activeWebRoom.id : null, userId);
  if (activeWebRoom && activeWebRoomMember?.approvalStatus !== "approved") {
    list.innerHTML = `<p class="room-inline-empty">成員資格核准後才能查看夥伴與管理資訊。</p>`;
    return;
  }
  if (!activeWebRoomMembers.length) {
    list.innerHTML = `<p class="room-inline-empty">尚未載入成員資料。</p>`;
    return;
  }
  list.innerHTML = activeWebRoomMembers.map(member => {
    const displayName = escapeHtml(member.displayName || "自律夥伴");
    const role = member.role === "owner" ? "房主" : "成員";
    const approval = member.approvalStatus === "approved" ? "已核准" : "待審核";
    const presence = {
      studying: "活動中",
      resting: "休息中",
      offline: "離線",
    }[member.presenceStatus] || "離線";
    const actions = isOwner && member.memberId !== userId
      ? `<div class="room-member-actions">
          ${member.approvalStatus === "approved"
            ? `<button type="button" data-room-transfer-owner="${escapeHtml(member.memberId)}">移交房主</button>`
            : ""}
          <button type="button" data-room-remove-member="${escapeHtml(member.memberId)}">移除</button>
        </div>`
      : "";
    return `<article class="room-member-row">
      <div><strong>${displayName}</strong><span>${role} · ${approval} · ${presence}</span></div>
      ${member.memberId !== userId && window.NudgeSafety ? `<div class="room-member-actions">
        <button type="button" data-safety-block="${escapeHtml(member.memberId)}">封鎖</button>
        <button type="button" data-safety-report-profile="${escapeHtml(member.memberId)}">檢舉暱稱</button>
        ${member.approvalStatus === "approved" ? `<a class="w-btn" href="thanks-cards.html?to=${encodeURIComponent(member.memberId)}&amp;room=${encodeURIComponent(activeWebRoom.id)}">送感謝卡</a>` : ""}
      </div>` : ""}
      ${actions}
    </article>`;
  }).join("");
  $$("[data-room-transfer-owner]", list).forEach(button => {
    button.addEventListener("click", () => {
      transferWebRoomOwnership(button.dataset.roomTransferOwner)
        .catch(error => toast(error.message || "房主移交失敗"));
    });
  });
  $$("[data-room-remove-member]", list).forEach(button => {
    button.addEventListener("click", () => {
      if (window.NudgeSafety) {
        window.NudgeSafety.removeContent(button, activeWebRoom.id, button.dataset.roomRemoveMember, "remove");
        return;
      }
      removeWebRoomMember(button.dataset.roomRemoveMember)
        .catch(error => toast(error.message || "移除成員失敗"));
    });
  });
}

function renderWebRoomChatPreview(userId) {
  const list = $("[data-room-message-list]");
  if (!list || !hiddenWebRoomPreview) return;
  const latest = activeWebRoomMessages.find(message => !hiddenWebRoomPreview.has(message.id));
  list.innerHTML = latest
    ? `<article class="room-message${latest.senderId === userId ? " mine" : ""}">
        <strong>${escapeHtml(latest.senderName || "自律夥伴")}</strong>
        <p>${escapeHtml(latest.text || "")}</p>
      </article>`
    : `<p class="room-inline-empty">沒有可顯示的訊息。</p>`;
}

function listenToWebRoomInteractions(roomId) {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !roomId) return;
  stopWebRoomInteractionListeners();
  if (isWebRoomChatPage()) {
    window.NudgeChat?.start({
      room: db.collection("rooms").doc(roomId),
      userId,
      nickname: () => firebase.auth().currentUser?.uid === userId ? currentWebUserData?.nickname : null,
      isOwner: () => activeWebRoom?.ownerId === userId,
      members: () => activeWebRoomMembers,
      notify: toast,
      send: (text, type) => sendWebRoomMessageOnce(text, type),
    });
  } else if (!isWebRoomChatPage()) {
    webRoomHiddenPreviewSub = db.collection("rooms").doc(roomId)
      .collection("chat_hidden").doc(userId).collection("chat_hidden_messages")
      .onSnapshot(snapshot => {
        hiddenWebRoomPreview = new Set(snapshot.docs.map(doc => doc.id));
        renderWebRoomChatPreview(userId);
        renderWebRoomUnread();
      }, () => {
        hiddenWebRoomPreview = null;
        const list = $("[data-room-message-list]");
        if (list) list.textContent = "無法確認隱藏設定，暫時不顯示預覽。";
      });
  }
  const roomMessageQuery = db.collection("rooms").doc(roomId)
    .collection("messages").orderBy("createdAt", "desc").limit(60);
  function showMessages(messages) {
      activeWebRoomMessages = messages;
      const list = $("[data-room-message-list]");
      if (isWebRoomChatPage() && window.NudgeChat) {
        window.NudgeChat.render(messages);
      } else if (list) {
        renderWebRoomChatPreview(userId);
      }
      const newest = messages[0];
      const announcement = $("[data-room-chat-announcement]");
      if (announcement && webRoomLastAnnouncedMessageId && newest &&
          newest.id !== webRoomLastAnnouncedMessageId && newest.senderId !== userId) {
        announcement.textContent = `${newest.senderName || "夥伴"} 傳來新訊息`;
      }
      webRoomLastAnnouncedMessageId = newest?.id || null;
      renderWebRoomUnread();
      markWebRoomMessagesRead();
  }
  function messageError(error) {
    console.warn("Room message sync failed:", error);
    showMessages([]);
    const list = $("[data-room-message-list]");
    if (list) list.innerHTML = `<p class="room-inline-empty">訊息暫時無法同步，請檢查連線後重試。</p>`;
  }
  if (window.NudgeSafety) {
    webRoomMessagesSub = window.NudgeSafety.watchMessages(roomMessageQuery, roomId, showMessages, messageError);
  } else {
    webRoomMessagesSub = roomMessageQuery.onSnapshot(snapshot => showMessages(
      snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }))), messageError);
  }

  webRoomReadMarkerSub = db.collection("room_read_markers")
    .doc(window.NudgeRoomReadState.markerId(roomId, userId))
    .onSnapshot(snapshot => {
      const data = snapshot.exists ? snapshot.data() : null;
      activeWebRoomReadMarker =
        data && data.userId === userId && data.roomId === roomId ? data : null;
      renderWebRoomUnread();
      if (!activeWebRoomReadMarker) markWebRoomMessagesRead();
    }, error => console.warn("Room read marker sync failed:", error));

  const eventsQuery = db.collection("rooms").doc(roomId)
    .collection("events").orderBy("createdAt", "desc").limit(40);
  function showRoomEvents(events) {
      const list = $("[data-room-event-list]");
      if (!list) return;
      list.innerHTML = events.length
        ? events.map(event => `
          <article class="room-event-row">
            <span>${escapeHtml(event.type || "system")}</span>
            <p>${escapeHtml(event.text || "")}</p>
          </article>`).join("")
        : `<p class="room-inline-empty">活動歷程會在這裡同步顯示。</p>`;
  }
  const eventError = error => console.warn("Room event sync failed:", error);
  webRoomEventsSub = window.NudgeSafety
    ? window.NudgeSafety.watchMessages(eventsQuery, roomId, showRoomEvents, eventError, "roomEvents")
    : eventsQuery.onSnapshot(snapshot => showRoomEvents(snapshot.docs.map(doc => doc.data())), eventError);
}

function buildWebRoomEvent(type, text) {
  const userId = firebase.auth().currentUser?.uid;
  if (!userId || !activeWebRoom || !activeWebRoomMember) {
    throw new Error("尚未載入房間成員身分");
  }
  const now = new Date().toISOString();
  const eventId = `event_${userId}_${webUniqueSuffix()}`.replaceAll("/", "_");
  return {
    id: eventId,
    roomId: activeWebRoom.id,
    actorId: userId,
    actorName: String(activeWebRoomMember.displayName || "自律夥伴").slice(0, 40),
    text: String(text || "").slice(0, 500),
    type,
    createdAt: now,
  };
}

async function writeWebRoomEvent(type, text) {
  if (!db || !activeWebRoom) throw new Error("尚未選擇活動房");
  const event = buildWebRoomEvent(type, text);
  await db.collection("rooms").doc(activeWebRoom.id)
    .collection("events").doc(event.id).set(event);
}

async function sendWebRoomMessage(rawText, type = "text") {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom) throw new Error("尚未選擇活動房");
  if (activeWebRoomMember?.approvalStatus !== "approved") {
    throw new Error("成員資格尚未核准");
  }
  const text = String(rawText || "").trim();
  if (!text) throw new Error("請輸入訊息");
  const now = new Date().toISOString();
  const messageId = `message_${userId}_${webUniqueSuffix()}`.replaceAll("/", "_");
  const senderName = String(activeWebRoomMember.displayName || "自律夥伴")
    .slice(0, 40);
  const roomRef = db.collection("rooms").doc(activeWebRoom.id);
  const message = {
      id: messageId,
      roomId: activeWebRoom.id,
      senderId: userId,
      senderName,
      text: text.slice(0, 500),
      type,
      createdAt: now,
    };
  const event = buildWebRoomEvent(
    type === "sticker" ? "sticker" : "message",
    type === "sticker" ? `${senderName} 送出鼓勵貼圖 ${text}` : `${senderName} 傳送了一則訊息`,
  );
  const context = window.NudgeChat?.messageContext() || {};
  const throttle = roomRef.collection("chat_throttles").doc(userId);
  await db.runTransaction(async transaction => {
    const previous = (await transaction.get(throttle)).data();
    transaction.set(roomRef.collection("messages").doc(messageId), { ...message, ...context });
    transaction.set(roomRef.collection("events").doc(event.id), event);
    transaction.set(throttle, {
      userId,
      messageId,
      t0: previous?.t1 ?? null,
      t1: previous?.t2 ?? null,
      t2: previous?.t3 ?? null,
      t3: previous?.t4 ?? null,
      t4: firebase.firestore.FieldValue.serverTimestamp(),
    });
  });
  window.NudgeChat?.clearComposer(roomRef.id);
}

function bindWebRoomInteractionControls() {
  const sendButton = $("[data-room-message-send]");
  const input = $("[data-room-message-input]");
  if (sendButton && sendButton.dataset.bound !== "true") {
    sendButton.dataset.bound = "true";
    const submit = () => sendWebRoomMessageOnce(input?.value || "", "text", () => {
      if (input) input.value = "";
    });
    sendButton.addEventListener("click", submit);
    input?.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        submit();
      }
    });
  }
  const encouragementList = $("[data-room-encouragements]");
  if (encouragementList && !encouragementList.childElementCount) {
    encouragementList.innerHTML = window.NudgeRoomReadState.encouragements
      .map(item => `<button type="button" data-room-encouragement="${escapeHtml(item.key)}" disabled>${escapeHtml(item.text)}</button>`)
      .join("");
  }
  $$("[data-room-sticker], [data-room-encouragement]").forEach(button => {
    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      const fixed = window.NudgeRoomReadState.encouragements
        .find(item => item.key === button.dataset.roomEncouragement);
      sendWebRoomMessageOnce(fixed?.text || button.dataset.roomSticker, "sticker");
    });
  });
}

// One send at a time: rapid clicks, Enter repeats and sticker taps cannot
// create duplicate messages while a write is in flight.
async function sendWebRoomMessageOnce(text, type, onSent) {
  if (webRoomChatSending) return;
  webRoomChatSending = true;
  renderWebRoomChatContext();
  try {
    await sendWebRoomMessage(text, type);
    onSent?.();
  } catch (error) {
    toast(error.message || "訊息傳送失敗");
  } finally {
    webRoomChatSending = false;
    renderWebRoomChatContext();
  }
}

async function transferWebRoomOwnership(newOwnerId) {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom || activeWebRoom.ownerId !== userId) {
    throw new Error("只有房主可以移交");
  }
  const nextOwner = activeWebRoomMembers.find(
    member => member.memberId === newOwnerId && member.approvalStatus === "approved",
  );
  if (!nextOwner || newOwnerId === userId || nextOwner.role === "owner") {
    throw new Error("新房主必須是另一位已核准成員");
  }
  const roomRef = db.collection("rooms").doc(activeWebRoom.id);
  const batch = db.batch();
  const now = new Date().toISOString();
  batch.update(roomRef, {
    ownerId: newOwnerId,
    ownerName: nextOwner.displayName,
    updatedAt: now,
  });
  batch.update(roomRef.collection("members").doc(userId), {
    role: "member",
    updatedAt: now,
  });
  batch.update(roomRef.collection("members").doc(newOwnerId), {
    role: "owner",
    updatedAt: now,
  });
  const event = buildWebRoomEvent(
    "system",
    `房主已移交給 ${nextOwner.displayName}`,
  );
  batch.set(roomRef.collection("events").doc(event.id), event);
  await batch.commit();
  toast("房主已完成移交");
}

async function removeWebRoomMember(memberId) {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom || activeWebRoom.ownerId !== userId) {
    throw new Error("只有房主可以移除成員");
  }
  const target = activeWebRoomMembers.find(member => member.memberId === memberId);
  if (!target || memberId === userId || target.role === "owner") {
    throw new Error("不能移除自己或目前房主");
  }
  const roomRef = db.collection("rooms").doc(activeWebRoom.id);
  const batch = db.batch();
  batch.update(roomRef, {
    memberIds: firebase.firestore.FieldValue.arrayRemove(memberId),
    lastRemovedMemberId: memberId,
    updatedAt: new Date().toISOString(),
  });
  batch.delete(roomRef.collection("members").doc(memberId));
  if (target.approvalStatus === "approved") {
    batch.set(roomRef.collection("removed").doc(memberId), {
      userId: memberId, removedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  }
  const event = buildWebRoomEvent(
    "system",
    `${target.displayName || "成員"} 已被移出房間`,
  );
  batch.set(roomRef.collection("events").doc(event.id), event);
  await batch.commit();
  toast("成員已移除");
}

function selectWebRoom(roomId, room) {
  if (activeWebRoom?.id !== roomId) window.NudgeVoiceRoom?.sync(null);
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !roomId) return;
  activeWebRoom = { ...room, id: roomId };
  activeWebRoomMember = null;
  activeWebRoomMembers = [];
  activeWebRoomSession = null;
  activeWebRoomContribution = null;
  stopWebRoomDetailListeners();
  renderWebRoomMembers();
  renderWebRoomChatContext();
  $$("[data-room-id]").forEach(button => {
    button.classList.toggle("active", button.dataset.roomId === roomId);
  });
  if (isWebRoomChatPage()) {
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomId);
    window.history.replaceState(null, "", url);
  }
  webRoomMemberSub = db.collection("rooms").doc(roomId)
    .collection("members")
    .onSnapshot(snapshot => {
      activeWebRoomMembers = snapshot.docs.map(doc => ({
        ...doc.data(),
        memberId: doc.id,
      }));
      activeWebRoomMember =
        activeWebRoomMembers.find(member => member.memberId === userId) || null;
      renderWebRoomMembers();
      renderWebRoomChatContext();
      renderWebRoomSessionPanel();
      if (activeWebRoomMember?.approvalStatus !== "approved") {
        if (webRoomSessionsSub) webRoomSessionsSub();
        webRoomSessionsSub = null;
        stopWebRoomInteractionListeners();
        stopWebRoomResonanceListeners();
        return;
      }
      listenToWebRoomResonance(roomId);
      if (!webRoomContributionsSub) {
        webRoomContributionsSub = db.collection("room_contributions")
          .where("actorUserId", "==", userId)
          .onSnapshot(snapshot => {
            const contributions = snapshot.docs
              .map(doc => ({ ...doc.data(), contributionId: doc.id }))
              .filter(contribution => contribution.roomId === roomId)
              .sort((a, b) =>
                String(b.createdAt || "").localeCompare(
                  String(a.createdAt || ""),
                ));
            activeWebRoomContribution = contributions[0] || null;
            renderWebRoomSessionPanel();
          }, error => {
            console.warn("Activity Ledger contribution sync failed:", error);
            toast("團體進度同步失敗");
          });
      }
      if (!webRoomMessagesSub || !webRoomEventsSub) {
        listenToWebRoomInteractions(roomId);
      }
      if (webRoomSessionsSub) return;
      webRoomSessionsSub = db.collection("activity_sessions")
        .where("actorUserId", "==", userId)
        .onSnapshot(snapshot => {
          const sessions = snapshot.docs
            .flatMap(doc => {
              try {
                return [window.NudgeRoomActivitySessionContract
                  .fromCanonicalLedger(
                    doc.data(),
                    roomId,
                    roomSessionTargetValue(activeWebRoom),
                  )];
              } catch (_) {
                return [];
              }
            })
            .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
          activeWebRoomSession =
            sessions.find(
              session => session.sessionId === activeWebRoomMember?.activeSessionId,
            ) ||
            sessions.find(session => ["completed", "cancelled"].includes(session.status)) ||
            null;
          renderWebRoomSessionPanel();
        }, error => {
          console.warn("Activity session sync failed:", error);
          toast("活動紀錄同步失敗");
        });
    }, error => {
      // A removed member loses read access; clear the stale room instead of
      // leaving its last snapshot on screen.
      console.warn("Room membership sync failed:", error);
      $$("[data-room-id]").forEach(button => {
        if (button.dataset.roomId === roomId) button.remove();
      });
      const roomList = $("[data-room-list]");
      if (roomList && !$("[data-room-id]", roomList)) {
        roomList.innerHTML = `<div class="room-empty-state"><strong>你已不在這個房間</strong><p>房間資料已從這個畫面移除。</p></div>`;
      }
      resetWebRoomState();
      toast("你已無法存取這個房間");
    });
  renderWebRoomSessionPanel();
}

function listenToWebRooms(userId) {
  const list = $("[data-room-list]");
  if (!db || !list || !userId) return;
  const isRoomIndex = document.body.dataset.page === "rooms";
  bindWebRoomInteractionControls();
  bindWebRoomSceneControls();
  if (document.body.dataset.roomReadVisibilityBound !== "true") {
    document.body.dataset.roomReadVisibilityBound = "true";
    document.addEventListener("visibilitychange", markWebRoomMessagesRead);
  }
  if (webRoomsSub) webRoomsSub();
  webRoomsSub = db.collection("rooms")
    .where("memberIds", "array-contains", userId)
    .onSnapshot(snapshot => {
      const rooms = snapshot.docs
        .map(doc => ({ ...doc.data(), id: doc.id }))
        .filter(room => room.status !== "closed")
        .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
      if (!rooms.length) {
        list.innerHTML = '<p class="room-inline-empty">你還沒有加入房間。</p>';
        resetWebRoomState();
        return;
      }
      list.innerHTML = rooms.map(room => isRoomIndex ? `
        <a class="room-list-card" href="rooms.html?room=${encodeURIComponent(room.id)}" data-room-id="${escapeHtml(room.id)}">
          <strong>${escapeHtml(room.name || "未命名活動房")}</strong>
          <small>${escapeHtml(roomTypeLabel(room))} · ${Number(room.memberIds?.length || 0)} 位成員</small>
        </a>` : `
        <button class="room-list-card${activeWebRoom?.id === room.id ? " active" : ""}" type="button" data-room-id="${escapeHtml(room.id)}">
          <span>${escapeHtml(roomTypeLabel(room))}</span>
          <strong>${escapeHtml(room.name || "未命名活動房")}</strong>
          <small>${Number(room.memberIds?.length || 0)} 位成員 · ${escapeHtml(room.joinMode === "approval" ? "加入需審核" : "開放加入")}</small>
        </button>`).join("");
      $$("button[data-room-id]", list).forEach(button => {
        button.addEventListener("click", () => {
          const room = rooms.find(item => item.id === button.dataset.roomId);
          if (room) selectWebRoom(room.id, room);
        });
      });
      const requestedRoomId = new URLSearchParams(window.location.search).get("room");
      const selected = rooms.find(room => room.id === activeWebRoom?.id) ||
        rooms.find(room => room.id === requestedRoomId) ||
        (isRoomIndex ? null : rooms[0]);
      if (!selected) {
        if (requestedRoomId) list.insertAdjacentHTML("afterbegin", '<p class="room-inline-empty" role="status">這間房目前無法開啟。</p>');
        resetWebRoomState();
        return;
      }
      if (window.NudgeVoiceRoom && activeWebRoom?.id === selected.id && activeWebRoomMember) {
        activeWebRoom = selected;
        renderWebRoomSessionPanel();
        renderWebRoomMembers();
      } else {
        selectWebRoom(selected.id, selected);
      }
    }, error => {
      console.warn("Room list sync failed:", error);
      resetWebRoomState();
      list.innerHTML = `<div class="room-empty-state"><strong>無法同步活動房</strong><p>請確認登入狀態或稍後重試。</p></div>`;
    });
}

async function startWebRoomSession() {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom) throw new Error("尚未選擇活動房");
  if (activeWebRoomMember?.approvalStatus !== "approved") {
    throw new Error("成員資格尚未核准");
  }
  if (roomUsesTrustedHealthAdapter(activeWebRoom)) {
    throw new Error("健康型房間只能從 App 的受信任健康來源同步");
  }
  const contract = await loadRoomActivitySessionContract();
  const safeIdentity = `${userId}_${activeWebRoom.id}_${webUniqueSuffix()}`.replaceAll("/", "_");
  const session = contract.start({
    sessionId: safeIdentity,
    roomId: activeWebRoom.id,
    actorId: userId,
    activityKind: roomActivityKind(activeWebRoom),
    metricUnit: roomMetricUnit(activeWebRoom),
    targetValue: roomSessionTargetValue(activeWebRoom),
    source: "web",
    now: new Date(),
  });
  const roomRef = db.collection("rooms").doc(activeWebRoom.id);
  const event = buildWebRoomEvent(
    "start",
    `${activeWebRoomMember.displayName || "成員"} 開始活動`,
  );
  await recordWebRoomLedgerTransition({
    session,
    nextStatus: "active",
  });
  await recordWebRoomEventBestEffort(roomRef, event);
  await publishOwnWebRoomPresenceBestEffort("active");
  toast("已開始你的活動紀錄");
}

async function transitionWebRoomSession(nextStatus) {
  const userId = firebase.auth().currentUser?.uid;
  if (!db || !userId || !activeWebRoom || !activeWebRoomSession) {
    throw new Error("目前沒有可更新的活動");
  }
  if (roomUsesTrustedHealthAdapter(activeWebRoom)) {
    throw new Error("健康型房間只能從 App 的受信任健康來源同步");
  }
  const contract = await loadRoomActivitySessionContract();
  const metricInput = $("[data-room-metric-value]");
  const metricValue = Number(metricInput?.value ?? activeWebRoomSession.metricValue);
  const next = contract.transition(activeWebRoomSession, {
    actorId: userId,
    nextStatus,
    metricValue,
    now: new Date(),
  });
  const roomRef = db.collection("rooms").doc(activeWebRoom.id);
  const event = buildWebRoomEvent(
    nextStatus === "completed"
      ? "complete"
      : nextStatus === "paused"
        ? "pause"
        : nextStatus === "cancelled"
          ? "cancel"
          : "start",
    `${activeWebRoomMember.displayName || "成員"} ${roomSessionStatusLabel(nextStatus)}`,
  );
  await recordWebRoomLedgerTransition({
    session: next,
    previousStatus: activeWebRoomSession.status,
    nextStatus,
  });
  await recordWebRoomEventBestEffort(roomRef, event);
  await publishOwnWebRoomPresenceBestEffort(nextStatus);
  toast(nextStatus === "completed" ? "這輪活動已完成" : "活動狀態已同步");
}

function stopFamilyInteractionListeners() {
  if (familyEncouragementSub) familyEncouragementSub();
  if (familyGoalSub) familyGoalSub();
  if (familySummarySub) familySummarySub();
  if (familyOutcomeSub) familyOutcomeSub();
  if (familyMemoriesSub) familyMemoriesSub();
  familyEncouragementSub = null;
  familyGoalSub = null;
  familySummarySub = null;
  familyOutcomeSub = null;
  familyMemoriesSub = null;
  currentFamilyRelationshipOutcome = null;
  currentFamilyRelationshipMemories = [];
}

function relationshipSelectionKey(scope, userId) {
  return `nudgeSelected${scope === "family" ? "Family" : "Group"}:${userId}`;
}

function relationshipMembershipDocumentId(scopeType, scopeId, userId) {
  return window.NudgeRelationshipMembershipContract.documentId(
    scopeType,
    scopeId,
    userId,
  );
}

function activeWebMembership(scopeType, scopeId, userId) {
  if (!scopeId || !userId) return null;
  return window.NudgeRelationshipMembershipContract?.activeFor(
    formalWebMemberships,
    scopeType,
    scopeId,
    userId,
  ) || null;
}

function buildWebRelationshipMembership({
  scopeType,
  scopeId,
  scopeName,
  userId,
  role,
  status = "active",
  endedBy = null,
  now = new Date().toISOString(),
}) {
  const membershipId = relationshipMembershipDocumentId(
    scopeType,
    scopeId,
    userId,
  );
  return {
    schemaVersion: 1,
    membershipId,
    scopeType,
    scopeId,
    scopeName,
    userId,
    role,
    status,
    createdAt: now,
    updatedAt: now,
    ...(status === "active" ? { activeFrom: now } : {}),
    ...(status === "ended"
      ? { activeUntil: now, endedBy: endedBy || userId }
      : {}),
  };
}

function activateWebFamilyLink(link, userId) {
  const changed = activeFamilyLink?.id !== link?.id;
  const consentChanged = ["summary", "weeklyReport", "taskCategories", "healthTrends"]
    .some(key => (activeFamilyLink?.consentScopes?.[key] === true)
      !== (link?.consentScopes?.[key] === true));
  activeFamilyLink = link || null;
  window.activeFamilyLink = activeFamilyLink;
  window.linkedChildUid =
    activeWebMembership("family", activeFamilyLink?.id, userId)?.role ===
      "guardian"
      ? activeFamilyLink.childId
      : null;
  if (changed) {
    stopFamilyInteractionListeners();
    currentFamilySummary = null;
    if (activeFamilyLink) listenToFamilyInteractions(activeFamilyLink.id);
  } else if (activeFamilyLink && consentChanged && !familySummarySub) {
    listenToFamilySummary(activeFamilyLink.id);
  }
  renderWebRelationshipContextSwitcher(userId);
  renderFamilyLinkState();
  renderFamilyReportState();
  renderFamilyRelationshipOutcome();
  if (currentWebUserData) updateSidebarProfile(currentWebUserData);
}

function reconcileWebFamilyRelationships(userId) {
  activeFamilyLinks =
    window.NudgeRelationshipMembershipContract.filterParents(
      discoveredFamilyLinks,
      formalWebMemberships,
      "family",
      userId,
    );
  if (activeFamilyLinks.length === 0) {
    activateWebFamilyLink(null, userId);
    return;
  }
  const selectedId = localStorage.getItem(
    relationshipSelectionKey("family", userId),
  );
  const selected =
    activeFamilyLinks.find(link => link.id === selectedId) ||
    activeFamilyLinks[0];
  activateWebFamilyLink(selected, userId);
}

function reconcileWebGroupRelationships(userId, projectedGroupId = null) {
  activeWebGroups = window.NudgeRelationshipMembershipContract.filterParents(
    discoveredWebGroups,
    formalWebMemberships,
    "group",
    userId,
  );
  if (activeWebGroups.length === 0) {
    activateWebGroup(null, userId);
    return;
  }
  const selectedId = localStorage.getItem(
    relationshipSelectionKey("group", userId),
  );
  const selected =
    activeWebGroups.find(group => group.id === selectedId) ||
    activeWebGroups.find(group => group.id === projectedGroupId) ||
    activeWebGroups[0];
  activateWebGroup(selected, userId);
}

function listenToWebRelationshipMemberships(userId) {
  if (!db) return;
  if (relationshipMembershipSub) relationshipMembershipSub();
  formalWebMemberships = [];
  relationshipMembershipsLoaded = false;
  relationshipMembershipSub = db.collection("relationship_memberships")
    .where("userId", "==", userId)
    .onSnapshot(snapshot => {
      formalWebMemberships = snapshot.docs.flatMap(document => {
        try {
          return [window.NudgeRelationshipMembershipContract.parse(
            document.id,
            document.data(),
            userId,
          )];
        } catch (error) {
          console.warn("Skipping invalid formal Membership:", error);
          return [];
        }
      });
      relationshipMembershipsLoaded = true;
      reconcileWebFamilyRelationships(userId);
      reconcileWebGroupRelationships(userId, projectedWebGroupId);
      if (currentWebUserData) updateSidebarProfile(currentWebUserData);
    }, error => {
      console.error("Formal Membership listen error:", error);
      formalWebMemberships = [];
      reconcileWebFamilyRelationships(userId);
      reconcileWebGroupRelationships(userId, projectedWebGroupId);
    });
}

function listenToFamilyLink(userId) {
  if (!db) return;
  if (familyLinkSub) familyLinkSub();
  stopFamilyInteractionListeners();
  activeFamilyLink = null;
  activeFamilyLinks = [];
  discoveredFamilyLinks = [];
  familyLinkLoaded = false;
  window.activeFamilyLink = null;

  familyLinkSub = db.collection("family_links")
    .where("participantIds", "array-contains", userId)
    .onSnapshot(snapshot => {
      familyLinkLoaded = true;
      discoveredFamilyLinks = snapshot.docs
        .filter(doc => doc.data().status === "active")
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) =>
          String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")),
        );
      reconcileWebFamilyRelationships(userId);
    }, error => {
      console.error("Family link listen error:", error);
    });
}

function listenToFamilySummary(linkId) {
  familySummarySub = db.collection("family_links")
    .doc(linkId)
    .collection("summaries")
    .doc("current")
    .onSnapshot(snapshot => {
      currentFamilySummary = snapshot.exists ? snapshot.data() : null;
      renderFamilyReportState();
    }, error => {
      console.warn("Family summary listen error:", error);
      familySummarySub = null;
      currentFamilySummary = null;
      renderFamilyReportState();
    });
}

function listenToFamilyInteractions(linkId) {
  stopFamilyInteractionListeners();
  familyEncouragementSub = db.collection("family_links")
    .doc(linkId)
    .collection("encouragements")
    .orderBy("createdAt", "desc")
    .onSnapshot(snapshot => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const list = document.querySelector("[data-encourage-list]");
      if (list) {
        list.innerHTML = items.length
          ? items.map(item => `
              <article>
                <strong>${escapeHtml(item.title || "今天也辛苦了")}</strong>
                <span>${item.status === "acknowledged" ? "孩子已回應 · 羈絆 +3 XP" : "已送達孩子 App"}</span>
              </article>
            `).join("")
          : "<article><strong>尚未送出</strong><span>送出鼓勵卡後會出現在這裡。</span></article>";
      }
      const count = document.querySelector('[data-family-encouragement-count]');
      if (count) count.textContent = String(items.length);
    });

  familyGoalSub = db.collection("family_links")
    .doc(linkId)
    .collection("goals")
    .orderBy("createdAt", "desc")
    .onSnapshot(snapshot => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const pending = items.filter(item => item.status === "proposed");
      const count = document.querySelector('[data-family-goal-count]');
      if (count) count.textContent = String(pending.length);
      const latest = document.querySelector('[data-family-latest-goal]');
      if (latest) {
        latest.textContent = items.length
          ? `${items[0].title} · ${
              items[0].status === "proposed"
                ? "等待孩子決定"
                : items[0].status === "accepted"
                  ? "孩子已接受"
                  : items[0].status === "declined"
                    ? "孩子已婉拒"
                    : "已完成"
            }`
          : "目前沒有共同目標。";
      }
    });

  listenToFamilySummary(linkId);

  const outcomeRef = db.collection("relationship_outcomes")
    .doc(`family--${linkId}`);
  const clearOutcome = () => {
    familyMemoriesSub?.();
    familyMemoriesSub = null;
    currentFamilyRelationshipOutcome = null;
    currentFamilyRelationshipMemories = [];
    renderFamilyRelationshipOutcome();
  };
  familyOutcomeSub = outcomeRef.onSnapshot(snapshot => {
    if (!snapshot.exists) {
      clearOutcome();
      return;
    }
    try {
      currentFamilyRelationshipOutcome =
        window.NudgeRelationshipOutcomeContract.parseOutcome("family", linkId, snapshot.data());
    } catch (error) {
      console.warn("Ignored invalid family relationship outcome:", error);
      currentFamilyRelationshipOutcome = null;
    }
    renderFamilyRelationshipOutcome();
    familyMemoriesSub ??= outcomeRef
      .collection("memories")
      .orderBy("happenedAt", "desc")
      .limit(30)
      .onSnapshot(snapshot => {
        currentFamilyRelationshipMemories =
          window.NudgeRelationshipOutcomeContract.filterFamilyMemories(
            linkId,
            snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
          );
        renderFamilyRelationshipOutcome();
      }, error => {
        console.warn("Family memories listen error:", error);
        familyMemoriesSub = null;
        currentFamilyRelationshipMemories = [];
        renderFamilyRelationshipOutcome();
      });
  }, error => {
    console.warn("Family outcome listen error:", error);
    clearOutcome();
  });
}

function stopGroupPublicationListeners() {
  if (groupChallengeSub) groupChallengeSub();
  if (groupChallengeParticipantsSub) groupChallengeParticipantsSub();
  if (groupSchedulesSub) groupSchedulesSub();
  if (groupTemplatesSub) groupTemplatesSub();
  if (groupMemberSummariesSub) groupMemberSummariesSub();
  if (groupOutcomeSub) groupOutcomeSub();
  groupChallengeSub = null;
  groupChallengeParticipantsSub = null;
  groupSchedulesSub = null;
  groupTemplatesSub = null;
  groupMemberSummariesSub = null;
  groupOutcomeSub = null;
  activeWebGroupSummaries = [];
  activeWebGroupChallengeParticipants = [];
  currentGroupRelationshipOutcome = null;
}

function effectiveWebGroupProfile() {
  const data = currentWebUserData || {};
  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  const membership = activeWebMembership(
    "group",
    activeWebGroup?.id,
    userId,
  );
  const isMember = Boolean(membership);
  if (!isMember) {
    return {
      ...data,
      groupId: null,
      groupName: null,
      isGroupOwner: false,
    };
  }
  return {
    ...data,
    groupId: activeWebGroup.id,
    groupName: activeWebGroup.name,
    isGroupOwner: membership.role === "manager",
  };
}

function webStudyScheduleMeta(meta) {
  const display = window.NudgeGroupContract?.studyScheduleDisplay(meta) || { details: meta };
  const time = display.dateTime ? `<time datetime="${escapeHtml(display.dateTime)}">${escapeHtml(display.label)}</time>` : "";
  return time + (display.details ? `<span>${escapeHtml(display.details)}</span>` : "");
}

function canManageWebGroup() {
  const uid = typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  return Boolean(uid && activeWebGroup && activeWebMembership("group", activeWebGroup.id, uid)?.role === "manager");
}

function refreshGroupPublishControls() {
  const button = document.querySelector("[data-group-publish]");
  if (!button) return;
  const canPublish = isPreviewMode() || canManageWebGroup();
  button.disabled = !canPublish || button.hasAttribute("data-pending");
  document.querySelector("[data-group-publish-note]").textContent =
    canPublish ? "" : "發布限團體管理者";
}

function refreshCanonicalGroupUi() {
  refreshGroupPublishControls();
  const groupNameInput = document.querySelector("[data-challenge-group]");
  if (groupNameInput && activeWebGroup) {
    groupNameInput.value = activeWebGroup.name;
  }
  const heroCount = document.querySelector(".hero-card [data-count]");
  if (
    heroCount &&
    (window.location.pathname.includes("groups-challenge") ||
      window.location.pathname.endsWith("/groups.html"))
  ) {
    heroCount.textContent = String(activeWebGroup?.memberIds?.length || 0);
  }
  const groupSummary = document.querySelector("[data-group-summary]");
  if (groupSummary) {
    groupSummary.textContent = activeWebGroup
      ? `${activeWebGroup.memberIds?.length || 0} 位成員`
      : "建立或加入團體後即可查看活動";
  }
  if (currentWebUserData) {
    updateSidebarProfile(effectiveWebGroupProfile());
    renderWebGrowthTracks(currentWebUserData, false);
  }
  renderCanonicalGroupOverview();
  renderCanonicalWebGroupMembers();
  renderCanonicalGroupRanking();
  renderGroupRelationshipOutcome();
}

function renderCanonicalGroupOverview() {
  if (!document.querySelector("[data-group-publications]")) return;
  const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
  const canReadPublications = isPreviewMode() || Boolean(activeWebGroup);
  const challenge = canReadPublications ? store.challenge || null : null;
  const schedules = canReadPublications && Array.isArray(store.studySchedules)
    ? store.studySchedules
    : [];
  const templates = canReadPublications && Array.isArray(store.groupTemplates)
    ? store.groupTemplates
    : [];

  const challengeList = document.querySelector("[data-group-challenge-list]");
  if (challengeList) {
    const challengeId = challenge?.challengeId || null;
    const participants = challengeId
      ? activeWebGroupChallengeParticipants.filter(
          item => item.challengeId === challengeId,
        )
      : [];
    const completedCount = participants.filter(
      item => item.status === "completed",
    ).length;
    const userId =
      typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
    const mine = participants.find(item => item.memberId === userId);
    const participationCopy = mine
      ? mine.status === "completed"
        ? "你已完成這次挑戰"
        : `你的進度 ${Number(mine.completedDays || 0)} / ${Number(mine.totalDays || challenge?.days || 0)} 天`
      : "由你自己決定是否參加";
    challengeList.innerHTML = challenge
      ? `<article><strong>${escapeHtml(challenge.type || "自律挑戰")} · ${escapeHtml(challenge.days || 0)} 天</strong><span>${escapeHtml(challenge.groupName || activeWebGroup?.name || "目前團體")}｜${participants.length} 人參加、${completedCount} 人完成｜${escapeHtml(participationCopy)}</span><small>團體進度不另發個人 XP／自律幣；目標獎勵待團體結算。</small>${challenge.schemaVersion === 2 && !mine ? '<button class="button primary" type="button" data-join-current-challenge>我要參加</button>' : challenge.schemaVersion !== 2 ? '<small>此為舊版挑戰，請管理者重新發布後再參加。</small>' : ""}</article>`
      : "<article><strong>尚未發布</strong><span></span></article>";
    challengeList
      .querySelector("[data-join-current-challenge]")
      ?.addEventListener("click", async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await joinCanonicalWebGroupChallenge(challenge);
          toast("已參加挑戰；App 會同步匯入每日任務");
        } catch (error) {
          console.error(error);
          button.disabled = false;
          toast(error.message || "參加挑戰失敗");
        }
      });
  }

  const scheduleList = document.querySelector("[data-group-schedule-list]");
  if (scheduleList) {
    scheduleList.innerHTML = schedules.length
      ? schedules
          .map(
            schedule =>
              `<article class="group-schedule-row"><div><strong>${escapeHtml(schedule.title || "讀書時段")}</strong>${webStudyScheduleMeta(schedule.meta)}</div></article>`,
          )
          .join("")
      : "<article><strong>尚未排程</strong><span></span></article>";
  }

  const templateList = document.querySelector("[data-group-template-list]");
  if (templateList) {
    templateList.innerHTML = templates.length
      ? templates
          .map(
            template =>
              `<article><strong>${escapeHtml(template.type || "自律")} · ${escapeHtml(template.days || 0)} 天</strong><span>${escapeHtml(template.effort || "未設定核心任務")}｜${escapeHtml(template.strategy || "未設定準備策略")}</span></article>`,
          )
          .join("")
      : "<article><strong>尚未發布</strong><span></span></article>";
  }
}

function syncCanonicalGroupPublicationsToLocal({
  challenge,
  schedules,
  templates,
} = {}) {
  const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
  if (challenge !== undefined) {
    if (challenge) store.challenge = challenge;
    else delete store.challenge;
  }
  if (schedules !== undefined) {
    store.studySchedules = schedules;
    if (window.location.pathname.includes("groups-study-schedule")) {
      const count = document.querySelector(".hero-card [data-count]");
      if (count) count.textContent = String(schedules.length);
    }
  }
  if (templates !== undefined) {
    store.groupTemplates = templates;
    if (window.location.pathname.includes("groups-templates")) {
      const count = document.querySelector(".hero-card [data-count]");
      if (count) count.textContent = String(templates.length);
    }
  }
  localStorage.setItem("nudgeWebTools", JSON.stringify(store));
  renderCanonicalGroupOverview();

  if (typeof window.renderSavedList === "function") {
    window.renderSavedList(
      "[data-study-list]",
      "studySchedules",
      "<article><strong>尚未排程</strong><span>新增讀書時段後會出現在這裡。</span></article>",
    );
  }
  if (typeof window.renderCanonicalGroupTemplates === "function") {
    window.renderCanonicalGroupTemplates(templates ?? store.groupTemplates ?? []);
  }
}

function clearCanonicalGroupPublications() {
  syncCanonicalGroupPublicationsToLocal({
    challenge: null,
    schedules: [],
    templates: [],
  });
}

function listenToGroupPublications(groupId) {
  stopGroupPublicationListeners();
  const groupRef = db.collection("groups").doc(groupId);
  groupChallengeSub = groupRef
    .collection("challenges")
    .doc("current")
    .onSnapshot(snapshot => {
      syncCanonicalGroupPublicationsToLocal({
        challenge: snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null,
      });
    });
  groupChallengeParticipantsSub = groupRef
    .collection("challenges")
    .doc("current")
    .collection("participants")
    .onSnapshot(snapshot => {
      activeWebGroupChallengeParticipants = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      renderCanonicalGroupOverview();
    });
  groupSchedulesSub = groupRef
    .collection("study_schedules")
    .orderBy("createdAt", "desc")
    .limit(50)
    .onSnapshot(snapshot => {
      syncCanonicalGroupPublicationsToLocal({
        schedules: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
      });
    });
  groupTemplatesSub = groupRef
    .collection("templates")
    .orderBy("updatedAt", "desc")
    .limit(50)
    .onSnapshot(snapshot => {
      syncCanonicalGroupPublicationsToLocal({
        templates: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
      });
    });
  groupMemberSummariesSub = groupRef
    .collection("member_summaries")
    .onSnapshot(snapshot => {
      activeWebGroupSummaries = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort(
          (a, b) =>
            Number(b.summary?.disciplineScore || 0) -
            Number(a.summary?.disciplineScore || 0),
        );
      renderCanonicalWebGroupMembers();
      renderCanonicalGroupRanking();
    });
  groupOutcomeSub = db.collection("relationship_outcomes")
    .doc(`group--${groupId}`)
    .onSnapshot(snapshot => {
      try {
        currentGroupRelationshipOutcome = snapshot.exists
          ? window.NudgeRelationshipOutcomeContract.parseOutcome(
              "group",
              groupId,
              snapshot.data(),
            )
          : null;
      } catch (error) {
        console.warn("Ignored invalid group relationship outcome:", error);
        currentGroupRelationshipOutcome = null;
      }
      renderGroupRelationshipOutcome();
    });
}

function listenToCanonicalWebGroup(userId, projectedGroupId) {
  if (!db) return;
  const nextGroupId = projectedGroupId || null;
  projectedWebGroupId = nextGroupId;
  const listenerKey = `${userId}:${nextGroupId || ""}`;
  if (
    listeningWebGroupId === listenerKey &&
    groupDocSub
  ) {
    return;
  }
  listeningWebGroupId = listenerKey;
  if (groupDocSub) groupDocSub();
  stopGroupPublicationListeners();
  activeWebGroup = null;
  activeWebGroups = [];
  discoveredWebGroups = [];
  groupLoaded = false;
  clearCanonicalGroupPublications();

  groupDocSub = db
    .collection("groups")
    .where("memberIds", "array-contains", userId)
    .onSnapshot(
    snapshot => {
      groupLoaded = true;
      discoveredWebGroups = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(group =>
          window.NudgeGroupContract?.isGroupMember(group, userId),
        )
        .sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || "")),
        );
      reconcileWebGroupRelationships(userId, nextGroupId);
    },
    error => {
      console.error("Canonical group listen error:", error);
      groupLoaded = true;
      activeWebGroup = null;
      activeWebGroups = [];
      discoveredWebGroups = [];
      renderWebRelationshipContextSwitcher(userId);
      stopGroupPublicationListeners();
      clearCanonicalGroupPublications();
      refreshCanonicalGroupUi();
    },
  );
}

function activateWebGroup(group, userId) {
  const groupChanged = activeWebGroup?.id !== group?.id;
  if (groupChanged) {
    stopGroupPublicationListeners();
    clearCanonicalGroupPublications();
  }
  activeWebGroup = group || null;
  if (groupChanged && activeWebGroup) {
    listenToGroupPublications(activeWebGroup.id);
  }
  renderWebRelationshipContextSwitcher(userId);
  refreshCanonicalGroupUi();
}

function webRelationshipRole(scope, relationship, userId) {
  const membership = activeWebMembership(scope, relationship?.id, userId);
  return {
    guardian: "家長",
    child: "孩子",
    manager: "團體管理者",
    member: "團體成員",
  }[membership?.role] || "未驗證身分";
}

async function refreshWebRelationshipOutcome(scopeType, scopeId) {
  const user = firebase.auth().currentUser;
  if (!user || !functions) {
    throw new Error("請先登入，並等畫面載入完成。");
  }
  if (!["family", "group"].includes(scopeType) || !scopeId) {
    throw new Error("目前沒有可更新的家庭或團體關係。");
  }
  const response = await functions.httpsCallable(
    "refreshRelationshipOutcome",
  )({ scopeType, scopeId });
  const outcome = window.NudgeRelationshipOutcomeContract.parseOutcome(
    scopeType,
    scopeId,
    response?.data?.outcome,
  );
  if (scopeType === "family") {
    currentFamilyRelationshipOutcome = outcome;
    currentFamilyRelationshipMemories =
      window.NudgeRelationshipOutcomeContract.filterFamilyMemories(
        scopeId,
        response?.data?.memories,
      );
    renderFamilyRelationshipOutcome();
  } else {
    currentGroupRelationshipOutcome = outcome;
    renderGroupRelationshipOutcome();
  }
  return outcome;
}

function renderFamilyRelationshipOutcome() {
  const root = document.querySelector("[data-family-outcome]");
  if (!root) return;
  const userId = firebase.auth().currentUser?.uid;
  const isGuardian = activeWebMembership(
    "family",
    activeFamilyLink?.id,
    userId,
  )?.role === "guardian";
  const role = document.querySelector("[data-family-role]");
  if (role) {
    role.textContent = activeFamilyLink
      ? `${isGuardian ? "家長" : "孩子"}介面`
      : "等待家庭連結";
  }
  document.querySelectorAll("[data-family-guardian-tools]").forEach(node => {
    node.hidden = !isGuardian;
  });
  const surfaceTitle = document.querySelector("[data-family-surface-title]");
  if (surfaceTitle) {
    surfaceTitle.textContent = isGuardian
      ? "家長陪伴工具"
      : activeFamilyLink
        ? "我的家庭自主與共同回憶"
        : "家庭陪伴與自主中心";
  }
  const surfaceDescription = document.querySelector(
    "[data-family-surface-description]",
  );
  if (surfaceDescription) {
    surfaceDescription.textContent = isGuardian
      ? "只查看孩子已同意的摘要，並透過鼓勵與共同目標陪伴。"
      : activeFamilyLink
        ? "你可以調整資料同意、回應鼓勵並決定是否接受共同目標。"
        : "登入後會依正式家庭 Membership 顯示家長或孩子介面。";
  }

  const outcome = currentFamilyRelationshipOutcome;
  const title = root.querySelector("[data-family-outcome-title]");
  const description = root.querySelector("[data-family-outcome-description]");
  const metrics = root.querySelector("[data-family-outcome-metrics]");
  const memories = root.querySelector("[data-family-memory-list]");
  if (title) {
    title.textContent = outcome?.characterOutcome?.title || "家庭樹尚未生成";
  }
  if (description) {
    description.textContent =
      outcome?.characterOutcome?.description ||
      "家庭樹靠一起完成的目標和互相回應長大，不會用到個人的經驗值。";
  }
  if (metrics) {
    const growth = outcome?.growth || {};
    const values = outcome?.metrics || {};
    metrics.innerHTML = outcome
      ? `<article><strong>Lv.${Number(growth.level || 1)} · ${Number(growth.xp || 0)} 關係 XP</strong><span>${growth.nextLevelXp == null ? "已達目前最高階段" : `下一階段 ${Number(growth.nextLevelXp)} XP`}</span></article>
         <article><strong>${Number(values.completedGoals || 0)} 個共同目標</strong><span>${Number(values.acknowledgements || 0)} 次雙向回應 · ${Number(values.memoryCount || 0)} 段共同回憶</span></article>`
      : "<article><strong>尚未計算</strong><span>登入後按「重新計算」建立正式成果。</span></article>";
  }
  if (memories) {
    memories.innerHTML = currentFamilyRelationshipMemories.length
      ? currentFamilyRelationshipMemories.slice(0, 5).map(memory =>
          `<article><strong>${escapeHtml(memory.title || "家庭共同回憶")}</strong><span>+${Number(memory.points || 0)} 關係 XP</span></article>`,
        ).join("")
      : "<article><strong>尚無共同回憶</strong><span>完成共同目標或回應鼓勵卡後會出現在這裡。</span></article>";
  }
  const button = root.querySelector("[data-refresh-family-outcome]");
  if (button) {
    button.disabled = !activeFamilyLink;
    button.onclick = async () => {
      button.disabled = true;
      try {
        await refreshWebRelationshipOutcome("family", activeFamilyLink.id);
        toast("家庭樹與共同回憶已更新");
      } catch (error) {
        console.error(error);
        toast(error.message || "家庭樹更新失敗");
      } finally {
        button.disabled = !activeFamilyLink;
      }
    };
  }
}

function renderGroupRelationshipOutcome() {
  const root = document.querySelector("[data-group-outcome]");
  if (!root) return;
  const userId = firebase.auth().currentUser?.uid;
  const isManager = activeWebMembership(
    "group",
    activeWebGroup?.id,
    userId,
  )?.role === "manager";
  const role = document.querySelector("[data-group-role]");
  if (role) {
    role.textContent = activeWebGroup
      ? `${isManager ? "管理者" : "成員"}介面 · ${activeWebGroup.name || "目前團體"}`
      : "等待正式團體";
  }
  document.querySelectorAll("[data-group-manager-tools]").forEach(node => {
    node.hidden = !isManager;
  });
  const surfaceTitle = document.querySelector("[data-group-surface-title]");
  if (surfaceTitle) {
    surfaceTitle.textContent = activeWebGroup?.name || "我的團體";
  }
  const surfaceDescription = document.querySelector("[data-group-surface-description]");
  if (surfaceDescription) {
    surfaceDescription.textContent = activeWebGroup ? (isManager ? "管理者" : "成員") : "";
  }

  const outcome = currentGroupRelationshipOutcome;
  const title = root.querySelector("[data-group-outcome-title]");
  const description = root.querySelector("[data-group-outcome-description]");
  const metrics = root.querySelector("[data-group-outcome-metrics]");
  if (title) {
    title.textContent = outcome?.characterOutcome?.title || "團體成果";
  }
  if (description) {
    description.textContent =
      outcome?.characterOutcome?.description ||
      "查看成員分享的成果。";
  }
  if (metrics) {
    const growth = outcome?.growth || {};
    const values = outcome?.metrics || {};
    metrics.innerHTML = outcome
      ? `<article><strong>Lv.${Number(growth.level || 1)} · ${Number(growth.xp || 0)} 關係 XP</strong><span>${growth.nextLevelXp == null ? "已達目前最高階段" : `下一階段 ${Number(growth.nextLevelXp)} XP`}</span></article>
         <article><strong>${Number(values.memberCount || 0)} 位有效成員 · ${Number(values.sharedMemberCount || 0)} 位主動分享</strong><span>${Number(values.joinedChallengeCount || 0)} 人參與目前挑戰 · ${Number(values.completedChallengeCount || 0)} 人完成</span></article>`
      : "<article><strong>尚未計算</strong><span>登入後按「重新計算」建立正式成果。</span></article>";
  }
  const button = root.querySelector("[data-refresh-group-outcome]");
  if (button) {
    button.disabled = !activeWebGroup;
    button.onclick = async () => {
      button.disabled = true;
      try {
        await refreshWebRelationshipOutcome("group", activeWebGroup.id);
        toast("團體星球已更新");
      } catch (error) {
        console.error(error);
        toast(error.message || "團體星球更新失敗");
      } finally {
        button.disabled = !activeWebGroup;
      }
    };
  }
}

function familyLinkLabel(link, shortId) {
  const name = personNames.get(familyPartnerId(link));
  return typeof name === "string" && name ? `和 ${escapeHtml(name)} 的家庭` : `家庭 ${escapeHtml(shortId)}`;
}

function renderWebRelationshipContextSwitcher(userId) {
  const panel = getOrCreateSidePanel();
  if (!panel) return;
  panel.querySelector(".relationship-context-switcher")?.remove();
  if (isPreviewMode()) return;

  const activeScope = activeRelationshipContext(currentWebUserData || {});

  const familyOptions = activeFamilyLinks.map(link => {
    const shortId = link.id.length <= 8 ? link.id : link.id.slice(-8);
    const selected = activeFamilyLink?.id === link.id ? "selected" : "";
    return `<option value="${escapeHtml(link.id)}" ${selected}>${familyLinkLabel(link, shortId)} · ${webRelationshipRole("family", link, userId)}</option>`;
  }).join("");
  const groupOptions = activeWebGroups.map(group => {
    const selected = activeWebGroup?.id === group.id ? "selected" : "";
    return `<option value="${escapeHtml(group.id)}" ${selected}>${escapeHtml(group.name || "未命名團體")} · ${webRelationshipRole("group", group, userId)}</option>`;
  }).join("");
  panel.insertAdjacentHTML("beforeend", `
    <section class="relationship-context-switcher" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 10px;">
      <span class="eyebrow">目前關係情境</span>
      <div class="relationship-scope-actions" style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin-top:8px;">
        <button type="button" data-relationship-scope="personal" class="${activeScope === "personal" ? "active" : ""}">個人</button>
        <button type="button" data-relationship-scope="family" class="${activeScope === "family" ? "active" : ""}">家庭</button>
        <button type="button" data-relationship-scope="group" class="${activeScope === "group" ? "active" : ""}">團體</button>
      </div>
      ${activeScope === "family" && familyOptions ? `<label style="display:block; margin-top:8px; font-size:11px;">目前家庭<select data-relationship-family class="module-select" style="width:100%; margin-top:4px;">${familyOptions}</select></label>` : ""}
      ${activeScope === "group" && groupOptions ? `<label style="display:block; margin-top:8px; font-size:11px;">目前團體<select data-relationship-group class="module-select" style="width:100%; margin-top:4px;">${groupOptions}</select></label>` : ""}
    </section>
  `);

  panel.querySelectorAll("[data-relationship-scope]").forEach(button => {
    button.addEventListener("click", () => {
      const scope = button.dataset.relationshipScope;
      setActiveRelationshipContext(scope, userId);
      if (scope === "family") {
        const membership = activeWebMembership(
          "family",
          activeFamilyLink?.id,
          userId,
        );
        window.location.href =
          membership?.role === "guardian"
            ? "guardian.html"
            : "guardian-link.html";
      } else if (scope === "group") {
        window.location.href = activeWebGroup
          ? "groups.html"
          : "groups-link.html";
      } else {
        window.location.href = "dashboard.html";
      }
    });
  });

  panel.querySelector("[data-relationship-family]")?.addEventListener(
    "change",
    event => {
      const selected = activeFamilyLinks.find(
        link => link.id === event.target.value,
      );
      if (!selected) return;
      localStorage.setItem(
        relationshipSelectionKey("family", userId),
        selected.id,
      );
      setActiveRelationshipContext("family", userId);
      activateWebFamilyLink(selected, userId);
      toast("已切換家庭情境");
    },
  );
  panel.querySelector("[data-relationship-group]")?.addEventListener(
    "change",
    event => {
      const selected = activeWebGroups.find(
        group => group.id === event.target.value,
      );
      if (!selected) return;
      localStorage.setItem(
        relationshipSelectionKey("group", userId),
        selected.id,
      );
      setActiveRelationshipContext("group", userId);
      activateWebGroup(selected, userId);
      toast("已切換團體情境");
    },
  );
}

function renderFamilyLinkState() {
  const consent = activeFamilyLink?.consentScopes || {};
  document.querySelectorAll("[data-family-consent]").forEach(node => {
    const enabled = consent[node.dataset.familyConsent] === true;
    node.textContent = enabled ? "孩子已同意" : "孩子未開放";
    node.classList.toggle("primary", enabled);
    node.classList.toggle("ghost", !enabled);
  });
  const summary = document.querySelector("[data-family-consent-summary]");
  if (summary) {
    const labels = [
      consent.summary && "今日總覽",
      consent.weeklyReport && "每週回顧",
      consent.taskCategories && "任務類別",
      consent.healthTrends && "健康趨勢",
    ].filter(Boolean);
    summary.textContent = labels.length ? labels.join("、") : "尚未開放";
  }
  if (currentWebUserData) {
    renderWebGrowthTracks(currentWebUserData, false);
  }
}

function renderFamilyReportState() {
  const consent = activeFamilyLink?.consentScopes || {};
  const shared = currentFamilySummary || {};
  const summary = consent.summary === true ? shared.summary : null;
  const health = consent.healthTrends === true ? shared.healthTrends : null;
  const weekly = consent.weeklyReport === true && Array.isArray(shared.weeklyReport)
    ? shared.weeklyReport
    : [];
  const completionRate = summary?.totalTasks > 0
    ? Math.round((summary.completedTasks / summary.totalTasks) * 100)
    : null;

  const setText = (selector, value) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = value;
  };
  setText(
    "[data-family-report-completion]",
    completionRate === null ? "未開放" : `${completionRate}%`,
  );
  setText(
    "#childTasksCount",
    summary ? `${summary.completedTasks} / ${summary.totalTasks}` : "未開放",
  );
  setText(
    "#childFocusVal",
    summary ? `${summary.focusMinutes} 分` : "未開放",
  );
  setText(
    "#childSleepVal",
    health ? `${Number(health.sleepHours || 0).toFixed(1)} 小時` : "未開放",
  );
  setText(
    "#childStepsVal",
    health ? `${health.steps || 0}` : "未開放",
  );

  const insight = document.querySelector("[data-family-report-insight]");
  if (insight) {
    insight.textContent = !currentFamilySummary
      ? "等待孩子 App 同步已同意的摘要資料。"
      : health
        ? "健康趨勢已由孩子開放。請用關心與討論回應，不以數字責備。"
        : "孩子尚未開放健康趨勢；可以直接關心感受，不追問原始數據。";
  }

  const chart = document.querySelector("#sleepChart");
  if (chart && weekly.length > 0) {
    drawLineChart(
      chart,
      weekly.map(item => Number(item.disciplineScore || 0)),
      "#8d7aff",
    );
  } else if (chart) {
    chart.getContext("2d").clearRect(0, 0, chart.width, chart.height);
  }
}

function requireGuardianFamilyLink() {
  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  if (!activeFamilyLink || !userId) {
    throw new Error("請先建立有效的家庭連結");
  }
  if (
    activeWebMembership("family", activeFamilyLink.id, userId)?.role !==
    "guardian"
  ) {
    throw new Error("只有此連結的家長可以使用這項功能");
  }
  return activeFamilyLink;
}

async function sendWebFamilyEncouragement(title, message) {
  const link = requireGuardianFamilyLink();
  const payload = window.NudgeFamilyLinkContract.buildEncouragementPayload({
    guardianId: link.guardianId,
    childId: link.childId,
    title,
    message,
  });
  await db.collection("family_links")
    .doc(link.id)
    .collection("encouragements")
    .add(payload);
}

async function sendWebFamilyGoal(title, message) {
  const link = requireGuardianFamilyLink();
  const payload = window.NudgeFamilyLinkContract.buildSharedGoalPayload({
    guardianId: link.guardianId,
    childId: link.childId,
    title,
    message,
  });
  await db.collection("family_links")
    .doc(link.id)
    .collection("goals")
    .add(payload);
}

function initializeFirebaseWeb() {
  loadWebRuntimeConfig()
    .then(() => {
      configureFirebaseAppCheckDebugToken();
      return loadFirebaseSDKs();
    })
    .then(() => {
      if (typeof firebase !== 'undefined') {
        try {
          if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
          }
          initializeFirebaseAppCheck();
          db = firebase.firestore();
          storage = firebase.storage ? firebase.storage() : null;
          functions = firebase.functions
            ? firebase.app().functions("asia-east1")
            : null;
          connectLocalFirebaseEmulators();
          console.log("Firebase initialized successfully on Web Center");

          const auth = firebase.auth();
          const isPublic = () => {
            if (document.querySelector("[data-growth-museum], [data-town-gate]")) return true;
            const currentPath = window.location.pathname;
            return currentPath.endsWith("/") || currentPath.endsWith("index.html") || currentPath.endsWith("dashboard.html") || currentPath.endsWith("town.html") || currentPath.endsWith("weekly-planner.html") || currentPath.endsWith("login.html") || currentPath.includes("admin_dashboard.html");
          };
          const clearWebSession = () => {
            localStorage.removeItem("nudgeWebLoggedIn");
            localStorage.removeItem("nudgeActiveDemoUserId");
            localStorage.removeItem("nudgeWebTools");
            localStorage.removeItem("nudgeWebToolsOwner");
            stopFamilyInteractionListeners();
            if (incomingRequestsSub) incomingRequestsSub();
            if (outgoingRequestsSub) outgoingRequestsSub();
            if (incomingGroupRequestsSub) incomingGroupRequestsSub();
            incomingRequestsSub = outgoingRequestsSub = incomingGroupRequestsSub = null;
            currentIncomingRequests = currentOutgoingRequests = currentIncomingGroupRequests = [];
            if (groupDocSub) groupDocSub();
            groupDocSub = null;
            stopGroupPublicationListeners();
            activeWebGroup = null;
            activeWebGroups = [];
            currentWebUserData = null;
            currentUserTasks = [];
            currentUserDailySummaries = [];
            if (familyLinkSub) familyLinkSub();
            familyLinkSub = null;
            activeFamilyLink = null;
            if (relationshipMembershipSub) relationshipMembershipSub();
            relationshipMembershipSub = null;
            formalWebMemberships = [];
            if (webRoomsSub) webRoomsSub();
            webRoomsSub = null;
            resetWebRoomState();
            $("[data-encourage-list]")?.replaceChildren();
            $("#profileTimelineFeed")?.replaceChildren();
            for (const node of $$("#profileMainName, #profileMainSignature, #profileNudgeId, #profileCoinsVal, #profilePlanetsVal, #profileMainAvatar, #profileMiniAvatar, [data-planet-saved]")) {
              node.textContent = "";
            }
            clearProfileDisplayCaches();
            resetWebProfileSession(null);
          };
          const redirectToLogin = () => {
            const currentPath = window.location.pathname;
            localStorage.setItem("nudgePostLoginRedirect", (currentPath.split("/").pop() || "dashboard.html") + window.location.search);
            window.location.href = "login.html";
          };
          const handleUser = (user) => {
            if (user) {
              const previous = localStorage.getItem("nudgeWebToolsOwner");
              if (previous !== user.uid) clearWebSession();
              localStorage.setItem("nudgeWebToolsOwner", user.uid);
              console.log("Authenticated user detected:", user.uid);
              if (user.isAnonymous) clearWebSession();
              if (!user.isAnonymous) {
                localStorage.removeItem("nudgePreviewMode");
                localStorage.removeItem("nudgePreviewRole");
                resetWebProfileSession(user.uid);
                const cachedProfile = readProfileDisplayCache(user.uid);
                if (cachedProfile) {
                  // Never block sign-in on the cached card: the role module loads on its own.
                  loadRelationshipCapabilities()
                    .then(() => {
                      if (auth.currentUser?.uid === user.uid && !currentWebUserData) updateSidebarProfile(cachedProfile);
                    })
                    .catch(error => console.warn("Cached profile skipped:", error.message));
                  renderCachedOperationsCoins(cachedProfile.disciplineCoins);
                } else {
                  clearProfileDisplayCaches();
                }
                localStorage.setItem("nudgeWebLoggedIn", "true");
                localStorage.setItem("nudgeActiveDemoUserId", user.uid);
              }
              if (!user.isAnonymous && functions && (
                document.querySelector("[data-friend-presence]") ||
                window.frameElement?.id === "townWindowFrame"
              )) {
                Promise.all([
                  loadWindowModule("NudgeTownRoutes", "assets/town_routes.js?v=6", "Town routes unavailable"),
                  loadWindowModule("NudgePresenceCore", "assets/presence_core.js?v=1", "Presence contract unavailable"),
                  loadWindowModule("NudgeFriendPresence", "assets/presence.js?v=1", "Presence unavailable"),
                ]).then(([, , presence]) => {
                  if (auth.currentUser?.uid === user.uid) presence.start({ auth, db, functions, user });
                }).catch(error => console.warn("Friend presence initialization failed:", error.message));
              }
              if (!user.isAnonymous && functions && (
                document.querySelector("[data-web-push]") || localStorage.getItem("nudgeWebPushOwner") === user.uid
              )) {
                loadWindowModule("NudgeWebPush", "assets/web_push.js?v=1", "Push module unavailable")
                  .then(push => {
                    if (auth.currentUser?.uid === user.uid) push.start({ auth, db, cloud: functions, user });
                  }).catch(() => {});
              }
              startListeningToFirestoreData();
              if (!document.querySelector("[data-growth-museum], [data-town-gate], [data-town-tool]")) ensureWebActivityLedgerOutbox()
                .then(outbox => outbox.flush())
                .catch(error => {
                  console.warn("Activity Ledger resume failed:", error);
                });
              document.dispatchEvent(new Event('firebase-ready'));
              return;
            }

            console.log("No authenticated user detected.");
            clearWebSession();
            if (isPreviewMode()) {
              const previewData = buildPreviewProfile();
              updateSidebarProfile(previewData);
              injectPreviewRoleBanner(previewData);
              document.dispatchEvent(new Event('firebase-ready'));
              return;
            }
            if (!isPublic()) {
              redirectToLogin();
              return;
            }
            document.dispatchEvent(new Event('firebase-ready'));
          };

          auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
            .catch(err => {
              console.warn("Auth persistence setup failed:", err);
            })
            .then(() => {
              auth.onAuthStateChanged((user) => {
                if (user || localStorage.getItem("nudgeWebLoggedIn") !== "true") {
                  handleUser(user);
                  return;
                }

                setTimeout(() => handleUser(auth.currentUser), 800);
              });
            })
            .catch(reportFirebaseUnavailable);
        } catch (error) {
          reportFirebaseUnavailable(error);
        }
      } else {
        reportFirebaseUnavailable(new Error("Firebase SDK not loaded"));
      }
    })
    .catch(reportFirebaseUnavailable);
}

function reportFirebaseUnavailable(error) {
  console.warn("Firebase Web unavailable:", error);
  toast(FIREBASE_UNAVAILABLE_MESSAGE);
  document.dispatchEvent(new Event("firebase-unavailable"));
  document.dispatchEvent(new Event("firebase-ready"));
}

function startListeningToFirestoreData() {
  if (document.querySelector("[data-growth-museum], [data-town-gate], [data-town-tool]")) return;
  if (!db) return;

  const currentUser = firebase.auth().currentUser;
  const loggedInUid = currentUser ? currentUser.uid : null;
  if (!loggedInUid) return;

  // The authenticated UID is the only writable identity. Friend/profile views
  // are loaded separately and never replace the active account.
  localStorage.setItem("nudgeActiveDemoUserId", loggedInUid);
  listenToUser(loggedInUid);
  listenToWebPrivacyConsent(loggedInUid);
  listenToWebPrivacyDataRequests(loggedInUid);
  listenToWebNotificationPreferences(loggedInUid);
  listenToWebUserNotifications(loggedInUid);
}

function webNotificationDate(value) {
  if (value && typeof value.toDate === "function") return value.toDate();
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

function listenToWebUserNotifications(userId) {
  if (webUserNotificationSub) webUserNotificationSub();
  currentWebUserNotifications = [];
  webUserNotificationSub = db.collection("user_notifications")
    .where("recipientUserId", "==", userId)
    .orderBy("createdAt", "desc")
    .limit(100)
    .onSnapshot(snapshot => {
      currentWebUserNotifications = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      renderWebUserNotifications();
    }, error => {
      console.error("User notification listen error:", error);
      currentWebUserNotifications = [];
      renderWebUserNotifications(error.message || "無法讀取站內通知");
    });
}

function renderWebUserNotifications(errorMessage = "") {
  const root = document.querySelector("[data-user-notifications]");
  if (!root) return;
  if (errorMessage) {
    root.innerHTML = `<div style="padding:16px; color:#fca5a5;">${escapeHtml(errorMessage)}</div>`;
    return;
  }
  if (currentWebUserNotifications.length === 0) {
    root.innerHTML = `
      <div style="padding:24px; text-align:center; color:var(--muted);">
        目前沒有站內通知。
      </div>
    `;
    return;
  }
  root.innerHTML = currentWebUserNotifications.slice(0, 30)
    .map(notification => {
      const unread = notification.status === "unread";
      const createdAt = webNotificationDate(notification.createdAt);
      return `
        <article style="padding:16px 0; border-top:1px solid rgba(148,163,184,.14); display:grid; grid-template-columns:minmax(0,1fr) auto; gap:16px; align-items:start;">
          <div>
            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:6px;">
              <strong style="color:#fff;">${escapeHtml(notification.title || "站內通知")}</strong>
              <span style="font-size:11px; padding:4px 8px; border-radius:999px; background:${unread ? "rgba(59,130,246,.15)" : "rgba(34,197,94,.12)"}; color:${unread ? "#93c5fd" : "#86efac"};">
                ${unread ? "未讀" : notification.status === "resolved" ? "邀請已處理" : "已讀"}
              </span>
            </div>
            <p style="margin:0; color:var(--muted); font-size:13px;">${escapeHtml(notification.body || "")}</p>
            <small style="display:block; margin-top:7px; color:rgba(148,163,184,.75);">
              ${escapeHtml(createdAt ? createdAt.toLocaleString("zh-TW") : "時間未提供")}
            </small>
          </div>
          ${notification.kind === "room_chat_mention" && notification.roomId
            ? `<a class="secondary-btn" href="room-chat.html?room=${encodeURIComponent(notification.roomId)}">開啟聊天室</a>`
            : ""}
          ${unread ? `
            <button
              type="button"
              class="secondary-btn"
              data-user-notification-read="${escapeHtml(notification.id)}"
              style="white-space:nowrap;"
            >標示已讀</button>
          ` : ""}
        </article>
      `;
    })
    .join("");
}

async function markWebUserNotificationRead(notificationId) {
  if (!firebase.auth().currentUser || !functions) {
    throw new Error("請先登入，並等畫面載入完成。");
  }
  const response = await functions.httpsCallable("markNotificationRead")({
    notificationId,
  });
  const result = response?.data;
  if (
    result?.notificationId !== notificationId ||
    result?.status !== "read" ||
    !result?.auditEventId
  ) {
    throw new Error("站內通知已讀結果無法驗證。");
  }
  return result;
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-user-notification-read]");
  if (!button) return;
  const notificationId = button.dataset.userNotificationRead || "";
  button.disabled = true;
  markWebUserNotificationRead(notificationId)
    .then(result => {
      toast(`已標示已讀 · Audit ${result.auditEventId.slice(-8)}`);
    })
    .catch(error => {
      console.error(error);
      button.disabled = false;
      toast(error.message || "無法更新站內通知");
    });
});

function defaultWebNotificationChannels() {
  return Object.fromEntries(
    Object.entries(WEB_NOTIFICATION_CHANNELS).map(([key, channel]) => [
      key,
      {
        enabled: channel.enabled,
        timeLabel: channel.timeLabel,
      },
    ]),
  );
}

function effectiveWebNotificationChannels() {
  const source = currentWebNotificationPreferences?.channels;
  const keys = Object.keys(WEB_NOTIFICATION_CHANNELS);
  if (
    !source ||
    keys.some(
      key =>
        typeof source[key]?.enabled !== "boolean" ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(source[key]?.timeLabel || ""),
    )
  ) {
    return defaultWebNotificationChannels();
  }
  return Object.fromEntries(
    keys.map(key => [
      key,
      {
        enabled: source[key].enabled,
        timeLabel: source[key].timeLabel,
      },
    ]),
  );
}

function listenToWebNotificationPreferences(userId) {
  if (webNotificationPreferenceSub) webNotificationPreferenceSub();
  currentWebNotificationPreferences = null;
  webNotificationPreferenceSub = db.collection("notification_preferences")
    .doc(userId)
    .onSnapshot(snapshot => {
      currentWebNotificationPreferences = snapshot.exists
        ? snapshot.data()
        : null;
      renderWebNotificationPreferences();
    }, error => {
      console.error("Notification preference listen error:", error);
      currentWebNotificationPreferences = null;
      renderWebNotificationPreferences(
        error.message || "讀不到通知設定，請稍後再試",
      );
    });
}

function renderWebNotificationPreferences(errorMessage = "") {
  const root = document.querySelector("[data-notification-preferences]");
  if (!root) return;
  const channels = effectiveWebNotificationChannels();
  const cloudVerified =
    currentWebNotificationPreferences?.schemaVersion === 1 &&
    currentWebNotificationPreferences?.userId ===
      firebase.auth().currentUser?.uid;
  const pushConfigured =
    currentWebNotificationPreferences?.delivery?.pushConfigured === true;
  const statusText = errorMessage || (
    cloudVerified
      ? "手機和網頁已同步，每次修改都會留下紀錄"
      : "還沒有紀錄；第一次修改時會建立"
  );

  root.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:18px;">
      <span style="padding:7px 11px; border-radius:999px; background:rgba(16,185,129,.12); color:#34d399; font-size:12px; font-weight:700;">
        ${escapeHtml(statusText)}
      </span>
      <span style="padding:7px 11px; border-radius:999px; background:rgba(99,102,241,.12); color:#a5b4fc; font-size:12px; font-weight:700;">
        ${pushConfigured ? "裝置推播已配置" : "目前為本機排程／站內通知"}
      </span>
    </div>
    ${Object.entries(WEB_NOTIFICATION_CHANNELS).map(([key, metadata]) => {
      const channel = channels[key];
      return `
        <div class="notification-preference-row">
          <div>
            <strong style="display:block; color:#fff; margin-bottom:4px;">${escapeHtml(metadata.title)}</strong>
            <span style="font-size:12px; color:var(--muted);">${escapeHtml(metadata.description)}</span>
          </div>
          <select
            data-notification-channel="${escapeHtml(key)}"
            data-notification-field="timeLabel"
            ${webNotificationPreferenceUpdating ? "disabled" : ""}
            style="background:rgba(15,23,42,.75); color:#fff; border:1px solid rgba(148,163,184,.25); border-radius:8px; padding:8px;"
          >
            ${WEB_NOTIFICATION_TIME_OPTIONS.map(time => `
              <option value="${time}" ${channel.timeLabel === time ? "selected" : ""}>${time}</option>
            `).join("")}
          </select>
          <label style="display:flex; align-items:center; gap:7px; color:#e2e8f0; font-size:13px; font-weight:700;">
            <input
              type="checkbox"
              data-notification-channel="${escapeHtml(key)}"
              data-notification-field="enabled"
              ${channel.enabled ? "checked" : ""}
              ${webNotificationPreferenceUpdating ? "disabled" : ""}
            />
            ${channel.enabled ? "開啟" : "關閉"}
          </label>
        </div>
      `;
    }).join("")}
  `;
}

async function updateWebNotificationPreferences(channels) {
  const user = firebase.auth().currentUser;
  if (!user || !functions) {
    throw new Error("請先登入，並等畫面載入完成。");
  }
  const clientRequestId =
    `notification_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const response = await functions
    .httpsCallable("updateNotificationPreferences")({
      channels,
      clientRequestId,
      sourceSurface: "web",
    });
  const result = response?.data;
  if (
    !result?.auditEventId ||
    result?.preferences?.userId !== user.uid ||
    result?.preferences?.schemaVersion !== 1
  ) {
    throw new Error("通知設定沒有存成功，請再試一次。");
  }
  currentWebNotificationPreferences = result.preferences;
  return result;
}

document.addEventListener("change", async event => {
  const input = event.target.closest(
    "[data-notification-channel][data-notification-field]",
  );
  if (!input || webNotificationPreferenceUpdating) return;
  const channelKey = input.dataset.notificationChannel;
  const field = input.dataset.notificationField;
  const channels = effectiveWebNotificationChannels();
  if (!channels[channelKey] || !["enabled", "timeLabel"].includes(field)) {
    return;
  }
  channels[channelKey] = {
    ...channels[channelKey],
    [field]: field === "enabled" ? input.checked : input.value,
  };

  webNotificationPreferenceUpdating = true;
  renderWebNotificationPreferences();
  try {
    const result = await updateWebNotificationPreferences(channels);
    toast(
      `通知設定已同步 · Audit ${result.auditEventId.slice(-8)}`,
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "通知設定同步失敗");
  } finally {
    webNotificationPreferenceUpdating = false;
    renderWebNotificationPreferences();
  }
});

function listenToWebPrivacyConsent(userId) {
  if (webPrivacyConsentSub) webPrivacyConsentSub();
  currentWebPrivacyConsent = null;
  webPrivacyConsentSub = db.collection("privacy_consents")
    .doc(userId)
    .onSnapshot(snapshot => {
      currentWebPrivacyConsent = snapshot.exists ? snapshot.data() : null;
      renderWebPrivacyConsent();
    }, error => {
      console.error("Privacy consent listen error:", error);
      currentWebPrivacyConsent = null;
      renderWebPrivacyConsent(error.message || "讀不到同意狀態，請稍後再試");
    });
}

function isCurrentWebHealthConsent() {
  return (
    currentWebPrivacyConsent?.status === "accepted" &&
    currentWebPrivacyConsent?.policyVersion ===
      CURRENT_PRIVACY_POLICY_VERSION &&
    currentWebPrivacyConsent?.scopes?.healthIngestion === true
  );
}

function renderWebPrivacyConsent(errorMessage = "") {
  const root = document.querySelector("[data-privacy-consent]");
  if (!root) return;
  const accepted = isCurrentWebHealthConsent();
  const status = root.querySelector("[data-privacy-status]");
  const version = root.querySelector("[data-privacy-version]");
  const updated = root.querySelector("[data-privacy-updated]");
  if (status) status.textContent = accepted ? "已同意，並留下紀錄" : "未同意或已撤回";
  if (version) {
    version.textContent =
      currentWebPrivacyConsent?.policyVersion ||
      CURRENT_PRIVACY_POLICY_VERSION;
  }
  if (updated) {
    const rawUpdatedAt = currentWebPrivacyConsent?.updatedAt;
    const updatedAt =
      typeof rawUpdatedAt?.toDate === "function"
        ? rawUpdatedAt.toDate()
        : rawUpdatedAt
          ? new Date(rawUpdatedAt)
          : null;
    updated.textContent = errorMessage || (
      updatedAt && !Number.isNaN(updatedAt.getTime())
        ? `最後更新：${updatedAt.toLocaleString("zh-TW")}`
        : "還沒有同意紀錄"
    );
  }
  const acceptButton = root.querySelector("[data-privacy-accept]");
  const revokeButton = root.querySelector("[data-privacy-revoke]");
  if (acceptButton) acceptButton.disabled = accepted;
  if (revokeButton) revokeButton.disabled = !accepted;
}

async function updateWebPrivacyConsent(accepted) {
  if (!firebase.auth().currentUser || !functions) {
    throw new Error("請先登入，並等畫面載入完成。");
  }
  const clientRequestId =
    `privacy_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const response = await functions.httpsCallable("recordPrivacyConsent")({
    action: accepted ? "accept" : "revoke",
    policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
    clientRequestId,
    sourceSurface: "web",
  });
  const result = response?.data;
  if (
    !result?.auditEventId ||
    result?.consent?.policyVersion !== CURRENT_PRIVACY_POLICY_VERSION
  ) {
    throw new Error("同意設定沒有存成功，請再試一次。");
  }
  currentWebPrivacyConsent = result.consent;
  renderWebPrivacyConsent();
  return result;
}

document.querySelector("[data-privacy-accept]")?.addEventListener(
  "click",
  async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await updateWebPrivacyConsent(true);
      toast(`已記錄健康資料同意 · Audit ${result.auditEventId.slice(-8)}`);
    } catch (error) {
      console.error(error);
      toast(error.message || "隱私同意未完成");
      renderWebPrivacyConsent();
    }
  },
);

document.querySelector("[data-privacy-revoke]")?.addEventListener(
  "click",
  async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await updateWebPrivacyConsent(false);
      toast(`已撤回後續健康 ingestion · Audit ${result.auditEventId.slice(-8)}`);
    } catch (error) {
      console.error(error);
      toast(error.message || "撤回未完成");
      renderWebPrivacyConsent();
    }
  },
);

function webPrivacyRequestDate(value) {
  if (value && typeof value.toDate === "function") return value.toDate();
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

function webPrivacyRequestStatus(request) {
  return {
    processing: "產生中",
    ready: "可下載",
    expired: "已到期",
    failed: "產生失敗",
    pending: "等待冷靜期",
    in_review: "承辦審核中",
    deleting: "正在刪除帳號資料",
    deletion_failed: "刪除未完成，等待安全重試",
    cancelled: "已取消",
    rejected: "未受理",
    completed: "已完成並留存證明",
  }[request.status] || request.status || "未知";
}

function listenToWebPrivacyDataRequests(userId) {
  if (webPrivacyDataRequestSub) webPrivacyDataRequestSub();
  currentWebPrivacyDataRequests = [];
  webPrivacyDataRequestSub = db.collection("privacy_data_requests")
    .where("userId", "==", userId)
    .onSnapshot(snapshot => {
      currentWebPrivacyDataRequests = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => {
          const aTime = webPrivacyRequestDate(a.requestedAt)?.getTime() || 0;
          const bTime = webPrivacyRequestDate(b.requestedAt)?.getTime() || 0;
          return bTime - aTime;
        });
      renderWebPrivacyDataRequests();
    }, error => {
      console.error("Privacy data request listen error:", error);
      const list = document.querySelector("[data-privacy-request-list]");
      if (list) {
        list.innerHTML = `<p>申請紀錄讀取失敗：${escapeHtml(error.message || "未知錯誤")}</p>`;
      }
    });
}

function renderWebPrivacyDataRequests() {
  const root = document.querySelector("[data-privacy-data-rights]");
  if (!root) return;
  const list = root.querySelector("[data-privacy-request-list]");
  const requestButtons = root.querySelectorAll(
    "[data-privacy-request-export], [data-privacy-request-deletion]",
  );
  requestButtons.forEach(button => {
    button.disabled = webPrivacyDataRequestUpdating;
  });
  if (!list) return;
  if (!currentWebPrivacyDataRequests.length) {
    list.innerHTML = "<p>還沒有申請紀錄。</p>";
    return;
  }
  list.innerHTML = currentWebPrivacyDataRequests.slice(0, 10).map(request => {
    const isExport = request.type === "export";
    const requestedAt = webPrivacyRequestDate(request.requestedAt);
    const expiresAt = webPrivacyRequestDate(request.expiresAt);
    const canDownload =
      isExport &&
      request.status === "ready" &&
      expiresAt &&
      expiresAt.getTime() > Date.now();
    const canCancel =
      request.type === "account_deletion" &&
      ["pending", "in_review"].includes(request.status);
    return `
      <article class="mini-card">
        <span class="eyebrow">${isExport ? "DATA EXPORT" : "ACCOUNT DELETION"}</span>
        <h3>${isExport ? "帳號資料匯出" : "帳號刪除申請"} · ${escapeHtml(webPrivacyRequestStatus(request))}</h3>
        <p>申請：${escapeHtml(requestedAt ? requestedAt.toLocaleString("zh-TW") : "未提供")}
          ${expiresAt ? `<br>到期：${escapeHtml(expiresAt.toLocaleString("zh-TW"))}` : ""}
          ${request.caseId ? `<br>案件編號：${escapeHtml(request.caseId)}` : ""}
          ${request.resolutionNote ? `<br>承辦說明：${escapeHtml(request.resolutionNote)}` : ""}
        </p>
        ${canDownload ? `<button class="button primary" type="button" data-privacy-download="${escapeHtml(request.id)}">下載 JSON</button>` : ""}
        ${canCancel ? `<button class="button ghost" type="button" data-privacy-cancel="${escapeHtml(request.id)}">取消刪除申請</button>` : ""}
      </article>
    `;
  }).join("");
  list.querySelectorAll("[data-privacy-download]").forEach(button => {
    button.addEventListener("click", () =>
      downloadWebPrivacyExport(button.dataset.privacyDownload)
    );
  });
  list.querySelectorAll("[data-privacy-cancel]").forEach(button => {
    button.addEventListener("click", () =>
      cancelWebPrivacyRequest(button.dataset.privacyCancel)
    );
  });
}

function webPrivacyClientRequestId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function callWebPrivacyData(name, payload) {
  if (!firebase.auth().currentUser || !functions) {
    throw new Error("請先登入，並等畫面載入完成。");
  }
  const response = await functions.httpsCallable(name)(payload);
  if (!response?.data?.auditEventId) {
    throw new Error("這次設定沒有完整存好，請再試一次。");
  }
  return response.data;
}

async function requestWebPrivacyDataAction(action, reason = "") {
  return callWebPrivacyData("requestPrivacyDataAction", {
    action,
    reason,
    clientRequestId: webPrivacyClientRequestId("privacy_data"),
    sourceSurface: "web",
  });
}

async function withWebPrivacyDataBusy(operation) {
  if (webPrivacyDataRequestUpdating) return;
  webPrivacyDataRequestUpdating = true;
  renderWebPrivacyDataRequests();
  try {
    await operation();
  } catch (error) {
    console.error(error);
    toast(error.message || "隱私資料操作未完成");
  } finally {
    webPrivacyDataRequestUpdating = false;
    renderWebPrivacyDataRequests();
  }
}

document.querySelector("[data-privacy-request-export]")?.addEventListener(
  "click",
  () => withWebPrivacyDataBusy(async () => {
    const result = await requestWebPrivacyDataAction("request_export");
    toast(`資料匯出已建立 · Audit ${result.auditEventId.slice(-8)}`);
  }),
);

document.querySelector("[data-privacy-request-deletion]")?.addEventListener(
  "click",
  () => {
    if (!window.confirm(
      "送出後會進入 7 天冷靜期，冷靜期內仍可取消。正式執行開始後帳號會停用；若作業失敗，承辦者會依案件編號安全重試。確定送出？",
    )) {
      return;
    }
    const reason = window.prompt("刪除原因（選填，最多 1000 字）", "");
    if (reason === null) return;
    withWebPrivacyDataBusy(async () => {
      const result = await requestWebPrivacyDataAction(
        "request_account_deletion",
        reason.slice(0, 1000),
      );
      toast(`刪除申請已受理 · Audit ${result.auditEventId.slice(-8)}`);
    });
  },
);

function cancelWebPrivacyRequest(requestId) {
  if (!window.confirm("取消後帳號與雲端資料會維持原狀。確定取消申請？")) return;
  withWebPrivacyDataBusy(async () => {
    const result = await callWebPrivacyData("cancelPrivacyDataRequest", {
      requestId,
      clientRequestId: webPrivacyClientRequestId("privacy_cancel"),
      sourceSurface: "web",
    });
    toast(`已取消刪除申請 · Audit ${result.auditEventId.slice(-8)}`);
  });
}

function downloadWebPrivacyExport(requestId) {
  withWebPrivacyDataBusy(async () => {
    const result = await callWebPrivacyData("getPrivacyExportDownload", {
      requestId,
      clientRequestId: webPrivacyClientRequestId("privacy_download"),
      sourceSurface: "web",
    });
    if (!/^https:\/\//.test(result.downloadUrl || "")) {
      throw new Error("下載連結還沒準備好，請稍後再試。");
    }
    const link = document.createElement("a");
    link.href = result.downloadUrl;
    link.rel = "noopener";
    link.target = "_blank";
    link.download = `nudge-data-export-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast(`已開啟資料匯出 · Audit ${result.auditEventId.slice(-8)}`);
  });
}

function getOrCreateSidePanel() {
  let panel = $(".demo-user-container");
  if (!panel) {
    const sidebar = $(".sidebar");
    if (sidebar) {
      const brandHeader = sidebar.querySelector(".sidebar-header-row") || sidebar.querySelector(".brand");
      if (brandHeader) {
        brandHeader.insertAdjacentHTML('afterend', '<section class="demo-user-container" style="margin-top: 14px; margin-bottom: 14px; padding: 0 16px;"></section>');
      } else {
        sidebar.insertAdjacentHTML('afterbegin', '<section class="demo-user-container" style="margin-top: 14px; margin-bottom: 14px; padding: 0 16px;"></section>');
      }
      panel = $(".demo-user-container");
    }
  }
  return panel;
}

function injectUserSwitcher(users, activeUserId) {
  const panel = getOrCreateSidePanel();
  if (!panel || $(".demo-user-select").length) return;

  const selectHtml = `
    <div style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;" class="demo-user-select">
      <span class="eyebrow">切換自律帳號</span>
      <select id="demoUserSelect" class="module-select" style="width: 100%; margin-top: 5px; background: #1a1d24; color: #fff; border: 1px solid rgba(255,255,255,0.12); padding: 8px; borderRadius: 8px; font-weight: 600; cursor: pointer;">
        ${users.map(u => `<option value="${escapeHtml(u.id)}" ${u.id === activeUserId ? 'selected' : ''}>${escapeHtml(u.nickname)} (${escapeHtml(u.username || 'NDG')})</option>`).join('')}
      </select>
    </div>
  `;
  panel.insertAdjacentHTML('beforeend', selectHtml);

  document.getElementById("demoUserSelect")?.addEventListener("change", (e) => {
    const nextUserId = e.target.value;
    localStorage.setItem("nudgeActiveDemoUserId", nextUserId);
    toast(`已切換自律帳號數據`);
    setTimeout(() => window.location.reload(), 500);
  });
}

const PROFILE_CACHE_KEY = "nudgeProfileDisplayCache";
const LEGACY_PROFILE_CACHE_KEYS = [
  "nudgeNicknameCache", "nudgeSignatureCache", "nudgeAccentColorCache",
  "nudgeTitleBadgeCache", "nudgeCoinsCache", "nudgePlanetsCache", "nudgeRoleCache",
];

function clearProfileDisplayCaches() {
  localStorage.removeItem(PROFILE_CACHE_KEY);
  LEGACY_PROFILE_CACHE_KEYS.forEach(key => localStorage.removeItem(key));
}

function readProfileDisplayCache(userId) {
  if (!userId) return null;
  try {
    const cached = JSON.parse(localStorage.getItem(PROFILE_CACHE_KEY));
    if (cached?.ownerUid !== userId) return null;
    const { profile } = cached;
    return profile && typeof profile === "object" && !Array.isArray(profile) ? profile : null;
  } catch {
    return null;
  }
}

function writeProfileDisplayCache(userId, data) {
  const {
    nickname, signature, accentColor, profileTitleBadgeKey, disciplineCoins,
    planetCount, userRole, myNudgeId, username,
  } = data;
  localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify({
    ownerUid: userId,
    profile: {
      nickname, signature, accentColor, profileTitleBadgeKey, disciplineCoins,
      planetCount, userRole, myNudgeId, username,
    },
  }));
}

function renderCachedOperationsCoins(value) {
  if (document.body.dataset.page !== "operations") return;
  const element = document.querySelector(".hero-card strong");
  if (!element) return;
  const coins = String(Number.isFinite(value) ? value : 0);
  element.dataset.count = coins;
  element.textContent = coins;
}

function resetWebProfileSession(userId) {
  if (webProfileUserId === userId) return;
  webUserProfileSub?.();
  webUserProfileSub = null;
  webProfileUserId = userId;
  currentWebUserData = null;
  currentUserTasks = [];
  renderCachedOperationsCoins();
}

function updateSidebarProfile(data) {
  updateRoleAwareNavigation(data);

  const existingCard = document.querySelector(".sidebar-profile-container");
  if (existingCard) {
    existingCard.remove();
  }

  // 門禁安全保護判斷
  checkPagePermissions(data);
}

function updateRoleAwareNavigation(data) {
  const capabilities = resolveWebCapabilities(data);
  const nav = document.querySelector(".sidebar .nav");
  if (!nav) return;

  const guardianLink = nav.querySelector('a[href*="guardian"]');
  if (guardianLink) {
    guardianLink.hidden = capabilities.activeContext !== "family";
    if (capabilities.isGuardian) {
      guardianLink.href = "guardian.html";
      guardianLink.textContent = "家長陪伴中心";
    } else if (capabilities.isChild) {
      guardianLink.href = "guardian-link.html";
      guardianLink.textContent = "家庭連結與隱私";
    } else {
      guardianLink.href = "guardian-link.html";
      guardianLink.textContent = "建立家庭連結";
    }
  }

  const groupLink = nav.querySelector('a[href*="groups"]');
  if (groupLink) {
    groupLink.hidden = capabilities.activeContext !== "group";
    if (capabilities.canManageGroup) {
      groupLink.href = "groups.html";
      groupLink.textContent = "團體管理控制台";
    } else if (capabilities.canParticipateInGroup) {
      groupLink.href = "groups.html";
      groupLink.textContent = "團體任務與進度";
    } else {
      groupLink.href = "groups-link.html";
      groupLink.textContent = "加入或建立團體";
    }
  }
}

function applyRoleSpecificCopy(data, capabilities) {
  const isGroupPage = window.location.pathname.includes("/groups");
  if (isGroupPage) {
    const challengeGroupInput = document.querySelector("[data-challenge-group]");
    if (challengeGroupInput && data.groupName) {
      challengeGroupInput.value = data.groupName;
    }
  }
  if (!window.location.pathname.endsWith("/groups.html")) {
    return;
  }

  const heading = document.querySelector(".hero h1");
  const description = document.querySelector(".hero h1 + p");
  if (heading) heading.textContent = capabilities.groupSurfaceTitle;
  if (description) {
    description.textContent = capabilities.canManageGroup
      ? "建立挑戰、排程與任務模板；成員在 App 端各自開始、暫停並完成，不需等待管理者開房。"
      : "查看共同目標、同儕進度與每週摘要；你可以在 App 端依自己的時間完成團體活動。";
  }

  const managerOnlyDestinations = [
    "groups-challenge.html",
    "groups-study-schedule.html",
    "groups-templates.html",
  ];
  document.querySelectorAll(".subnav a").forEach((link) => {
    const destination = link.getAttribute("href") || "";
    const managerOnly = managerOnlyDestinations.includes(destination);
    const shouldHide = managerOnly && !capabilities.canManageGroup;
    link.hidden = shouldHide;
  });
  document.querySelectorAll(".center-hub .hub-card").forEach((card) => {
    const destination = card.getAttribute("href") || "";
    const managerOnly = managerOnlyDestinations.includes(destination);
    const shouldHide = managerOnly && !capabilities.canManageGroup;
    card.hidden = shouldHide;
  });

  const careTitle = document.querySelector("#groupCareNote h2");
  const careCopy = document.querySelector("#groupCareNote > p");
  if (careTitle) {
    careTitle.textContent = capabilities.canManageGroup
      ? "設計規則，讓成員自己前進。"
      : "跟著團體前進，也保留自己的節奏。";
  }
  if (careCopy) {
    careCopy.textContent = capabilities.canManageGroup
      ? "管理者負責建立共同目標、挑戰規則與可見範圍，不負責替成員開始或結束每一次活動。"
      : "你的開始、暫停與完成都由自己決定；團體只提供共同目標、同儕回饋與進度摘要。";
  }
}

function injectPreviewRoleBanner(data) {
  if (!isPreviewMode()) return;
  const main = document.querySelector(".main");
  if (!main) return;

  document.getElementById("previewRoleBanner")?.remove();
  const capabilities = resolveWebCapabilities(data);
  const banner = document.createElement("section");
  banner.id = "previewRoleBanner";
  banner.className = "preview-role-banner";
  banner.innerHTML = `
    <div>
      <span class="eyebrow">展示模式 · 不會寫入資料</span>
      <strong>目前介面：${escapeHtml(getRoleLabel(data.userRole || "personal"))}${capabilities.role === "groupManager" ? "（管理者）" : capabilities.role === "groupMember" ? "（成員）" : ""}</strong>
    </div>
    <div class="preview-role-actions" aria-label="切換展示身分">
      <button type="button" data-preview-role="personal">個人</button>
      <button type="button" data-preview-role="child">孩子</button>
      <button type="button" data-preview-role="guardian">家長</button>
      <button type="button" data-preview-role="groupMember">團體成員</button>
      <button type="button" data-preview-role="groupManager">團體管理者</button>
    </div>
  `;
  main.insertAdjacentElement("afterbegin", banner);

  banner.querySelectorAll("[data-preview-role]").forEach((button) => {
    const isActive =
      button.dataset.previewRole ===
      (localStorage.getItem("nudgePreviewRole") || "personal");
    button.classList.toggle("active", isActive);
    button.addEventListener("click", () => {
      localStorage.setItem("nudgePreviewRole", button.dataset.previewRole);
      window.location.href = "dashboard.html";
    });
  });

  document
    .querySelectorAll(
      ".main input, .main textarea, .main select, .main button:not([data-preview-role])",
    )
    .forEach((control) => {
      control.disabled = true;
      control.setAttribute("aria-disabled", "true");
      control.title = "展示模式不會寫入或變更任何資料";
    });
}

function showRelativeRequiredBanner() {
  if (document.getElementById("guardianLinkRequiredBanner")) return;
  const main = document.querySelector(".main");
  if (!main) return;
  const banner = document.createElement("div");
  banner.id = "guardianLinkRequiredBanner";
  banner.style.cssText = "background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.3); border-radius: 16px; padding: 16px 24px; margin-top: 34px; font-weight: 700; color: #f59e0b; text-align: center;";
  banner.innerHTML = `🔒 家長陪伴功能目前未啟用。請前往「<a href="guardian-link.html" style="color: #ff9e00; text-decoration: underline;">連結親屬</a>」完成親屬帳號綁定，以啟用週報、鼓勵卡與共同目標！`;
  main.insertAdjacentElement("beforeend", banner);
}

function showGroupRequiredBanner() {
  if (document.getElementById("groupLinkRequiredBanner")) return;
  const main = document.querySelector(".main");
  if (!main) return;
  const banner = document.createElement("div");
  banner.id = "groupLinkRequiredBanner";
  banner.style.cssText = "background: rgba(59,130,246,0.1); border: 1px solid rgba(59,130,246,0.3); border-radius: 16px; padding: 16px 24px; margin-top: 34px; font-weight: 700; color: #3b82f6; text-align: center;";
  banner.innerHTML = `🔒 團體管理功能目前未啟用。請前往「<a href="groups-link.html" style="color: #3b82f6; text-decoration: underline;">連結組織</a>」完成組織加入或創建，以解鎖團隊管理與專注挑戰功能！`;
  main.insertAdjacentElement("beforeend", banner);
}

// A family link joins one parent and one child, so the page asks which one you are.
function renderFamilyRoleChoice(userRole) {
  const form = document.getElementById("webBindingForm");
  if (!form) return;
  let choice = document.getElementById("webFamilyRoleChoice");
  if (!choice) {
    choice = document.createElement("fieldset");
    choice.id = "webFamilyRoleChoice";
    choice.className = "family-role-choice";
    const legend = document.createElement("legend");
    legend.textContent = "先選你在家裡的身分";
    choice.append(legend);
    for (const [role, label] of [["guardian", "我是家長"], ["child", "我是孩子"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button";
      button.dataset.familyRole = role;
      button.textContent = label;
      button.addEventListener("click", () => saveFamilyRole(role, choice));
      choice.append(button);
    }
    const hint = document.createElement("p");
    hint.textContent = "連結需要一位家長和一位孩子；對方也要先選好自己的身分。";
    choice.append(hint);
    form.before(choice);
  }
  const chosen = ["guardian", "child"].includes(userRole);
  for (const button of choice.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.familyRole === userRole));
  }
  const send = document.getElementById("webRelativeBindBtn");
  if (send) send.disabled = !chosen;
}

async function saveFamilyRole(role, choice) {
  const user = firebase.auth().currentUser;
  if (!user || !db) return;
  const buttons = [...choice.querySelectorAll("button")];
  buttons.forEach(button => { button.disabled = true; });
  try {
    await db.collection("users").doc(user.uid).update({
      userRole: role,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    await syncWebPublicProfile(user.uid, { ...(currentWebUserData || {}), userRole: role });
    renderFamilyRoleChoice(role);
    toast(role === "guardian" ? "已設為家長，可以邀請孩子了" : "已設為孩子，可以邀請家長了");
  } catch (error) {
    console.error("Family role update failed:", error);
    toast("身分沒有存成功，請再試一次");
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

function checkPagePermissions(data) {
  const userRole = data.userRole || "personal";
  const capabilities = resolveWebCapabilities(data);
  const path = window.location.pathname;
  const isGuardianPage = path.includes("guardian") || document.body.getAttribute("data-page") === "guardian";
  const isGroupsPage = path.includes("groups") || document.body.getAttribute("data-page") === "groups";
  const isLinkPage = path.includes("guardian-link.html") || path.includes("groups-link.html");
  if (!isPreviewMode()) {
    if (isGuardianPage && (!familyLinkLoaded || !relationshipMembershipsLoaded)) return;
    if (isGroupsPage && (!groupLoaded || !relationshipMembershipsLoaded)) return;
  }
  const roleGateRedirect = resolveWebRoleGateRedirect(path, data);

  if (roleGateRedirect) {
    window.location.replace(roleGateRedirect);
    return;
  }

  // 1. 導覽列發光推薦與引導橫幅
  updateNavigationRecommendation(capabilities);
  applyRoleSpecificCopy(data, capabilities);

  // 2. 移除舊的防護遮罩
  const existingOverlay = document.getElementById("roleGatekeeperOverlay");
  if (existingOverlay) {
    existingOverlay.remove();
  }

  // 3. 移除網頁端舊的綁定卡片並恢復主體顯示（非連結頁面時才移除）
  if (!isLinkPage) {
    const existingBindingCard = document.getElementById("webBindingGatedCard");
    if (existingBindingCard) {
      existingBindingCard.remove();
    }
  }
  const existingGroupInfo = document.getElementById("webGroupInfoCard");
  if (existingGroupInfo) {
    existingGroupInfo.remove();
  }
  document.querySelectorAll(".main > section, .main > div:not(.hero), .main > a").forEach(el => {
    if (el.id !== "webBindingGatedCard" && el.id !== "webGroupInfoCard") {
      el.style.display = ""; // 恢復預設
    }
  });

  // For guardian and groups pages, always allow access.
  if (isGuardianPage) {
    const isLinked =
      Boolean(activeFamilyLink) ||
      (isPreviewMode() && ["guardian", "child"].includes(data.userRole));
    const isGuardianLinkPage = window.location.pathname.includes("guardian-link.html");

    // Add subnav link dynamically if not present
    const subnav = document.querySelector(".subnav");
    if (subnav && !document.getElementById("guardianLinkTab") && !subnav.querySelector('a[href*="guardian-link"]')) {
      subnav.insertAdjacentHTML("beforeend", `<a id="guardianLinkTab" href="guardian-link.html" class="${isGuardianLinkPage ? 'active' : ''}">連結親屬</a>`);
    }

    if (capabilities.isChild && isGuardianLinkPage) {
      document.querySelectorAll(".subnav a").forEach((link) => {
        link.hidden = !link.getAttribute("href")?.includes("guardian-link");
      });
      const heading = document.querySelector(".hero h1");
      const description = document.querySelector(".hero h1 + p");
      const eyebrow = document.querySelector(".hero .eyebrow");
      if (eyebrow) eyebrow.textContent = "Family Link & Privacy";
      if (heading) heading.textContent = "你的家庭連結與資料隱私。";
      if (description) {
        description.textContent =
          "由你決定是否接受家長連結、分享哪些趨勢資料，也可以隨時解除；家長看不到未經同意的原始健康資料。";
      }
    }

    // Set side stats text in hero-card
    const bindStatusTextNode = document.getElementById("guardianBindStatusText");
    if (bindStatusTextNode) {
      bindStatusTextNode.textContent = isLinked ? "已連結" : "未連結";
      bindStatusTextNode.style.color = isLinked ? "#10b981" : "#ef4444";
    }

    if (!isLinked) {
      // Remove linked banner if any
      const existingBanner = document.getElementById("webGuardianLinkedBanner");
      if (existingBanner) existingBanner.remove();

      if (isGuardianLinkPage) {
        showWebRelativeBindingCard(false);
        showRelativeRequiredBanner();
        // Update descriptions to show role
        const descNode = document.getElementById("webBindingDesc");
        if (descNode) {
          descNode.innerHTML = `🛡️ 當前身分：<strong style="color: #10b981;">${getRoleLabel(userRole)}</strong><br><br>您還未與家人進行親屬綁定。請在下方輸入對方的 Nudge ID 發送申請，或在列表處理待同意的申請。連結後即可查看對方專注、睡眠與健康數據。`;
        }
        renderFamilyRoleChoice(userRole);
      } else {
        const isOverviewPage = window.location.pathname.endsWith("guardian.html") || window.location.pathname.endsWith("guardian");
        if (isOverviewPage) {
          const careNote = document.getElementById("guardianCareNote");
          if (careNote) {
            careNote.style.display = "block";
            careNote.style.textAlign = "center";
            careNote.style.cursor = "pointer";
            careNote.innerHTML = `
              <a href="guardian-link.html" style="text-decoration: none; color: #f59e0b; font-weight: 700; font-size: 16px; line-height: 1.6; display: block; width: 100%;">
                🔒 家長陪伴功能目前未啟用。請前往「<span style="color: #ff9e00; text-decoration: underline;">連結親屬</span>」完成親屬帳號綁定，以啟用週報、鼓勵卡與共同目標！
              </a>
            `;
          }
          const existingRequired = document.getElementById("guardianLinkRequiredBanner");
          if (existingRequired) existingRequired.remove();
        } else {
          showRelativeRequiredBanner();
        }
        // Remove binding card if any on home page
        const existingCard = document.getElementById("webBindingGatedCard");
        if (existingCard) existingCard.remove();
      }
    } else {
      const existingRequired = document.getElementById("guardianLinkRequiredBanner");
      if (existingRequired) existingRequired.remove();
      const existingCard = document.getElementById("webBindingGatedCard");
      if (existingCard) existingCard.remove();

      const careNote = document.getElementById("guardianCareNote");
      if (careNote) {
        careNote.style.display = "";
        careNote.style.textAlign = "";
        careNote.style.cursor = "";
      }
      if (!document.getElementById("webGuardianLinkedBanner")) {
        showGuardianLinkedBanner(data);
      }
    }
    return;
  }

  if (isGroupsPage) {
    const hasGroup = capabilities.hasGroup;
    const isGroupsLinkPage = window.location.pathname.includes("groups-link.html");

    // Add subnav link dynamically if not present
    const subnav = document.querySelector(".subnav");
    if (subnav && !document.getElementById("groupsLinkTab") && !subnav.querySelector('a[href*="groups-link"]')) {
      subnav.insertAdjacentHTML("beforeend", `<a id="groupsLinkTab" href="groups-link.html" class="${isGroupsLinkPage ? 'active' : ''}">連結組織</a>`);
    }

    const groupsStatusTextNode = document.getElementById("groupsBindStatusText");
    if (groupsStatusTextNode) {
      groupsStatusTextNode.textContent = hasGroup ? "已連結" : "未連結";
      groupsStatusTextNode.style.color = hasGroup ? "#10b981" : "#ef4444";
    }

    if (window.location.pathname.includes("groups-creation.html")) {
      if (hasGroup) {
        renderWebGroupCreationPage(data);
      } else {
        showGroupRequiredBanner();
        const container = document.getElementById("groupsCreationContainer");
        if (container) {
          container.innerHTML = `
            <div class="panel" style="padding: 30px;">
              <h2>🔒 尚未加入團體</h2>
              <p>請先前往「<a href="groups-link.html" style="color: #3b82f6; text-decoration: underline;">連結組織</a>」頁面建立新團體或輸入 ID 加入，以解鎖團隊建立與成員管理功能！</p>
            </div>
          `;
        }
      }
      return;
    }

    if (!hasGroup) {
      if (isGroupsLinkPage) {
        showWebGroupBindingCard(false);
        showGroupRequiredBanner();
      } else {
        const isOverviewPage = window.location.pathname.endsWith("groups.html") || window.location.pathname.endsWith("groups");
        if (isOverviewPage) {
          const careNote = document.getElementById("groupCareNote");
          if (careNote) {
            careNote.style.display = "block";
            careNote.style.textAlign = "center";
            careNote.style.cursor = "pointer";
            careNote.innerHTML = `
              <a href="groups-link.html" style="text-decoration: none; color: #3b82f6; font-weight: 700; font-size: 16px; line-height: 1.6; display: block; width: 100%;">
                🔒 團體管理功能目前未啟用。請前往「<span style="color: #3b82f6; text-decoration: underline;">連結組織</span>」完成組織加入或創建，以解鎖團隊管理與專注挑戰功能！
              </a>
            `;
          }
          const existingRequired = document.getElementById("groupLinkRequiredBanner");
          if (existingRequired) existingRequired.remove();
        } else {
          showGroupRequiredBanner();
        }
        const existingCard = document.getElementById("webBindingGatedCard");
        if (existingCard) existingCard.remove();
      }
    } else {
      const existingRequired = document.getElementById("groupLinkRequiredBanner");
      if (existingRequired) existingRequired.remove();

      const careNote = document.getElementById("groupCareNote");
      if (careNote) {
        careNote.style.display = "";
        careNote.style.textAlign = "";
        careNote.style.cursor = "";
      }

      if (isGroupsLinkPage) {
        const linkContainer = document.getElementById("groupsLinkContainer");
        if (linkContainer) {
          linkContainer.style.maxWidth = "none";
        }
        renderWebGroupCreationPage(data);
      } else {
        const existingCard = document.getElementById("webBindingGatedCard");
        if (existingCard) existingCard.remove();
        renderWebGroupInfo(data);
      }
    }
    return;
  }
}

function updateNavigationRecommendation(capabilities) {
  // 清除舊的發光
  document.querySelectorAll(".nav a").forEach(a => a.classList.remove("recommend-glow"));

  const isHome = document.body.getAttribute("data-page") === "home" || window.location.pathname.includes("index");
  const main = document.querySelector(".main");

  // 移除舊橫幅
  const oldBanner = document.getElementById("recommendBanner");
  if (oldBanner) {
    oldBanner.remove();
  }

  if (capabilities.isGuardian) {
    // 家長發光推薦
    document.querySelectorAll(".nav a").forEach(a => {
      if (a.getAttribute("href") === "guardian.html") {
        a.classList.add("recommend-glow");
      }
    });
    // 首頁橫幅引導
    if (isHome && main) {
      const bannerHtml = `
        <div id="recommendBanner" class="recommend-banner">
          <div class="recommend-banner-content">
            <span class="recommend-banner-icon">🛡️</span>
            <div class="recommend-banner-text">
              <strong>您當前處於家長陪伴身分</strong>
              <p>系統已為您推薦專屬【家長陪伴中心】，點擊右側按鈕快速進入以進行管理。</p>
            </div>
          </div>
          <button class="recommend-banner-btn" onclick="window.location.href='guardian.html'">前往家長中心</button>
        </div>
      `;
      main.insertAdjacentHTML("afterbegin", bannerHtml);
    }
  } else if (capabilities.canManageGroup) {
    // 團體發光推薦
    document.querySelectorAll(".nav a").forEach(a => {
      if (a.getAttribute("href") === "groups.html") {
        a.classList.add("recommend-glow");
      }
    });
    // 首頁橫幅引導
    if (isHome && main) {
      const bannerHtml = `
        <div id="recommendBanner" class="recommend-banner">
          <div class="recommend-banner-content">
            <span class="recommend-banner-icon">👥</span>
            <div class="recommend-banner-text">
              <strong>您當前處於團體/教育管理身分</strong>
              <p>系統已為您推薦專屬【團體與教育管理端】，點擊右側按鈕快速進入管理挑戰與排程。</p>
            </div>
          </div>
          <button class="recommend-banner-btn" onclick="window.location.href='groups.html'">前往團體中心</button>
        </div>
      `;
      main.insertAdjacentHTML("afterbegin", bannerHtml);
    }
  } else if (capabilities.canParticipateInGroup) {
    document.querySelectorAll(".nav a").forEach(a => {
      if (a.getAttribute("href") === "groups.html") {
        a.classList.add("recommend-glow");
      }
    });
    if (isHome && main) {
      const bannerHtml = `
        <div id="recommendBanner" class="recommend-banner">
          <div class="recommend-banner-content">
            <span class="recommend-banner-icon">🤝</span>
            <div class="recommend-banner-text">
              <strong>您目前是團體成員身分</strong>
              <p>前往團體中心查看共同目標與同儕進度；每次活動仍由你依自己的時間開始與完成。</p>
            </div>
          </div>
          <button class="recommend-banner-btn" onclick="window.location.href='groups.html'">查看團體進度</button>
        </div>
      `;
      main.insertAdjacentHTML("afterbegin", bannerHtml);
    }
  }
}

let currentIncomingRequests = [];
let currentOutgoingRequests = [];
let incomingRequestsSub = null;
let outgoingRequestsSub = null;

let currentIncomingGroupRequests = [];
let incomingGroupRequestsSub = null;

function listenToRequests(userId) {
  if (!db) return;
  if (incomingRequestsSub) incomingRequestsSub();
  if (outgoingRequestsSub) outgoingRequestsSub();
  if (incomingGroupRequestsSub) incomingGroupRequestsSub();

  incomingRequestsSub = db.collection("guardian_requests")
    .where("receiverId", "==", userId)
    .onSnapshot(snapshot => {
      const docs = [];
      snapshot.forEach(doc => {
        docs.push({ id: doc.id, ...doc.data() });
      });
      currentIncomingRequests = docs.filter(d => d.status === 'pending');

      const accepted = docs.filter(d => d.status === 'accepted');
      if (accepted.length > 0) {
        autoUpdateWebLinkage(userId, accepted[0]);
      } else {
        checkAndAutoClearWebLinkage(userId);
      }
      refreshWebBindingCardUI();
    }, err => console.error("Incoming requests listen error: ", err));

  outgoingRequestsSub = db.collection("guardian_requests")
    .where("senderId", "==", userId)
    .onSnapshot(snapshot => {
      const docs = [];
      snapshot.forEach(doc => {
        docs.push({ id: doc.id, ...doc.data() });
      });
      currentOutgoingRequests = docs.filter(d => d.status === 'pending');

      const accepted = docs.filter(d => d.status === 'accepted');
      if (accepted.length > 0) {
        autoUpdateWebLinkage(userId, accepted[0]);
      } else {
        checkAndAutoClearWebLinkage(userId);
      }
      refreshWebBindingCardUI();
    }, err => console.error("Outgoing requests listen error: ", err));

  incomingGroupRequestsSub = db.collection("group_requests")
    .where("receiverId", "==", userId)
    .where("status", "==", "pending")
    .onSnapshot(snapshot => {
      const docs = [];
      snapshot.forEach(doc => {
        docs.push({ id: doc.id, ...doc.data() });
      });
      currentIncomingGroupRequests = docs;
      refreshWebBindingCardUI();
    }, err => console.error("Incoming group requests listen error: ", err));
}

function autoUpdateWebLinkage(userId, request) {
  const isSender = request.senderId === userId;
  const relativeNudgeId = isSender
    ? request.receiverNudgeId
    : request.senderNudgeId;
  const relativeRole = isSender ? request.receiverRole : request.senderRole;
  const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
  const isAlreadyLinked = store.guardianInviteStatus?.status === 'linked' && store.guardianInvite?.relativeId === relativeNudgeId;
  if (isAlreadyLinked) return;

  db.collection("users").doc(userId).update({
    "webToolsState.guardianInvite": {
      "linkId": request.id,
      "goal": "共同健康與專注",
      "permission": "只看總覽",
      "message": "親屬帳號已連結。",
      "relativeId": relativeNudgeId,
      "relativeRole": relativeRole
    },
    "webToolsState.guardianInviteStatus": {
      "status": "linked",
      "updatedAt": new Date().toISOString()
    }
  }).then(() => {
    console.log("Web linkage auto-updated successfully.");
  }).catch(err => {
    console.error("Failed to auto-update web linkage: ", err);
  });
}

function checkAndAutoClearWebLinkage(userId) {
  const store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
  const isLinked = store.guardianInviteStatus?.status === 'linked';
  if (!isLinked) return;

  db.collection("guardian_requests")
    .where("receiverId", "==", userId)
    .where("status", "==", "accepted")
    .get()
    .then(incomingSnap => {
      if (incomingSnap.size > 0) return;
      db.collection("guardian_requests")
        .where("senderId", "==", userId)
        .where("status", "==", "accepted")
        .get()
        .then(outgoingSnap => {
          if (outgoingSnap.size > 0) return;

          db.collection("users").doc(userId).update({
            "webToolsState.guardianInvite": firebase.firestore.FieldValue.delete(),
            "webToolsState.guardianInviteStatus": firebase.firestore.FieldValue.delete()
          }).then(() => {
            console.log("Web linkage auto-cleared successfully.");
          }).catch(err => {
            console.error("Failed to auto-clear web linkage: ", err);
          });
        });
    });
}

function refreshWebBindingCardUI() {
  renderGroupRequestsList();
  if (document.getElementById("webBindingGatedCard")) {
    renderRequestsList();
  }

  if (document.getElementById("notificationsPageContainer")) {
    renderNotificationsPage();
  }

  // 顯示全域的親屬綁定邀請通知橫幅
  const main = document.querySelector(".main");
  if (!main) return;

  let banner = document.getElementById("globalGuardianRequestBanner");
  if (currentIncomingRequests.length > 0) {
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "globalGuardianRequestBanner";
      banner.style.cssText = "background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 12px; padding: 12px 20px; margin: 16px 0 24px 0; display: flex; align-items: center; justify-content: space-between; gap: 16px;";

      const firstSection = main.querySelector("header.hero, section, .page-section, div:not(#globalGuardianRequestBanner)");
      if (firstSection) {
        firstSection.insertAdjacentElement("beforebegin", banner);
      } else {
        main.insertAdjacentElement("afterbegin", banner);
      }
    }

    const req = currentIncomingRequests[0];
    const senderName = req.senderNickname || "使用者";
    const senderNudge = req.senderNudgeId || "";
    const senderRole = getRoleLabel(req.senderRole || "personal");

    banner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <span style="font-size: 24px;">🔔</span>
        <div>
          <strong style="color: #f59e0b; display: block; margin-bottom: 4px;">收到親屬綁定邀請</strong>
          <span style="color: rgba(255,255,255,0.85); font-size: 14px;">${escapeHtml(senderName)} (${escapeHtml(senderNudge)}) [身分：${escapeHtml(senderRole)}] 邀請與您建立親屬連結。接收邀請後將開始雙向數據同步。</span>
        </div>
      </div>
      <div style="display: flex; gap: 8px;">
        <button data-request-action="approve-guardian" data-request-id="${escapeHtml(req.id)}" style="background: #10b981; border: none; color: #fff; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 700; cursor: pointer;">同意</button>
        <button data-request-action="decline-guardian" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 700; cursor: pointer;">拒絕</button>
      </div>
    `;
  } else {
    if (banner) banner.remove();
  }

  // 顯示全域的團體綁定邀請通知橫幅
  let groupBanner = document.getElementById("globalGroupRequestBanner");
  if (currentIncomingGroupRequests.length > 0) {
    if (document.getElementById("webGroupRequestsContainer")) {
      renderGroupRequestsList();
    }

    if (!groupBanner) {
      groupBanner = document.createElement("div");
      groupBanner.id = "globalGroupRequestBanner";
      groupBanner.style.cssText = "background: rgba(20, 184, 166, 0.1); border: 1px solid rgba(20, 184, 166, 0.3); border-radius: 12px; padding: 12px 20px; margin: 16px 0 24px 0; display: flex; align-items: center; justify-content: space-between; gap: 16px;";

      const firstSection = main.querySelector("header.hero, section, .page-section, div:not(#globalGuardianRequestBanner):not(#globalGroupRequestBanner)");
      if (firstSection) {
        firstSection.insertAdjacentElement("beforebegin", groupBanner);
      } else {
        main.insertAdjacentElement("afterbegin", groupBanner);
      }
    }

    const req = currentIncomingGroupRequests[0];
    const senderName = req.senderNickname || "使用者";
    const senderNudge = req.senderNudgeId || "";
    const groupName = req.groupName || "自律團體";
    const groupId = req.groupId || "";

    groupBanner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <span style="font-size: 24px;">👥</span>
        <div>
          <strong style="color: #14b8a6; display: block; margin-bottom: 4px;">收到團體邀請</strong>
          <span style="color: rgba(255,255,255,0.85); font-size: 14px;">${escapeHtml(senderName)} (${escapeHtml(senderNudge)}) 邀請您加入團隊【${escapeHtml(groupName)}】(ID: ${escapeHtml(groupId)})。同意後將會與團隊同步您的挑戰進度！</span>
        </div>
      </div>
      <div style="display: flex; gap: 8px;">
        <button data-request-action="approve-group" data-request-id="${escapeHtml(req.id)}" data-group-id="${escapeHtml(groupId)}" data-group-name="${escapeHtml(groupName)}" style="background: #14b8a6; border: none; color: #fff; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 700; cursor: pointer;">同意加入</button>
        <button data-request-action="decline-group" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 700; cursor: pointer;">拒絕</button>
      </div>
    `;
  } else {
    if (groupBanner) groupBanner.remove();
  }
}

function sendWebGroupRequest(targetNudgeId, groupId, groupName) {
  const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
  if (!activeUserId || !db) return;

  const targetNudgeIdUpper = targetNudgeId.trim().toUpperCase();
  if (!targetNudgeIdUpper) {
    toast("Nudge ID 不能為空");
    return;
  }

  db.collection("users").doc(activeUserId).get().then(mySnap => {
    if (!mySnap.exists) return;
    const myData = mySnap.data();
    const myNudgeId = myData.myNudgeId || myData.username || "";
    const myNickname = myData.nickname || "使用者";

    if (targetNudgeIdUpper === myNudgeId.toUpperCase()) {
      toast("不能邀請自己");
      return;
    }

    db.collection("public_profiles").where("username", "==", targetNudgeIdUpper).limit(1).get().then(querySnap => {
      if (querySnap.empty) {
        toast("找不到該 Nudge ID 的使用者");
        return;
      }
      const receiverSnap = querySnap.docs[0];
      const receiverId = receiverSnap.id;

      db.collection("group_requests")
        .where("senderId", "==", activeUserId)
        .where("receiverId", "==", receiverId)
        .where("status", "==", "pending")
        .get()
        .then(outgoingCheck => {
          if (!outgoingCheck.empty) {
            toast("已發送過邀請，請耐心等待對方同意");
            return;
          }

          db.collection("group_requests").add({
            senderId: activeUserId,
            senderNudgeId: myNudgeId,
            senderNickname: myNickname,
            receiverId: receiverId,
            groupId: groupId,
            groupName: groupName,
            status: "pending",
            createdAt: new Date().toISOString()
          }).then(() => {
            toast(`已成功向 ${targetNudgeIdUpper} 送出邀請！`);
            document.getElementById("webGroupInviteInput").value = "";
          }).catch(err => {
            console.error(err);
            toast("發送邀請失敗");
          });
        });
    });
  }).catch(err => console.error(err));
}

function approveWebGroupRequest(requestId, groupId, groupName) {
  const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
  if (!db || !activeUserId) return;

  joinCanonicalWebGroup(activeUserId, groupId, requestId).then(() => {
    toast(`已成功加入${groupName ? `「${groupName}」` : ""}團隊！ 🎉`);
    window.location.reload();
  }).catch(err => {
    console.error(err);
    toast("同意失敗");
  });
}

function declineWebGroupRequest(requestId) {
  if (!db) return;
  db.collection("group_requests").doc(requestId).update({
    status: "declined",
    updatedAt: new Date().toISOString()
  }).then(() => {
    toast("已拒絕該邀請");
  }).catch(err => {
    console.error(err);
    toast("操作失敗");
  });
}

window.approveWebGroupRequest = approveWebGroupRequest;
window.declineWebGroupRequest = declineWebGroupRequest;

document.addEventListener("click", event => {
  const button = event.target.closest("[data-request-action]");
  if (!button) return;
  const action = button.dataset.requestAction;
  const requestId = button.dataset.requestId || "";
  if (action === "approve-group") {
    approveWebGroupRequest(
      requestId,
      button.dataset.groupId || "",
      button.dataset.groupName || ""
    );
  } else if (action === "decline-group") {
    declineWebGroupRequest(requestId);
  } else if (action === "approve-guardian") {
    approveWebGuardianRequest(requestId);
  } else if (action === "decline-guardian") {
    declineWebGuardianRequest(requestId);
  } else if (action === "cancel-guardian") {
    cancelWebGuardianRequest(requestId);
  }
});

function renderGroupRequestsList() {
  const container = document.getElementById("webGroupRequestsContainer");
  if (!container) return;

  let html = "";
  if (currentIncomingGroupRequests.length > 0) {
    html += `
      <div class="web-pending-section" style="margin-top: 24px; text-align: left; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.1);">
        <h4 style="font-size: 13px; color: #14b8a6; margin-bottom: 12px; font-weight: 700;">待處理的團體邀請：</h4>
    `;
    currentIncomingGroupRequests.forEach(req => {
      const senderName = req.senderNickname || "使用者";
      const senderNudge = req.senderNudgeId || "";
      const groupName = req.groupName || "自律小組";
      const groupId = req.groupId || "";
      html += `
        <div class="web-pending-item" style="display: flex; align-items: center; justify-content: space-between; padding: 12px; background: rgba(20, 184, 166, 0.08); border: 1px solid rgba(20, 184, 166, 0.2); border-radius: 8px; margin-bottom: 8px;">
          <div>
            <div style="font-size: 14px; color: #fff; font-weight: 700; margin-bottom: 4px;">團隊：${escapeHtml(groupName)}</div>
            <div style="font-size: 12px; color: rgba(255,255,255,0.6);">邀請人：${escapeHtml(senderName)} (${escapeHtml(senderNudge)})</div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button data-request-action="approve-group" data-request-id="${escapeHtml(req.id)}" data-group-id="${escapeHtml(groupId)}" data-group-name="${escapeHtml(groupName)}" style="background: #14b8a6; border: none; color: #fff; padding: 6px 12px; border-radius: 6px; font-size: 12px; cursor: pointer; font-weight: 700;">同意</button>
            <button data-request-action="decline-group" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 6px 12px; border-radius: 6px; font-size: 12px; cursor: pointer; font-weight: 700;">拒絕</button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
  } else {
    html = `
      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.1); font-size: 13px; color: var(--muted);">
        目前沒有待處理的團體邀請。
      </div>
    `;
  }
  container.innerHTML = html;
}

function renderNotificationsPage() {
  const container = document.getElementById("notificationsPageContainer");
  if (!container) return;

  const totalPending = currentIncomingRequests.length + currentIncomingGroupRequests.length;
  const countEl = document.getElementById("totalPendingCount");
  if (countEl) countEl.textContent = totalPending;

  if (totalPending === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 40px; color: var(--muted);">
        <span style="font-size: 48px; display: block; margin-bottom: 12px; opacity: 0.5;">📭</span>
        <strong style="font-size: 16px;">目前沒有任何待處理的邀請</strong>
        <p style="margin-top: 8px;">當您收到親屬綁定或團隊邀請時，會顯示在這裡。</p>
      </div>
    `;
    return;
  }

  let html = "";

  if (currentIncomingRequests.length > 0) {
    html += `
      <div style="margin-bottom: 32px;">
        <h3 style="color: #f59e0b; margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 20px;">🛡️</span> 親屬綁定邀請
        </h3>
    `;
    currentIncomingRequests.forEach(req => {
      const senderName = req.senderNickname || "使用者";
      const senderNudge = req.senderNudgeId || "";
      const senderRole = getRoleLabel(req.senderRole || "personal");
      html += `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 16px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.2); border-radius: 12px; margin-bottom: 12px;">
          <div>
            <div style="font-size: 15px; color: #fff; font-weight: 700; margin-bottom: 4px;">邀請人：${escapeHtml(senderName)} (${escapeHtml(senderNudge)})</div>
            <div style="font-size: 13px; color: rgba(255,255,255,0.7);">對方目前身分：<strong style="color: #f59e0b;">${escapeHtml(senderRole)}</strong></div>
          </div>
          <div style="display: flex; gap: 10px;">
            <button data-request-action="approve-guardian" data-request-id="${escapeHtml(req.id)}" style="background: #10b981; border: none; color: #fff; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer;">同意</button>
            <button data-request-action="decline-guardian" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer;">拒絕</button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }

  if (currentIncomingGroupRequests.length > 0) {
    html += `
      <div style="margin-bottom: 32px;">
        <h3 style="color: #14b8a6; margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 20px;">👥</span> 團隊組織邀請
        </h3>
    `;
    currentIncomingGroupRequests.forEach(req => {
      const senderName = req.senderNickname || "使用者";
      const senderNudge = req.senderNudgeId || "";
      const groupName = req.groupName || "自律小組";
      const groupId = req.groupId || "";
      html += `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 16px; background: rgba(20, 184, 166, 0.08); border: 1px solid rgba(20, 184, 166, 0.2); border-radius: 12px; margin-bottom: 12px;">
          <div>
            <div style="font-size: 15px; color: #fff; font-weight: 700; margin-bottom: 4px;">團隊：${escapeHtml(groupName)} (ID: ${escapeHtml(groupId)})</div>
            <div style="font-size: 13px; color: rgba(255,255,255,0.7);">邀請人：${escapeHtml(senderName)} (${escapeHtml(senderNudge)})</div>
          </div>
          <div style="display: flex; gap: 10px;">
            <button data-request-action="approve-group" data-request-id="${escapeHtml(req.id)}" data-group-id="${escapeHtml(groupId)}" data-group-name="${escapeHtml(groupName)}" style="background: #14b8a6; border: none; color: #fff; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer;">加入</button>
            <button data-request-action="decline-group" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer;">拒絕</button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }

  container.innerHTML = html;
}

function sendWebGuardianRequest(targetNudgeId) {
  const activeUserId = firebase.auth().currentUser?.uid;
  if (!activeUserId || !db) return;

  const targetNudgeIdUpper = targetNudgeId.trim().toUpperCase();
  if (!targetNudgeIdUpper) {
    toast("Nudge ID 不能為空");
    return;
  }

  return db.collection("users").doc(activeUserId).get().then(mySnap => {
    if (!mySnap.exists) throw new Error("請先完成帳號設定");
    const myData = mySnap.data();
    const myNudgeId = myData.myNudgeId || myData.username || "";
    const myNickname = myData.nickname || "使用者";
    const myRole = myData.userRole || "personal";

    if (targetNudgeIdUpper === myNudgeId.toUpperCase()) {
      toast("不能與自己進行親屬綁定");
      return;
    }

    return db.collection("public_profiles").where("username", "==", targetNudgeIdUpper).limit(1).get().then(querySnap => {
      if (querySnap.empty) {
        toast("找不到該 Nudge ID 的使用者");
        return;
      }
      const receiverSnap = querySnap.docs[0];
      const receiverId = receiverSnap.id;
      const receiverData = receiverSnap.data();
      const receiverNudgeId = receiverData.username || "";
      const receiverRole = receiverData.familyRole || "personal";

      try {
        window.NudgeFamilyLinkContract.buildFamilyLinkPayload({
          senderId: activeUserId,
          senderRole: myRole,
          receiverId,
          receiverRole,
        });
      } catch (error) {
        toast(myRole === receiverRole
          ? "你們兩位選了同一種身分，連結需要一位家長和一位孩子"
          : "對方還沒選身分，請他先到「親屬帳號連結」選家長或孩子");
        return;
      }

      if (
        activeFamilyLinks.some(link =>
          Array.isArray(link.participantIds) &&
          link.participantIds.includes(receiverId),
        )
      ) {
        toast("你們已經有有效的家庭連結");
        return;
      }

      return db.collection("guardian_requests")
        .where("senderId", "==", activeUserId)
        .where("receiverId", "==", receiverId)
        .where("status", "==", "pending")
        .get()
        .then(outgoingCheck => {
          if (!outgoingCheck.empty) {
            toast("已發送過綁定申請，請耐心等待對方同意");
            return;
          }

          return db.collection("guardian_requests")
            .where("senderId", "==", receiverId)
            .where("receiverId", "==", activeUserId)
            .where("status", "==", "pending")
            .get()
            .then(incomingCheck => {
              if (!incomingCheck.empty) {
                toast("對方已送出申請，請在邀請列表回覆");
                return;
              }

              return db.collection("guardian_requests").add({
                senderId: activeUserId,
                senderNudgeId: myNudgeId,
                senderNickname: myNickname,
                senderRole: myRole,
                receiverId: receiverId,
                receiverNudgeId: receiverNudgeId,
                receiverRole: receiverRole,
                status: "pending",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              }).then(() => {
                toast(`已成功向 ${receiverNudgeId} 發送綁定申請！`);

              });
            });
        });
    });
  });
}

function approveWebGuardianRequest(requestId) {
  if (!db) return;
  const currentUserId = firebase.auth().currentUser?.uid;
  const requestRef = db.collection("guardian_requests").doc(requestId);
  const linkRef = db.collection("family_links").doc(requestId);
  db.runTransaction(async transaction => {
    const requestSnap = await transaction.get(requestRef);
    if (!requestSnap.exists) throw new Error("找不到親屬綁定申請");
    const request = requestSnap.data();
    if (!currentUserId || request.receiverId !== currentUserId) {
      throw new Error("只有邀請接收者可以同意連結");
    }
    const now = new Date().toISOString();
    const link = window.NudgeFamilyLinkContract.buildFamilyLinkPayload({
      senderId: request.senderId,
      senderRole: request.senderRole,
      receiverId: request.receiverId,
      receiverRole:
        request.receiverRole ||
        (request.senderRole === "guardian" ? "child" : "guardian"),
      now,
    });
    transaction.update(requestRef, {
      status: "accepted",
      updatedAt: now,
    });
    transaction.set(linkRef, link);
    [link.guardianId, link.childId].forEach(participantId => {
      const role = participantId === link.guardianId ? "guardian" : "child";
      const membership = buildWebRelationshipMembership({
        scopeType: "family",
        scopeId: requestId,
        scopeName: `家庭連結 ${requestId.slice(-8)}`,
        userId: participantId,
        role,
        now,
      });
      transaction.set(
        db.collection("relationship_memberships").doc(
          membership.membershipId,
        ),
        membership,
      );
    });
  }).then(() => {
    toast("已成功同意親屬綁定！ 🎉");
  }).catch(err => {
    console.error(err);
    toast("同意失敗");
  });
}

function declineWebGuardianRequest(requestId) {
  if (!db) return;
  db.collection("guardian_requests").doc(requestId).update({
    status: "declined",
    updatedAt: new Date().toISOString()
  }).then(() => {
    toast("已拒絕該綁定申請");
  }).catch(err => {
    console.error(err);
    toast("操作失敗");
  });
}

function cancelWebGuardianRequest(requestId) {
  if (!db) return;
  db.collection("guardian_requests").doc(requestId).update({
    status: "cancelled",
    updatedAt: new Date().toISOString()
  }).then(() => {
    toast("已取消綁定申請");
  }).catch(err => {
    console.error(err);
    toast("取消失敗");
  });
}

// Expose these methods globally so inline html onclick can access them
window.approveWebGuardianRequest = approveWebGuardianRequest;
window.declineWebGuardianRequest = declineWebGuardianRequest;
window.cancelWebGuardianRequest = cancelWebGuardianRequest;

function renderRequestsList() {
  const container = document.getElementById("webRequestsContainer");
  if (!container) return;

  let html = "";

  if (currentIncomingRequests.length > 0) {
    html += `
      <div class="web-pending-section" style="margin-top: 15px; text-align: left;">
        <h4 style="font-size: 13px; color: #fff; margin-bottom: 8px; font-weight: 700;">待處理的親屬綁定申請：</h4>
    `;
    currentIncomingRequests.forEach(req => {
      const senderName = req.senderNickname || "使用者";
      const senderNudge = req.senderNudgeId || "";
      html += `
        <div class="web-pending-item" style="display: flex; align-items: center; justify-content: space-between; padding: 10px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; margin-bottom: 8px;">
          <span style="font-size: 13px; color: #fff;">${escapeHtml(senderName)} (${escapeHtml(senderNudge)})</span>
          <div style="display: flex; gap: 8px;">
            <button data-request-action="approve-guardian" data-request-id="${escapeHtml(req.id)}" style="background: #10b981; border: none; color: #fff; padding: 4px 10px; border-radius: 4px; font-size: 12px; cursor: pointer; font-weight: 600;">同意</button>
            <button data-request-action="decline-guardian" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 4px 10px; border-radius: 4px; font-size: 12px; cursor: pointer; font-weight: 600;">拒絕</button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }

  if (currentOutgoingRequests.length > 0) {
    html += `
      <div class="web-pending-section" style="margin-top: 15px; text-align: left;">
    `;
    currentOutgoingRequests.forEach(req => {
      html += `
        <div class="web-pending-item" style="display: flex; align-items: center; justify-content: space-between; padding: 10px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; margin-bottom: 8px;">
          <span style="font-size: 13px; color: rgba(255, 255, 255, 0.7); display: flex; align-items: center; gap: 6px;">
            <span style="color: #f59e0b;">⏳</span> 已向 ${escapeHtml(req.receiverNudgeId)} 發送申請，等待同意中...
          </span>
          <button data-request-action="cancel-guardian" data-request-id="${escapeHtml(req.id)}" style="background: transparent; border: 1px solid rgba(255, 255, 255, 0.3); color: rgba(255,255,255,0.6); padding: 4px 10px; border-radius: 4px; font-size: 12px; cursor: pointer; font-weight: 600;">取消</button>
        </div>
      `;
    });
    html += `</div>`;
  }

  container.innerHTML = html;

  const form = document.getElementById("webBindingForm");
  if (form) {
    if (currentOutgoingRequests.length > 0) {
      form.style.display = "none";
    } else {
      form.style.display = "flex";
    }
  }
}

function bindWebRelationshipAction(buttonId, inputId, requiredMessage, action) {
  const button = document.getElementById(buttonId);
  if (!button || button.dataset.relationshipBound) return;
  button.dataset.relationshipBound = "1";
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    const input = document.getElementById(inputId);
    const value = input?.value.trim();
    if (!value) {
      toast(requiredMessage);
      input?.focus();
      return;
    }
    const userId = typeof firebase !== "undefined" && firebase.auth().currentUser?.uid;
    if (!userId || !db) {
      toast("請先登入");
      return;
    }
    button.disabled = true;
    try {
      await action(value, userId);
    } catch (error) {
      console.error(error);
      toast(error.code ? "操作失敗，請稍後再試" : error.message || "操作失敗，請稍後再試");
    } finally {
      button.disabled = false;
    }
  });
}

function bindWebGroupActions(suffix = "") {
  bindWebRelationshipAction("webGroupCreateBtn" + suffix, "webGroupNameInput" + suffix, "請輸入有效的團體名稱", async (name, userId) => {
    const groupId = await createCanonicalWebGroup(userId, name);
    toast(`已建立「${name}」，團體 ID 為 ${groupId}`);
  });
  bindWebRelationshipAction("webGroupJoinBtn" + suffix, "webGroupIdInput" + suffix, "請輸入有效的團體 ID", async (groupId, userId) => {
    const group = await joinCanonicalWebGroup(userId, groupId.toUpperCase());
    toast(`已加入「${group.groupName}」`);
  });
}

function showWebRelativeBindingCard(atTop) {
  const main = document.querySelector(".main");
  if (!main) return;

  if (!document.getElementById("webBindingGatedCard")) {

    const cardHtml = `
      <div id="webBindingGatedCard" class="web-binding-gated-wrapper" style="margin-bottom: 24px;">
        <h2>🛡️ 親屬帳號連結</h2>
        <p id="webBindingDesc">您還未與家人進行親屬綁定。請在下方輸入對方的 Nudge ID 發送申請，或在列表處理待同意的申請。連結後即可查看對方專注、睡眠與健康數據。</p>

        <div id="webRequestsContainer" style="margin-bottom: 20px;"></div>

        <div id="webBindingForm" class="web-binding-form">
          <label for="webRelativeIdInput">親屬的 Nudge ID</label>
          <input type="text" id="webRelativeIdInput" autocapitalize="characters" spellcheck="false" class="web-binding-input" placeholder="輸入對方的 Nudge ID (例如: NDG_XXXXXX)">
          <button id="webRelativeBindBtn" class="role-gatekeeper-btn" style="width: 100%;">發送綁定申請</button>
        </div>
      </div>
    `;

    if (atTop) {
      // Insert at the very top of main, before any existing sections
      const firstSection = main.querySelector("section, .page-section, div:not(.hero)");
      if (firstSection) {
        firstSection.insertAdjacentHTML("beforebegin", cardHtml);
      } else {
        main.insertAdjacentHTML("afterbegin", cardHtml);
      }
    } else {
      main.insertAdjacentHTML("beforeend", cardHtml);
    }

  }

  bindWebRelationshipAction("webRelativeBindBtn", "webRelativeIdInput", "請輸入有效的 Nudge ID", sendWebGuardianRequest);
  renderRequestsList();
}

// Names come from the public profile, so people see 「阿哲」 and not a Nudge ID.
const personNames = new Map();
function personNameHtml(userId, fallback) {
  if (!userId) return escapeHtml(fallback || "");
  const known = personNames.get(userId);
  if (typeof known === "string") return escapeHtml(known || fallback || "");
  setTimeout(fillPersonNames, 0);
  return `<span data-person-id="${escapeHtml(userId)}">${escapeHtml(fallback || "")}</span>`;
}
function fillPersonNames() {
  document.querySelectorAll("[data-person-id]").forEach(async node => {
    const userId = node.dataset.personId;
    if (!personNames.has(userId)) {
      personNames.set(userId, db.collection("public_profiles").doc(userId).get()
        .then(snap => snap.data()?.nickname || "").catch(() => ""));
    }
    const name = await personNames.get(userId);
    personNames.set(userId, name);
    if (name) node.textContent = name;
    node.removeAttribute("data-person-id");
  });
}
window.personNameHtml = personNameHtml;

function familyPartnerId(link) {
  const me = typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  return (link?.participantIds || []).find(id => id !== me) || "";
}

function showGuardianLinkedBanner(data) {
  const main = document.querySelector(".main");
  if (!main) return;
  const relativeId = data.webToolsState?.guardianInvite?.relativeId || "家人";
  const banner = document.createElement("div");
  banner.id = "webGuardianLinkedBanner";
  banner.className = "family-linked-banner";
  banner.innerHTML = `
    <div><strong>已和 ${personNameHtml(familyPartnerId(activeFamilyLink), relativeId)} 連結</strong><p>可以互送鼓勵、一起訂目標；看得到哪些資料由孩子決定。</p></div>
    <button type="button" onclick="unlinkWebGuardian()">解除家人連結</button>
  `;
  const firstSection = main.querySelector("section, .page-section");
  if (firstSection) {
    firstSection.insertAdjacentElement("beforebegin", banner);
  } else {
    main.insertAdjacentElement("afterbegin", banner);
  }
}

async function unlinkWebGuardian() {
  const userId = window.firebase?.auth().currentUser?.uid;
  if (!db || !userId) {
    toast("請先登入再解除親屬連結");
    return;
  }
  if (!window.confirm("確定解除親屬連結？雙方將停止共享陪伴資料。")) return;
  try {
    let link = activeFamilyLink;
    if (!link) {
      const links = await db.collection("family_links")
        .where("participantIds", "array-contains", userId).get();
      const active = links.docs.filter(doc => doc.data().status === "active");
      if (active.length > 1) {
        toast("請先選擇要解除的家人連結");
        return;
      }
      if (active.length === 1) link = { ...active[0].data(), id: active[0].id };
    }
    if (link) {
      const inviteRef = db.collection("guardian_requests").doc(link.id);
      const invite = await inviteRef.get().catch(error => {
        if (error.code !== "permission-denied" && error.code !== "not-found") throw error;
        return null;
      });
      const batch = db.batch();
      const now = new Date().toISOString();
      batch.update(db.collection("family_links").doc(link.id), {
        status: "ended",
        endedBy: userId,
        endedAt: now,
        updatedAt: now,
      });
      if (invite?.exists && invite.data().status === "accepted") {
        batch.update(inviteRef, { status: "ended", updatedAt: now });
      }
      [link.guardianId, link.childId].forEach(
        participantId => {
          const membership = buildWebRelationshipMembership({
            scopeType: "family",
            scopeId: link.id,
            scopeName: `家庭連結 ${link.id.slice(-8)}`,
            userId: participantId,
            role:
              participantId === link.guardianId
                ? "guardian"
                : "child",
            status: "ended",
            endedBy: userId,
            now,
          });
          batch.set(
            db.collection("relationship_memberships").doc(
              membership.membershipId,
            ),
            membership,
            { merge: true },
          );
        },
      );
      batch.update(db.collection("users").doc(userId), {
        "webToolsState.guardianInvite": firebase.firestore.FieldValue.delete(),
        "webToolsState.guardianInviteStatus": firebase.firestore.FieldValue.delete(),
        updatedAt: now,
      });
      await batch.commit();
      toast("已解除親屬連結");
      return;
    }

    const [incoming, outgoing] = await Promise.all([
      db.collection("guardian_requests").where("receiverId", "==", userId).get(),
      db.collection("guardian_requests").where("senderId", "==", userId).get()
    ]);
    const batch = db.batch();
    const now = new Date().toISOString();
    for (const invite of incoming.docs) {
      if (invite.data().status === "pending") batch.update(invite.ref, { status: "declined", updatedAt: now });
    }
    for (const invite of outgoing.docs) {
      if (invite.data().status === "pending") batch.update(invite.ref, { status: "cancelled", updatedAt: now });
    }
    batch.update(db.collection("users").doc(userId), {
      "webToolsState.guardianInvite": firebase.firestore.FieldValue.delete(),
      "webToolsState.guardianInviteStatus": firebase.firestore.FieldValue.delete(),
      updatedAt: new Date().toISOString()
    });
    await batch.commit();
    toast("已解除親屬連結");
  } catch (error) {
    console.error("解除親屬連結失敗：", error);
    toast("解除失敗，請稍後再試");
  }
}

window.unlinkWebGuardian = unlinkWebGuardian;

function requireCanonicalWebGroupManager() {
  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  if (!userId || !activeWebGroup) {
    throw new Error("請先加入有效團體");
  }
  if (
    activeWebMembership("group", activeWebGroup.id, userId)?.role !==
    "manager"
  ) {
    throw new Error("只有目前團體的管理者可以發布團體內容");
  }
  return { group: activeWebGroup, userId };
}

async function publishCanonicalWebGroupChallenge({ type, days, reward }) {
  const { group, userId } = requireCanonicalWebGroupManager();
  const now = new Date().toISOString();
  const payload = window.NudgeGroupContract.buildGroupChallenge({
    group,
    publisherId: userId,
    challengeId: `challenge_${webUniqueSuffix()}_${userId.slice(0, 8)}`,
    type,
    days,
    reward,
    now,
  });
  await db.collection("groups")
    .doc(group.id)
    .collection("challenges")
    .doc("current")
    .set(payload);
}

async function joinCanonicalWebGroupChallenge(challenge) {
  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  if (
    !userId ||
    !activeWebGroup ||
    !activeWebMembership("group", activeWebGroup.id, userId)
  ) {
    throw new Error("請先加入有效團體");
  }
  const existing = activeWebGroupChallengeParticipants.find(
    item =>
      item.memberId === userId &&
      item.challengeId === challenge?.challengeId,
  );
  if (existing) return existing;
  const payload = window.NudgeGroupContract.buildGroupChallengeParticipation({
    group: activeWebGroup,
    challenge,
    memberId: userId,
  });
  await db.collection("groups")
    .doc(activeWebGroup.id)
    .collection("challenges")
    .doc("current")
    .collection("participants")
    .doc(userId)
    .set(payload);
  return payload;
}

async function publishCanonicalWebStudySchedule({ title, meta }) {
  const { group, userId } = requireCanonicalWebGroupManager();
  const payload = window.NudgeGroupContract.buildGroupStudySchedule({
    group,
    publisherId: userId,
    title,
    meta,
  });
  await db.collection("groups")
    .doc(group.id)
    .collection("study_schedules")
    .add(payload);
}

async function deleteCanonicalWebStudySchedule(scheduleId) {
  const { group } = requireCanonicalWebGroupManager();
  if (!scheduleId) throw new Error("找不到要刪除的時段");
  await db.collection("groups")
    .doc(group.id)
    .collection("study_schedules")
    .doc(scheduleId)
    .delete();
}

async function publishCanonicalWebGroupTemplate({
  type,
  days,
  effort,
  strategy,
}) {
  const { group, userId } = requireCanonicalWebGroupManager();
  const payload = window.NudgeGroupContract.buildGroupTemplate({
    group,
    publisherId: userId,
    type,
    days,
    effort,
    strategy,
  });
  await db.collection("groups")
    .doc(group.id)
    .collection("templates")
    .add(payload);
}

async function deleteCanonicalWebGroupTemplate(templateId) {
  const { group } = requireCanonicalWebGroupManager();
  await db.collection("groups")
    .doc(group.id)
    .collection("templates")
    .doc(templateId)
    .delete();
}

function generateWebGroupId() {
  return `GRP-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

async function createCanonicalWebGroup(userId, name) {
  const normalizedName = String(name || "").trim();
  if (!normalizedName) throw new Error("團體名稱不可空白");
  const groupId = generateWebGroupId();
  const batch = db.batch();
  const now = new Date().toISOString();
  batch.set(db.collection("groups").doc(groupId), {
    id: groupId,
    name: normalizedName,
    ownerId: userId,
    memberIds: [userId],
    status: "active",
    createdAt: now,
    updatedAt: now
  });
  const membership = buildWebRelationshipMembership({
    scopeType: "group",
    scopeId: groupId,
    scopeName: normalizedName,
    userId,
    role: "manager",
    now,
  });
  batch.set(
    db.collection("relationship_memberships").doc(membership.membershipId),
    membership,
  );
  await batch.commit();
  localStorage.setItem(relationshipSelectionKey("group", userId), groupId);
  return groupId;
}

async function joinCanonicalWebGroup(userId, groupIdInput, requestId = null) {
  const groupId = String(groupIdInput || "").trim().toUpperCase();
  if (!groupId) throw new Error("團體 ID 不可空白");
  const invitations = db.collection("group_requests");
  const inviteId = requestId || (await invitations
    .where("receiverId", "==", userId).where("groupId", "==", groupId)
    .where("status", "==", "pending").limit(1).get()).docs[0]?.id;
  const result = await db.runTransaction(async transaction => {
    const groupRef = db.collection("groups").doc(groupId);
    const groupSnapshot = await transaction.get(groupRef);
    if (!groupSnapshot.exists) throw new Error("找不到此團體 ID");
    const group = groupSnapshot.data();
    if (group.status !== "active") throw new Error("此團體目前無法加入");
    if (!group.name) throw new Error("團體資料不完整");
    if (group.memberIds.includes(userId)) return { groupId, groupName: group.name };
    if (!inviteId) throw new Error("請先取得團體管理者的邀請");
    const inviteRef = invitations.doc(inviteId);
    const invite = (await transaction.get(inviteRef)).data();
    if (invite?.status !== "pending" || invite.groupId !== groupId ||
        invite.senderId !== group.ownerId || invite.receiverId !== userId) {
      throw new Error("這則團體邀請已失效");
    }
    const now = new Date().toISOString();
    transaction.update(groupRef, {
      memberIds: firebase.firestore.FieldValue.arrayUnion(userId),
      lastMembershipChange: { type: "member_joined", memberId: userId, requestId: inviteId, by: userId, at: now },
      updatedAt: now
    });
    const membership = buildWebRelationshipMembership({
      scopeType: "group",
      scopeId: groupId,
      scopeName: group.name,
      userId,
      role: group.ownerId === userId ? "manager" : "member",
      now,
    });
    transaction.set(
      db.collection("relationship_memberships").doc(membership.membershipId),
      membership,
      { merge: true },
    );
    transaction.update(inviteRef, { status: "accepted", updatedAt: now });
    return { groupId, groupName: group.name };
  });
  localStorage.setItem(relationshipSelectionKey("group", userId), groupId);
  return result;
}

async function leaveCanonicalWebGroup(userId, groupId) {
  const fallbackGroup = activeWebGroups.find(group => group.id !== groupId);
  await db.runTransaction(async transaction => {
    const groupRef = db.collection("groups").doc(groupId);
    const summaryRef = groupRef.collection("member_summaries").doc(userId);
    const participationRef = groupRef
      .collection("challenges")
      .doc("current")
      .collection("participants")
      .doc(userId);
    const groupSnapshot = await transaction.get(groupRef);
    const now = new Date().toISOString();
    if (groupSnapshot.exists) {
      const group = groupSnapshot.data();
      const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
      if (group.ownerId === userId && memberIds.length > 1) {
        throw new Error("團體仍有其他成員，請先移除成員或轉移管理權");
      }
      if (group.ownerId === userId) {
        transaction.delete(groupRef);
      } else {
        transaction.update(groupRef, {
          memberIds: firebase.firestore.FieldValue.arrayRemove(userId),
          updatedAt: now
        });
      }
      const membership = buildWebRelationshipMembership({
        scopeType: "group",
        scopeId: groupId,
        scopeName: group.name,
        userId,
        role: group.ownerId === userId ? "manager" : "member",
        status: "ended",
        endedBy: userId,
        now,
      });
      transaction.set(
        db.collection("relationship_memberships").doc(
          membership.membershipId,
        ),
        membership,
        { merge: true },
      );
    }
    transaction.delete(summaryRef);
    transaction.delete(participationRef);
  });
  if (fallbackGroup) {
    localStorage.setItem(
      relationshipSelectionKey("group", userId),
      fallbackGroup.id,
    );
  } else {
    localStorage.removeItem(relationshipSelectionKey("group", userId));
  }
}

async function removeCanonicalWebGroupMember(memberId) {
  const { group, userId } = requireCanonicalWebGroupManager();
  const groupRef = db.collection("groups").doc(group.id);
  const summaryRef = groupRef.collection("member_summaries").doc(memberId);
  const participationRef = groupRef
    .collection("challenges")
    .doc("current")
    .collection("participants")
    .doc(memberId);
  return db.runTransaction(async transaction => {
    const groupSnapshot = await transaction.get(groupRef);
    if (!groupSnapshot.exists) {
      throw new Error("團體資料不存在");
    }
    const currentGroup = { id: groupSnapshot.id, ...groupSnapshot.data() };
    const update = window.NudgeGroupContract.buildMemberRemoval({
      group: currentGroup,
      managerId: userId,
      memberId,
    });
    const now = new Date().toISOString();
    const membership = buildWebRelationshipMembership({
      scopeType: "group",
      scopeId: group.id,
      scopeName: group.name,
      userId: memberId,
      role: group.ownerId === memberId ? "manager" : "member",
      status: "ended",
      endedBy: userId,
      now,
    });
    transaction.update(groupRef, update);
    transaction.set(
      db.collection("relationship_memberships").doc(membership.membershipId),
      membership,
      { merge: true },
    );
    transaction.delete(summaryRef);
    transaction.delete(participationRef);
  });
}

async function transferCanonicalWebGroupOwnership(nextManagerId) {
  const { group, userId } = requireCanonicalWebGroupManager();
  const groupRef = db.collection("groups").doc(group.id);
  return db.runTransaction(async transaction => {
    const groupSnapshot = await transaction.get(groupRef);
    if (!groupSnapshot.exists) {
      throw new Error("團體資料不存在");
    }
    const currentGroup = { id: groupSnapshot.id, ...groupSnapshot.data() };
    const update = window.NudgeGroupContract.buildOwnershipTransfer({
      group: currentGroup,
      managerId: userId,
      nextManagerId,
    });
    const now = new Date().toISOString();
    transaction.update(groupRef, update);
    [
      buildWebRelationshipMembership({
        scopeType: "group",
        scopeId: group.id,
        scopeName: group.name,
        userId,
        role: "member",
        now,
      }),
      buildWebRelationshipMembership({
        scopeType: "group",
        scopeId: group.id,
        scopeName: group.name,
        userId: nextManagerId,
        role: "manager",
        now,
      }),
    ].forEach(membership => {
      transaction.set(
        db.collection("relationship_memberships").doc(
          membership.membershipId,
        ),
        membership,
        { merge: true },
      );
    });
  });
}

async function migrateLegacyWebGroup(userId, userData) {
  if (!userData?.isGroupOwner || !userData.groupId || !userData.groupName) return;
  const groupRef = db.collection("groups").doc(userData.groupId);
  const existing = await groupRef.get();
  if (existing.exists) return;
  const now = new Date().toISOString();
  const membership = buildWebRelationshipMembership({
    scopeType: "group",
    scopeId: userData.groupId,
    scopeName: userData.groupName,
    userId,
    role: "manager",
    now,
  });
  const batch = db.batch();
  batch.set(groupRef, {
    id: userData.groupId,
    name: userData.groupName,
    ownerId: userId,
    memberIds: [userId],
    status: "active",
    migratedFromUserProjection: true,
    createdAt: now,
    updatedAt: now,
  });
  batch.set(
    db.collection("relationship_memberships").doc(membership.membershipId),
    membership,
  );
  await batch.commit();
}

async function ensureCanonicalWebMembership(userId, userData) {
  if (!userData?.groupId || userData.isGroupOwner) return;
  const groupRef = db.collection("groups").doc(userData.groupId);
  const groupSnapshot = await groupRef.get();
  if (!groupSnapshot.exists || groupSnapshot.data().status !== "active") return;
  const group = { id: groupSnapshot.id, ...groupSnapshot.data() };
  if (!Array.isArray(group.memberIds) || !group.memberIds.includes(userId)) return;
  const now = new Date().toISOString();
  const membership = buildWebRelationshipMembership({
    scopeType: "group",
    scopeId: group.id,
    scopeName: group.name,
    userId,
    role: group.ownerId === userId ? "manager" : "member",
    now,
  });
  const batch = db.batch();
  batch.set(
    db.collection("relationship_memberships").doc(membership.membershipId),
    membership,
    { merge: true },
  );
  await batch.commit();
}

function showWebGroupBindingCard(atTop) {
  const main = document.querySelector(".main");
  if (!main) return;

  if (!document.getElementById("webBindingGatedCard")) {

    const cardHtml = `
      <div id="webBindingGatedCard" class="web-binding-gated-wrapper" style="margin-bottom: 24px;">
        <h2>👥 團體自律組織連結</h2>
        <p>請先創建新的自律團體（獲取最高房主權限並生成團體 ID），或輸入已有組織 ID 加入，以解鎖專注挑戰、共同目標等功能：</p>
        <div class="web-binding-form" style="margin-bottom: 24px; border-bottom: 1px dashed rgba(255,255,255,0.1); padding-bottom: 24px;">
          <label for="webGroupNameInput">團體名稱</label>
          <input type="text" id="webGroupNameInput" class="web-binding-input" placeholder="輸入要創建的團體名稱 (例如: 皇家自律班)">
          <button id="webGroupCreateBtn" class="role-gatekeeper-btn" style="width: 100%;">創建新團體並獲取房主權限</button>
        </div>
        <div class="web-binding-form">
          <label for="webGroupIdInput">團體 ID</label>
          <input type="text" id="webGroupIdInput" class="web-binding-input" placeholder="輸入已有團體組織 ID (格式如: GRP-88921)">
          <button id="webGroupJoinBtn" class="role-gatekeeper-btn" style="width: 100%; background: transparent; border: 1px solid var(--page-accent); color: var(--page-accent);">輸入 ID 連結並加入</button>
        </div>
      </div>
    `;

    if (atTop) {
      const firstSection = main.querySelector("section, .page-section, div:not(.hero)");
      if (firstSection) {
        firstSection.insertAdjacentHTML("beforebegin", cardHtml);
      } else {
        main.insertAdjacentHTML("afterbegin", cardHtml);
      }
    } else {
      main.insertAdjacentHTML("beforeend", cardHtml);
    }

  }

  bindWebGroupActions();
  renderGroupRequestsList();
}

function renderWebGroupInfo(data) {
  const main = document.querySelector(".main");
  if (!main) return;

  const existingCard = document.getElementById("webGroupInfoCard");
  if (existingCard) {
    existingCard.remove();
  }

  const path = window.location.pathname;
  const isMainGroupsPage = path.includes("groups.html") || path.endsWith("/groups") || (document.body.getAttribute("data-page") === "groups" && !path.includes("groups-"));
  if (!isMainGroupsPage) return;

  const groupProfile = isPreviewMode() ? data : effectiveWebGroupProfile();
  const isOwner = groupProfile.isGroupOwner;
  const groupName = groupProfile.groupName || "自律小組";
  const groupId = groupProfile.groupId || "";

  const settings = document.getElementById("groupSettings");
  if (!settings) return;
  settings.innerHTML = groupId ? `
    <details id="webGroupInfoCard">
      <summary>團體設定</summary>
      <div class="group-outcome">
        <p>團體 ID <strong>${escapeHtml(groupId)}</strong></p>
        <button class="group-button group-danger" id="webGroupLeaveBtn" type="button">${isOwner ? "解散團體" : "退出團體"}</button>
      </div>
    </details>` : "";

  document.getElementById("webGroupLeaveBtn")?.addEventListener("click", () => {
    if (confirm(`確定要${isOwner ? '解散' : '退出'}「${groupName}」嗎？`)) {
      const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
      if (activeUserId && typeof db !== "undefined") {
        leaveCanonicalWebGroup(activeUserId, groupId).then(() => {
          toast("已退出當前團體");
        }).catch(err => {
          console.error("退出團體失敗：", err);
          toast("操作失敗，請稍後再試");
        });
      }
    }
  });
}

function renderWebGroupCreationPage(data) {
  const container = document.getElementById("groupsCreationContainer") || document.getElementById("groupsLinkContainer");
  if (!container) return;

  const activeUserId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  const isOwner =
    window.NudgeGroupContract?.isGroupManager(
      activeWebGroup,
      activeUserId,
    ) === true ||
    (isPreviewMode() && data.isGroupOwner === true);
  const groupName = activeWebGroup?.name || data.groupName || "自律小組";
  const groupId = activeWebGroup?.id || data.groupId || "";

  if (!groupId) {
    // Member has no group yet. Render the binding form beautifully inside the page!
    container.innerHTML = `
      <div class="workspace-layout">
        <div class="panel">
          <span class="eyebrow">建立團體</span>
          <h2>👥 創建您的自律組織</h2>
          <p>輸入要建立的團隊名稱。系統將為您生成唯一的團隊 ID。您可以在手機 App 端輸入該 ID 加入此團隊並進行同步。</p>
          <div class="web-binding-form" style="margin-top: 20px;">
            <label for="webGroupNameInputPage">團體名稱</label>
        <input type="text" id="webGroupNameInputPage" class="web-binding-input" placeholder="例如: 皇家自律班" style="margin-bottom: 12px; width: 100%; max-width: 400px; display: block;">
            <button id="webGroupCreateBtnPage" class="button primary" style="padding: 10px 20px; font-weight: 700; cursor: pointer;">創建新團體並獲取房主權限</button>
          </div>
        </div>
        <aside class="panel">
          <span class="eyebrow">加入團體</span>
          <h2>🔗 加入已有團隊</h2>
          <p>輸入其他房主建立的組織 ID，加入其組織並進行同步。</p>
          <div class="web-binding-form" style="margin-top: 20px;">
            <label for="webGroupIdInputPage">團體 ID</label>
        <input type="text" id="webGroupIdInputPage" class="web-binding-input" placeholder="格式如: GRP-88921" style="margin-bottom: 12px; width: 100%; max-width: 400px; display: block;">
            <button id="webGroupJoinBtnPage" class="button ghost" style="padding: 10px 20px; font-weight: 700; cursor: pointer;">輸入 ID 連結並加入</button>
          </div>
          <div id="webGroupRequestsContainer"></div>
        </aside>
      </div>
    `;

    bindWebGroupActions("Page");

    renderGroupRequestsList();
    return;
  }

  // Already has a group. Render the management interface with real-time member listing!
  container.innerHTML = `
    <div class="workspace-layout">
      <div class="panel" style="flex: 2;">
        <span class="eyebrow">團體資料</span>
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
          <div>
            <h2 style="margin: 0; color: #fff; font-size: 24px; font-weight: 800;">${escapeHtml(groupName)}</h2>
            <p style="margin: 4px 0 0 0; color: var(--muted); font-size: 14px; font-family: monospace;">團體 ID：${escapeHtml(groupId)}</p>
          </div>
          <span style="background: rgba(20, 184, 166, 0.15); color: #14b8a6; padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; border: 1px solid rgba(20, 184, 166, 0.3);">
            ${isOwner ? '👑 團主' : '👥 成員'}
          </span>
        </div>

        <span class="eyebrow">團體成員</span>
        <div class="table-responsive" style="margin-top: 14px;">
          <table class="table" style="width: 100%; border-collapse: collapse; text-align: left;">
            <thead>
              <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); color: var(--muted); font-size: 12px; text-transform: uppercase;">
                <th style="padding: 12px 8px;">成員</th>
                <th style="padding: 12px 8px;">身分</th>
                <th style="padding: 12px 8px; text-align: center;">分享狀態</th>
                <th style="padding: 12px 8px; text-align: center;">自律分數</th>
                <th style="padding: 12px 8px;">成果摘要</th>
                <th style="padding: 12px 8px; text-align: right;">管理</th>
              </tr>
            </thead>
            <tbody id="webGroupMembersListTable" style="font-size: 14px; color: rgba(255,255,255,0.85);">
              <tr>
                <td colspan="6" style="padding: 24px; text-align: center; color: var(--muted);">正在讀取成員名單…</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <aside class="panel" style="flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <span class="eyebrow">設定</span>
          <h2>管理團體</h2>
          <p style="margin-top: 8px; color: var(--muted); font-size: 14px;">
            ${isOwner ? '你可以邀請、移除成員或轉移管理權；只有團體剩下你一人時才能解散，避免成員關係被意外清除。' : '你可以隨時退出；退出後就看不到這個團體的挑戰和模板。'}
          </p>
          ${isOwner ? `
            <div style="margin-top: 24px; padding-top: 24px; border-top: 1px dashed rgba(255,255,255,0.1);">
              <span class="eyebrow">邀請成員</span>
              <h3 style="font-size: 16px; margin-bottom: 8px;">邀請新成員加入</h3>
              <div style="display: flex; flex-direction: column; gap: 12px;">
                <input type="text" id="webGroupInviteInput" aria-label="要邀請的 Nudge ID" class="web-binding-input" placeholder="輸入要邀請的 Nudge ID" style="width: 100%;">
                <button id="webGroupInviteBtn" class="button primary" style="width: 100%; font-weight: 700;">送出邀請</button>
              </div>
            </div>
          ` : ''}
        </div>
        <div style="margin-top: 24px;">
          <button id="webGroupLeaveBtnPage" class="button" style="width: 100%; background: #ef4444; border: none; color: #fff; padding: 12px; border-radius: 8px; font-weight: 700; cursor: pointer; transition: all 0.2s;">
            ${isOwner ? '解散團體' : '退出團體'}
          </button>
        </div>
      </aside>
    </div>
  `;

  // Bind Leave / Disband action
  document.getElementById("webGroupLeaveBtnPage")?.addEventListener("click", () => {
    if (confirm(`確定要${isOwner ? '解散' : '退出'}「${groupName}」嗎？`)) {
      const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
      if (activeUserId && typeof db !== "undefined") {
        leaveCanonicalWebGroup(activeUserId, groupId).then(() => {
          toast("已離開團體");
          window.location.reload();
        }).catch(err => {
          console.error("退出團體失敗：", err);
          toast("操作失敗，請稍後再試");
        });
      }
    }
  });

  document.getElementById("webGroupInviteBtn")?.addEventListener("click", () => {
    const inviteInput = document.getElementById("webGroupInviteInput");
    const targetId = inviteInput ? inviteInput.value.trim() : "";
    if (!targetId) {
      toast("請輸入有效的 Nudge ID");
      return;
    }
    sendWebGroupRequest(targetId, groupId, groupName);
  });

  renderCanonicalWebGroupMembers();
}

function renderCanonicalWebGroupMembers() {
  const listTable = document.getElementById("webGroupMembersListTable");
  if (!listTable) return;
  const group = activeWebGroup;
  if (!group || !Array.isArray(group.memberIds)) {
    listTable.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--muted);">正在讀取成員名單…</td></tr>`;
    return;
  }
  const currentUserId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  const canManage =
    window.NudgeGroupContract?.isGroupManager(group, currentUserId) === true;
  const summariesByMember = new Map(
    activeWebGroupSummaries.map(summary => [summary.memberId, summary]),
  );

  listTable.innerHTML = group.memberIds
    .map(memberId => {
      const summaryDoc = summariesByMember.get(memberId);
      const summary = summaryDoc?.summary || null;
      const isOwner = memberId === group.ownerId;
      const completed = Number(summary?.completedTasks || 0);
      const total = Number(summary?.totalTasks || 0);
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const actions = canManage && !isOwner
        ? `<div style="display:flex; gap:6px; justify-content:flex-end;">
            <button type="button" class="button ghost" data-group-member-action="transfer" data-member-id="${escapeHtml(memberId)}">轉移管理權</button>
            <button type="button" class="button ghost" data-group-member-action="remove" data-member-id="${escapeHtml(memberId)}">移除</button>
          </div>`
        : "—";
      return `
        <tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
          <td style="padding:14px 8px;">
            <div style="font-weight:700;color:#fff;">${summaryDoc?.displayName ? escapeHtml(summaryDoc.displayName) : personNameHtml(memberId, "成員")}</div>
          </td>
          <td data-label="身分" style="padding:14px 8px;">${isOwner ? "👑 團主" : "👥 成員"}</td>
          <td data-label="分享" style="padding:14px 8px;text-align:center;color:${summary ? "#10b981" : "var(--muted)"};">${summary ? "已同意" : "未分享"}</td>
          <td data-label="自律分數" style="padding:14px 8px;text-align:center;font-weight:800;">${summary ? escapeHtml(summary.disciplineScore || 0) : "—"}</td>
          <td data-label="成果" style="padding:14px 8px;color:var(--muted);">${summary ? `${escapeHtml(summary.focusMinutes || 0)} 分鐘專注・${escapeHtml(summary.steps || 0)} 步・任務 ${escapeHtml(rate)}%` : "還沒有分享"}</td>
          <td style="padding:14px 8px;text-align:right;">${actions}</td>
        </tr>`;
    })
    .join("");

  listTable
    .querySelectorAll("[data-group-member-action]")
    .forEach(button => {
      button.addEventListener("click", async () => {
        const memberId = button.dataset.memberId;
        const action = button.dataset.groupMemberAction;
        if (action === "remove" && window.NudgeSafety) {
          window.NudgeSafety.removeContent(button, group.id, memberId, "remove", "group");
          return;
        }
        const prompt = action === "transfer"
          ? `確定把團體交給 ${personNames.get(memberId) || "這位成員"} 管理？`
          : `確定移除 ${personNames.get(memberId) || "這位成員"}？分享的成果也會一起移除。`;
        if (!confirm(prompt)) return;
        try {
          if (action === "transfer") {
            await transferCanonicalWebGroupOwnership(memberId);
            toast("團體管理權已轉移");
          } else {
            await removeCanonicalWebGroupMember(memberId);
            toast("團體成員已移除");
          }
        } catch (error) {
          console.error(error);
          toast(error.message || "成員異動失敗");
        }
      });
    });
}

function renderCanonicalGroupRanking() {
  const rankingList = document.querySelector("[data-group-ranking-list]");
  if (!rankingList) return;
  const rankingName = document.querySelector("[data-group-ranking-name]");
  const rankingCopy = document.querySelector("[data-group-ranking-copy]");
  const summaryCopy = document.querySelector("[data-group-ranking-summary]");
  const exportButton = document.getElementById("groupSummaryExportBtn");
  const memberCount = activeWebGroup?.memberIds?.length || 0;
  const summaries = activeWebGroup
    ? activeWebGroupSummaries.filter(summary =>
        activeWebGroup.memberIds.includes(summary.memberId),
      )
    : [];

  if (!summaries.length) {
    if (rankingName) rankingName.textContent = "尚未產生";
    if (rankingCopy) {
      rankingCopy.textContent = `0 / ${memberCount} 位成員已同意分享。`;
    }
    rankingList.innerHTML = `
      <p class="group-empty">目前還沒有成員分享成果</p>`;
    if (summaryCopy) {
      summaryCopy.textContent =
        `已分享 0／${memberCount} 位`;
    }
    if (exportButton) {
      exportButton.disabled = true;
      exportButton.textContent = "匯出";
      exportButton.onclick = null;
    }
    return;
  }

  const ranked = [...summaries].sort(
    (a, b) =>
      Number(b.summary?.disciplineScore || 0) -
      Number(a.summary?.disciplineScore || 0),
  );
  const top = ranked[0];
  if (rankingName) {
    rankingName.textContent = top.displayName || top.memberId;
  }
  if (rankingCopy) {
    rankingCopy.textContent =
      `${top.summary?.disciplineScore || 0} 分・僅計入 ${ranked.length} 位已同意成員。`;
  }
  rankingList.innerHTML = `<ol class="group-rank-list">
    ${ranked.map((item, index) => {
      const summary = item.summary || {};
      return `<li>
        <span class="group-rank-number">${index + 1}</span>
        <span><strong>${escapeHtml(item.displayName || item.memberId)}</strong>
          <small>${escapeHtml(summary.focusMinutes || 0)} 分鐘專注</small></span>
        <strong>${escapeHtml(summary.disciplineScore || 0)} 分</strong>
      </li>`;
    }).join("")}
  </ol>`;

  const averageScore = Math.round(
    ranked.reduce(
      (sum, item) => sum + Number(item.summary?.disciplineScore || 0),
      0,
    ) / ranked.length,
  );
  if (summaryCopy) {
    summaryCopy.textContent =
      `已分享 ${ranked.length}／${memberCount} 位 · 平均 ${averageScore} 分`;
  }
  if (exportButton) {
    exportButton.disabled = false;
    exportButton.textContent = "匯出";
    exportButton.onclick = () => {
      const header =
        "排名,顯示名稱,紀律分數,專注分鐘,步數,睡眠時數,完成任務,任務總數";
      const rows = ranked.map((item, index) => {
        const summary = item.summary || {};
        const safeName = String(item.displayName || item.memberId)
          .replaceAll('"', '""');
        return [
          index + 1,
          `"${safeName}"`,
          summary.disciplineScore || 0,
          summary.focusMinutes || 0,
          summary.steps || 0,
          summary.sleepHours || 0,
          summary.completedTasks || 0,
          summary.totalTasks || 0,
        ].join(",");
      });
      downloadTextFile(
        "nudge-group-consented-results.csv",
        `\uFEFF${[header, ...rows].join("\n")}`,
      );
    };
  }
}

function getRoleLabel(role) {
  switch (role) {
    case "personal": return "個人";
    case "child": return "孩子";
    case "guardian": return "家長";
    case "group": return "團體";
    case "enterprise": return "企業管理";
    case "tutor": return "補習班管理";
    case "school": return "學校班級";
    default: return "未設定";
  }
}

function showGatekeeperOverlay(icon, title, desc, targetRole) {
  const overlayHtml = `
    <div id="roleGatekeeperOverlay" class="role-gatekeeper-overlay">
      <div class="role-gatekeeper-content">
        <div class="role-gatekeeper-inner">
          <div class="role-gatekeeper-icon">${icon}</div>
          <div class="role-gatekeeper-title">${title}</div>
          <div class="role-gatekeeper-desc">${desc}</div>
          <button id="roleGatekeeperBtn" class="role-gatekeeper-btn">一鍵切換為【${getRoleLabel(targetRole)}】身分</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", overlayHtml);

  // 綁定按鈕點擊事件
  const btn = document.getElementById("roleGatekeeperBtn");
  if (btn) {
    btn.addEventListener("click", () => {
      const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
      if (activeUserId && typeof db !== "undefined") {
        db.collection("users").doc(activeUserId).update({
          userRole: targetRole,
          updatedAt: new Date().toISOString()
        }).then(() => {
          toast(`自律身份已成功切換為：【${getRoleLabel(targetRole)}】`);
        }).catch(err => {
          console.error("更新角色失敗：", err);
          toast("切換失敗，請稍後再試");
        });
      }
    });
  }
}

// ====================================================
// 🔧 同步伺服器設定
// 本機開發：http://127.0.0.1:5001
// 部署到 Render 後：改成你的 Render URL，例如：
//   https://nudge-sync-server.onrender.com
// ====================================================
const SYNC_SERVER_URL = "https://graduation-project-nudge.onrender.com";

function syncToFlaskServer(data, dailySummaries, tasks) {
  const latestSummary = dailySummaries[dailySummaries.length - 1] || {};
  const completedCount = tasks.filter(t => t.isDone || t.done).length;

  // 1. Sync User Profile
  fetch(`${SYNC_SERVER_URL}/api/sync/user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: "an_nudge",
      name: data.nickname || data.name || "使用者",
      avatar: "🧑‍🚀",
      status: data.signature || "被專案快搞瘋了"
    })
  }).catch(err => console.log("Flask User Sync Error: ", err));

  // 2. Sync Health
  fetch(`${SYNC_SERVER_URL}/api/sync/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: "an_nudge",
      sleep_hours: latestSummary.sleepHours || 7.5,
      steps: latestSummary.steps || 8000,
      exercise_minutes: latestSummary.exerciseMinutes || 45
    })
  }).catch(err => console.log("Flask Health Sync Error: ", err));

  // 3. Sync Focus & Planet Unlock
  fetch(`${SYNC_SERVER_URL}/api/sync/focus`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: "an_nudge",
      tasks_completed: completedCount,
      tasks_total: tasks.length,
      focus_minutes: latestSummary.focusMinutes || (data.focusSeconds ? Math.floor(data.focusSeconds / 60) : 40),
      current_goal: data.webToolsState?.guardianInvite?.goal || ""
    })
  })
  .then(res => res.json())
  .then(resData => {
    if (resData.new_planet_unlocked) {
      toast(`🪐 太陽系躍遷！本週自律達標，Flask 後端成功為您解鎖新星球：【${resData.new_planet_unlocked}】！`);
    }
  })
  .catch(err => console.log("Flask Focus Sync Error: ", err));
}

let previousTasksState = null;
let currentUserTasks = [];
let currentUserDailySummaries = [];
let childDocSub = null;
let currentChildNudgeId = null;

function updateParentDashboardWithChildData(childData) {
  const tasks = childData.tasks || [];
  const dailySummaries = childData.dailySummaries || [];

  const completedTasksCount = tasks.filter(t => t.isDone || t.done).length;
  const completionRate = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  const todaySummary = dailySummaries[dailySummaries.length - 1] || {};
  const sleepHours = todaySummary.sleepHours || (childData.sleepHours || 0);
  const steps = todaySummary.steps || (childData.steps || 0);
  const focusMinutes = todaySummary.focusMinutes || (childData.focusSeconds ? Math.floor(childData.focusSeconds / 60) : 0);

  const childTasksCountEl = document.getElementById("childTasksCount");
  if (childTasksCountEl) {
    childTasksCountEl.dataset.count = completedTasksCount;
    childTasksCountEl.textContent = `${completedTasksCount} 個`;
  }

  const childTasksRingEl = document.getElementById("childTasksRing");
  if (childTasksRingEl) {
    childTasksRingEl.style.setProperty("--p", `${completionRate}%`);
    const ringText = childTasksRingEl.querySelector("strong");
    if (ringText) ringText.textContent = `${completionRate}%`;
  }

  const childFocusValEl = document.getElementById("childFocusVal");
  if (childFocusValEl) {
    childFocusValEl.dataset.count = focusMinutes;
    childFocusValEl.textContent = `${focusMinutes} 分`;
  }

  const childFocusRingEl = document.getElementById("childFocusRing");
  if (childFocusRingEl) {
    const focusRate = Math.min(Math.round((focusMinutes / 60) * 100), 100);
    childFocusRingEl.style.setProperty("--p", `${focusRate}%`);
    const ringText = childFocusRingEl.querySelector("strong");
    if (ringText) ringText.textContent = `${focusRate}%`;
  }

  const childSleepValEl = document.getElementById("childSleepVal");
  if (childSleepValEl) {
    childSleepValEl.textContent = `${sleepHours.toFixed(1)} 小時`;
  }

  const childSleepRingEl = document.getElementById("childSleepRing");
  if (childSleepRingEl) {
    const sleepRate = Math.min(Math.round((sleepHours / 8) * 100), 100);
    childSleepRingEl.style.setProperty("--p", `${sleepRate}%`);
    const ringText = childSleepRingEl.querySelector("strong");
    if (ringText) ringText.textContent = `${sleepRate}%`;
  }

  const childStepsValEl = document.getElementById("childStepsVal");
  if (childStepsValEl) {
    childStepsValEl.dataset.count = steps;
    childStepsValEl.textContent = `${steps}`;
  }

  const childStepsRingEl = document.getElementById("childStepsRing");
  if (childStepsRingEl) {
    const stepsRate = Math.min(Math.round((steps / 10000) * 100), 100);
    childStepsRingEl.style.setProperty("--p", `${stepsRate}%`);
    const ringText = childStepsRingEl.querySelector("strong");
    if (ringText) ringText.textContent = `${stepsRate}%`;
  }

  if (dailySummaries.length > 0) {
    const scoresList = dailySummaries.map(s => s.disciplineScore || 0);
    const sleepList = dailySummaries.map(s => s.sleepHours || 0);

    const trendChart = document.getElementById("trendChart");
    if (trendChart && scoresList.length > 0) {
      drawLineChart(trendChart, scoresList.slice(-12));
    }

    const sleepChart = document.getElementById("sleepChart");
    if (sleepChart && sleepList.length > 0) {
      drawLineChart(sleepChart, sleepList.slice(-7), "#8d7aff");
    }
  }

  const weeklyRateEl = document.querySelector(".hero-card strong");
  if (weeklyRateEl) {
    weeklyRateEl.dataset.count = completionRate;
    weeklyRateEl.textContent = `${completionRate}%`;
  }

  const chipA = document.querySelector(".chip-a strong");
  if (chipA) {
    chipA.dataset.count = completionRate;
    chipA.textContent = `${completionRate}%`;
  }
}

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calculateWeeklyPlanetSettlement(data, now = new Date()) {
  const dayMillis = 86400000;
  const weekMillis = 7 * dayMillis;
  const dayKey = time => new Date(time).toISOString().slice(0, 10);
  const monday = (day) => {
    const midnight = Date.parse(day + "T00:00:00Z");
    return midnight - ((new Date(midnight).getUTCDay() + 6) % 7) * dayMillis;
  };
  // Taipei's calendar is UTC+8 and Nudge rolls over at 05:00.
  const target = monday(dayKey(now.getTime() + 3 * 3600000)) - weekMillis;
  const summaries = new Map((data.dailySummaries || []).map(summary => [summary.date, summary]));
  const first = [...summaries.keys()].filter(key => typeof key === "string").sort()[0];
  const last = Date.parse((data.lastSettledWeekMonday || "") + "T00:00:00Z");
  let earned = data.weeklyPlanetEarned === true;
  const revisit = last === target && !earned;
  let week = Number.isFinite(last)
    ? (revisit ? last : last + weekMillis)
    : (first && Number.isFinite(monday(first)) ? monday(first) : target);
  const pool = ["綠洲星球", "熔岩星球", "冰雪星球", "沙漠星球", "水晶星球", "暗物質星球"];
  const unlocked = Array.isArray(data.unlockedPlanets) && data.unlockedPlanets.length
    ? [...data.unlockedPlanets]
    : ["新手星球", ...pool.slice(0, Math.max(0, Number(data.planetCount) || 0))];
  let settled;
  for (; week <= target; week += weekMillis) {
    let completed = 0, total = 0;
    for (let i = 0; i < 7; i++) {
      const summary = summaries.get(dayKey(week + i * dayMillis));
      completed += Number(summary?.completedTasks) || 0;
      total += Number(summary?.totalTasks) || 0;
    }
    earned = total > 0 && completed / total >= 0.7;
    if (revisit && !earned) return null;
    if (earned) {
      const next = pool.find(planet => !unlocked.includes(planet));
      if (next) unlocked.push(next);
    }
    settled = dayKey(week);
  }
  if (!settled) return null;
  return {
    planetCount: Math.max(0, unlocked.length - 1),
    unlockedPlanets: unlocked,
    weeklyPlanetEarned: earned,
    lastSettledWeekMonday: settled,
  };
}

function checkWeeklyPlanetSettlementWeb(data, userId) {
  if (!db || !userId || !calculateWeeklyPlanetSettlement(data)) return;
  const ref = db.collection("users").doc(userId);
  db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || firebase.auth().currentUser?.uid !== userId) return;
    const settlement = calculateWeeklyPlanetSettlement(snapshot.data());
    if (settlement) transaction.update(ref, settlement);
  }).catch(error => console.error("Weekly planet settlement failed", error));
}
function updateLitPlanets(planetCount) {
  for (let i = 1; i <= 12; i++) {
    const sat = document.querySelector(".mission-satellite.s" + i);
    if (sat) {
      if (i <= planetCount) {
        sat.classList.add("active");
      } else {
        sat.classList.remove("active", "hidden-comet", "hidden-moon", "hidden-blackhole");
      }
    }
  }

  for (let i = 1; i <= 24; i++) {
    const gal = document.querySelector(".galaxy-planet.g" + i);
    if (gal) {
      if (i <= planetCount) {
        gal.classList.add("active");
      } else {
        gal.classList.remove("active", "hidden-comet", "hidden-moon", "hidden-blackhole");
      }
    }
  }

  for (let i = 1; i <= 12; i++) {
    const uni = document.querySelector(".universe-planet.u" + i);
    if (uni) {
      if (i <= planetCount - 24) {
        uni.classList.add("active");
      } else {
        uni.classList.remove("active", "hidden-explosion");
      }
    }
  }
}

function buildWebPublicAvatarProfile(rawAvatar) {
  const avatar = rawAvatar && typeof rawAvatar === "object" ? rawAvatar : {};
  const keys = [
    "skinToneIndex",
    "faceShapeIndex",
    "hairStyleIndex",
    "hairColorIndex",
    "eyeStyleIndex",
    "eyebrowStyleIndex",
    "mouthStyleIndex",
    "outfitStyleIndex",
    "outfitColorIndex",
    "accessoryIndex",
    "backgroundColorIndex",
    "avatarIconIndex",
  ];
  return Object.fromEntries(
    keys.map(key => [key, Number.isInteger(avatar[key]) ? avatar[key] : 0]),
  );
}

function buildWebPublicProfile(userId, data) {
  const fallbackNudgeId = `NDG_${userId.substring(0, 6).toUpperCase()}`;
  const username = String(data.username || data.myNudgeId || fallbackNudgeId)
    .trim()
    .slice(0, 40);
  const myNudgeId = String(data.myNudgeId || username)
    .trim()
    .slice(0, 40);
  const rawFamilyRole = data.userRole;
  const familyRole = ["guardian", "child"].includes(rawFamilyRole)
    ? rawFamilyRole
    : "personal";
  const rawPlanetCount = Number.isFinite(data.planetCount)
    ? Math.floor(data.planetCount)
    : 0;
  const accentColor = [
    "purple",
    "blue",
    "teal",
    "green",
    "orange",
    "pink",
    "red",
    "indigo",
  ].includes(data.accentColor)
    ? data.accentColor
    : "purple";
  return {
    schemaVersion: 1,
    userId,
    username: username || fallbackNudgeId,
    myNudgeId: myNudgeId || fallbackNudgeId,
    nickname: String(data.nickname || "自律使用者").trim().slice(0, 40) || "自律使用者",
    signature: String(data.signature || "").trim().slice(0, 160),
    avatarProfile: buildWebPublicAvatarProfile(data.avatarProfile),
    accentColor,
    planetCount: Math.max(0, rawPlanetCount),
    familyRole,
    profileTitleBadgeKey: String(data.profileTitleBadgeKey || "").slice(0, 80),
    unlockedBadgeDates:
      data.unlockedBadgeDates &&
      typeof data.unlockedBadgeDates === "object" &&
      !Array.isArray(data.unlockedBadgeDates)
        ? data.unlockedBadgeDates
        : {},
    updatedAt: new Date().toISOString(),
  };
}

async function syncWebPublicProfile(userId, data) {
  if (!db || !userId) return;
  await db.collection("public_profiles")
    .doc(userId)
    .set(buildWebPublicProfile(userId, data));
}

function renderWebDisciplineIdentity(snapshot) {
  const container = document.getElementById("disciplineIdentityContent");
  if (!container) return;
  const recovery = snapshot.recovery;
  const metrics = snapshot.metrics;
  const recoveryAction = ["starting", "gentle_return", "returning"]
    .includes(recovery.state);
  container.innerHTML = `
    <section class="panel">
      <span class="eyebrow">近 28 個自律日</span>
      <h2>${escapeHtml(snapshot.persona.title)}</h2>
      <p>${escapeHtml(snapshot.persona.description)}</p>
      <span class="status-pill">🔒 目前僅自己可見</span>
    </section>
    <section class="metric-grid">
      <article class="metric-card"><span>活躍日</span><strong>${metrics.activeDays}</strong><small>28 日觀察窗</small></article>
      <article class="metric-card"><span>完成活動</span><strong>${metrics.completedSessions}</strong><small>已存到雲端</small></article>
      <article class="metric-card"><span>專注</span><strong>${metrics.focusMinutes}</strong><small>分鐘</small></article>
      <article class="metric-card"><span>運動</span><strong>${metrics.exerciseMinutes}</strong><small>分鐘</small></article>
    </section>
    <section class="result-board">
      <strong>${recoveryAction ? "復原步驟" : "下一個小行動"}</strong>
      <p>${escapeHtml(recovery.message)}</p>
      <small>中斷不扣分，也不需要補做錯過的份量；新活動會保留原本歷史。</small>
      <a class="button primary" href="focus-desk.html">到專注書桌</a>
    </section>
    <section class="panel">
      <strong>這不是性格診斷</strong>
      <p>這份身分書依你完成的行動整理，會跟著新的行動改變；不會分享給好友、家庭或團體。</p>
    </section>
  `;
}

function renderWebDisciplineIdentityError(message) {
  const container = document.getElementById("disciplineIdentityContent");
  if (!container) return;
  container.innerHTML = `
    <section class="panel">
      <h2>還沒有自律身分書</h2>
      <p>${escapeHtml(message || "用你已完成的行動整理出第一份身分書。")}</p>
    </section>
  `;
}

async function refreshWebDisciplineIdentity(button) {
  if (!functions || isPreviewMode()) {
    throw new Error("請先以正式帳號登入");
  }
  if (button) {
    button.disabled = true;
    button.textContent = "更新中…";
  }
  try {
    await functions.httpsCallable("refreshDisciplineIdentity")({});
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "用最新紀錄更新";
    }
  }
}

let disciplineIdentityUnsubscribe = null;
function listenToWebDisciplineIdentity(userId) {
  if (!document.body.matches('[data-page="personal-identity"]') || !db) return;
  const button = document.getElementById("refreshDisciplineIdentityBtn");
  if (button && !button.dataset.bound) {
    button.dataset.bound = "true";
    button.addEventListener("click", async () => {
      try {
        await refreshWebDisciplineIdentity(button);
      } catch (error) {
        console.error(error);
        renderWebDisciplineIdentityError(error.message || "更新失敗，請稍後再試。");
      }
    });
  }
  if (disciplineIdentityUnsubscribe) disciplineIdentityUnsubscribe();
  disciplineIdentityUnsubscribe = db
    .collection("discipline_identity_snapshots")
    .doc(userId)
    .onSnapshot(async snapshot => {
      if (!snapshot.exists) {
        renderWebDisciplineIdentityError();
        try {
          await refreshWebDisciplineIdentity(button);
        } catch (error) {
          renderWebDisciplineIdentityError(error.message);
        }
        return;
      }
      try {
        const parsed = window.NudgeDisciplineIdentityContract
          .parseDisciplineIdentity(userId, snapshot.data());
        renderWebDisciplineIdentity(parsed);
      } catch (error) {
        console.error(error);
        renderWebDisciplineIdentityError("身分書沒有讀完整，請重新整理。");
      }
    }, error => {
      console.error(error);
      renderWebDisciplineIdentityError("無法讀取自律人格，請確認登入狀態。");
    });
}

function listenToUser(userId) {
  if (!db) return;
  listenToRequests(userId);
  if (["rooms", "room-chat"].includes(document.body.dataset.page)) {
    listenToWebRooms(userId);
  }
  const authenticatedUid = firebase.auth().currentUser?.uid;
  if (authenticatedUid && authenticatedUid === userId) {
    listenToWebRelationshipMemberships(userId);
    listenToFamilyLink(userId);
    listenToWebDisciplineIdentity(userId);
  }

  // Check if profile page is viewing a friend's profile
  if (document.body.dataset.page === "profile") {
    const urlParams = new URLSearchParams(window.location.search);
    const viewUserId = urlParams.get('userId');
    const viewNudgeId = urlParams.get('nudgeId');

    if (viewUserId && viewUserId !== userId) {
      // Load friend profile by UID
      db.collection("public_profiles").doc(viewUserId).get().then(snap => {
        if (snap.exists) {
          try { renderWebProfilePage(snap.data(), true, viewUserId); } catch(e) { console.error("Friend profile render error:", e); }
        }
      });
    } else if (viewNudgeId) {
      // Load friend profile by Nudge ID
      db.collection("public_profiles").where("myNudgeId", "==", viewNudgeId.toUpperCase()).limit(1).get().then(snap => {
        if (!snap.empty) {
          const friendDoc = snap.docs[0];
          try { renderWebProfilePage(friendDoc.data(), true, friendDoc.id); } catch(e) { console.error("Friend profile render error:", e); }
        }
      });
    }
  }
  webUserProfileSub?.();
  webUserProfileSub = db.collection("users").doc(userId).onSnapshot((docSnap) => {
    if (firebase.auth().currentUser?.uid !== userId) return;
    if (!docSnap.exists) {
      // Create a default user document in Firestore!
      const defaultData = {
        id: userId,
        nickname: "新自律使用者",
        myNudgeId: 'NDG_' + userId.substring(0, 6).toUpperCase(),
        username: 'NDG_' + userId.substring(0, 6).toUpperCase(),
        planetCount: 0,
        weeklyPlanetEarned: false,
        tasks: [],
        dailySummaries: [],
        accentColor: "purple",
        signature: "今天也在穩定前進",
        profileTitleBadgeKey: "",
        userRole: "personal",
        isStudying: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.collection("users").doc(userId).set(defaultData).then(() => {
        console.log("Default user document created for newly signed-in user:", userId);
      }).catch(err => {
        console.error("Failed to create default user document:", err);
      });
      return;
    }
    const data = docSnap.data();
    if (!firebase.auth().currentUser?.isAnonymous) writeProfileDisplayCache(userId, data);
    currentWebUserData = data;
    syncWebPublicProfile(userId, data).catch(error => {
      console.warn("Public profile sync skipped:", error);
    });

    migrateLegacyWebGroup(userId, data).catch(error => {
      console.warn("Legacy group migration skipped:", error);
    });
    ensureCanonicalWebMembership(userId, data).catch(error => {
      console.warn("Canonical group membership repair skipped:", error);
    });

    updateSidebarProfile(data);

    if (document.body.dataset.page === "profile") {
      // Check if we're viewing own profile or a friend's profile via query params
      const urlParams = new URLSearchParams(window.location.search);
      const viewUserId = urlParams.get('userId');
      const viewNudgeId = urlParams.get('nudgeId');

      if ((viewUserId && viewUserId !== userId) || viewNudgeId) {
        // Visitor mode: load friend's profile from Firestore (handled separately below)
        // Don't overwrite own data into profile page
      } else {
        try { renderWebProfilePage(data, false, userId); } catch(e) { console.error("Profile page render error:", e); }
      }
    }

    // Family content and consent are synchronized through the canonical
    // family_links record. Parent pages never subscribe to the child's raw
    // user document.

    // Group role and shared publications come from the canonical Group record.
    // User-document group fields only locate the record during migration.
    listenToCanonicalWebGroup(userId, data.groupId);

    const dailySummaries = data.dailySummaries || [];
    const tasks = data.tasks || [];
    currentUserTasks = tasks;
    currentUserDailySummaries = dailySummaries;

    // Settle weekly planets and update lit visual planet orbits
    try {
      checkWeeklyPlanetSettlementWeb(data, userId);
    } catch (e) {
      console.error("Weekly settlement run error on web:", e);
    }

    try {
      updateLitPlanets(data.planetCount || 0);
    } catch (e) {
      console.error("Failed to update lit planets from count:", e);
    }

    // An empty task list is a valid account state. Tasks are created only
    // after the player explicitly confirms a draft (including onboarding).
    if (document.body.dataset.page === 'town' &&
        !(Number.isInteger(data.avatarProfile?.faceShapeIndex) && data.avatarProfile.faceShapeIndex >= 0)) {
      loadWindowModule('NudgeOnboardingEntry', 'assets/onboarding_entry.js?v=1', 'Onboarding unavailable')
        .then(entry => {
          window.nudgeOnboardingEntry ||= entry.create({
            auth: firebase.auth(), db,
            isInTown: () => document.body.dataset.page === 'town',
            isShowing: () => document.getElementById('townWindowFrame')?.getAttribute('src')?.split('?')[0] === 'onboarding.html',
            open: path => window.NudgeTownWindow?.open(path),
          });
          window.nudgeOnboardingEntry.consider(userId);
        }).catch(() => {});
    }

    // 📡 網頁端自動偵測任務在手機端達成！
    if (previousTasksState !== null) {
      tasks.forEach(task => {
        const prev = previousTasksState.find(pt => pt.id === task.id);
        if (prev && !prev.isDone && !prev.done && (task.isDone || task.done)) {
          toast(`手機剛完成「${task.title || task.name}」，這裡也更新了`);
        }
      });
    }
    previousTasksState = JSON.parse(JSON.stringify(tasks));

    if (dailySummaries.length > 0) {
      const scores = dailySummaries.map(s => s.disciplineScore || 0);
      const sleepHours = dailySummaries.map(s => s.sleepHours || 0);

      const trendChart = $("#trendChart");
      if (trendChart && scores.length > 0) {
        drawLineChart(trendChart, scores.slice(-12));
      }

      const sleepChart = $("#sleepChart");
      if (sleepChart && sleepHours.length > 0) {
        drawLineChart(sleepChart, sleepHours.slice(-7), "#8d7aff");
      }
    }

    let completionRate = 0;
    if (tasks.length > 0) {
      const completedCount = tasks.filter(t => t.isDone || t.done).length;
      completionRate = Math.round((completedCount / tasks.length) * 100);
      const chipA = $(".chip-a strong");
      if (chipA) {
        chipA.dataset.count = completionRate;
        chipA.textContent = `${completionRate}%`;
      }

      const prosperityElement = document.querySelector(".hero-card strong");
      if (prosperityElement) {
        if (document.body.dataset.page === "operations") {
          const coins = typeof data.disciplineCoins === 'number' ? data.disciplineCoins : 0;
          prosperityElement.dataset.count = coins;
          prosperityElement.textContent = `${coins}`;
        } else if (document.body.dataset.page === "planet") {
          prosperityElement.dataset.count = completionRate;
          prosperityElement.textContent = `${completionRate}`;
        }
      }

      if (document.body.dataset.page === "planet") {
        if (typeof window.bindFirestoreMissions === 'function') {
          window.bindFirestoreMissions(tasks);
        }
      }
    }

    if (document.body.dataset.page === "planet") {
      const todaySummary = dailySummaries[dailySummaries.length - 1] || {};
      const completedCount = tasks.filter(t => t.isDone || t.done).length;
      const syncData = {
        completedTasks: completedCount || 3,
        focusMinutes: todaySummary.focusMinutes || (data.focusSeconds ? Math.floor(data.focusSeconds/60) : 40),
        sleepHours: todaySummary.sleepHours || 7.0,
        activeFriendsCount: data.friends ? data.friends.length : 2
      };
      if (typeof update3DPlanet === 'function') {
        update3DPlanet(syncData);
      }
    }

    // Propagate user, health, and focus stats to local python Flask server
    syncToFlaskServer(data, dailySummaries, tasks);

    // 📡 Web端自動偵測並同步來自手機 App 建立的膠囊、信件、家長狀態等
    let store = JSON.parse(localStorage.getItem("nudgeWebTools") || "{}");
    let changed = false;
    const planetGoal = data.webToolsState?.planetGoal;
    const savedGoal = $("[data-planet-saved]");
    if (savedGoal) savedGoal.textContent = planetGoal
      ? `下週目標：${planetGoal.building} · ${planetGoal.condition}` : "";
    if (data.webToolsState) {
      for (const k in data.webToolsState) {
        if (k === "challenge" || k === "template") continue;
        if (JSON.stringify(store[k]) !== JSON.stringify(data.webToolsState[k])) {
          store[k] = data.webToolsState[k];
          changed = true;
        }
      }
    }
    if (data.webToolsCollection) {
      for (const k in data.webToolsCollection) {
        if (k === "studySchedules") continue;
        if (JSON.stringify(store[k]) !== JSON.stringify(data.webToolsCollection[k])) {
          store[k] = data.webToolsCollection[k];
          changed = true;
        }
      }
    }
    if (changed) {
      localStorage.setItem("nudgeWebTools", JSON.stringify(store));
      if (typeof window.renderSavedList === 'function') {
        window.renderSavedList("[data-capsule-list]", "capsules", "<article><strong>尚未保存</strong><span>建立第一個時間膠囊後會出現在這裡。</span></article>");
        window.renderSavedList("[data-encourage-list]", "encouragements", "<article><strong>尚未送出</strong><span>送出鼓勵卡後會出現在這裡。</span></article>");
        window.renderSavedList("[data-study-list]", "studySchedules", "<article><strong>尚未排程</strong><span>新增讀書時段後會出現在這裡。</span></article>");
      }
    }
  });
}

function parseTaskDueDateStart(dueDate) {
  if (!dueDate) return null;
  if (typeof dueDate.toDate === "function") {
    const date = dueDate.toDate();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
  if (typeof dueDate === "string") {
    const match = dueDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function isDeadlineTaskReadyForWeb(task) {
  const taskType = task.taskType || "fixed";
  if (taskType !== "deadline") return true;

  const due = parseTaskDueDateStart(task.dueDate);
  if (!due) return false;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return today >= due;
}

window.bindFirestoreMissions = function(tasks) {
  const list = document.getElementById("dynamicMissionList");
  if (!list) return;

  list.innerHTML = "";
  tasks.slice(0, 36).forEach((task, index) => {
    const title = task.title || task.name || "自律任務";
    const done = task.isDone || task.done || false;
    const isDeadlineTask = (task.taskType || "fixed") === "deadline";
    const deadlineReady = isDeadlineTaskReadyForWeb(task);
    const canToggle = !isDeadlineTask || deadlineReady || done;
    const taskId = task.id || "";
    const sId = "s" + (index + 1);

    let taskType = "general";
    if (/(專案|期末|大考|挑戰)/.test(title)) {
      taskType = "skyscraper";
    } else if (/(書|讀|作業|考試|專注|報告)/.test(title)) {
      taskType = "study";
    } else if (/(健康|水|睡|運動|步)/.test(title)) {
      taskType = "health";
    }

    list.innerHTML += `
      <li class="mission-item" data-task-id="${escapeHtml(taskId)}">
        <label>
          <input type="checkbox" class="mission-check" data-satellite="${sId}" data-index="${index}" data-task-id="${escapeHtml(taskId)}" data-task-type="${taskType}" ${done ? 'checked' : ''} ${canToggle ? '' : 'disabled'} />
          <span>${escapeHtml(title)}</span>
        </label>
        <div class="mission-meta">
          <div class="energy-bar-container">
            <div class="energy-bar" style="width: ${done ? '100%' : '60%'}; background: ${done ? '#00ffcc' : '#f59e0b'};"></div>
          </div>
          <div class="mission-actions" style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 14px; color: inherit; font-weight: 700;">
              ${done ? '✅ 已同步完成' : isDeadlineTask && !deadlineReady ? '📅 尚未到驗收日' : '⏳ 行動中'}
            </span>
            <button class="cyber-btn delete-mission-btn" data-task-id="${escapeHtml(taskId)}" style="font-size: 10px; padding: 2px 6px; border-color: rgba(239, 68, 68, 0.4); color: #ef4444; background: transparent; cursor: pointer; border-radius: 4px; box-shadow: none;">刪除</button>
          </div>
        </div>
      </li>
    `;

    // Toggle active class on satellites in real-time
    const sat = document.querySelector("." + sId);
    const plot = document.querySelector("." + sId.replace("s", "p"));
    const gal = document.querySelector(".g" + (index + 1));
    const uni = document.querySelector(".u" + (index - 23));

    if (done) {
      if (plot) {
        plot.classList.add("built");
        plot.classList.add("built-" + taskType);
      }
    } else {
      if (plot) {
        plot.classList.remove("built", "built-study", "built-health", "built-general", "built-skyscraper");
      }
    }
  });

  const checks = list.querySelectorAll(".mission-check");
  checks.forEach((check) => {
    check.addEventListener("change", (e) => {
      const taskId = e.target.dataset.taskId;
      const isChecked = e.target.checked;
      const activeUserId = localStorage.getItem("nudgeActiveDemoUserId");
      const authenticatedUserId = firebase.auth().currentUser?.uid || null;
      if (!activeUserId || activeUserId !== authenticatedUserId || !db) {
        e.target.checked = !isChecked;
        toast("請先登入要更新任務的本人帳號。");
        return;
      }

      const docRef = db.collection("users").doc(activeUserId);
      docRef.get().then((docSnap) => {
        if (!docSnap.exists) {
          e.target.checked = !isChecked;
          return;
        }
        const data = docSnap.data();
        const currentTasks = data.tasks || [];
        const selectedTask = currentTasks.find(t => t.id === taskId);
        const wasDone = Boolean(selectedTask?.isDone || selectedTask?.done);
        if (!selectedTask || wasDone === isChecked) return;
        if (isChecked && selectedTask && !isDeadlineTaskReadyForWeb(selectedTask)) {
          e.target.checked = false;
          toast("截止日任務尚未到驗收日，暫時不能勾選完成");
          return;
        }
        const occurredAt = new Date();
        window.queueWebTaskLedgerEvent({
          userId: authenticatedUserId,
          taskId,
          completed: isChecked,
          occurredAt,
        }).then(() => {
          toast(isChecked ? "任務完成" : "已取消完成");
        }).catch(error => {
          e.target.checked = !isChecked;
          console.warn("Unable to durably queue task state:", error);
          toast("這次沒有存成功，任務狀態沒有改變，請再試一次。");
        });
      }).catch(error => {
        e.target.checked = !isChecked;
        console.warn("Unable to load Firestore task:", error);
        toast("無法載入任務，請稍後重試。");
      });
    });
  });

  // 🗑️ 刪除任務事件綁定與同步手機
  const deleteBtns = list.querySelectorAll(".delete-mission-btn");
  deleteBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const taskId = e.target.dataset.taskId;
      const activeUserId = localStorage.getItem("nudgeActiveDemoUserId");
      if (!activeUserId || !db) return;

      if (confirm("確定要刪除此自律任務並同步至手機端嗎？")) {
        const docRef = db.collection("users").doc(activeUserId);
        db.runTransaction(async transaction => {
          const docSnap = await transaction.get(docRef);
          if (!docSnap.exists) return;
          const data = docSnap.data();
          const currentTasks = data.tasks || [];
          const updatedTasks = currentTasks.filter(t => t.id !== taskId);
          if (updatedTasks.length !== currentTasks.length) transaction.update(docRef, { tasks: updatedTasks });
        }).then(() => {
          toast("任務已刪除");
        }).catch(error => {
          console.warn("Task deletion failed", error);
          toast("任務未刪除，請稍後再試");
        });
      }
    });
  });

  checks.forEach((check, index) => {
    const taskType = check.dataset.taskType || "general";
    const sId = "s" + (index + 1);
    const plot = $("." + sId.replace("s", "p"));

    if (check.checked) {
      if (plot) {
        plot.classList.add("built");
        plot.classList.add("built-" + taskType);
      }
    } else {
      if (plot) plot.classList.remove("built", "built-study", "built-health", "built-general", "built-skyscraper");
    }
  });
};

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

async function addFirestoreTask(taskTitle) {
  if (!db) {
    toast(FIREBASE_UNAVAILABLE_MESSAGE);
    return;
  }
  const user = firebase.auth().currentUser;
  if (!user || user.isAnonymous) {
    toast("請先登入帳號再新增任務。");
    return;
  }

  const userId = user.uid;
  const docRef = db.collection("users").doc(userId);
  const timestamp = new Date().toISOString();
  const newTask = {
    id: generateUUID(),
    userId,
    title: taskTitle,
    category: "自定義",
    taskType: "fixed",
    priority: "medium",
    isDone: false,
    isSystemTask: false,
    isAutoTracked: false,
    sourceType: "manual",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  try {
    const added = await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(docRef);
      if (firebase.auth().currentUser?.uid !== userId) {
        throw new Error("Account changed while adding a task");
      }
      if (!snapshot.exists) return false;
      const tasks = snapshot.data().tasks;
      transaction.update(docRef, { tasks: [...(Array.isArray(tasks) ? tasks : []), newTask] });
      return true;
    });
    toast(added ? `已成功新增任務：${taskTitle}` : "找不到帳號資料，請先完成帳號設定。");
  } catch (error) {
    console.warn("Unable to add the task:", error);
    toast("新增任務失敗，請確認登入狀態後再試。");
  }
}

function completeFirestoreTask(taskId) {
  const activeUserId = localStorage.getItem("nudgeActiveDemoUserId");
  const authenticatedUserId = firebase.auth().currentUser?.uid || null;
  if (!activeUserId || activeUserId !== authenticatedUserId || !db) {
    console.warn("Firebase not initialized or user missing");
    toast("請先登入要更新任務的本人帳號。");
    return;
  }
  const docRef = db.collection("users").doc(activeUserId);
  docRef.get().then((docSnap) => {
    if (docSnap.exists) {
      const data = docSnap.data();
      const currentTasks = data.tasks || [];

      // AI-triggered completion must identify one current task exactly. Falling
      // back to title matching could complete a different task after the list
      // changes while the confirmation button is waiting for a click.
      const taskIndex = currentTasks.findIndex(t => String(t.id) === String(taskId));

      if (taskIndex !== -1) {
        if (currentTasks[taskIndex].isDone || currentTasks[taskIndex].done) {
          toast(`任務「${currentTasks[taskIndex].title}」已經完成過了`);
          return;
        }

        const occurredAt = new Date();
        window.queueWebTaskLedgerEvent({
          userId: authenticatedUserId,
          taskId: currentTasks[taskIndex].id,
          completed: true,
          occurredAt,
        }).then(() => {
          toast(`任務「${currentTasks[taskIndex].title}」已完成`);
        }).catch(error => {
          console.warn("Unable to durably queue completed task:", error);
          toast("這次沒有存成功，任務狀態沒有改變，請再試一次。");
        });
      } else {
        toast(`找不到「${taskId}」這個任務。`);
      }
    }
  });
}

function showWebProfileEditModal(data) {
  let overlay = document.getElementById("globalProfileEditModal");
  if (!overlay) {
    // Inject styles
    if (!document.getElementById("globalProfileEditStyles")) {
      const style = document.createElement("style");
      style.id = "globalProfileEditStyles";
      style.textContent = `
        .global-profile-edit-overlay {
          position: fixed;
          inset: 0;
          background: rgba(10, 15, 30, 0.6);
          backdrop-filter: blur(12px) saturate(180%);
          -webkit-backdrop-filter: blur(12px) saturate(180%);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10000;
          opacity: 0;
          pointer-events: none;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .global-profile-edit-overlay.active {
          opacity: 1;
          pointer-events: auto;
        }
        .global-profile-edit-modal {
          background: rgba(22, 28, 45, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.1);
          padding: 2rem;
          border-radius: 24px;
          width: 100%;
          max-width: 440px;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1);
          transform: scale(0.9) translateY(20px);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          color: #fff;
          font-family: inherit;
        }
        .global-profile-edit-overlay.active .global-profile-edit-modal {
          transform: scale(1) translateY(0);
        }
        .global-profile-edit-modal h2 {
          margin-top: 0;
          margin-bottom: 1.5rem;
          font-size: 1.5rem;
          font-weight: 800;
          background: linear-gradient(135deg, #fff 30%, rgba(255,255,255,0.6) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .global-form-group {
          margin-bottom: 1.25rem;
          text-align: left;
        }
        .global-form-group label {
          display: block;
          font-size: 0.85rem;
          margin-bottom: 0.5rem;
          color: rgba(255, 255, 255, 0.6);
          font-weight: 600;
        }
        .global-form-group input, .global-form-group select {
          width: 100%;
          padding: 0.75rem 1rem;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.05);
          color: #fff;
          box-sizing: border-box;
          font-size: 0.95rem;
          outline: none;
          transition: border-color 0.2s;
        }
        .global-form-group input:focus, .global-form-group select:focus {
          border-color: var(--c-primary, #7c6ae6);
        }
        .color-swatch-group {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 8px;
        }
        .color-swatch {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          cursor: pointer;
          border: 2px solid transparent;
          transition: all 0.2s;
          box-sizing: border-box;
        }
        .color-swatch:hover {
          transform: scale(1.15);
        }
        .color-swatch.active {
          border-color: #fff;
          box-shadow: 0 0 10px var(--swatch-color);
        }
        .global-profile-actions {
          display: flex;
          justify-content: flex-end;
          gap: 1rem;
          margin-top: 2rem;
        }
        .global-profile-btn-cancel {
          background: transparent;
          border: 1px solid rgba(255, 255, 255, 0.15);
          color: rgba(255, 255, 255, 0.8);
          padding: 0.6rem 1.4rem;
          border-radius: 10px;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.2s;
        }
        .global-profile-btn-cancel:hover {
          background: rgba(255, 255, 255, 0.05);
          color: #fff;
        }
        .global-profile-btn-submit {
          background: var(--c-primary, #7c6ae6);
          border: none;
          color: white;
          padding: 0.6rem 1.4rem;
          border-radius: 10px;
          cursor: pointer;
          font-weight: 700;
          transition: all 0.2s;
        }
        .global-profile-btn-submit:hover {
          opacity: 0.9;
          transform: translateY(-1px);
        }
      `;
      document.head.appendChild(style);
    }

    const badgeDefinitions = [
      { key: 'task_starter', name: '任務起步者' },
      { key: 'focus_beginner', name: '專注新手' },
      { key: 'focus_streak', name: '專注連續者' },
      { key: 'task_streak', name: '任務連續者' },
      { key: 'sleep_guard', name: '睡眠守護者' },
      { key: 'step_master', name: '步數達人' },
      { key: 'steady_progress', name: '穩定前進' },
      { key: 'score_keeper', name: '高分維持' },
      { key: 'coin_earner', name: '門檻達人' },
      { key: 'auto_tracker', name: '自動追蹤者' },
      { key: 'health_sync', name: '健康同步者' },
      { key: 'health_task', name: '健康任務實踐者' }
    ];

    const unlockedKeys = data.unlockedBadgeDates ? Object.keys(data.unlockedBadgeDates) : [];
    const unlockedBadges = badgeDefinitions.filter(b => unlockedKeys.includes(b.key));
    const currentTitleKey = data.profileTitleBadgeKey || "";

    const colorOptions = [
      { name: 'purple', hex: '#7C6AE6', label: '紫色' },
      { name: 'blue', hex: '#4F8CFF', label: '藍色' },
      { name: 'teal', hex: '#14B8A6', label: '青色' },
      { name: 'green', hex: '#10B981', label: '綠色' },
      { name: 'orange', hex: '#F59E0B', label: '橘色' },
      { name: 'pink', hex: '#EC4899', label: '粉色' },
      { name: 'red', hex: '#EF4444', label: '紅色' },
      { name: 'indigo', hex: '#6366F1', label: '靛藍' }
    ];

    const currentAccent = data.accentColor || 'purple';

    let badgesSelectHtml = `<option value="">不使用稱號</option>`;
    unlockedBadges.forEach(b => {
      badgesSelectHtml += `<option value="${b.key}" ${currentTitleKey === b.key ? 'selected' : ''}>${b.name}</option>`;
    });

    let swatchesHtml = '';
    colorOptions.forEach(opt => {
      swatchesHtml += `
        <div class="color-swatch ${currentAccent === opt.name ? 'active' : ''}"
             data-color="${opt.name}"
             style="background: ${opt.hex}; --swatch-color: ${opt.hex};"
             title="${opt.label}"></div>
      `;
    });

    const modalHtml = `
      <div class="global-profile-edit-overlay" id="globalProfileEditModal">
        <div class="global-profile-edit-modal">
          <h2>⚙️ 編輯個人名片</h2>
          <div class="global-form-group">
            <label>暱稱</label>
            <input type="text" id="editProfileNickname" value="${escapeHtml(data.nickname || '')}" placeholder="請輸入自律暱稱" maxLength="12"/>
          </div>
          <div class="global-form-group">
            <label>個性簽名</label>
            <input type="text" id="editProfileSignature" value="${escapeHtml(data.signature || '')}" placeholder="今天也在穩定前進" maxLength="40"/>
          </div>
          <div class="global-form-group">
            <label>專屬頭像主題色</label>
            <div class="color-swatch-group" id="editProfileColors">
              ${swatchesHtml}
            </div>
            <input type="hidden" id="editProfileSelectedColor" value="${escapeHtml(currentAccent)}"/>
          </div>
          <div class="global-form-group">
            <label>名片稱號（僅能選用已解鎖徽章）</label>
            <select id="editProfileTitle">
              ${badgesSelectHtml}
            </select>
          </div>
          <div class="global-profile-actions">
            <button class="global-profile-btn-cancel" onclick="document.getElementById('globalProfileEditModal').classList.remove('active')">取消</button>
            <button class="global-profile-btn-submit" id="saveProfileEditBtn">儲存名片</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Setup color swatch click events
    const swatches = document.querySelectorAll("#editProfileColors .color-swatch");
    swatches.forEach(sw => {
      sw.addEventListener("click", function() {
        swatches.forEach(s => s.classList.remove("active"));
        this.classList.add("active");
        document.getElementById("editProfileSelectedColor").value = this.getAttribute("data-color");
      });
    });

    document.getElementById("saveProfileEditBtn").addEventListener("click", function() {
      const nickname = document.getElementById("editProfileNickname").value.trim();
      const signature = document.getElementById("editProfileSignature").value.trim();
      const accentColor = document.getElementById("editProfileSelectedColor").value;
      const titleBadgeKey = document.getElementById("editProfileTitle").value;

      if (!nickname) {
        toast("請填寫有效的暱稱");
        return;
      }

      const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
      if (activeUserId && typeof db !== "undefined") {
        db.collection("users").doc(activeUserId).update({
          nickname: nickname,
          signature: signature || "今天也在穩定前進",
          accentColor: accentColor,
          profileTitleBadgeKey: titleBadgeKey,
          updatedAt: new Date().toISOString()
        }).then(() => {
          toast("個人名片更新成功！ ✨");
          document.getElementById('globalProfileEditModal').classList.remove('active');
          window.location.reload();
        }).catch(err => {
          console.error("更新名片失敗：", err);
          toast("更新失敗，請稍後再試");
        });
      }
    });
  }

  // Display modal
  overlay = document.getElementById("globalProfileEditModal");
  // Update form inputs to current state in case they were updated
  document.getElementById("editProfileNickname").value = data.nickname || '';
  document.getElementById("editProfileSignature").value = data.signature || '';
  document.getElementById("editProfileSelectedColor").value = data.accentColor || 'purple';

  const swatchesEl = document.querySelectorAll("#editProfileColors .color-swatch");
  swatchesEl.forEach(sw => {
    if (sw.getAttribute("data-color") === (data.accentColor || 'purple')) {
      sw.classList.add("active");
    } else {
      sw.classList.remove("active");
    }
  });

  const selectEl = document.getElementById("editProfileTitle");
  if (selectEl) selectEl.value = data.profileTitleBadgeKey || "";

  overlay.classList.add("active");
}

function renderWebGrowthTracks(data = {}, isFriend = false) {
  const personalValue = document.getElementById("profilePersonalGrowthValue");
  const familyTrack = document.getElementById("profileFamilyGrowth");
  const familyValue = document.getElementById("profileFamilyGrowthValue");
  const groupTrack = document.getElementById("profileGroupGrowth");
  const groupValue = document.getElementById("profileGroupGrowthValue");
  if (!personalValue && !familyTrack && !groupTrack) return;

  const avatarLevel = Number(data.avatarLevel);
  const avatarExperience = Number(data.avatarExperience);
  if (personalValue) {
    personalValue.textContent =
      Number.isFinite(avatarLevel) && Number.isFinite(avatarExperience)
        ? `Lv.${avatarLevel} · ${avatarExperience} EXP`
        : "等待 App 同步角色進度";
  }

  const userId =
    typeof firebase !== "undefined" ? firebase.auth().currentUser?.uid : null;
  const showFamily = !isFriend && Boolean(activeFamilyLink);
  if (familyTrack) familyTrack.hidden = !showFamily;
  if (showFamily && familyValue) {
    const familyRole = activeWebMembership(
      "family",
      activeFamilyLink.id,
      userId,
    )?.role;
    familyValue.textContent = `${familyRole === "guardian" ? "家長" : "孩子"} · 已建立家庭連結`;
  }

  const groupMembership = activeWebMembership(
    "group",
    activeWebGroup?.id,
    userId,
  );
  const showGroup = !isFriend && Boolean(groupMembership);
  if (groupTrack) groupTrack.hidden = !showGroup;
  if (showGroup && groupValue) {
    const role = groupMembership.role === "manager"
      ? "管理者"
      : "成員";
    groupValue.textContent = `${role} · ${activeWebGroup.name || "已加入團體"}`;
  }
}

function renderWebProfilePage(data, isFriend, friendUid) {
  const nickname = data.nickname || "自律使用者";
  const signature = data.signature || "今天也在穩定前進";
  const nudgeId = data.myNudgeId || data.username || (friendUid ? 'NDG_' + friendUid.substring(0, 6).toUpperCase() : "NDG-Guest");
  const coins = typeof data.disciplineCoins === 'number' ? data.disciplineCoins : 0;
  const planets = typeof data.planetCount === 'number' ? data.planetCount : 0;
  const profileTitleBadgeKey = data.profileTitleBadgeKey || "";
  const unlockedBadgeDates = data.unlockedBadgeDates || {};
  renderWebGrowthTracks(data, isFriend);

  let accentColor = "#7c6ae6";
  if (data.accentColor) {
    if (typeof data.accentColor === 'number') {
      const hex = (data.accentColor & 0x00FFFFFF).toString(16).padStart(6, '0');
      accentColor = `#${hex}`;
    } else {
      const colorMap = {
        'purple': '#7C6AE6',
        'blue': '#4F8CFF',
        'teal': '#14B8A6',
        'green': '#10B981',
        'orange': '#F59E0B',
        'pink': '#EC4899',
        'red': '#EF4444',
        'indigo': '#6366F1'
      };
      accentColor = colorMap[data.accentColor] || colorMap.purple;
    }
  }

  // Update DOM components
  const mainAvatar = document.getElementById("profileMainAvatar");
  if (mainAvatar) {
    if (data.avatarProfile && typeof data.avatarProfile.avatarIconIndex === 'number') {
      mainAvatar.innerHTML = `<img src="assets/avatar/icons/icon_${data.avatarProfile.avatarIconIndex}.png" style="width:100%; height:100%; object-fit:cover; border-radius:50%;" />`;
    } else {
      mainAvatar.textContent = nickname.substring(0, 1).toUpperCase();
    }
    mainAvatar.style.background = accentColor;
    mainAvatar.style.boxShadow = `0 10px 25px ${accentColor}40`;
  }
  const miniAvatar = document.getElementById("profileMiniAvatar");
  if (miniAvatar) {
    if (data.avatarProfile && typeof data.avatarProfile.avatarIconIndex === 'number') {
      miniAvatar.innerHTML = `<img src="assets/avatar/icons/icon_${data.avatarProfile.avatarIconIndex}.png" style="width:100%; height:100%; object-fit:cover; border-radius:50%;" />`;
    } else {
      miniAvatar.textContent = nickname.substring(0, 1).toUpperCase();
    }
    miniAvatar.style.background = accentColor;
  }
  const mainName = document.getElementById("profileMainName");
  if (mainName) mainName.textContent = nickname;

  const mainSignature = document.getElementById("profileMainSignature");
  if (mainSignature) mainSignature.textContent = `"${signature}"`;

  const nodeNudgeId = document.getElementById("profileNudgeId");
  if (nodeNudgeId) nodeNudgeId.textContent = nudgeId;

  const coinsVal = document.getElementById("profileCoinsVal");
  if (coinsVal) coinsVal.textContent = coins;

  const planetsVal = document.getElementById("profilePlanetsVal");
  if (planetsVal) planetsVal.textContent = planets;

  // Cover photo banner gradient
  const coverBanner = document.getElementById("profileCoverBanner");
  if (coverBanner) {
    coverBanner.style.background = `linear-gradient(135deg, ${accentColor} 0%, #1e144a 50%, #03050a 100%)`;
  }

  // Online status calculation
  const onlineStatusNode = document.getElementById("profileOnlineStatus");
  if (onlineStatusNode) {
    let onlineStatus = "⚪ 離線";
    let statusColor = "#64748b";
    if (data.isStudying) {
      onlineStatus = "🟢 正在專注中";
      statusColor = "#10b981";
    } else {
      if (!isFriend) {
        onlineStatus = "🟢 在線上";
        statusColor = "#10b981";
      } else {
        let lastActive = null;
        if (data.updatedAt) {
          if (typeof data.updatedAt.toDate === 'function') {
            lastActive = data.updatedAt.toDate();
          } else if (data.updatedAt.seconds) {
            lastActive = new Date(data.updatedAt.seconds * 1000);
          } else {
            lastActive = new Date(data.updatedAt);
          }
        }
        const now = new Date();
        if (lastActive && (now - lastActive < 5 * 60 * 1000)) { // 5 minutes
          onlineStatus = "🟢 在線上";
          statusColor = "#10b981";
        } else {
          onlineStatus = "⚪ 離線";
          statusColor = "#64748b";
        }
      }
    }
    onlineStatusNode.textContent = onlineStatus;
    onlineStatusNode.style.color = statusColor;
  }

  // Active badge/title
  const badgeNames = {
    'task_starter': '任務起步者',
    'focus_beginner': '專注新手',
    'focus_streak': '專注連續者',
    'task_streak': '任務連續者',
    'sleep_guard': '睡眠守護者',
    'step_master': '步數達人',
    'steady_progress': '穩定前進',
    'score_keeper': '高分維持',
    'coin_earner': '門檻達人',
    'auto_tracker': '自動追蹤者',
    'health_sync': '健康同步者',
    'health_task': '健康任務實踐者'
  };
  const badgeName = badgeNames[profileTitleBadgeKey] || "";
  const mainBadge = document.getElementById("profileMainBadge");
  if (mainBadge) {
    if (badgeName) {
      mainBadge.textContent = `🏆 ${badgeName}`;
      mainBadge.style.display = "inline-flex";
    } else {
      mainBadge.style.display = "none";
    }
  }

  // Badges grid
  const badgesGrid = document.getElementById("profileUnlockedBadges");
  if (badgesGrid) {
    const badgeIcons = {
      'task_starter': '🚀',
      'focus_beginner': '🎯',
      'focus_streak': '🔥',
      'task_streak': '⚡',
      'sleep_guard': '🌙',
      'step_master': '👟',
      'steady_progress': '📈',
      'score_keeper': '🎖️',
      'coin_earner': '🪙',
      'auto_tracker': '📡',
      'health_sync': '❤️',
      'health_task': '💪'
    };
    const badgeDefinitions = [
      { key: 'task_starter', name: '任務起步者' },
      { key: 'focus_beginner', name: '專注新手' },
      { key: 'focus_streak', name: '專注連續者' },
      { key: 'task_streak', name: '任務連續者' },
      { key: 'sleep_guard', name: '睡眠守護者' },
      { key: 'step_master', name: '步數達人' },
      { key: 'steady_progress', name: '穩定前進' },
      { key: 'score_keeper', name: '高分維持' },
      { key: 'coin_earner', name: '門檻達人' },
      { key: 'auto_tracker', name: '自動追蹤者' },
      { key: 'health_sync', name: '健康同步者' },
      { key: 'health_task', name: '健康任務實踐者' }
    ];
    const unlockedKeys = Object.keys(unlockedBadgeDates);
    const html = badgeDefinitions.map(b => {
      const isUnlocked = unlockedKeys.includes(b.key);
      return `
        <div class="badge-item" style="opacity: ${isUnlocked ? 1 : 0.25}; cursor: ${isUnlocked ? 'pointer' : 'default'};" title="${isUnlocked ? '已解鎖' : '未解鎖'}">
          <span class="badge-icon">${badgeIcons[b.key] || '🏆'}</span>
          <span class="badge-name" style="color: ${isUnlocked ? '#fff' : 'var(--muted)'};">${b.name}</span>
        </div>
      `;
    }).join('');
    badgesGrid.innerHTML = html;
  }

  // Edit card button and planet jump button
  const editBtn = document.getElementById("profileEditCardBtn");
  const saveBtn = document.getElementById("profileSaveCardBtn");
  const cancelBtn = document.getElementById("profileCancelEditBtn");
  const likeBtn = document.getElementById("profileLikeBtn");
  const jumpPlanetBtn = document.getElementById("profileJumpPlanetBtn");
  const visitorBanner = document.getElementById("profileVisitorBanner");
  const createPostCard = document.querySelector(".fb-create-post-card");

  if (isFriend) {
    // Visitor mode: hide edit, show like, show visitor banner, show jump planet button
    if (editBtn) editBtn.style.display = "none";
    if (saveBtn) saveBtn.style.display = "none";
    if (cancelBtn) cancelBtn.style.display = "none";
    if (likeBtn) likeBtn.style.display = "none";
    if (createPostCard) createPostCard.style.display = "none";
    if (visitorBanner) {
      visitorBanner.style.display = "block";
      const visitorName = document.getElementById("profileVisitorName");
      if (visitorName) visitorName.textContent = data.nickname || "自律使用者";
    }
    if (jumpPlanetBtn) {
      jumpPlanetBtn.style.display = "inline-flex";
      jumpPlanetBtn.onclick = () => {
        const uid = friendUid || (new URLSearchParams(window.location.search)).get('userId') || '';
        window.location.href = uid ? `planet.html?userId=${uid}` : 'planet.html';
      };
    }
  } else {
    // Own profile mode: show edit, hide like, hide visitor banner, hide jump planet button
    if (editBtn) editBtn.style.display = "inline-flex";
    if (likeBtn) likeBtn.style.display = "none";
    if (createPostCard) createPostCard.style.display = "flex";
    if (visitorBanner) visitorBanner.style.display = "none";
    if (jumpPlanetBtn) jumpPlanetBtn.style.display = "none";

    // Setup Inline Edit Elements reference
    const mainNameEl = document.getElementById("profileMainName");
    const mainSigEl = document.getElementById("profileMainSignature");
    const mainBadgeEl = document.getElementById("profileMainBadge");

    const nicknameInput = document.getElementById("editProfileNicknameInline");
    const signatureInput = document.getElementById("editProfileSignatureInline");
    const badgeSelect = document.getElementById("editProfileTitleInline");
    const colorPickerContainer = document.getElementById("inlineColorPickerContainer");
    const colorSwatchesEl = document.getElementById("inlineColorPickerSwatches");
    const selectedColorInput = document.getElementById("editProfileSelectedColorInline");

    const colorOptions = [
      { name: 'purple', hex: '#7C6AE6', label: '紫色' },
      { name: 'blue', hex: '#4F8CFF', label: '藍色' },
      { name: 'teal', hex: '#14B8A6', label: '青色' },
      { name: 'green', hex: '#10B981', label: '綠色' },
      { name: 'orange', hex: '#F59E0B', label: '橘色' },
      { name: 'pink', hex: '#EC4899', label: '粉色' },
      { name: 'red', hex: '#EF4444', label: '紅色' },
      { name: 'indigo', hex: '#6366F1', label: '靛藍' }
    ];
    const currentAccent = data.accentColor || 'purple';
    if (selectedColorInput) selectedColorInput.value = currentAccent;

    // Render Swatches
    if (colorSwatchesEl) {
      colorSwatchesEl.innerHTML = colorOptions.map(opt => `
        <div class="color-swatch ${currentAccent === opt.name ? 'active' : ''}"
             data-color="${opt.name}"
             style="background: ${opt.hex}; --swatch-color: ${opt.hex};"
             title="${opt.label}"></div>
      `).join('');

      const swatches = colorSwatchesEl.querySelectorAll(".color-swatch");
      swatches.forEach(sw => {
        sw.addEventListener("click", function() {
          swatches.forEach(s => s.classList.remove("active"));
          this.classList.add("active");
          if (selectedColorInput) selectedColorInput.value = this.getAttribute("data-color");
        });
      });
    }

    // Populate unlocked titles
    if (badgeSelect) {
      const badgeDefinitions = [
        { key: 'task_starter', name: '任務起步者' },
        { key: 'focus_beginner', name: '專注新手' },
        { key: 'focus_streak', name: '專注連續者' },
        { key: 'task_streak', name: '任務連續者' },
        { key: 'sleep_guard', name: '睡眠守護者' },
        { key: 'step_master', name: '步數達人' },
        { key: 'steady_progress', name: '穩定前進' },
        { key: 'score_keeper', name: '高分維持' },
        { key: 'coin_earner', name: '門檻達人' },
        { key: 'auto_tracker', name: '自動追蹤者' },
        { key: 'health_sync', name: '健康同步者' },
        { key: 'health_task', name: '健康任務實踐者' }
      ];
      const unlockedKeys = Object.keys(unlockedBadgeDates);
      const unlockedBadges = badgeDefinitions.filter(b => unlockedKeys.includes(b.key));

      let badgesSelectHtml = `<option value="">不使用稱號</option>`;
      unlockedBadges.forEach(b => {
        badgesSelectHtml += `<option value="${b.key}" ${profileTitleBadgeKey === b.key ? 'selected' : ''}>${b.name}</option>`;
      });
      badgeSelect.innerHTML = badgesSelectHtml;
    }

    // Wire up inline edit toggle
    if (editBtn) {
      editBtn.onclick = () => {
        if (mainNameEl) mainNameEl.style.display = "none";
        if (mainSigEl) mainSigEl.style.display = "none";
        if (mainBadgeEl) mainBadgeEl.style.display = "none";

        if (nicknameInput) {
          nicknameInput.value = nickname;
          nicknameInput.style.display = "block";
        }
        if (signatureInput) {
          signatureInput.value = signature;
          signatureInput.style.display = "block";
        }
        if (badgeSelect) badgeSelect.style.display = "block";
        if (colorPickerContainer) colorPickerContainer.style.display = "flex";

        editBtn.style.display = "none";
        if (saveBtn) saveBtn.style.display = "inline-flex";
        if (cancelBtn) cancelBtn.style.display = "inline-flex";
      };
    }

    // Cancel inline editing
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        if (mainNameEl) mainNameEl.style.display = "";
        if (mainSigEl) mainSigEl.style.display = "";
        if (badgeName && mainBadgeEl) mainBadgeEl.style.display = "inline-flex";

        if (nicknameInput) nicknameInput.style.display = "none";
        if (signatureInput) signatureInput.style.display = "none";
        if (badgeSelect) badgeSelect.style.display = "none";
        if (colorPickerContainer) colorPickerContainer.style.display = "none";

        if (editBtn) editBtn.style.display = "inline-flex";
        if (saveBtn) saveBtn.style.display = "none";
        if (cancelBtn) cancelBtn.style.display = "none";
      };
    }

    // Save inline editing
    if (saveBtn) {
      saveBtn.onclick = () => {
        const newNickname = nicknameInput.value.trim();
        const newSignature = signatureInput.value.trim();
        const newAccentColor = selectedColorInput.value;
        const newTitleBadgeKey = badgeSelect.value;

        if (!newNickname) {
          toast("請填寫有效的暱稱");
          return;
        }

        const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
        if (activeUserId && typeof db !== "undefined") {
          saveBtn.disabled = true;
          saveBtn.textContent = "儲存中...";
          db.collection("users").doc(activeUserId).update({
            nickname: newNickname,
            signature: newSignature || "今天也在穩定前進",
            accentColor: newAccentColor,
            profileTitleBadgeKey: newTitleBadgeKey,
            updatedAt: new Date().toISOString()
          }).then(() => {
            toast("個人名片更新成功！ ✨");
            window.location.reload();
          }).catch(err => {
             console.error("更新名片失敗：", err);
             toast("更新失敗，請稍後再試");
             saveBtn.disabled = false;
             saveBtn.textContent = "💾 儲存名片";
          });
        }
      };
    }
  }

  // Dynamic Timeline Feed
  const feedContainer = document.getElementById("profileTimelineFeed");
  if (feedContainer) {
    if (isFriend) {
      feedContainer.innerHTML = `
        <div class="fb-empty-feed" style="text-align:center;padding:40px 20px;color:var(--muted);">
          <span class="icon" style="font-size:42px;display:block;margin-bottom:12px;">🔒</span>
          <strong>私人自律動態不會公開讀取</strong>
          <p>目前公開名片只顯示本人選定的基本資料；任務、睡眠、步數與動態仍留在私人帳號。</p>
        </div>
      `;
      return;
    }
    const dailySummaries = data.dailySummaries || [];
    const welcomePost = data.welcomePost || {};
    const customPosts = data.customPosts || [];
    const tasks = data.tasks || [];
    const completedCount = tasks.filter(t => t.isDone || t.done).length;

    // Check if the current user viewing the profile is the owner
    const activeUserId = localStorage.getItem("nudgeActiveDemoUserId") || "an_nudge";
    const profileUserId = new URLSearchParams(window.location.search).get('userId') || new URLSearchParams(window.location.search).get('id') || activeUserId;
    const isOwner = (activeUserId === profileUserId);

    let allPosts = [];

    dailySummaries.forEach((summary, idx) => {
      const post = { ...summary, ...data.dailyPostMetadata?.[summary.date] };
      if (post.isDeleted) return;
      allPosts.push({
        id: summary.date,
        isWelcome: false,
        timestamp: new Date(summary.date).getTime() || 0,
        dateStr: summary.date || `第 ${dailySummaries.length - idx} 天`,
        content: post.customText || getSummaryText(summary),
        likes: post.likes || 0,
        likedBy: post.likedBy || [],
        comments: post.comments || [],
        metrics: {
          focusMin: summary.focusMinutes || 0,
          sleepHr: summary.sleepHours || 0,
          stepCount: summary.steps || 0,
          completedCount: summary.completedTasks || 0
        }
      });
    });

    customPosts.forEach(cp => {
      if (cp.isDeleted) return;
      const d = new Date(cp.timestamp);
      const dateStr = d.toLocaleDateString('zh-TW', { month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' });
      allPosts.push({
        id: cp.id,
        isWelcome: false,
        isCustom: true,
        timestamp: cp.timestamp,
        dateStr: dateStr,
        content: cp.content,
        likes: cp.likes || 0,
        likedBy: cp.likedBy || [],
        comments: cp.comments || [],
        metrics: null
      });
    });

    if (welcomePost.customText && !welcomePost.isDeleted) {
      allPosts.push({
        id: 'welcome',
        isWelcome: true,
        timestamp: 0, // Always oldest
        dateStr: '剛剛',
        content: welcomePost.customText,
        likes: welcomePost.likes || 0,
        likedBy: welcomePost.likedBy || [],
        comments: welcomePost.comments || [],
        metrics: null
      });
    }

    allPosts.sort((a, b) => b.timestamp - a.timestamp);
    let postsHtml = '';

    function getSummaryText(summary) {
      const score = summary.disciplineScore || 0;
      if (score >= 90) return `今天自律狀態爆表！達成了 ${score} 的高分！特別是完成了所有核心挑戰，感覺充滿能量！ 🚀✨`;
      if (score >= 75) return `今天的自律進度很穩定，得分為 ${score}。番茄鐘專注與健康運動都有乖乖執行，繼續保持這個節奏！ 💪`;
      return `今天自律得分為 ${score}。雖然有些項目稍微落後，但沒關係，自律是個長跑，明天再接再厲！ 🌟`;
    }

    if (allPosts.length > 0) {
      allPosts.forEach(post => {
        let metricsHtml = '';
        if (post.metrics) {
          metricsHtml = `
            <div class="fb-post-metrics-grid">
              <div class="fb-metric-pill focus"><span class="icon">⏱️</span><div class="fb-metric-details"><span class="fb-metric-label">專注時間</span><span class="fb-metric-val">${escapeHtml(post.metrics.focusMin)} 分鐘</span></div></div>
              <div class="fb-metric-pill sleep"><span class="icon">🌙</span><div class="fb-metric-details"><span class="fb-metric-label">睡眠時數</span><span class="fb-metric-val">${escapeHtml(post.metrics.sleepHr)} 小時</span></div></div>
              <div class="fb-metric-pill steps"><span class="icon">👣</span><div class="fb-metric-details"><span class="fb-metric-label">今日步數</span><span class="fb-metric-val">${escapeHtml(post.metrics.stepCount)} 步</span></div></div>
              <div class="fb-metric-pill tasks"><span class="icon">✅</span><div class="fb-metric-details"><span class="fb-metric-label">完成任務</span><span class="fb-metric-val">${escapeHtml(post.metrics.completedCount)} 個任務</span></div></div>
            </div>
          `;
        }

        let commentsHtml = '';
        if (post.comments.length > 0) {
          commentsHtml = `<div class="fb-post-comments-section">`;
          post.comments.forEach((c, cIndex) => {
            const avatarChar = c.author ? c.author.substring(0, 1).toUpperCase() : '👤';
            const activeUserName = localStorage.getItem("nudgeActiveDemoUserName") || "訪客";
            const canDeleteComment = isOwner || c.author === activeUserName;
            const deleteBtnHtml = canDeleteComment ? `<div style="font-size: 12px; color: var(--muted); cursor: pointer; margin-left: auto; align-self: flex-start; padding: 4px;" onclick="window.deleteComment(${jsStringArg(post.id)}, ${post.isWelcome === true}, ${post.isCustom === true}, ${cIndex})">✕</div>` : '';

            commentsHtml += `
              <div class="fb-post-comment-item">
                <div class="fb-post-comment-avatar" style="background: var(--page-accent, #7c6ae6)">${escapeHtml(avatarChar)}</div>
                <div class="fb-post-comment-content" style="display: flex; gap: 8px;">
                  <div style="flex-grow: 1;">
                    <div class="fb-post-comment-author">${escapeHtml(c.author)}</div>
                    <div class="fb-post-comment-text">${escapeHtml(c.text)}</div>
                  </div>
                  ${deleteBtnHtml}
                </div>
              </div>
            `;
          });
          commentsHtml += `</div>`;
        }

        const postIdArg = jsStringArg(post.id);
        const postFlags = `${post.isWelcome === true}, ${post.isCustom === true}`;
        const dropdownHtml = isOwner ? `
          <div class="fb-post-dropdown-container">
            <button type="button" class="fb-post-menu-toggle" aria-label="貼文選項" onclick="window.togglePostMenu(${postIdArg})">⋯</button>
            <div class="fb-post-dropdown-menu" id="post-menu-${escapeHtml(post.id)}">
              <button type="button" class="fb-post-dropdown-item" onclick="window.editPost(${postIdArg}, ${postFlags})">編輯</button>
              <button type="button" class="fb-post-dropdown-item delete" onclick="window.deletePost(${postIdArg}, ${postFlags})">刪除</button>
            </div>
          </div>
        ` : ``;

        const hasLiked = post.likedBy.includes(activeUserId === profileUserId ? (localStorage.getItem("nudgeActiveDemoUserName") || "訪客") : "訪客"); // Wait, activeUserName is what's used
        const activeUserName = localStorage.getItem("nudgeActiveDemoUserName") || "訪客";
        const isLiked = post.likedBy.includes(activeUserName);
        const likeBtnStyle = isLiked ? 'color: var(--page-accent, #a855f7); font-weight: bold; background: rgba(168, 85, 247, 0.1);' : '';
        const likeBtnText = isLiked ? '👍 已讚' : '👍 讚';

        postsHtml += `
          <article class="fb-post-card">
            <div class="fb-post-header">
              <div class="fb-post-author-info">
                <div class="fb-mini-avatar" style="background: ${accentColor};">${escapeHtml(nickname.substring(0, 1).toUpperCase())}</div>
                <div>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span class="fb-post-author-name">${escapeHtml(nickname)}</span>
                    ${badgeName ? `<span class="fb-profile-badge" style="font-size: 10px; padding: 2px 8px;">🏆 ${escapeHtml(badgeName)}</span>` : ''}
                  </div>
                  <span class="fb-post-time">${escapeHtml(post.dateStr)}</span>
                </div>
              </div>
              ${dropdownHtml}
            </div>
            <div class="fb-post-content" id="post-content-${escapeHtml(post.id)}">${escapeHtml(post.content)}</div>
            ${metricsHtml}
            <div class="fb-post-feedback-summary">
              <span>👍 ${Number(post.likes) || 0} 人按讚</span>
              <span>${post.comments.length} 則留言 • 0 次分享</span>
            </div>
            <div class="fb-post-feedback-actions">
              <button class="fb-post-action-btn" style="${likeBtnStyle}" onclick="window.toggleLikePost(${postIdArg}, ${postFlags})">${likeBtnText}</button>
              <button class="fb-post-action-btn" onclick="window.addCommentToPost(${postIdArg}, ${postFlags})">💬 留言</button>
              <button class="fb-post-action-btn" onclick="window.sharePost(${postIdArg})">↪️ 分享文字</button>
            </div>
            ${commentsHtml}
          </article>
        `;
      });
    } else {
      postsHtml = `<div style="text-align: center; color: var(--muted); padding: 40px;">目前沒有任何動態。</div>`;
    }

    feedContainer.innerHTML = postsHtml;
  }
}
