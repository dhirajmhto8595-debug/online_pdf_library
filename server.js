require("dotenv").config();

const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const UPLOAD_DIR = path.join(ROOT, "uploads");
const DB_FILE = path.join(DATA_DIR, "library.json");

for (const dir of [DATA_DIR, UPLOAD_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, "[]", "utf8");

function readItems() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return []; }
}
function writeItems(items) {
  fs.writeFileSync(DB_FILE, JSON.stringify(items, null, 2), "utf8");
}
function clean(value, max = 100) {
  return String(value || "").trim().replace(/[<>]/g, "").slice(0, max);
}
function isAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ error: "Admin login आवश्यक छ।" });
}

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      frameSrc: ["'self'"],
      objectSrc: ["'self'"],
      upgradeInsecureRequests: null
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: "pdf_library_admin",
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 2 * 60 * 60 * 1000
  }
}));
// ===============================
// GOOGLE SEO: SITEMAP
// ===============================

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

app.get("/sitemap.xml", (_req, res) => {
  const baseUrl = "https://online-pdf-library.onrender.com";

  const urls = [
    `${baseUrl}/`
  ];

  const today = new Date().toISOString().split("T")[0];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `
  <url>
    <loc>${xmlEscape(url)}</loc>
    <lastmod>${today}</lastmod>
  </url>
`).join("")}
</urlset>`;

  res.status(200);
  res.set("Content-Type", "application/xml; charset=utf-8");
  res.send(xml);
});


// ===============================
// GOOGLE SEO: ROBOTS.TXT
// ===============================

app.get("/robots.txt", (_req, res) => {
  const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: https://online-pdf-library.onrender.com/sitemap.xml
`;

  res.status(200);
  res.type("text/plain");
  res.send(robots);
});
app.use(express.static(path.join(ROOT, "public")));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, _file, cb) => cb(null, crypto.randomUUID() + ".pdf")
});
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype === "application/pdf" && ext === ".pdf") return cb(null, true);
    cb(new Error("PDF फाइल मात्र upload गर्न मिल्छ।"));
  }
});

app.get("/api/items", (_req, res) => {
  const items = readItems().map(({ id, title, course, level, kind, subject, description, originalName, createdAt }) =>
    ({ id, title, course, level, kind, subject, description, originalName, createdAt }));
  res.json(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

app.get("/api/items/:id/view", (req, res) => {
  const item = readItems().find(x => x.id === req.params.id);
  if (!item) return res.status(404).send("PDF भेटिएन।");
  const filePath = path.join(UPLOAD_DIR, item.filename);
  if (!fs.existsSync(filePath)) return res.status(404).send("PDF फाइल उपलब्ध छैन।");
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="document.pdf"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.sendFile(filePath);
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password || password === "CHANGE_THIS_TO_A_LONG_RANDOM_PASSWORD") {
    return res.status(500).json({ error: ".env मा सुरक्षित Admin username/password सेट गर्नुहोस्।" });
  }
  const suppliedUser = String(req.body.username || "");
  const suppliedPass = String(req.body.password || "");
  const userOK = suppliedUser === username;
  const passOK = suppliedPass === password;
  if (!userOK || !passOK) return res.status(401).json({ error: "Username वा password मिलेन।" });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: "Login गर्न सकिएन।" });
    req.session.isAdmin = true;
    res.json({ ok: true });
  });
});

app.post("/api/admin/logout", isAdmin, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get("/api/admin/status", (req, res) => {
  res.json({ loggedIn: Boolean(req.session && req.session.isAdmin) });
});

app.post("/api/admin/upload", isAdmin, (req, res) => {
  upload.single("pdf")(req, res, err => {
    if (err) return res.status(400).json({ error: err.message || "Upload असफल भयो।" });
    if (!req.file) return res.status(400).json({ error: "PDF फाइल छान्नुहोस्।" });

    const title = clean(req.body.title, 120);
    const course = clean(req.body.course, 80);
    const level = clean(req.body.level, 40);
    const kind = ["Book", "Notes", "Syllabus", "Past Paper", "Other"].includes(req.body.kind)
      ? req.body.kind : "Other";
    const subject = clean(req.body.subject, 80);
    const description = clean(req.body.description, 300);

    if (!title || !course || !level) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: "Title, Course र Level अनिवार्य छन्।" });
    }

    const items = readItems();
    const item = {
      id: crypto.randomUUID(),
      title, course, level, kind, subject, description,
      originalName: path.basename(req.file.originalname).slice(0, 160),
      filename: req.file.filename,
      createdAt: new Date().toISOString()
    };
    items.push(item);
    writeItems(items);
    res.json({ ok: true, item: { ...item, filename: undefined } });
  });
});

app.delete("/api/admin/items/:id", isAdmin, (req, res) => {
  const items = readItems();
  const item = items.find(x => x.id === req.params.id);
  if (!item) return res.status(404).json({ error: "रेकर्ड भेटिएन।" });
  const filePath = path.join(UPLOAD_DIR, item.filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  writeItems(items.filter(x => x.id !== req.params.id));
  res.json({ ok: true });
});

app.get("/admin", (_req, res) => res.sendFile(path.join(ROOT, "public", "admin.html")));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Server मा समस्या आयो।" });
});

app.listen(PORT, () => {
  console.log(`Online PDF Library चलिरहेको छ: http://localhost:${PORT}`);
});