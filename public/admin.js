const loginPanel = document.getElementById("loginPanel");
const uploadPanel = document.getElementById("uploadPanel");
const loginForm = document.getElementById("loginForm");
const uploadForm = document.getElementById("uploadForm");
const message = document.getElementById("message");
const adminItems = document.getElementById("adminItems");

function say(text, error=false) {
  message.textContent = text;
  message.className = error ? "message error" : "message";
}
function esc(v) {
  return String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
async function api(url, options={}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request असफल भयो।");
  return data;
}
async function checkLogin() {
  try {
    const status = await api("/api/admin/status");
    loginPanel.hidden = status.loggedIn;
    uploadPanel.hidden = !status.loggedIn;
    if (status.loggedIn) loadAdminItems();
  } catch { say("Server सँग सम्पर्क हुन सकेन।", true); }
}
loginForm.addEventListener("submit", async e => {
  e.preventDefault();
  const button = loginForm.querySelector("button");
  button.disabled = true;
  try {
    await api("/api/admin/login", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(loginForm)))});
    loginForm.reset(); say("Login सफल भयो।"); checkLogin();
  } catch(err) { say(err.message, true); }
  finally { button.disabled = false; }
});
uploadForm.addEventListener("submit", async e => {
  e.preventDefault();
  const button = uploadForm.querySelector("button");
  button.disabled = true; say("Upload हुँदैछ...");
  try {
    const data = await api("/api/admin/upload", {method:"POST",body:new FormData(uploadForm)});
    uploadForm.reset(); say("PDF सफलतापूर्वक upload भयो: " + data.item.title); loadAdminItems();
  } catch(err) { say(err.message, true); }
  finally { button.disabled = false; }
});
document.getElementById("logout").addEventListener("click", async () => {
  try { await api("/api/admin/logout", {method:"POST"}); } finally { checkLogin(); }
});
async function loadAdminItems() {
  try {
    const items = await api("/api/items");
    adminItems.innerHTML = items.map(x => `
      <div class="admin-row">
        <div><strong>${esc(x.title)}</strong><small>${esc(x.level)} • ${esc(x.course)} • ${esc(x.kind)}</small></div>
        <button class="delete-btn" data-id="${esc(x.id)}">Delete</button>
      </div>`).join("") || "<p class='muted'>अहिलेसम्म PDF upload भएको छैन।</p>";
    adminItems.querySelectorAll("button[data-id]").forEach(btn => btn.addEventListener("click", async () => {
      if (!confirm("यो PDF हटाउने हो?")) return;
      try { await api("/api/admin/items/" + encodeURIComponent(btn.dataset.id), {method:"DELETE"}); say("PDF हटाइयो।"); loadAdminItems(); }
      catch(err) { say(err.message, true); }
    }));
  } catch(err) { say(err.message, true); }
}
checkLogin();