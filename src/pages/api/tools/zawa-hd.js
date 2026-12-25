/** zawa-hd: fitur gambar Zawa / X-Design. Klien Meitu ada di src/lib/meitu. */
import * as zawa from "@/lib/meitu/zawa";
import * as upload from "@/lib/meitu/upload";
import * as meitu from "@/lib/meitu/input";

const ROUTE = "/api/tools/zawa-hd";
const PENDING = new Set([0, 29901, 29902]);
const MAX_SIDE = 8e3;
const ACTIONS = ["enhance", "resize", "remove-text", "remove-watermark", "cutout", "remove-logo", "subject-mask"];

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: "20mb" } } };

async function check(client, taskId) {
  const json = JSON.parse((await client.query(taskId)).body);
  const r = json.data || {};
  if (r.error_code === 0 && r.media_info_list?.length) {
    const info = r.media_info_list[0];
    return { status: "done", result: info.media_data, profile: info.media_profiles || {} };
  }
  const code = r.error_code || json.error_code;
  if (code && !PENDING.has(code))
    return { status: "failed", error: `${code} ${r.error_msg || json.msg || json.error || ""}`.trim() };
  return { status: "processing" };
}

function targetSize(media, { width, height, scale }) {
  const num = (v) => (v === undefined || v === "" ? 0 : Number(v));
  let w = num(width);
  let h = num(height);
  if (w && !h) h = Math.round((w * media.height) / media.width);
  if (h && !w) w = Math.round((h * media.width) / media.height);
  if (!w && !h) {
    const s = num(scale) || 2;
    w = Math.round(media.width * s);
    h = Math.round(media.height * s);
  }
  if (![w, h].every((v) => Number.isInteger(v) && v > 0 && v <= MAX_SIDE))
    throw new meitu.HttpError(400, `Ukuran hasil harus 1..${MAX_SIDE} px (cek width/height/scale)`);
  return { width: w, height: h };
}

function createTask(client, action, gear, url, opts) {
  if (action === "resize") return client.magnification(url, opts);
  if (action === "remove-text") return client.removeText(url, { ...opts, target: "text" });
  if (action === "remove-watermark") return client.removeText(url, { ...opts, target: "watermark" });
  if (action === "remove-logo") return client.logoRemoval(url, opts);
  if (action === "subject-mask") return client.subjectMask(url, opts);
  return client.enhance(zawa.ENHANCE_GEARS[gear], url, opts);
}

const route = {
  name: "zawa-hd",
  aliases: [],
  description:
    "Zawa / X-Design (Meitu): perjelas foto (gear hd|ultra|portrait|uhd), resize, hapus teks/watermark/logo/latar, mask subjek",
  example: "?url=https://example.com/photo.jpg&gear=uhd",
  required: [],
  optional: ["url", "image", "gear", "width", "height", "scale", "png", "action", "task_id", "wait"],
  options: {
    action: [...ACTIONS, "status"],
    gear: Object.keys(zawa.ENHANCE_GEARS),
  },
  methods: ["GET", "POST"],
  limit: { limit: 30, windowMs: 6e4 },
  async execute({ res, action = "enhance", url, image, gear = "hd", width, height, scale, png, task_id, wait }) {
    const started = Date.now();
    try {
      const client = new zawa.PosterClient();
      if (action === "status") {
        if (!task_id) throw new meitu.HttpError(400, "Parameter 'task_id' diperlukan");
        return meitu.reply(res, ROUTE, String(task_id), await check(client, String(task_id)));
      }
      if (!ACTIONS.includes(action)) throw new meitu.HttpError(400, `action harus ${ACTIONS.join(" | ")} | status`);
      if (action === "enhance" && !Object.hasOwn(zawa.ENHANCE_GEARS, gear))
        throw new meitu.HttpError(400, `gear harus ${Object.keys(zawa.ENHANCE_GEARS).join(" | ")}`);
      const media = await meitu.loadMedia(url || image);
      if (media.video)
        throw new meitu.HttpError(400, "Zawa HD hanya untuk foto; gunakan /api/tools/wink-hd untuk video");
      const size = action === "resize" ? targetSize(media, { width, height, scale }) : media;
      // Worker Meitu hanya mengambil sumber dari storage Meitu, jadi selalu upload dulu.
      const up = await upload.uploadBuffer(media.data, {
        type: upload.PHOTO_TYPE,
        filename: media.filename,
        mime: media.mime,
      });
      const opts = { width: size.width, height: size.height, png: png === true || /^(1|true)$/i.test(png || "") };
      if (action === "cutout") {
        // Sinkron: hasil langsung tersedia tanpa task_id.
        const out = await zawa.cutout(client, up.url, opts);
        return { ok: true, status: "done", result: out.url, profile: out.profiles };
      }
      const created = await createTask(client, action, gear, up.url, opts);
      const body = JSON.parse(created.body);
      const taskId = body.data?.msg_id;
      if (!taskId)
        throw new meitu.HttpError(
          502,
          `Gagal membuat task: ${body.error_code || created.status} ${body.msg || body.error || ""}`
        );
      const until = started + meitu.waitSeconds(wait, 45) * 1e3;
      return meitu.reply(res, ROUTE, taskId, await meitu.waitUntil(() => check(client, taskId), until));
    } catch (err) {
      return meitu.fail(res, err);
    }
  },
};

export { route as default };
