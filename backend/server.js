const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const Database = require("better-sqlite3");

const app = express();
const PORT = process.env.PORT || 4001;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "../data/kaset4fair.db");

// Ensure db directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize SQLite with WAL mode
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("synchronous = NORMAL");
db.pragma("busy_timeout = 5000");
db.pragma("foreign_keys = ON");

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS stalls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    zone TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT,
    contact TEXT,
    image TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- นับผู้เข้าชม: หนึ่งแถวต่อผู้เข้าชมต่อวัน (visitor เป็น hash ที่เปลี่ยนทุกวัน ไม่เก็บ IP)
  CREATE TABLE IF NOT EXISTS visits (
    day TEXT NOT NULL,
    visitor TEXT NOT NULL,
    pageviews INTEGER NOT NULL DEFAULT 1,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (day, visitor)
  );

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    location TEXT NOT NULL,
    event_time TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS exhibitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title_th TEXT NOT NULL,
    title_en TEXT NOT NULL,
    image_url TEXT,
    icon TEXT,
    description_th TEXT,
    description_en TEXT,
    location_info_th TEXT,
    location_info_en TEXT,
    time_info_th TEXT,
    time_info_en TEXT,
    sort_order INTEGER
  );
`);

// Migration: Ensure stalls has image column
try {
  const stallCols = db.pragma("table_info(stalls)").map((c) => c.name);
  if (!stallCols.includes("image")) {
    db.exec("ALTER TABLE stalls ADD COLUMN image TEXT");
  }
} catch (e) {
  console.warn("Migration warning for stalls table:", e.message);
}

const ALL_EVENTS = require("./exhibitions-seed");
const countExhibitions = db.prepare("SELECT count(*) as count FROM exhibitions").get().count;
if (countExhibitions === 0) {
  const insertExhibition = db.prepare(`
    INSERT OR REPLACE INTO exhibitions (id, title_th, title_en, image_url, icon, description_th, description_en, location_info_th, location_info_en, time_info_th, time_info_en, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedExhibitions = db.transaction((items) => {
    items.forEach((item, idx) => {
      insertExhibition.run(
        item.id,
        item.title_th,
        item.title_en,
        item.image_url,
        item.icon,
        item.description_th,
        item.description_en,
        item.location_info_th,
        item.location_info_en,
        item.time_info_th,
        item.time_info_en,
        idx + 1
      );
    });
  });
  seedExhibitions(ALL_EVENTS);
}

// Insert initial seed data for stalls if empty or outdated
const REAL_STUDENT_SHOPS = require("./stalls-seed");
const countStalls = db.prepare("SELECT count(*) as count FROM stalls").get().count;
if (countStalls <= 4) {
  db.exec("DELETE FROM stalls");
  const insertStall = db.prepare("INSERT INTO stalls (name, zone, category, description, contact, image) VALUES (?, ?, ?, ?, ?, ?)");
  const seedStalls = db.transaction((items) => {
    for (const item of items) {
      insertStall.run(item.name, item.zone, item.category, item.description, item.contact, item.image);
    }
  });
  seedStalls(REAL_STUDENT_SHOPS);
}

const countActivities = db.prepare("SELECT count(*) as count FROM activities").get().count;
if (countActivities === 0) {
  const insertActivity = db.prepare("INSERT INTO activities (title, location, event_time, description) VALUES (?, ?, ?, ?)");
  insertActivity.run("พิธีเปิดงานเกษตรแฟร์ นนทรีอีสาน", "เวทีกลาง ลานอเนกประสงค์", "09:00 - 10:30 น.", "พิธีเปิดอย่างเป็นทางการและการแสดงศิลปวัฒนธรรมพื้นบ้าน");
  insertActivity.run("การประกวดโคเนื้อและกระบือพื้นเมือง", "ลานประกวดสัตว์เลี้ยง", "13:00 - 16:00 น.", "ประกวดพันธุ์สัตว์ชิงถ้วยพระราชทาน");
}

// Apache เครื่องเดียวกันต่อท้าย IP ผู้ใช้ใน X-Forwarded-For จึงเชื่อถือเฉพาะ hop สุดท้าย
app.set("trust proxy", 1);

// ---------- log คำขอและนับผู้เข้าชม ----------
// log เป็น logfmt หนึ่งบรรทัดต่อคำขอ ส่งเข้า journald (tag kasetfair) แล้วไประบบ monitor .116
const q = (v) => '"' + String(v ?? "").replace(/["\\\r\n]/g, " ").slice(0, 200) + '"';
const BOT_UA = /bot|crawl|spider|slurp|preview|KUCSC-Monitor|curl|wget|python|go-http|java\/|headless|uptime|monitor/i;

// salt คงที่ต่อฐานข้อมูล เพื่อให้นับผู้เข้าชมคนเดิมในวันเดียวกันได้แม้ restart
let salt = db.prepare("SELECT value FROM meta WHERE key = 'visitor_salt'").get()?.value;
if (!salt) {
  salt = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO meta (key, value) VALUES ('visitor_salt', ?)").run(salt);
}
const bangkokDay = (offsetDays = 0) => new Date(Date.now() + 7 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);
const insertVisit = db.prepare("INSERT OR IGNORE INTO visits (day, visitor) VALUES (?, ?)");
const bumpVisit = db.prepare("UPDATE visits SET pageviews = pageviews + 1 WHERE day = ? AND visitor = ?");

// หน้าเว็บ (ไม่ใช่ API หรือไฟล์ประกอบ) ที่โหลดสำเร็จโดยคนจริง
function isPageview(req, res, p) {
  if (req.method !== "GET" || (res.statusCode !== 200 && res.statusCode !== 304)) return false;
  if (p.includes("/api/") || p.includes("/.") || (path.extname(p) && !p.endsWith(".html"))) return false;
  return !BOT_UA.test(req.get("user-agent") || "");
}

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  // เก็บ path เดิมไว้ก่อน เพราะ router ที่ mount ไว้ (เช่น /api) ตัด prefix ออกจาก req.path ระหว่างทำงาน
  const reqPath = req.originalUrl.split("?")[0];
  res.on("finish", () => {
    const ms = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(1);
    const status = res.statusCode;
    const ua = req.get("user-agent") || "";
    let extra = "";
    if (isPageview(req, res, reqPath)) {
      try {
        const day = bangkokDay();
        const visitor = crypto.createHash("sha256").update(`${salt}|${day}|${req.ip}|${ua}`).digest("hex").slice(0, 24);
        const isNew = insertVisit.run(day, visitor).changes === 1;
        if (!isNew) bumpVisit.run(day, visitor);
        extra = ` pageview=1 new_visitor=${isNew ? 1 : 0}`;
      } catch (e) {
        console.error(`level=error event=visit_count_failed msg=${q(e.message)}`);
      }
    }
    // health ที่ตอบปกติถูกเรียกจากระบบ monitor และหน้าเว็บบ่อยมาก ไม่ต้อง log
    if (reqPath.endsWith("/api/health") && status === 200) return;
    // ไฟล์ประกอบหน้าเว็บที่โหลดปกติ log เฉพาะเมื่อผิดพลาด
    if (reqPath.includes("/assets/") && status < 400) return;
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
    console.log(`level=${level} event=request method=${req.method} path=${q(reqPath)} status=${status} ms=${ms} ip=${req.ip} ua=${q(ua)}${extra}`);
  });
  next();
});

app.use(cors());
app.use(express.json({ limit: "25mb" }));

// API Router
const apiRouter = express.Router();

// ป้องกันการแก้ไขจากผู้ที่ไม่ได้เข้าสู่ระบบ ยกเว้นเส้นทาง admin/login
const READ_ONLY = process.env.READ_ONLY === "1";
apiRouter.use((req, res, next) => {
  // เส้นทาง login ให้ผ่านได้เสมอ
  if (req.path === "/admin/login") {
    return next();
  }
  if (READ_ONLY && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return res.status(403).json({ error: "ระบบปิดการเพิ่มหรือลบข้อมูลชั่วคราว" });
  }
  next();
});

apiRouter.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "kaset4fair",
    timestamp: new Date().toISOString(),
    database: "SQLite (WAL mode)",
    uptime: process.uptime()
  });
});

apiRouter.get("/stats", (req, res) => {
  const stallCount = db.prepare("SELECT count(*) as count FROM stalls").get().count;
  const activityCount = db.prepare("SELECT count(*) as count FROM activities").get().count;
  res.json({ stalls: stallCount, activities: activityCount, visitors: visitorSummary() });
});

// สรุปผู้เข้าชม: today = คนไม่ซ้ำวันนี้, total = ผลรวมคนไม่ซ้ำรายวัน (คนเดิมต่างวันนับใหม่)
function visitorSummary() {
  const today = db.prepare("SELECT count(*) AS visitors, coalesce(sum(pageviews), 0) AS pageviews FROM visits WHERE day = ?").get(bangkokDay());
  const total = db.prepare("SELECT count(*) AS visitors, coalesce(sum(pageviews), 0) AS pageviews FROM visits").get();
  return { today: today.visitors, today_pageviews: today.pageviews, total: total.visitors, total_pageviews: total.pageviews };
}

// รายวันย้อนหลัง ?days=30 (สูงสุด 365)
apiRouter.get("/visitors", (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
  const rows = db.prepare("SELECT day, count(*) AS visitors, sum(pageviews) AS pageviews FROM visits WHERE day >= ? GROUP BY day ORDER BY day").all(bangkokDay(days - 1));
  res.json({ ...visitorSummary(), daily: rows });
});

apiRouter.get("/stalls", (req, res) => {
  const rows = db.prepare("SELECT * FROM stalls ORDER BY id DESC").all();
  res.json(rows);
});

apiRouter.post("/stalls", requireAdmin, (req, res) => {
  const { name, zone, category, description, contact, image } = req.body;
  if (!name || !zone) {
    return res.status(400).json({ error: "กรุณาระบุชื่อร้านค้าและโซน" });
  }
  const stmt = db.prepare("INSERT INTO stalls (name, zone, category, description, contact, image) VALUES (?, ?, ?, ?, ?, ?)");
  const info = stmt.run(name, zone, category || "ทั่วไป", description || "", contact || "", image || "");
  const created = db.prepare("SELECT * FROM stalls WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json(created);
});

apiRouter.delete("/stalls/:id", requireAdmin, (req, res) => {
  const stmt = db.prepare("DELETE FROM stalls WHERE id = ?");
  stmt.run(req.params.id);
  res.json({ success: true });
});

apiRouter.get("/activities", (req, res) => {
  const rows = db.prepare("SELECT * FROM activities ORDER BY id ASC").all();
  res.json(rows);
});

apiRouter.get("/exhibitions", (req, res) => {
  const rows = db.prepare("SELECT * FROM exhibitions ORDER BY sort_order ASC").all();
  res.json(rows);
});

// Support both /api and /kaset4fair/api for reverse proxy
// ---------- ADMIN AUTH & CRUD ROUTES ----------
const ADMIN_USER = process.env.ADMIN_USER || "kasetfairadmin";
const ADMIN_PASS = process.env.ADMIN_PASS || "kaset4fair";

// In-memory admin sessions token map: token -> expiresAt
const adminSessions = new Map();

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : req.query.token;
  if (!token || !adminSessions.has(token)) {
    return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
  }
  const session = adminSessions.get(token);
  if (Date.now() > session.expiresAt) {
    adminSessions.delete(token);
    return res.status(401).json({ error: "Session expired, please login again" });
  }
  // Extend session
  session.expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  next();
}

apiRouter.post("/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    const token = crypto.randomBytes(32).toString("hex");
    adminSessions.set(token, {
      user: username,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
    });
    return res.json({ success: true, token, user: username });
  }
  res.status(401).json({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
});

apiRouter.get("/admin/verify", requireAdmin, (req, res) => {
  res.json({ valid: true });
});

apiRouter.post("/admin/logout", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : req.query.token;
  if (token) adminSessions.delete(token);
  res.json({ success: true });
});

// Admin Upload Image API
apiRouter.post("/admin/upload", requireAdmin, (req, res) => {
  try {
    const { filename, base64 } = req.body || {};
    if (!base64 || !filename) {
      return res.status(400).json({ error: "Missing filename or base64 image data" });
    }

    // Sanitize filename & extension
    const ext = path.extname(filename).toLowerCase() || ".jpg";
    if (![".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) {
      return res.status(400).json({ error: "รองรับเฉพาะไฟล์รูปภาพ .jpg, .jpeg, .png, .webp เท่านั้น" });
    }

    const safeBase = path.basename(filename, ext).replace(/[^a-zA-Z0-9_-]/g, "_");
    const uniqueName = `event-${Date.now()}-${safeBase}${ext}`;

    // Target upload directories
    const uploadsBackend = path.join(__dirname, "public/uploads");
    const uploadsFrontend = path.join(__dirname, "../frontend/public/uploads");

    if (!fs.existsSync(uploadsBackend)) fs.mkdirSync(uploadsBackend, { recursive: true });
    if (!fs.existsSync(uploadsFrontend)) fs.mkdirSync(uploadsFrontend, { recursive: true });

    // Strip data URL prefix if present
    const rawData = base64.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(rawData, "base64");

    fs.writeFileSync(path.join(uploadsBackend, uniqueName), buffer);
    try {
      fs.writeFileSync(path.join(uploadsFrontend, uniqueName), buffer);
    } catch {
      // safe ignore if frontend public not reachable in container
    }

    const publicUrl = `/uploads/${uniqueName}`;
    res.json({ success: true, url: publicUrl, filename: uniqueName });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "อัปโหลดรูปภาพไม่สำเร็จ: " + err.message });
  }
});

// Admin Exhibitions CRUD
apiRouter.post("/exhibitions", requireAdmin, (req, res) => {
  const {
    title_th,
    title_en,
    image_url,
    icon,
    description_th,
    description_en,
    location_info_th,
    location_info_en,
    time_info_th,
    time_info_en,
    sort_order
  } = req.body;

  if (!title_th) {
    return res.status(400).json({ error: "กรุณาระบุชื่อกิจกรรม (ภาษาไทย)" });
  }

  const maxOrder = db.prepare("SELECT MAX(sort_order) as m FROM exhibitions").get()?.m || 0;
  const stmt = db.prepare(`
    INSERT INTO exhibitions (
      title_th, title_en, image_url, icon, description_th, description_en,
      location_info_th, location_info_en, time_info_th, time_info_en, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    title_th,
    title_en || title_th,
    image_url || "/events/exhibition-1.jpg",
    icon || "Sprout",
    description_th || "",
    description_en || "",
    location_info_th || "",
    location_info_en || "",
    time_info_th || "",
    time_info_en || "",
    sort_order !== undefined ? Number(sort_order) : maxOrder + 1
  );

  const newRow = db.prepare("SELECT * FROM exhibitions WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json(newRow);
});

apiRouter.put("/exhibitions/:id", requireAdmin, (req, res) => {
  const { id } = req.params;
  const {
    title_th,
    title_en,
    image_url,
    icon,
    description_th,
    description_en,
    location_info_th,
    location_info_en,
    time_info_th,
    time_info_en,
    sort_order
  } = req.body;

  const existing = db.prepare("SELECT * FROM exhibitions WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "ไม่พบกิจกรรมนี้" });
  }

  const stmt = db.prepare(`
    UPDATE exhibitions SET
      title_th = ?, title_en = ?, image_url = ?, icon = ?,
      description_th = ?, description_en = ?,
      location_info_th = ?, location_info_en = ?,
      time_info_th = ?, time_info_en = ?, sort_order = ?
    WHERE id = ?
  `);

  stmt.run(
    title_th ?? existing.title_th,
    title_en ?? existing.title_en,
    image_url ?? existing.image_url,
    icon ?? existing.icon,
    description_th ?? existing.description_th,
    description_en ?? existing.description_en,
    location_info_th ?? existing.location_info_th,
    location_info_en ?? existing.location_info_en,
    time_info_th ?? existing.time_info_th,
    time_info_en ?? existing.time_info_en,
    sort_order !== undefined ? Number(sort_order) : existing.sort_order,
    id
  );

  const updatedRow = db.prepare("SELECT * FROM exhibitions WHERE id = ?").get(id);
  res.json(updatedRow);
});

apiRouter.delete("/exhibitions/:id", requireAdmin, (req, res) => {
  const stmt = db.prepare("DELETE FROM exhibitions WHERE id = ?");
  const info = stmt.run(req.params.id);
  if (info.changes === 0) {
    return res.status(404).json({ error: "ไม่พบกิจกรรมที่ต้องการลบ" });
  }
  res.json({ success: true, id: req.params.id });
});

// Admin Stalls CRUD Update
apiRouter.put("/stalls/:id", requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name, zone, category, description, contact, image } = req.body;
  const existing = db.prepare("SELECT * FROM stalls WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "ไม่พบข้อมูลร้านค้า" });

  const stmt = db.prepare(`
    UPDATE stalls SET
      name = ?, zone = ?, category = ?, description = ?, contact = ?, image = ?
    WHERE id = ?
  `);
  stmt.run(
    name ?? existing.name,
    zone ?? existing.zone,
    category ?? existing.category,
    description ?? existing.description,
    contact ?? existing.contact,
    image ?? existing.image,
    id
  );
  const updated = db.prepare("SELECT * FROM stalls WHERE id = ?").get(id);
  res.json(updated);
});

// Support both /api and /kaset4fair/api for reverse proxy
app.use("/api", apiRouter);
app.use("/kasetfair/api", apiRouter);
app.use("/kaset4fair/api", apiRouter);

// Serve Static Frontend files (from public)
const publicDir = path.join(__dirname, "public");
if (fs.existsSync(publicDir)) {
  app.use("/", express.static(publicDir));
  app.use("/kasetfair", express.static(publicDir));
  app.use("/kaset4fair", express.static(publicDir));

  // Catch-all SPA route
  app.get("*", (req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });
}

// error ที่ไม่ได้จัดการในเส้นทางใด ๆ: log พร้อม stack แล้วตอบ 500 โดยไม่เปิดเผยรายละเอียด
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error(`level=error event=exception method=${req.method} path=${q(req.originalUrl.split("?")[0])} status=${status} msg=${q(err.message)}`);
    console.error(err.stack);
  }
  if (res.headersSent) return next(err);
  res.status(status).json({ error: status >= 500 ? "Internal Server Error" : err.message });
});

process.on("unhandledRejection", (e) => {
  console.error(`level=error event=unhandled_rejection msg=${q(e && e.message)}`);
  console.error(e && e.stack);
});
process.on("uncaughtException", (e) => {
  console.error(`level=fatal event=uncaught_exception msg=${q(e.message)}`);
  console.error(e.stack);
  process.exit(1); // docker restart: always จะเปิดใหม่
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[kaset4fair] Server running on port ${PORT}`);
  console.log(`[kaset4fair] SQLite DB located at: ${DB_PATH}`);
});
