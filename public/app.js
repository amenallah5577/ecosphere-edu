const state = {
  attachedFile: null,
  reports: [],
  historyItems: [],
  sessionHistory: []
};

const elements = {
  attachedFile: document.getElementById("attachedFile"),
  attachedName: document.getElementById("attachedName"),
  attachedSize: document.getElementById("attachedSize"),
  attachButton: document.getElementById("attachButton"),
  browseFile: document.getElementById("browseFile"),
  clearHistory: document.getElementById("clearHistory"),
  closeSidebar: document.getElementById("closeSidebar"),
  closeUploadPanel: document.getElementById("closeUploadPanel"),
  dropZone: document.getElementById("dropZone"),
  engineBadge: document.getElementById("engineBadge"),
  feed: document.getElementById("feed"),
  fileError: document.getElementById("fileError"),
  fileInput: document.getElementById("fileInput"),
  historyList: document.getElementById("historyList"),
  historySearch: document.getElementById("historySearch"),
  openSidebar: document.getElementById("openSidebar"),
  removeFile: document.getElementById("removeFile"),
  sendButton: document.getElementById("sendButton"),
  sidebar: document.getElementById("sidebar"),
  sidebarOverlay: document.getElementById("sidebarOverlay"),
  taskInput: document.getElementById("taskInput"),
  themeToggle: document.getElementById("themeToggle"),
  uploadPanel: document.getElementById("uploadPanel"),
  welcome: document.getElementById("welcome")
};

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function safeUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "#";
  } catch {
    return "#";
  }
}

function getHostname(value) {
  try {
    return new URL(value).hostname;
  } catch {
    return "External source";
  }
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setEngineStatus(label, mode) {
  elements.engineBadge.className = `engine-badge ${mode || ""}`.trim();
  elements.engineBadge.innerHTML = `<span class="status-dot"></span><span>${escapeHtml(label)}</span>`;
}

async function warmEngine() {
  setEngineStatus("Waking engine", "warming");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch("/api/health", { signal: controller.signal });
    if (!response.ok) throw new Error("Health check failed");
    setEngineStatus("Engine ready", "ready");
  } catch {
    setEngineStatus("Waking on first request", "warming");
  } finally {
    clearTimeout(timeout);
  }
}

function toggleSidebar(open) {
  const shouldOpen = typeof open === "boolean" ? open : !elements.sidebar.classList.contains("open");
  elements.sidebar.classList.toggle("open", shouldOpen);
  elements.sidebarOverlay.classList.toggle("active", shouldOpen);
  if (shouldOpen) loadHistory();
}

function toggleUploadPanel(open) {
  const shouldOpen = typeof open === "boolean" ? open : elements.uploadPanel.classList.contains("hidden");
  elements.uploadPanel.classList.toggle("hidden", !shouldOpen);
}

function updateAttachedFile(file) {
  elements.fileError.textContent = "";
  if (!file) {
    state.attachedFile = null;
    elements.attachedFile.classList.add("hidden");
    elements.dropZone.classList.remove("hidden");
    elements.fileInput.value = "";
    return;
  }

  if (file.type !== "application/pdf") {
    elements.fileError.textContent = "Only PDF documents can be analyzed.";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    elements.fileError.textContent = "PDF files must be 5 MB or smaller.";
    return;
  }

  state.attachedFile = file;
  elements.attachedName.textContent = file.name;
  elements.attachedSize.textContent = formatFileSize(file.size);
  elements.dropZone.classList.add("hidden");
  elements.attachedFile.classList.remove("hidden");
}

function autoResizeInput() {
  elements.taskInput.style.height = "auto";
  elements.taskInput.style.height = `${Math.min(elements.taskInput.scrollHeight, 150)}px`;
}

function setPrompt(prompt) {
  elements.taskInput.value = prompt;
  autoResizeInput();
  elements.taskInput.focus();
}

function makeLoadingCard() {
  const card = document.createElement("article");
  card.className = "report-card loading-card";
  card.innerHTML = `
    <div class="loading-heading"><span class="loading-pulse"></span><strong>Building your source-grounded brief</strong></div>
    <p id="loadingMessage">Discovering relevant web sources...</p>
    <div class="loading-lines"><span></span><span></span><span></span></div>`;
  elements.feed.appendChild(card);
  elements.feed.scrollTop = elements.feed.scrollHeight;
  return card;
}

function reportToMarkdown(report) {
  if (report.markdown) return report.markdown;
  return [
    `# ${report.title}`,
    "",
    report.summary || "",
    "",
    "## Sources",
    ...(report.sources || []).map((source, index) => `${index + 1}. [${source.title}](${source.url})`)
  ].join("\n");
}

function downloadReport(report) {
  const blob = new Blob([reportToMarkdown(report)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${String(report.title || "ecosphere-edu-report").replace(/[^a-z0-9 -]/gi, "").trim().replace(/\s+/g, "-").toLowerCase() || "ecosphere-edu-report"}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function renderReport(report) {
  elements.welcome.classList.add("hidden");
  const sources = Array.isArray(report.sources) ? report.sources : [];
  const findings = Array.isArray(report.keyFindings) ? report.keyFindings : [];
  const nextSteps = Array.isArray(report.suggestedNextSteps) ? report.suggestedNextSteps : [];
  const sourceCards = sources.map((source, index) => `
    <a class="source-card" href="${escapeHtml(safeUrl(source.url))}" target="_blank" rel="noopener noreferrer">
      <span class="source-number">${String(index + 1).padStart(2, "0")}</span>
      <span>
        <strong>${escapeHtml(source.title)}</strong>
        <small>${escapeHtml(getHostname(source.url))}</small>
        <em>${escapeHtml(source.snippet)}</em>
      </span>
    </a>`).join("");

  const card = document.createElement("article");
  card.className = "report-card";
  card.innerHTML = `
    <div class="report-topline">
      <span class="report-label">Academic research brief</span>
      ${report.documentMetadata ? `<span class="document-chip">PDF · ${escapeHtml(report.documentMetadata.name)}</span>` : ""}
    </div>
    <h2>${escapeHtml(report.title)}</h2>
    <p class="report-summary">${escapeHtml(report.summary)}</p>
    ${findings.length ? `<section class="report-section"><h3>Key findings</h3><ul>${findings.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>` : ""}
    <section class="report-section"><h3>Analysis</h3><div class="analysis-copy">${escapeHtml(report.analysis).replace(/\n\n/g, "</p><p>").replace(/^/, "<p>").replace(/$/, "</p>")}</div></section>
    ${nextSteps.length ? `<section class="report-section"><h3>Suggested next steps</h3><ul>${nextSteps.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>` : ""}
    <section class="report-section"><h3>Verified web sources</h3><div class="source-grid">${sourceCards}</div></section>
    <div class="report-actions">
      <button class="button button-primary download-action" type="button">Download cited Markdown</button>
      <button class="button button-quiet dismiss-action" type="button">Dismiss</button>
    </div>`;
  card.querySelector(".download-action").addEventListener("click", () => downloadReport(report));
  card.querySelector(".dismiss-action").addEventListener("click", () => card.remove());
  elements.feed.appendChild(card);
  elements.feed.scrollTop = elements.feed.scrollHeight;
}

async function submitTask() {
  const task = elements.taskInput.value.trim();
  if (task.length < 3) {
    elements.taskInput.focus();
    return;
  }

  elements.sendButton.disabled = true;
  elements.taskInput.value = "";
  autoResizeInput();
  const loadingCard = makeLoadingCard();
  const loadingMessage = loadingCard.querySelector("#loadingMessage");
  const messages = [
    "Discovering relevant web sources...",
    "Comparing evidence across sources...",
    state.attachedFile ? "Reading the attached PDF in memory..." : "Structuring the academic brief...",
    "Preparing citations and suggested next steps..."
  ];
  let messageIndex = 0;
  const messageTimer = setInterval(() => {
    messageIndex = Math.min(messageIndex + 1, messages.length - 1);
    loadingMessage.textContent = messages[messageIndex];
  }, 1800);

  try {
    const formData = new FormData();
    formData.append("task", task);
    formData.append("history", JSON.stringify(state.sessionHistory.slice(-8)));
    if (state.attachedFile) formData.append("file", state.attachedFile, state.attachedFile.name);

    const response = await fetch("/api/dispatch", { method: "POST", body: formData });
    const payload = await response.json().catch(() => ({ error: "The research engine returned an unexpected response." }));
    if (!response.ok || payload.error) throw new Error(payload.error || "Research request failed.");

    state.sessionHistory.push({ role: "user", content: task });
    state.sessionHistory.push({ role: "assistant", content: `${payload.title}: ${payload.summary}` });
    renderReport(payload);
    updateAttachedFile(null);
    toggleUploadPanel(false);
    setEngineStatus("Engine ready", "ready");
  } catch (error) {
    const card = document.createElement("article");
    card.className = "report-card error-card";
    card.innerHTML = `<strong>Research request not completed</strong><p>${escapeHtml(error.message)}</p>`;
    elements.feed.appendChild(card);
    elements.feed.scrollTop = elements.feed.scrollHeight;
  } finally {
    clearInterval(messageTimer);
    loadingCard.remove();
    elements.sendButton.disabled = false;
  }
}

function renderHistory(items, shouldCache = false) {
  if (shouldCache) state.historyItems = items;
  state.reports = items;
  if (!items.length) {
    elements.historyList.innerHTML = '<p class="empty-state">Your private research library is empty.</p>';
    return;
  }

  elements.historyList.innerHTML = items.map((item, index) => `
    <button class="history-item" type="button" data-history-index="${index}">
      <span class="history-icon">R</span>
      <span>
        <strong>${escapeHtml(item.title)}</strong>
        <small>${escapeHtml(new Date(item.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }))}</small>
      </span>
    </button>`).join("");

  elements.historyList.querySelectorAll(".history-item").forEach((button) => {
    button.addEventListener("click", () => {
      const report = state.reports[Number(button.dataset.historyIndex)];
      setPrompt(report.prompt);
      toggleSidebar(false);
    });
  });
}

async function loadHistory() {
  elements.historyList.innerHTML = '<p class="empty-state">Loading your private library...</p>';
  try {
    const response = await fetch("/api/history");
    if (!response.ok) throw new Error("History request failed");
    renderHistory(await response.json(), true);
  } catch {
    elements.historyList.innerHTML = '<p class="empty-state">Your library could not be loaded right now.</p>';
  }
}

async function clearHistory() {
  if (!window.confirm("Clear every report saved in this private browser session?")) return;
  try {
    const response = await fetch("/api/history", { method: "DELETE" });
    if (!response.ok) throw new Error("Delete failed");
    renderHistory([], true);
  } catch {
    elements.historyList.innerHTML = '<p class="empty-state">Your library could not be cleared right now.</p>';
  }
}

function filterHistory() {
  const query = elements.historySearch.value.trim().toLowerCase();
  renderHistory(state.historyItems.filter((item) =>
    String(item.title || "").toLowerCase().includes(query) ||
    String(item.prompt || "").toLowerCase().includes(query)
  ));
}

function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  document.querySelector(".moon-icon").classList.toggle("hidden", next === "light");
  document.querySelector(".sun-icon").classList.toggle("hidden", next !== "light");
  localStorage.setItem("echosphere-edu-theme", next);
}

elements.openSidebar.addEventListener("click", () => toggleSidebar(true));
elements.closeSidebar.addEventListener("click", () => toggleSidebar(false));
elements.sidebarOverlay.addEventListener("click", () => toggleSidebar(false));
elements.attachButton.addEventListener("click", () => toggleUploadPanel());
elements.closeUploadPanel.addEventListener("click", () => toggleUploadPanel(false));
elements.browseFile.addEventListener("click", () => elements.fileInput.click());
elements.fileInput.addEventListener("change", (event) => updateAttachedFile(event.target.files[0]));
elements.removeFile.addEventListener("click", () => updateAttachedFile(null));
elements.sendButton.addEventListener("click", submitTask);
elements.clearHistory.addEventListener("click", clearHistory);
elements.historySearch.addEventListener("input", filterHistory);
elements.themeToggle.addEventListener("click", toggleTheme);
elements.taskInput.addEventListener("input", autoResizeInput);
elements.taskInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    submitTask();
  }
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => setPrompt(button.dataset.prompt));
});

["dragenter", "dragover"].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add("dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove("dragging");
  });
});

elements.dropZone.addEventListener("drop", (event) => updateAttachedFile(event.dataTransfer.files[0]));

const savedTheme = localStorage.getItem("echosphere-edu-theme");
if (savedTheme === "light") toggleTheme();
warmEngine();
