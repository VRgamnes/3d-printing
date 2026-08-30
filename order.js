// Plain script — relies on `apiGet`, `apiPost`, `fileToBase64`, `showToast`, `escapeHtml` from api.js
const form = document.getElementById("order-form");
const submitBtn = document.getElementById("submit-btn");

// ---- submission type toggle ----
const typeFields = { file: "field-file", link: "field-link", idea: "field-idea" };
document.querySelectorAll('input[name="submissionType"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    Object.entries(typeFields).forEach(([type, id]) => {
      document.getElementById(id).style.display = type === radio.value ? "block" : "none";
    });
  });
});

// ---- load live stock (filament types + colors) ----
async function loadStock() {
  let stock = { filaments: [], colors: [] };
  try {
    stock = await apiGet({ action: "stock" });
  } catch (e) {
    console.error(e);
  }
  renderChips("filament-chips", stock.filaments || [], "filament");
  renderChips("color-chips", stock.colors || [], "color", true);
}

function renderChips(containerId, items, groupName, showSwatch = false) {
  const el = document.getElementById(containerId);
  if (!items.length) {
    el.innerHTML = `<span class="field-hint">Nothing set up yet — check back soon.</span>`;
    return;
  }
  el.innerHTML = items.map((item, i) => {
    const inStock = item.inStock !== false;
    const id = `${groupName}-${i}`;
    const swatch = showSwatch ? `<span class="swatch" style="background:${escapeHtml(item.hex || "#888")}"></span>` : "";
    return `
      <input type="radio" class="chip" name="${groupName}" id="${id}" value="${escapeHtml(item.name)}" ${inStock ? "" : "disabled"}>
      <label for="${id}" class="chip-label ${inStock ? "" : "disabled"}">${swatch}${escapeHtml(item.name)}${inStock ? "" : " (out of stock)"}</label>
    `;
  }).join("");
}

loadStock();

// ---- validation + submit ----
function setError(id, show) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle("show", show);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const submissionType = form.querySelector('input[name="submissionType"]:checked').value;
  const fileInput = document.getElementById("file-input");
  const linkInput = document.getElementById("link-input");
  const ideaInput = document.getElementById("idea-input");
  const filament = form.querySelector('input[name="filament"]:checked');
  const color = form.querySelector('input[name="color"]:checked');
  const firstName = document.getElementById("first-name").value.trim();
  const lastName = document.getElementById("last-name").value.trim();
  const email = document.getElementById("email").value.trim();
  const notes = document.getElementById("notes").value.trim();

  let valid = true;
  setError("file-error", false); setError("link-error", false); setError("idea-error", false);
  if (submissionType === "file" && !fileInput.files.length) { setError("file-error", true); valid = false; }
  if (submissionType === "link" && !linkInput.value.trim()) { setError("link-error", true); valid = false; }
  if (submissionType === "idea" && !ideaInput.value.trim()) { setError("idea-error", true); valid = false; }

  setError("filament-error", false);
  if (!filament) { setError("filament-error", true); valid = false; }
  setError("color-error", false);
  if (!color) { setError("color-error", true); valid = false; }

  setError("first-name-error", false);
  if (!firstName) { setError("first-name-error", true); valid = false; }
  setError("last-name-error", false);
  if (!lastName) { setError("last-name-error", true); valid = false; }

  if (!valid) return;

  submitBtn.disabled = true;
  submitBtn.innerHTML = `<span class="spinner"></span> Submitting…`;

  try {
    let fileUrl = null, fileName = null, link = null, idea = null;

    if (submissionType === "file") {
      const file = fileInput.files[0];
      if (file.size > 15 * 1024 * 1024) throw new Error("File is over 15MB.");
      const data = await fileToBase64(file);
      const uploadRes = await apiPost({ action: "uploadFile", data, fileName: file.name, mimeType: file.type });
      if (uploadRes.error) throw new Error(uploadRes.error);
      fileUrl = uploadRes.url;
      fileName = file.name;
    } else if (submissionType === "link") {
      link = linkInput.value.trim();
    } else {
      idea = ideaInput.value.trim();
    }

    const orderRes = await apiPost({
      action: "createOrder",
      submissionType, fileUrl, fileName, link, idea,
      filament: filament.value, color: color.value,
      firstName, lastName, email: email || null, notes: notes || null
    });
    if (orderRes.error) throw new Error(orderRes.error);

    form.style.display = "none";
    document.getElementById("success-panel").style.display = "block";
    document.getElementById("order-id-display").textContent = orderRes.orderId;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    console.error(err);
    showToast(err.message || "Something went wrong submitting your order.", true);
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit order";
  }
});
