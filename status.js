// Plain script — relies on `apiGet`, `showToast`, `escapeHtml`, `statusToLayerHtml` from api.js
const form = document.getElementById("lookup-form");
const resultEl = document.getElementById("result");
const btn = document.getElementById("lookup-btn");
let pollTimer = null;
let currentLookup = null;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const orderId = document.getElementById("order-id").value.trim();
  const lastName = document.getElementById("last-name").value.trim();
  if (!orderId || !lastName) return;

  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> Looking up…`;
  resultEl.innerHTML = "";
  if (pollTimer) clearInterval(pollTimer);

  const ok = await lookupAndRender(orderId, lastName);
  btn.disabled = false;
  btn.textContent = "Look up order";

  if (ok) {
    currentLookup = { orderId, lastName };
    pollTimer = setInterval(() => lookupAndRender(orderId, lastName), 6000);
  }
});

async function lookupAndRender(orderId, lastName) {
  try {
    const data = await apiGet({ action: "order", id: orderId, lastName });
    if (data.error) {
      if (!currentLookup) showToast("Couldn't find a matching order. Check your ID and last name.", true);
      return false;
    }
    render(data);
    return true;
  } catch (err) {
    console.error(err);
    if (!currentLookup) showToast("Something went wrong looking that up.", true);
    return false;
  }
}

function render(d) {
  const what = d.SubmissionType === "file" ? (d.FileName || "Uploaded file")
    : d.SubmissionType === "link" ? d.Link
    : d.Idea;

  resultEl.innerHTML = `
    <div class="layer-section">
      <h2>${escapeHtml(d.FirstName)} ${escapeHtml(d.LastName)}'s order</h2>
      ${statusToLayerHtml(d.Status)}
      <div style="margin-top:20px;">
        <div class="detail-row"><span class="k">Printing</span><span class="v">${escapeHtml(what)}</span></div>
        <div class="detail-row"><span class="k">Filament</span><span class="v">${escapeHtml(d.Filament)}</span></div>
        <div class="detail-row"><span class="k">Color</span><span class="v">${escapeHtml(d.Color)}</span></div>
      </div>
    </div>
  `;
}
