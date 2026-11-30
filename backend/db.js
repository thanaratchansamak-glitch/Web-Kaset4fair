const mysql = require("mysql2/promise");
const path = require("path");
const fs = require("fs");

const MYSQL_HOST = process.env.MYSQL_HOST || "127.0.0.1";
const MYSQL_PORT = Number(process.env.MYSQL_PORT || 3306);
const MYSQL_USER = process.env.MYSQL_USER || "root";
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD ?? "";
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || "kaset4fair";
const SQLITE_PATH = process.env.DB_PATH || path.join(__dirname, "../data/kaset4fair.db");

let pool = null;

async function waitForMysql(maxRetries = 20, delayMs = 2000) {
  for (let i = 1; i <= maxRetries; i++) {
    try {
      const conn = await mysql.createConnection({
        host: MYSQL_HOST,
        port: MYSQL_PORT,
        user: MYSQL_USER,
        password: MYSQL_PASSWORD,
        charset: "utf8mb4"
      });
      await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      await conn.end();
      return;
    } catch (err) {
      if (i === maxRetries) throw err;
      console.log(`[kaset4fair] Waiting for MySQL (${MYSQL_HOST}:${MYSQL_PORT})... attempt ${i}/${maxRetries}`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

async function initDatabase() {
  await waitForMysql();

  pool = mysql.createPool({
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DATABASE,
    charset: "utf8mb4",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true
  });

  // 1. Create tables if not exist
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stalls (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      zone VARCHAR(100) NOT NULL,
      category VARCHAR(100) NOT NULL,
      description TEXT,
      contact VARCHAR(255),
      image TEXT,
      tag VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS visits (
      day VARCHAR(10) NOT NULL,
      visitor VARCHAR(64) NOT NULL,
      pageviews INT NOT NULL DEFAULT 1,
      device VARCHAR(32) DEFAULT 'desktop',
      screen_res VARCHAR(32) DEFAULT '',
      aspect_ratio VARCHAR(64) DEFAULT '',
      first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_seen DATETIME NULL,
      PRIMARY KEY (day, visitor),
      INDEX idx_visits_day (day),
      INDEX idx_visits_device (device)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS meta (
      \`key\` VARCHAR(100) PRIMARY KEY,
      value TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token VARCHAR(128) PRIMARY KEY,
      user VARCHAR(100) NOT NULL,
      expires_at BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS activities (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      location VARCHAR(255) NOT NULL,
      event_time VARCHAR(255) NOT NULL,
      description TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exhibitions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title_th VARCHAR(500) NOT NULL,
      title_en VARCHAR(500) NOT NULL,
      image_url TEXT,
      icon VARCHAR(64),
      description_th LONGTEXT,
      description_en LONGTEXT,
      location_info_th TEXT,
      location_info_en TEXT,
      time_info_th TEXT,
      time_info_en TEXT,
      sort_order INT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(100) UNIQUE NOT NULL,
      menu_title VARCHAR(255) NOT NULL,
      menu_subtitle VARCHAR(255) DEFAULT '',
      icon VARCHAR(255) DEFAULT 'FileText',
      page_type VARCHAR(64) DEFAULT 'custom',
      is_visible TINYINT DEFAULT 1,
      sort_order INT DEFAULT 1,
      content_title VARCHAR(500) DEFAULT '',
      image_url TEXT,
      description LONGTEXT,
      time_info TEXT,
      location_info TEXT,
      external_url TEXT,
      external_label VARCHAR(255) DEFAULT ''
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // 2. Auto-migrate existing data from SQLite (if SQLite file exists & not yet migrated)
  await migrateFromSqliteIfNeeded();

  // 3. Seed default data if tables are still empty
  await seedDefaultsIfEmpty();

  return pool;
}

async function migrateFromSqliteIfNeeded() {
  try {
    const [metaRows] = await pool.query("SELECT value FROM meta WHERE `key` = 'migrated_from_sqlite'");
    if (metaRows.length > 0) return;
    if (!fs.existsSync(SQLITE_PATH)) return;

    let BetterSqlite3;
    try {
      BetterSqlite3 = require("better-sqlite3");
    } catch {
      return;
    }

    console.log(`[kaset4fair] Found SQLite DB at ${SQLITE_PATH} -> migrating data to MySQL...`);
    const sqlite = new BetterSqlite3(SQLITE_PATH, { readonly: true });

    const tableExists = (name) => {
      const row = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
      return Boolean(row);
    };

    if (tableExists("meta")) {
      const rows = sqlite.prepare("SELECT key, value FROM meta").all();
      for (const r of rows) {
        await pool.query("INSERT IGNORE INTO meta (`key`, value) VALUES (?, ?)", [r.key, r.value]);
      }
    }

    if (tableExists("stalls")) {
      const rows = sqlite.prepare("SELECT * FROM stalls").all();
      for (const r of rows) {
        await pool.query(
          "INSERT IGNORE INTO stalls (id, name, zone, category, description, contact, image, tag) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [r.id, r.name, r.zone || "โซนนิสิต", r.category || "ทั่วไป", r.description || "", r.contact || "", r.image || "", r.tag || ""]
        );
      }
      console.log(`[kaset4fair] Migrated ${rows.length} stalls`);
    }

    if (tableExists("exhibitions")) {
      const rows = sqlite.prepare("SELECT * FROM exhibitions").all();
      for (const r of rows) {
        await pool.query(
          `INSERT IGNORE INTO exhibitions (
            id, title_th, title_en, image_url, icon, description_th, description_en,
            location_info_th, location_info_en, time_info_th, time_info_en, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id, r.title_th, r.title_en || r.title_th, r.image_url || "", r.icon || "Sprout",
            r.description_th || "", r.description_en || "", r.location_info_th || "",
            r.location_info_en || "", r.time_info_th || "", r.time_info_en || "", r.sort_order || 1
          ]
        );
      }
      console.log(`[kaset4fair] Migrated ${rows.length} exhibitions`);
    }

    if (tableExists("pages")) {
      const rows = sqlite.prepare("SELECT * FROM pages").all();
      for (const r of rows) {
        await pool.query(
          `INSERT IGNORE INTO pages (
            id, slug, menu_title, menu_subtitle, icon, page_type, is_visible, sort_order,
            content_title, image_url, description, time_info, location_info, external_url, external_label
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id, r.slug, r.menu_title, r.menu_subtitle || "", r.icon || "FileText",
            r.page_type || "custom", r.is_visible ?? 1, r.sort_order ?? 1,
            r.content_title || "", r.image_url || "", r.description || "",
            r.time_info || "", r.location_info || "", r.external_url || "", r.external_label || ""
          ]
        );
      }
      console.log(`[kaset4fair] Migrated ${rows.length} pages`);
    }

    if (tableExists("activities")) {
      const rows = sqlite.prepare("SELECT * FROM activities").all();
      for (const r of rows) {
        await pool.query(
          "INSERT IGNORE INTO activities (id, title, location, event_time, description) VALUES (?, ?, ?, ?, ?)",
          [r.id, r.title, r.location, r.event_time, r.description || ""]
        );
      }
    }

    if (tableExists("visits")) {
      const rows = sqlite.prepare("SELECT * FROM visits").all();
      for (const r of rows) {
        await pool.query(
          `INSERT IGNORE INTO visits (day, visitor, pageviews, device, screen_res, aspect_ratio, first_seen, last_seen)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.day, r.visitor, r.pageviews || 1, r.device || "desktop",
            r.screen_res || "", r.aspect_ratio || "",
            r.first_seen || null, r.last_seen || null
          ]
        );
      }
      console.log(`[kaset4fair] Migrated ${rows.length} visit records`);
    }

    if (tableExists("admin_sessions")) {
      const rows = sqlite.prepare("SELECT * FROM admin_sessions").all();
      for (const r of rows) {
        await pool.query(
          "INSERT IGNORE INTO admin_sessions (token, user, expires_at) VALUES (?, ?, ?)",
          [r.token, r.user, r.expires_at]
        );
      }
    }

    sqlite.close();
    await pool.query("INSERT INTO meta (`key`, value) VALUES ('migrated_from_sqlite', '1') ON DUPLICATE KEY UPDATE value = '1'");
    console.log("[kaset4fair] SQLite -> MySQL migration completed successfully!");
  } catch (err) {
    console.warn("[kaset4fair] SQLite migration warning:", err.message);
  }
}

async function seedDefaultsIfEmpty() {
  const [[{ count: exCount }]] = await pool.query("SELECT COUNT(*) as count FROM exhibitions");
  if (exCount === 0) {
    const ALL_EVENTS = require("./exhibitions-seed");
    for (let idx = 0; idx < ALL_EVENTS.length; idx++) {
      const item = ALL_EVENTS[idx];
      await pool.query(
        `INSERT IGNORE INTO exhibitions (
          id, title_th, title_en, image_url, icon, description_th, description_en,
          location_info_th, location_info_en, time_info_th, time_info_en, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id, item.title_th, item.title_en, item.image_url, item.icon,
          item.description_th, item.description_en, item.location_info_th,
          item.location_info_en, item.time_info_th, item.time_info_en, idx + 1
        ]
      );
    }
  }

  const [[{ count: stallCount }]] = await pool.query("SELECT COUNT(*) as count FROM stalls");
  if (stallCount === 0) {
    const REAL_STUDENT_SHOPS = require("./stalls-seed");
    for (const item of REAL_STUDENT_SHOPS) {
      const tag = `${item.zone || "โซนนิสิต"} · ${item.category || "สินค้า"}`;
      await pool.query(
        "INSERT INTO stalls (name, zone, category, description, contact, image, tag) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [item.name, item.zone, item.category, item.description, item.contact, item.image, tag]
      );
    }
  }

  const [[{ count: actCount }]] = await pool.query("SELECT COUNT(*) as count FROM activities");
  if (actCount === 0) {
    await pool.query(
      "INSERT INTO activities (title, location, event_time, description) VALUES (?, ?, ?, ?)",
      ["พิธีเปิดงานเกษตรแฟร์ นนทรีอีสาน", "เวทีกลาง ลานอเนกประสงค์", "09:00 - 10:30 น.", "พิธีเปิดอย่างเป็นทางการและการแสดงศิลปวัฒนธรรมพื้นบ้าน"]
    );
    await pool.query(
      "INSERT INTO activities (title, location, event_time, description) VALUES (?, ?, ?, ?)",
      ["การประกวดโคเนื้อและกระบือพื้นเมือง", "ลานประกวดสัตว์เลี้ยง", "13:00 - 16:00 น.", "ประกวดพันธุ์สัตว์ชิงถ้วยพระราชทาน"]
    );
  }

  const [[{ count: pageCount }]] = await pool.query("SELECT COUNT(*) as count FROM pages");
  if (pageCount === 0) {
    const DEFAULT_PAGES = require("./pages-seed");
    for (const p of DEFAULT_PAGES) {
      await pool.query(
        `INSERT IGNORE INTO pages (
          slug, menu_title, menu_subtitle, icon, page_type, is_visible, sort_order,
          content_title, image_url, description, time_info, location_info, external_url, external_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.slug, p.menu_title, p.menu_subtitle || "", p.icon || "FileText",
          p.page_type || "custom", p.is_visible ?? 1, p.sort_order ?? 1,
          p.content_title || p.menu_title, p.image_url || "", p.description || "",
          p.time_info || "", p.location_info || "", p.external_url || "", p.external_label || ""
        ]
      );
    }
  }
}

function getPool() {
  if (!pool) throw new Error("Database pool not initialized");
  return pool;
}

module.exports = {
  initDatabase,
  getPool,
  MYSQL_HOST,
  MYSQL_PORT,
  MYSQL_DATABASE
};
