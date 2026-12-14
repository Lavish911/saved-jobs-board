const search = document.getElementById("search");
const results = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const savedMessage = document.getElementById("saved-message");
const template = document.getElementById("job");
const notice = document.getElementById("notice");
const pending = new Set();
let jobs = [];
let saved;
let lastRemoved;
let noticeTimer;

async function request(path, options) {
  const response = await fetch(path, options);
  if (response.status === 204) return;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

function announce(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3500);
}

function jobRow(job, removable = false) {
  const row = template.content.firstElementChild.cloneNode(true);
  const initials = row.querySelector(".initials");
  initials.textContent = job.company.split(" ").map((word) => word[0]).join("");
  initials.style.setProperty("--hue", (job.company.charCodeAt(0) * 137) % 360);
  row.querySelector("h3").textContent = job.title;
  row.querySelector(".company").textContent = job.company;
  row.querySelector(".location").textContent = job.location;
  row.querySelector(".stipend").textContent = `₹${job.stipend.toLocaleString("en-IN")} / month`;

  const button = row.querySelector("button");
  const isSaved = !removable && saved?.has(job.id);
  const label = removable ? "Remove" : isSaved ? "Saved" : "Save";
  button.id = `${removable ? "remove" : "save"}-${job.id}`;
  button.querySelector("span").textContent = label;
  button.setAttribute("aria-label", `${label} ${job.title} at ${job.company}`);
  button.disabled = !saved || pending.has(job.id);
  if (isSaved) {
    button.classList.add("saved");
    button.setAttribute("aria-disabled", "true");
  } else {
    button.addEventListener("click", () => changeSaved(job, removable, button));
  }
  return row;
}

function renderJobs() {
  results.replaceChildren(...jobs.map((job) => jobRow(job)));
}

function renderSaved() {
  savedList.replaceChildren(...Array.from(saved.values(), (job) => jobRow(job, true)));
  document.getElementById("empty").hidden = saved.size > 0;
  document.getElementById("saved-count").textContent = saved.size;
  document.getElementById("mobile-count").textContent = saved.size;

  savedMessage.replaceChildren();
  if (lastRemoved) {
    const undo = document.createElement("button");
    undo.textContent = "Undo";
    undo.setAttribute("aria-label", `Undo removal of ${lastRemoved.title}`);
    undo.addEventListener("click", () => changeSaved(lastRemoved, false, undo));
    savedMessage.append(`${lastRemoved.title} removed. `, undo);
  }
}

async function changeSaved(job, remove, button) {
  if (pending.has(job.id)) return;
  pending.add(job.id);
  button.setAttribute("aria-busy", "true");
  try {
    if (remove) {
      await request(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
      saved.delete(job.id);
      lastRemoved = job;
      notice.textContent = "";
    } else {
      const added = await request("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id }),
      });
      // Match the newest-first order returned by GET /api/saved.
      if (!saved.has(added.id)) saved = new Map([[added.id, added], ...saved]);
      lastRemoved = null;
      announce(`${job.title} saved.`);
    }
  } catch {
    announce(`Could not ${remove ? "remove" : "save"} ${job.title}. Please try again.`);
  } finally {
    pending.delete(job.id);
    refreshLists();
  }
}

function refreshLists() {
  const focused = document.activeElement;
  const index = [...savedList.querySelectorAll("button")].indexOf(focused);
  renderJobs();
  renderSaved();

  // Keep keyboard focus on the same job, or a neighbour after removal.
  if (focused.tagName === "BUTTON") {
    const buttons = savedList.querySelectorAll("button");
    const next = document.getElementById(focused.id) ?? buttons[index] ?? buttons[index - 1];
    (next ?? document.getElementById("saved")).focus({ preventScroll: true });
  }
}

async function showJobs() {
  const query = search.value;
  const message = document.getElementById("results-message");
  try {
    const matches = await request(`/api/jobs?q=${encodeURIComponent(query)}`);
    // A slower response for an earlier keystroke must not replace newer results.
    if (query !== search.value) return;
    jobs = matches;
    document.getElementById("results-title").textContent = query.trim() ? "Search results" : "All jobs";
    document.getElementById("job-count").textContent = jobs.length;
    message.textContent = jobs.length ? "" : "No matches. Try a different title, company or place.";
    renderJobs();
  } catch {
    if (query !== search.value) return;
    jobs = [];
    renderJobs();
    document.getElementById("job-count").textContent = "";
    message.textContent = "Could not load jobs. Please try again.";
  }
}

async function loadSaved() {
  try {
    const items = await request("/api/saved");
    saved = new Map(items.map((job) => [job.id, job]));
    renderSaved();
    renderJobs();
  } catch {
    savedMessage.textContent = "Could not load saved jobs. Reload the page to try again.";
  }
}

search.addEventListener("input", showJobs);
showJobs();
loadSaved();
