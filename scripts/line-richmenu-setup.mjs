// One-time (or re-run whenever the artwork/links change) script that registers
// the 3-button LINE Rich Menu for the Betong landslide bot and sets it as the
// default menu for all users.
//
// Usage:
//   LINE_CHANNEL_ACCESS_TOKEN=xxxx node scripts/line-richmenu-setup.mjs \
//     --map-url https://your-app.example.com/map \
//     --safety-url https://your-app.example.com/safety \
//     --image scripts/assets/richmenu-placeholder.png
//
// Notes:
// - The channel access token is read from the environment only — never commit
//   it or pass it as a bare CLI flag.
// - --image must be a PNG/JPEG, <=1MB, exactly 2500x843 or 2500x1686 px.
// - Re-running this script creates a new rich menu and replaces the default;
//   it deletes previously-created rich menus whose name starts with
//   "betong-landslide-" so old ones don't pile up.
import { readFile } from "node:fs/promises";

const TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
if (!TOKEN) {
  console.error("Missing LINE_CHANNEL_ACCESS_TOKEN environment variable.");
  process.exit(1);
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

const mapUrl = arg("map-url");
const safetyUrl = arg("safety-url");
const imagePath = arg("image", "scripts/assets/richmenu-placeholder.png");

if (!mapUrl || !safetyUrl) {
  console.error("Usage: node scripts/line-richmenu-setup.mjs --map-url <url> --safety-url <url> [--image <path>]");
  process.exit(1);
}

const API = "https://api.line.me/v2/bot";
const API_DATA = "https://api-data.line.me/v2/bot";
const RICH_MENU_NAME_PREFIX = "betong-landslide-";

async function lineFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${TOKEN}`, ...options.headers },
  });
  if (!res.ok) {
    throw new Error(`${options.method ?? "GET"} ${url} -> ${res.status} ${await res.text()}`);
  }
  return res;
}

async function deleteOldMenus() {
  const res = await lineFetch(`${API}/richmenu/list`);
  const { richmenus } = await res.json();
  const old = richmenus.filter((m) => m.name?.startsWith(RICH_MENU_NAME_PREFIX));
  for (const m of old) {
    console.log(`Deleting old rich menu ${m.richMenuId} (${m.name})`);
    await lineFetch(`${API}/richmenu/${m.richMenuId}`, { method: "DELETE" });
  }
}

async function createRichMenu() {
  const body = {
    size: { width: 2500, height: 843 },
    selected: true,
    name: `${RICH_MENU_NAME_PREFIX}${new Date().toISOString()}`,
    chatBarText: "เมนูแจ้งเตือนภัยเบตง",
    areas: [
      {
        bounds: { x: 0, y: 0, width: 834, height: 843 },
        action: { type: "uri", label: "แผนที่จุดเสี่ยงภัย", uri: mapUrl },
      },
      {
        bounds: { x: 834, y: 0, width: 833, height: 843 },
        action: {
          type: "postback",
          label: "เช็กระดับความเสี่ยงวันนี้",
          data: "action=check_risk_today",
          displayText: "เช็กระดับความเสี่ยงวันนี้",
        },
      },
      {
        bounds: { x: 1667, y: 0, width: 833, height: 843 },
        action: { type: "uri", label: "คู่มือเอาตัวรอด", uri: safetyUrl },
      },
    ],
  };

  const res = await lineFetch(`${API}/richmenu`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const { richMenuId } = await res.json();
  return richMenuId;
}

async function uploadImage(richMenuId) {
  const contentType = imagePath.endsWith(".jpg") || imagePath.endsWith(".jpeg") ? "image/jpeg" : "image/png";
  const bytes = await readFile(imagePath);
  await lineFetch(`${API_DATA}/richmenu/${richMenuId}/content`, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: bytes,
  });
}

async function setAsDefault(richMenuId) {
  await lineFetch(`${API}/user/all/richmenu/${richMenuId}`, { method: "POST" });
}

async function main() {
  await deleteOldMenus();
  const richMenuId = await createRichMenu();
  console.log("Created rich menu", richMenuId);
  await uploadImage(richMenuId);
  console.log("Uploaded image", imagePath);
  await setAsDefault(richMenuId);
  console.log("Set as default rich menu for all users. Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
