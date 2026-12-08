const library = document.getElementById("library");
const search = document.getElementById("search");
const levelFilter = document.getElementById("levelFilter");
const kindFilter = document.getElementById("kindFilter");
const count = document.getElementById("count");
const empty = document.getElementById("empty");
document.getElementById("year").textContent = new Date().getFullYear();

let allItems = [];
function escapeHTML(value) {
  return String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function render() {
  const term = search.value.trim().toLowerCase();
  const items = allItems.filter(x => {
    const text = [x.title,x.course,x.level,x.kind,x.subject,x.description].join(" ").toLowerCase();
    return (!term || text.includes(term)) &&
      (!levelFilter.value || x.level === levelFilter.value) &&
      (!kindFilter.value || x.kind === kindFilter.value);
  });
  count.textContent = `${items.length} वटा PDF`;
  library.innerHTML = items.map(x => `
    <article class="pdf-card">
      <div class="pdf-icon">📄</div>
      <h3>${escapeHTML(x.title)}</h3>
      <div class="tags"><span class="tag">${escapeHTML(x.level)}</span><span class="tag">${escapeHTML(x.kind)}</span></div>
      <p>${escapeHTML(x.course)}${x.subject ? " • " + escapeHTML(x.subject) : ""}</p>
      <p>${escapeHTML(x.description || "अनलाइन पढ्नका लागि PDF")}</p>
      <a class="btn view-link" href="/api/items/${encodeURIComponent(x.id)}/view" target="_blank" rel="noopener">PDF पढ्नुहोस्</a>
    </article>`).join("");
  empty.hidden = items.length !== 0;
}
async function load() {
  try {
    const res = await fetch("/api/items");
    allItems = await res.json();
    render();
  } catch { count.textContent = "PDF लोड हुन सकेन।"; }
}
search.addEventListener("input", render);
levelFilter.addEventListener("change", render);
kindFilter.addEventListener("change", render);
load();