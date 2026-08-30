// Plain script — no imports. Talks to the Apps Script Web App.

async function apiGet(params) {
  const url = new URL(APPS_SCRIPT_URL);
  Object.entries(params || {}).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  return res.json();
}

async function apiPost(body) {
  // text/plain avoids a CORS preflight that Apps Script doesn't handle well.
  const res = await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(body)
  });
  return res.json();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ------------------------------------------------------------
// Small shared helpers
// ------------------------------------------------------------
function showToast(message, isError = false) {
  let toast = document.getElementById("app-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "app-toast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("show");
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

const STATUS_STEPS = ["received", "processing", "printing", "completed"];

function statusToLayerHtml(status) {
  if (status === "cancelled") {
    return `
      <div class="layer-stack">
        <div class="layer filled cancelled"></div>
      </div>
      <span class="status-label cancelled">✕ Cancelled</span>`;
  }
  const idx = STATUS_STEPS.indexOf(status);
  const layers = STATUS_STEPS.map((step, i) => {
    if (i > idx) return `<div class="layer"></div>`;
    const isCurrent = i === idx && status !== "completed";
    const isDone = status === "completed";
    return `<div class="layer filled ${isCurrent ? "current" : ""} ${isDone ? "done" : ""}"></div>`;
  }).join("");
  return `
    <div class="layer-stack">${layers}</div>
    <span class="status-label ${status}">${labelFor(status)}</span>`;
}

function labelFor(status) {
  switch (status) {
    case "received": return "● Received";
    case "processing": return "◐ Processing";
    case "printing": return "◑ Printing";
    case "completed": return "✓ Completed";
    default: return status;
  }
}
