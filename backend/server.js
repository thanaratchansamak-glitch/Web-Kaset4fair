const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { initDatabase, getPool, MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE } = require("./db");

const app = express();
const PORT = process.env.PORT || 4001;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "../data/kaset4fair.db");

// Apache เครื่องเดียวกันต่อท้าย IP ผู้ใช้ใน X-Forwarded-For จึงเชื่อถือเฉพาะ hop สุดท้าย
app.set("trust proxy", 1);

// ---------- log คำขอและนับผู้เข้าชม ----------
const q = (v) => '"' + String(v ?? "").replace(/["\\\r\n]/g, " ").slice(0, 200) + '"';
const BOT_UA = /bot|crawl|spider|slurp|preview|KUCSC-Monitor|curl|wget|python|go-http|java\/|headless|uptime|monitor/i;

let salt = "";

const bangkokDay = (offsetDays = 0) =>
  new Date(Date.now() + 7 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);
const bangkokTimestamp = () =>
  new Date(Date.now() + 7 * 3600e3).toISOString().replace("T", " ").slice(0, 19);

function detectDevice(ua) {
  if (!ua) return "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

// คำนวณสัดส่วนหน้าจอมาตรฐาน (เช่น 16:9, 9:16, 9:20, 4:3, 3:4) และแยกประเภทอุปกรณ์จริงจากขนาดจอ + ระบบสัมผัส
function classifyByScreen({ width, height, viewportW, viewportH, touchPoints = 0, ua = "" }) {
  const w = Number(width) || Number(viewportW) || 0;
  const h = Number(height) || Number(viewportH) || 0;
  if (!w || !h) {
    return { device: detectDevice(ua), screenRes: "", aspectRatio: "" };
  }

  const ratio = w / h;
  const knownRatios = [
    { label: "21:9 (Ultrawide PC)", val: 21 / 9 },
    { label: "16:9 (จอกว้าง PC)", val: 16 / 9 },
    { label: "16:10 (โน้ตบุ๊ก/Mac)", val: 16 / 10 },
    { label: "3:2 (โน้ตบุ๊ก/แท็บเล็ตแนวนอน)", val: 3 / 2 },
    { label: "4:3 (iPad แนวนอน)", val: 4 / 3 },
    { label: "1:1 (จัตุรัส)", val: 1 },
    { label: "3:4 (iPad/แท็บเล็ตแนวตั้ง)", val: 3 / 4 },
    { label: "9:16 (มือถือแนวตั้ง)", val: 9 / 16 },
    { label: "9:19.5 (มือถือจอสูง)", val: 9 / 19.5 },
    { label: "9:20 (มือถือจอสูง)", val: 9 / 20 }
  ];

  let closest = knownRatios[0];
  let minDiff = Math.abs(ratio - closest.val);
  for (const item of knownRatios) {
    const diff = Math.abs(ratio - item.val);
    if (diff < minDiff) {
      minDiff = diff;
      closest = item;
    }
  }

  const shortSide = Math.min(w, h);
  const longSide = Math.max(w, h);
  const hasTouch = Number(touchPoints) > 0;
  const isMobileUA = /iphone|ipod|android.*mobile/i.test(ua);
  const isTabletUA = /ipad|tablet|(android(?!.*mobile))/i.test(ua);

  let device = "desktop";
  if (shortSide < 600 && (hasTouch || isMobileUA || ratio < 0.8)) {
    device = "mobile";
  } else if (
    isTabletUA ||
    (hasTouch && shortSide >= 600 && longSide <= 1400) ||
    (ratio >= 0.65 && ratio <= 0.85 && shortSide >= 600 && shortSide <= 1050)
  ) {
    device = "tablet";
  } else if (!hasTouch && w < 768 && ratio < 0.85) {
    device = "mobile";
  } else {
    device = "desktop";
  }

  return {
    device,
    screenRes: `${Math.round(w)}×${Math.round(h)}`,
    aspectRatio: closest.label
  };
}

// หน้าเว็บ (ไม่ใช่ API หรือไฟล์ประกอบ หรือหน้าแอดมิน) ที่โหลดสำเร็จโดยคนจริง
function isPageview(req, res, p) {
  if (req.method !== "GET" || (res.statusCode !== 200 && res.statusCode !== 304)) return false;
  if (p.includes("/api/") || p.includes("/admin") || p.includes("/.") || (path.extname(p) && !p.endsWith(".html"))) return false;
  return !BOT_UA.test(req.get("user-agent") || "");
}

// Helper wrapper สำหรับ async route handlers
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  const reqPath = req.originalUrl.split("?")[0];
  res.on("finish", () => {
    const ms = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(1);
    const status = res.statusCode;
    const ua = req.get("user-agent") || "";
    if (isPageview(req, res, reqPath)) {
      const day = bangkokDay();
      const nowStr = bangkokTimestamp();
      const visitor = crypto.createHash("sha256").update(`${salt}|${day}|${req.ip}|${ua}`).digest("hex").slice(0, 24);
      const device = detectDevice(ua);
      getPool()
        .query(
          `INSERT INTO visits (day, visitor, pageviews, device, screen_res, aspect_ratio, first_seen, last_seen)
           VALUES (?, ?, 1, ?, '', '', ?, ?)
           ON DUPLICATE KEY UPDATE pageviews = pageviews + 1, last_seen = VALUES(last_seen)`,
          [day, visitor, device, nowStr, nowStr]
        )
        .catch((e) => console.error(`level=error event=visit_count_failed msg=${q(e.message)}`));
    }
    if (reqPath.endsWith("/api/health") && status === 200) return;
    if (reqPath.includes("/assets/") && status < 400) return;
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
    console.log(`level=${level} event=request method=${req.method} path=${q(reqPath)} status=${status} ms=${ms} ip=${req.ip} ua=${q(ua)}`);
  });
  next();
});

app.use(cors());
app.use(express.json({ limit: "25mb" }));

// API Router
const apiRouter = express.Router();

// ป้องกันการแก้ไขจากผู้ที่ไม่ได้เข้าสู่ระบบ ยกเว้นเส้นทาง admin/login และ track-visit
const READ_ONLY = process.env.READ_ONLY === "1";
apiRouter.use((req, res, next) => {
  if (req.path === "/admin/login" || req.path === "/track-visit") {
    return next();
  }
  if (READ_ONLY && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return res.status(403).json({ error: "ระบบปิดการเพิ่มหรือลบข้อมูลชั่วคราว" });
  }
  next();
});

// รับข้อมูลขนาดและสัดส่วนหน้าจอจริงจากเบราว์เซอร์ผู้เข้าชม
apiRouter.post("/track-visit", asyncHandler(async (req, res) => {
  const ua = req.get("user-agent") || "";
  if (BOT_UA.test(ua)) return res.json({ ok: true, bot: true });

  const { screenW, screenH, viewportW, viewportH, touchPoints, countPageview } = req.body || {};
  const info = classifyByScreen({
    width: screenW,
    height: screenH,
    viewportW,
    viewportH,
    touchPoints,
    ua
  });

  const day = bangkokDay();
  const nowStr = bangkokTimestamp();
  const visitor = crypto.createHash("sha256").update(`${salt}|${day}|${req.ip}|${ua}`).digest("hex").slice(0, 24);
  const pool = getPool();

  const [existing] = await pool.query("SELECT pageviews FROM visits WHERE day = ? AND visitor = ?", [day, visitor]);
  if (existing.length === 0) {
    await pool.query(
      `INSERT IGNORE INTO visits (day, visitor, pageviews, device, screen_res, aspect_ratio, first_seen, last_seen)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?)`,
      [day, visitor, info.device, info.screenRes, info.aspectRatio, nowStr, nowStr]
    );
  } else if (countPageview) {
    await pool.query(
      "UPDATE visits SET device = ?, screen_res = ?, aspect_ratio = ?, pageviews = pageviews + 1, last_seen = ? WHERE day = ? AND visitor = ?",
      [info.device, info.screenRes, info.aspectRatio, nowStr, day, visitor]
    );
  } else {
    await pool.query(
      "UPDATE visits SET device = ?, screen_res = ?, aspect_ratio = ?, last_seen = ? WHERE day = ? AND visitor = ?",
      [info.device, info.screenRes, info.aspectRatio, nowStr, day, visitor]
    );
  }

  res.json({
    ok: true,
    device: info.device,
    screenRes: info.screenRes,
    aspectRatio: info.aspectRatio
  });
}));

apiRouter.get("/health", asyncHandler(async (req, res) => {
  await getPool().query("SELECT 1");
  res.json({
    status: "ok",
    service: "kaset4fair",
    timestamp: new Date().toISOString(),
    database: `MySQL (${MYSQL_DATABASE})`,
    uptime: process.uptime()
  });
}));

async function visitorSummary() {
  const pool = getPool();
  const [[today]] = await pool.query(
    "SELECT COUNT(*) AS visitors, COALESCE(SUM(pageviews), 0) AS pageviews FROM visits WHERE day = ?",
    [bangkokDay()]
  );
  const [[yesterday]] = await pool.query(
    "SELECT COUNT(*) AS visitors, COALESCE(SUM(pageviews), 0) AS pageviews FROM visits WHERE day = ?",
    [bangkokDay(1)]
  );
  const [[total]] = await pool.query(
    "SELECT COUNT(*) AS visitors, COALESCE(SUM(pageviews), 0) AS pageviews FROM visits"
  );

  const [devices] = await pool.query(
    "SELECT COALESCE(device, 'desktop') AS device, COUNT(*) AS count FROM visits GROUP BY device"
  );
  const deviceMap = { mobile: 0, desktop: 0, tablet: 0 };
  for (const d of devices) {
    deviceMap[d.device] = Number(d.count);
  }

  const [ratios] = await pool.query(`
    SELECT aspect_ratio, screen_res, device, COUNT(*) AS count
    FROM visits
    WHERE aspect_ratio IS NOT NULL AND aspect_ratio != ''
    GROUP BY aspect_ratio, screen_res, device
    ORDER BY count DESC
    LIMIT 12
  `);

  return {
    today: Number(today.visitors),
    today_pageviews: Number(today.pageviews),
    yesterday: Number(yesterday.visitors),
    yesterday_pageviews: Number(yesterday.pageviews),
    total: Number(total.visitors),
    total_pageviews: Number(total.pageviews),
    devices: deviceMap,
    screens: ratios.map((r) => ({ ...r, count: Number(r.count) }))
  };
}

apiRouter.get("/stats", asyncHandler(async (req, res) => {
  const pool = getPool();
  const [[{ count: stallCount }]] = await pool.query("SELECT COUNT(*) AS count FROM stalls");
  const [[{ count: exhibitionCount }]] = await pool.query("SELECT COUNT(*) AS count FROM exhibitions");
  const [[{ count: activityCount }]] = await pool.query("SELECT COUNT(*) AS count FROM activities");
  const [[{ count: pageCount }]] = await pool.query("SELECT COUNT(*) AS count FROM pages");
  res.json({
    stalls: Number(stallCount),
    exhibitions: Number(exhibitionCount),
    activities: Number(activityCount),
    pages: Number(pageCount),
    visitors: await visitorSummary()
  });
}));

apiRouter.get("/visitors", asyncHandler(async (req, res) => {
  const pool = getPool();
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 365);
  const [rows] = await pool.query(
    "SELECT day, COUNT(*) AS visitors, SUM(pageviews) AS pageviews FROM visits WHERE day >= ? GROUP BY day ORDER BY day ASC",
    [bangkokDay(days - 1)]
  );

  const [recentDays] = await pool.query(`
    SELECT day,
           COUNT(*) AS unique_visitors,
           SUM(pageviews) AS total_pageviews,
           SUM(CASE WHEN device = 'mobile' THEN 1 ELSE 0 END) AS mobile_users,
           SUM(CASE WHEN device = 'desktop' THEN 1 ELSE 0 END) AS desktop_users,
           SUM(CASE WHEN device = 'tablet' THEN 1 ELSE 0 END) AS tablet_users
    FROM visits
    GROUP BY day
    ORDER BY day DESC
    LIMIT 14
  `);

  const [recentSessions] = await pool.query(`
    SELECT day,
           SUBSTRING(visitor, 1, 6) AS session_tag,
           device,
           screen_res,
           aspect_ratio,
           pageviews,
           COALESCE(last_seen, first_seen) AS seen_at
    FROM visits
    ORDER BY COALESCE(last_seen, first_seen) DESC, day DESC
    LIMIT 15
  `);

  res.json({
    ...(await visitorSummary()),
    daily: rows.map((r) => ({ day: r.day, visitors: Number(r.visitors), pageviews: Number(r.pageviews) })),
    recent_table: recentDays.map((r) => ({
      day: r.day,
      unique_visitors: Number(r.unique_visitors),
      total_pageviews: Number(r.total_pageviews),
      mobile_users: Number(r.mobile_users),
      desktop_users: Number(r.desktop_users),
      tablet_users: Number(r.tablet_users)
    })),
    recent_sessions: recentSessions
  });
}));

// ---------- ADMIN AUTH ----------
const ADMIN_USER = process.env.ADMIN_USER || "kasetfairadmin";
const ADMIN_PASS = process.env.ADMIN_PASS || "kaset4fair";

async function getAdminSession(token) {
  if (!token) return null;
  try {
    const pool = getPool();
    const [rows] = await pool.query("SELECT user, expires_at FROM admin_sessions WHERE token = ?", [token]);
    const row = rows[0];
    if (!row) return null;
    if (Date.now() > Number(row.expires_at)) {
      await pool.query("DELETE FROM admin_sessions WHERE token = ?", [token]);
      return null;
    }
    await pool.query("UPDATE admin_sessions SET expires_at = ? WHERE token = ?", [
      Date.now() + 7 * 24 * 60 * 60 * 1000,
      token
    ]);
    return row;
  } catch {
    return null;
  }
}

const requireAdmin = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : req.query.token;
  const session = await getAdminSession(token);
  if (!session) {
    return res.status(401).json({ error: "เซสชันหมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่อีกครั้ง" });
  }
  next();
});

apiRouter.post("/admin/login", asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await getPool().query(
      "INSERT INTO admin_sessions (token, user, expires_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE user = VALUES(user), expires_at = VALUES(expires_at)",
      [token, username, expiresAt]
    );
    return res.json({ success: true, token, user: username });
  }
  res.status(401).json({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
}));

apiRouter.get("/admin/verify", requireAdmin, (req, res) => {
  res.json({ valid: true });
});

apiRouter.post("/admin/logout", asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : req.query.token;
  if (token) {
    await getPool().query("DELETE FROM admin_sessions WHERE token = ?", [token]).catch(() => {});
  }
  res.json({ success: true });
}));

// ---------- STALLS CRUD ----------
apiRouter.get("/stalls", asyncHandler(async (req, res) => {
  const [rows] = await getPool().query("SELECT * FROM stalls ORDER BY id DESC");
  res.json(rows);
}));

apiRouter.post("/stalls", requireAdmin, asyncHandler(async (req, res) => {
  const { name, zone, category, description, contact, image, tag } = req.body || {};
  if (!name) return res.status(400).json({ error: "กรุณาระบุชื่อร้านค้า" });

  const defaultZone = zone || "โซนนิสิต";
  const defaultCategory = category || "ทั่วไป";
  const defaultTag = tag || `${defaultZone} · ${defaultCategory}`;
  const pool = getPool();
  const [result] = await pool.query(
    "INSERT INTO stalls (name, zone, category, description, contact, image, tag) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [name, defaultZone, defaultCategory, description || "", contact || "", image || "", defaultTag]
  );
  const [[created]] = await pool.query("SELECT * FROM stalls WHERE id = ?", [result.insertId]);
  res.status(201).json(created);
}));

apiRouter.put("/stalls/:id", requireAdmin, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, zone, category, description, contact, image, tag } = req.body || {};
  const pool = getPool();
  const [[existing]] = await pool.query("SELECT * FROM stalls WHERE id = ?", [id]);
  if (!existing) return res.status(404).json({ error: "ไม่พบข้อมูลร้านค้า" });

  await pool.query(
    "UPDATE stalls SET name = ?, zone = ?, category = ?, description = ?, contact = ?, image = ?, tag = ? WHERE id = ?",
    [
      name ?? existing.name,
      zone ?? existing.zone,
      category ?? existing.category,
      description ?? existing.description,
      contact ?? existing.contact,
      image ?? existing.image,
      tag ?? existing.tag,
      id
    ]
  );
  const [[updated]] = await pool.query("SELECT * FROM stalls WHERE id = ?", [id]);
  res.json(updated);
}));

apiRouter.delete("/stalls/:id", requireAdmin, asyncHandler(async (req, res) => {
  await getPool().query("DELETE FROM stalls WHERE id = ?", [req.params.id]);
  res.json({ success: true });
}));

// ---------- ACTIVITIES ----------
apiRouter.get("/activities", asyncHandler(async (req, res) => {
  const [rows] = await getPool().query("SELECT * FROM activities ORDER BY id ASC");
  res.json(rows);
}));

// ---------- EXHIBITIONS CRUD ----------
apiRouter.get("/exhibitions", asyncHandler(async (req, res) => {
  const [rows] = await getPool().query("SELECT * FROM exhibitions ORDER BY sort_order ASC, id ASC");
  res.json(rows);
}));

apiRouter.post("/exhibitions", requireAdmin, asyncHandler(async (req, res) => {
  const {
    title_th, title_en, image_url, icon, description_th, description_en,
    location_info_th, location_info_en, time_info_th, time_info_en, sort_order
  } = req.body || {};

  if (!title_th) return res.status(400).json({ error: "กรุณาระบุชื่อกิจกรรม (ภาษาไทย)" });

  const pool = getPool();
  const [[maxRow]] = await pool.query("SELECT MAX(sort_order) AS m FROM exhibitions");
  const maxOrder = Number(maxRow?.m || 0);

  const [result] = await pool.query(
    `INSERT INTO exhibitions (
      title_th, title_en, image_url, icon, description_th, description_en,
      location_info_th, location_info_en, time_info_th, time_info_en, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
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
    ]
  );
  const [[newRow]] = await pool.query("SELECT * FROM exhibitions WHERE id = ?", [result.insertId]);
  res.status(201).json(newRow);
}));

apiRouter.put("/exhibitions/:id", requireAdmin, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    title_th, title_en, image_url, icon, description_th, description_en,
    location_info_th, location_info_en, time_info_th, time_info_en, sort_order
  } = req.body || {};

  const pool = getPool();
  const [[existing]] = await pool.query("SELECT * FROM exhibitions WHERE id = ?", [id]);
  if (!existing) return res.status(404).json({ error: "ไม่พบกิจกรรมนี้" });

  await pool.query(
    `UPDATE exhibitions SET
      title_th = ?, title_en = ?, image_url = ?, icon = ?,
      description_th = ?, description_en = ?,
      location_info_th = ?, location_info_en = ?,
      time_info_th = ?, time_info_en = ?, sort_order = ?
    WHERE id = ?`,
    [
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
    ]
  );

  const [[updatedRow]] = await pool.query("SELECT * FROM exhibitions WHERE id = ?", [id]);
  res.json(updatedRow);
}));

apiRouter.delete("/exhibitions/:id", requireAdmin, asyncHandler(async (req, res) => {
  const [result] = await getPool().query("DELETE FROM exhibitions WHERE id = ?", [req.params.id]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: "ไม่พบกิจกรรมที่ต้องการลบ" });
  }
  res.json({ success: true, id: req.params.id });
}));

// ---------- PAGES & NAVIGATION MENUS CRUD ----------
apiRouter.get("/pages", asyncHandler(async (req, res) => {
  const [rows] = await getPool().query("SELECT * FROM pages ORDER BY sort_order ASC, id ASC");
  res.json(rows);
}));

apiRouter.post("/pages", requireAdmin, asyncHandler(async (req, res) => {
  const {
    menu_title, menu_subtitle, icon, is_visible, sort_order,
    content_title, image_url, description, time_info, location_info,
    external_url, external_label
  } = req.body || {};

  if (!menu_title || !String(menu_title).trim()) {
    return res.status(400).json({ error: "กรุณาระบุชื่อเมนู" });
  }

  const pool = getPool();
  const [[maxRow]] = await pool.query("SELECT MAX(sort_order) AS m FROM pages");
  const maxOrder = Number(maxRow?.m || 0);
  const slug = `page-${Date.now()}`;

  const [result] = await pool.query(
    `INSERT INTO pages (
      slug, menu_title, menu_subtitle, icon, page_type, is_visible, sort_order,
      content_title, image_url, description, time_info, location_info, external_url, external_label
    ) VALUES (?, ?, ?, ?, 'custom', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      String(menu_title).trim(),
      menu_subtitle || "",
      icon || "FileText",
      is_visible === undefined ? 1 : (is_visible ? 1 : 0),
      sort_order !== undefined ? Number(sort_order) : maxOrder + 1,
      content_title || String(menu_title).trim(),
      image_url || "",
      description || "",
      time_info || "",
      location_info || "",
      external_url || "",
      external_label || ""
    ]
  );

  const [[created]] = await pool.query("SELECT * FROM pages WHERE id = ?", [result.insertId]);
  res.status(201).json(created);
}));

apiRouter.put("/pages/:id", requireAdmin, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const pool = getPool();
  const [[existing]] = await pool.query("SELECT * FROM pages WHERE id = ?", [id]);
  if (!existing) return res.status(404).json({ error: "ไม่พบหน้าเว็บที่ต้องการแก้ไข" });

  const {
    menu_title, menu_subtitle, icon, is_visible, sort_order,
    content_title, image_url, description, time_info, location_info,
    external_url, external_label
  } = req.body || {};

  await pool.query(
    `UPDATE pages SET
      menu_title = ?, menu_subtitle = ?, icon = ?, is_visible = ?, sort_order = ?,
      content_title = ?, image_url = ?, description = ?, time_info = ?, location_info = ?,
      external_url = ?, external_label = ?
    WHERE id = ?`,
    [
      menu_title !== undefined ? String(menu_title).trim() : existing.menu_title,
      menu_subtitle ?? existing.menu_subtitle,
      icon ?? existing.icon,
      is_visible !== undefined ? (is_visible ? 1 : 0) : existing.is_visible,
      sort_order !== undefined ? Number(sort_order) : existing.sort_order,
      content_title ?? existing.content_title,
      image_url ?? existing.image_url,
      description ?? existing.description,
      time_info ?? existing.time_info,
      location_info ?? existing.location_info,
      external_url ?? existing.external_url,
      external_label ?? existing.external_label,
      id
    ]
  );

  const [[updated]] = await pool.query("SELECT * FROM pages WHERE id = ?", [id]);
  res.json(updated);
}));

apiRouter.post("/pages/reorder", requireAdmin, asyncHandler(async (req, res) => {
  const { orderIds } = req.body || {};
  if (!Array.isArray(orderIds)) return res.status(400).json({ error: "ข้อมูลลำดับไม่ถูกต้อง" });

  const pool = getPool();
  for (let idx = 0; idx < orderIds.length; idx++) {
    await pool.query("UPDATE pages SET sort_order = ? WHERE id = ?", [idx + 1, orderIds[idx]]);
  }
  const [rows] = await pool.query("SELECT * FROM pages ORDER BY sort_order ASC, id ASC");
  res.json(rows);
}));

apiRouter.delete("/pages/:id", requireAdmin, asyncHandler(async (req, res) => {
  const pool = getPool();
  const [[existing]] = await pool.query("SELECT * FROM pages WHERE id = ?", [req.params.id]);
  if (!existing) return res.status(404).json({ error: "ไม่พบหน้าเว็บที่ต้องการลบ" });
  if (existing.page_type && existing.page_type.startsWith("builtin_")) {
    return res.status(400).json({ error: "หน้าหลักของระบบไม่สามารถลบถาวรได้ (สามารถกดซ่อนแทนได้ครับ)" });
  }
  await pool.query("DELETE FROM pages WHERE id = ?", [req.params.id]);
  res.json({ success: true, id: req.params.id });
}));

// ---------- ADMIN UPLOAD IMAGE API ----------
apiRouter.post("/admin/upload", requireAdmin, (req, res) => {
  try {
    const { filename, base64 } = req.body || {};
    if (!base64 || !filename) {
      return res.status(400).json({ error: "Missing filename or base64 image data" });
    }

    const ext = path.extname(filename).toLowerCase() || ".jpg";
    if (![".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) {
      return res.status(400).json({ error: "รองรับเฉพาะไฟล์รูปภาพ .jpg, .jpeg, .png, .webp เท่านั้น" });
    }

    const safeBase = path.basename(filename, ext).replace(/[^a-zA-Z0-9_-]/g, "_");
    const uniqueName = `event-${Date.now()}-${safeBase}${ext}`;

    const persistentUploads = path.join(path.dirname(DB_PATH), "uploads");
    const uploadsBackend = path.join(__dirname, "public/uploads");
    const uploadsFrontend = path.join(__dirname, "../frontend/public/uploads");

    if (!fs.existsSync(persistentUploads)) fs.mkdirSync(persistentUploads, { recursive: true });
    if (!fs.existsSync(uploadsBackend)) fs.mkdirSync(uploadsBackend, { recursive: true });
    if (!fs.existsSync(uploadsFrontend)) fs.mkdirSync(uploadsFrontend, { recursive: true });

    const rawData = base64.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(rawData, "base64");

    fs.writeFileSync(path.join(persistentUploads, uniqueName), buffer);
    try { fs.writeFileSync(path.join(uploadsBackend, uniqueName), buffer); } catch {}
    try { fs.writeFileSync(path.join(uploadsFrontend, uniqueName), buffer); } catch {}

    const publicUrl = `/uploads/${uniqueName}`;
    res.json({ success: true, url: publicUrl, filename: uniqueName });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "อัปโหลดรูปภาพไม่สำเร็จ: " + err.message });
  }
});

// Support both /api and /kasetfair/api for reverse proxy
app.use("/api", apiRouter);
app.use("/kasetfair/api", apiRouter);
app.use("/kaset4fair/api", apiRouter);

// Serve uploads from persistent data directory
const persistentUploadsDir = path.join(path.dirname(DB_PATH), "uploads");
if (!fs.existsSync(persistentUploadsDir)) {
  fs.mkdirSync(persistentUploadsDir, { recursive: true });
}
app.use("/uploads", express.static(persistentUploadsDir));
app.use("/kasetfair/uploads", express.static(persistentUploadsDir));
app.use("/kaset4fair/uploads", express.static(persistentUploadsDir));

// Serve Static Frontend files (from public)
const publicDir = path.join(__dirname, "public");
if (fs.existsSync(publicDir)) {
  app.use("/", express.static(publicDir));
  app.use("/kasetfair", express.static(publicDir));
  app.use("/kaset4fair", express.static(publicDir));

  app.get("*", (req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });
}

// Error handler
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
  process.exit(1);
});

async function start() {
  const pool = await initDatabase();

  // salt คงที่ต่อฐานข้อมูล เพื่อให้นับผู้เข้าชมคนเดิมในวันเดียวกันได้แม้ restart
  const [saltRows] = await pool.query("SELECT value FROM meta WHERE `key` = 'visitor_salt'");
  if (saltRows.length > 0) {
    salt = saltRows[0].value;
  } else {
    salt = crypto.randomBytes(32).toString("hex");
    await pool.query("INSERT INTO meta (`key`, value) VALUES ('visitor_salt', ?)", [salt]);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[kaset4fair] Server running on port ${PORT}`);
    console.log(`[kaset4fair] Connected to MySQL: ${MYSQL_HOST}:${MYSQL_PORT}/${MYSQL_DATABASE}`);
  });
}

start().catch((err) => {
  console.error("[kaset4fair] Failed to start server:", err.message);
  process.exit(1);
});
