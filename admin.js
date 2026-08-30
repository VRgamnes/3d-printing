// Plain script — relies on `apiGet`, `apiPost`, `fileToBase64`, `showToast`,
// `escapeHtml`, `statusToLayerHtml`, `ADMIN_PASSWORD` from earlier <script> tags.

// ------------------------------------------------------------
// Password gate
// ------------------------------------------------------------
const gate = document.getElementById("gate");
const dashboard = document.getElementById("dashboard");
const gateForm = document.getElementById("gate-form");

function enterDashboard() {
  gate.style.display = "none";
  dashboard.style.display = "block";
  initOrders();
  initGallery();
  initStock();
}

if (sessionStorage.getItem("admin-ok") === "1") {
  enterDashboard();
}

gateForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = document.getElementById("gate-password").value;
  if (val === ADMIN_PASSWORD) {
    sessionStorage.setItem("admin-ok", "1");
    enterDashboard();
  } else {
    showToast("Wrong password.", true);
  }
});

// ------------------------------------------------------------
// Tabs
// ------------------------------------------------------------
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => (p.style.display = "none"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).style.display = "block";
  });
});

// ------------------------------------------------------------
// ORDERS
// ------------------------------------------------------------
let allOrders = [];
let ordersInitialized = false;

function initOrders() {
  if (ordersInitialized) return;
  ordersInitialized = true;
  loadOrders();
  setInterval(loadOrders, 6000);
}

async function loadOrders() {
  try {
    const data = await apiGet({ action: "orders", password: ADMIN_PASSWORD });
    if (data.error) throw new Error(data.error);
    allOrders = data;
    renderOrders();
  } catch (err) {
    console.error(err);
    document.getElementById("orders-list").innerHTML = `<p>Couldn't load orders — check js/config.js has the right Apps Script URL.</p>`;
  }
}

function renderOrders() {
  const listEl = document.getElementById("orders-list");
  if (!allOrders.length) {
    listEl.innerHTML = `<p>No orders yet.</p>`;
    return;
  }
  listEl.innerHTML = allOrders.map((o) => {
    const what = o.SubmissionType === "file" ? (o.FileName || "file")
      : o.SubmissionType === "link" ? "link"
      : "idea";
    return `
      <div class="order-row" data-id="${o.OrderID}">
        <div><strong>${escapeHtml(o.FirstName)} ${escapeHtml(o.LastName)}</strong><br><span class="muted">${escapeHtml(o.OrderID)}</span></div>
        <div>${escapeHtml(what)}</div>
        <div>${escapeHtml(o.Filament)} · ${escapeHtml(o.Color)}</div>
        <div><span class="status-label ${o.Status}">${o.Status}</span></div>
        <div>›</div>
      </div>
    `;
  }).join("");

  listEl.querySelectorAll(".order-row").forEach((row) => {
    row.addEventListener("click", () => openOrderModal(row.dataset.id));
  });
}

const modalBackdrop = document.getElementById("order-modal-backdrop");
const modalContent = document.getElementById("order-modal-content");
document.getElementById("modal-close-btn").addEventListener("click", () => modalBackdrop.classList.remove("show"));
modalBackdrop.addEventListener("click", (e) => { if (e.target === modalBackdrop) modalBackdrop.classList.remove("show"); });

function openOrderModal(orderId) {
  const o = allOrders.find((x) => String(x.OrderID) === String(orderId));
  if (!o) return;

  const submissionRow = o.SubmissionType === "file"
    ? `<div class="detail-row"><span class="k">File</span><span class="v"><a href="${escapeHtml(o.FileURL)}" target="_blank" rel="noopener">${escapeHtml(o.FileName || "Download")}</a></span></div>`
    : o.SubmissionType === "link"
    ? `<div class="detail-row"><span class="k">Link</span><span class="v"><a href="${escapeHtml(o.Link)}" target="_blank" rel="noopener">${escapeHtml(o.Link)}</a></span></div>`
    : `<div class="detail-row"><span class="k">Idea</span><span class="v">${escapeHtml(o.Idea)}</span></div>`;

  modalContent.innerHTML = `
    <h2>${escapeHtml(o.FirstName)} ${escapeHtml(o.LastName)}</h2>
    <p class="muted" style="font-family:var(--font-display); color:var(--text-faint); font-size:0.75rem;">${escapeHtml(o.OrderID)}</p>

    ${submissionRow}
    <div class="detail-row"><span class="k">Filament</span><span class="v">${escapeHtml(o.Filament)}</span></div>
    <div class="detail-row"><span class="k">Color</span><span class="v">${escapeHtml(o.Color)}</span></div>
    <div class="detail-row"><span class="k">Email</span><span class="v">${o.Email ? escapeHtml(o.Email) : "—"}</span></div>
    <div class="detail-row"><span class="k">Notes</span><span class="v">${o.Notes ? escapeHtml(o.Notes) : "—"}</span></div>

    <label style="margin-top:20px;">Status</label>
    <select id="status-select">
      ${["received","processing","printing","completed","cancelled"].map((s) =>
        `<option value="${s}" ${s === o.Status ? "selected" : ""}>${s}</option>`
      ).join("")}
    </select>
    <button class="btn btn-primary" id="save-status-btn" style="width:100%; justify-content:center;">Save status</button>
  `;

  document.getElementById("save-status-btn").addEventListener("click", async () => {
    const newStatus = document.getElementById("status-select").value;
    try {
      const res = await apiPost({ action: "updateOrderStatus", orderId: o.OrderID, status: newStatus, password: ADMIN_PASSWORD });
      if (res.error) throw new Error(res.error);
      showToast("Status updated.");
      modalBackdrop.classList.remove("show");
      loadOrders();
    } catch (err) {
      console.error(err);
      showToast("Couldn't update status.", true);
    }
  });

  modalBackdrop.classList.add("show");
}

// ------------------------------------------------------------
// GALLERY
// ------------------------------------------------------------
let galleryInitialized = false;

function initGallery() {
  if (galleryInitialized) return;
  galleryInitialized = true;
  loadAdminGallery();
  setInterval(loadAdminGallery, 6000);

  document.getElementById("gallery-upload-btn").addEventListener("click", async () => {
    const fileInput = document.getElementById("gallery-file");
    const captionInput = document.getElementById("gallery-caption");
    const file = fileInput.files[0];
    if (!file) { showToast("Choose an image first.", true); return; }
    if (file.size > 10 * 1024 * 1024) { showToast("Image is over 10MB.", true); return; }

    try {
      const data = await fileToBase64(file);
      const uploadRes = await apiPost({ action: "uploadFile", data, fileName: file.name, mimeType: file.type });
      if (uploadRes.error) throw new Error(uploadRes.error);
      const addRes = await apiPost({ action: "addGalleryImage", url: uploadRes.url, caption: captionInput.value.trim(), password: ADMIN_PASSWORD });
      if (addRes.error) throw new Error(addRes.error);
      fileInput.value = "";
      captionInput.value = "";
      showToast("Added to gallery.");
      loadAdminGallery();
    } catch (err) {
      console.error(err);
      showToast("Upload failed: " + err.message, true);
    }
  });
}

async function loadAdminGallery() {
  try {
    const items = await apiGet({ action: "adminGallery", password: ADMIN_PASSWORD });
    if (items.error) throw new Error(items.error);
    renderAdminGallery(items);
  } catch (err) {
    console.error(err);
  }
}

function renderAdminGallery(items) {
  const grid = document.getElementById("admin-gallery-grid");
  if (!items.length) {
    grid.innerHTML = `<p>No gallery photos yet.</p>`;
    return;
  }
  grid.innerHTML = items.map((g) => {
    const hidden = g.Hidden === true;
    return `
      <div class="plate-item" style="${hidden ? "opacity:0.4;" : ""}">
        <img src="${escapeHtml(g.URL)}" alt="">
        <div class="caption" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span>${escapeHtml(g.Caption || "")}</span>
          <button class="btn btn-ghost" style="padding:4px 8px; font-size:0.7rem;" data-id="${g.ImageID}" data-hidden="${hidden}">
            ${hidden ? "Unhide" : "Hide"}
          </button>
        </div>
      </div>
    `;
  }).join("");

  grid.querySelectorAll("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const isHidden = btn.dataset.hidden === "true";
      try {
        await apiPost({ action: "toggleGalleryHidden", imageId: btn.dataset.id, hidden: !isHidden, password: ADMIN_PASSWORD });
        showToast(isHidden ? "Photo unhidden." : "Photo hidden.");
        loadAdminGallery();
      } catch (err) {
        console.error(err);
        showToast("Couldn't update photo.", true);
      }
    });
  });
}

// ------------------------------------------------------------
// STOCK
// ------------------------------------------------------------
let stockInitialized = false;
let currentStock = { filaments: [], colors: [] };

function initStock() {
  if (stockInitialized) return;
  stockInitialized = true;
  loadStock();

  document.getElementById("add-filament-btn").addEventListener("click", () => {
    const input = document.getElementById("new-filament-name");
    const name = input.value.trim();
    if (!name) return;
    currentStock.filaments = [...(currentStock.filaments || []), { name, inStock: true }];
    saveStock();
    input.value = "";
  });

  document.getElementById("add-color-btn").addEventListener("click", () => {
    const nameInput = document.getElementById("new-color-name");
    const hexInput = document.getElementById("new-color-hex");
    const name = nameInput.value.trim();
    if (!name) return;
    currentStock.colors = [...(currentStock.colors || []), { name, hex: hexInput.value, inStock: true }];
    saveStock();
    nameInput.value = "";
  });
}

async function loadStock() {
  try {
    currentStock = await apiGet({ action: "stock" });
    renderStockList("filament-stock-list", currentStock.filaments || [], "filaments");
    renderStockList("color-stock-list", currentStock.colors || [], "colors", true);
  } catch (err) {
    console.error(err);
  }
}

function renderStockList(containerId, items, key, showSwatch = false) {
  const el = document.getElementById(containerId);
  if (!items.length) { el.innerHTML = `<p class="field-hint">Nothing added yet.</p>`; return; }
  el.innerHTML = items.map((item, i) => `
    <div class="stock-list-item ${item.inStock === false ? "out" : ""}">
      <span class="stock-toggle">
        ${showSwatch ? `<span class="swatch" style="background:${escapeHtml(item.hex || "#888")}"></span>` : ""}
        ${escapeHtml(item.name)}
      </span>
      <span style="display:flex; gap:6px;">
        <button class="btn btn-ghost" style="padding:4px 8px; font-size:0.7rem;" data-key="${key}" data-idx="${i}" data-action="toggle">
          ${item.inStock === false ? "Mark in stock" : "Mark out"}
        </button>
        <button class="btn btn-ghost" style="padding:4px 8px; font-size:0.7rem;" data-key="${key}" data-idx="${i}" data-action="remove">✕</button>
      </span>
    </div>
  `).join("");

  el.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.key;
      const idx = Number(btn.dataset.idx);
      const items = [...(currentStock[key] || [])];
      if (btn.dataset.action === "toggle") {
        items[idx] = { ...items[idx], inStock: items[idx].inStock === false ? true : false };
      } else {
        items.splice(idx, 1);
      }
      currentStock[key] = items;
      saveStock();
    });
  });
}

async function saveStock() {
  try {
    const res = await apiPost({ action: "updateStock", filaments: currentStock.filaments || [], colors: currentStock.colors || [], password: ADMIN_PASSWORD });
    if (res.error) throw new Error(res.error);
    renderStockList("filament-stock-list", currentStock.filaments || [], "filaments");
    renderStockList("color-stock-list", currentStock.colors || [], "colors", true);
  } catch (err) {
    console.error(err);
    showToast("Couldn't save stock.", true);
  }
}
