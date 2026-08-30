// Plain script — relies on `apiGet`, `escapeHtml` from api.js
const grid = document.getElementById("gallery-grid");

async function loadGallery() {
  try {
    const items = await apiGet({ action: "gallery" });
    if (!Array.isArray(items) || !items.length) {
      grid.innerHTML = `<div class="plate-empty">Nothing on the plate yet — check back soon.</div>`;
      return;
    }
    grid.innerHTML = items.map((d) => `
      <div class="plate-item">
        <img src="${escapeHtml(d.URL)}" alt="${escapeHtml(d.Caption || "Printed model")}" loading="lazy">
        ${d.Caption ? `<div class="caption">${escapeHtml(d.Caption)}</div>` : ""}
      </div>
    `).join("");
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<div class="plate-empty">Couldn't load the gallery. Check js/config.js has your Apps Script URL.</div>`;
  }
}

loadGallery();
setInterval(loadGallery, 6000); // keeps the gallery in sync with the admin panel
