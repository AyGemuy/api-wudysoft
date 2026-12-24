import { PosterClient } from "@/lib/meitu/zawa/api";
import { ENHANCE_GEARS } from "@/lib/meitu/zawa/enhance";
import { uploadBuffer, PHOTO_TYPE } from "@/lib/meitu/upload";
import { HttpError, loadMedia, waitUntil, waitSeconds, reply, fail } from "@/lib/meitu/input";

const ROUTE = "/api/tools/zawa-hd";
// 29901/29902 = task tercatat tetapi belum diambil worker.
const PENDING = new Set([0, 29901, 29902]);
const MAX_SIDE = 8000;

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

/** Ukuran target resize: width/height eksplisit (salah satu cukup) atau scale. */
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
    throw new HttpError(400, `Ukuran hasil harus 1..${MAX_SIDE} px (cek width/height/scale)`);
  return { width: w, height: h };
}

export default {
  name: "zawa-hd",
  aliases: [],
  description: "Zawa / X-Design HD (Meitu): perjelas foto (gear hd|ultra|portrait|uhd) atau resize tanpa rusak",
  example: "?url=https://example.com/photo.jpg&gear=uhd",
  required: [],
  optional: ["url", "image", "gear", "width", "height", "scale", "png", "action", "task_id", "wait"],
  options: {
    action: ["enhance", "resize", "status"],
    gear: ["hd", "ultra", "portrait", "uhd"],
  },
  methods: ["GET", "POST"],
  limit: { limit: 30, windowMs: 60000 },
  async execute({ res, action = "enhance", url, image, gear = "hd", width, height, scale, png, task_id, wait }) {
    const started = Date.now();
    try {
      const client = new PosterClient();
      if (action === "status") {
        if (!task_id) throw new HttpError(400, "Parameter 'task_id' diperlukan");
        return reply(res, ROUTE, String(task_id), await check(client, String(task_id)));
      }
      if (action !== "enhance" && action !== "resize")
        throw new HttpError(400, "action harus enhance | resize | status");
      if (action === "enhance" && !Object.hasOwn(ENHANCE_GEARS, gear))
        throw new HttpError(400, `gear harus ${Object.keys(ENHANCE_GEARS).join(" | ")}`);

      const media = await loadMedia(url || image);
      if (media.video) throw new HttpError(400, "Zawa HD hanya untuk foto; gunakan /api/tools/wink-hd untuk video");
      const size = action === "resize" ? targetSize(media, { width, height, scale }) : media;
      const up = await uploadBuffer(media.data, { type: PHOTO_TYPE, filename: media.filename, mime: media.mime });
      const opts = { width: size.width, height: size.height, png: png === true || /^(1|true)$/i.test(png || "") };
      const created =
        action === "resize"
          ? await client.magnification(up.url, opts)
          : await client.enhance(ENHANCE_GEARS[gear], up.url, opts);
      const body = JSON.parse(created.body);
      const taskId = body.data?.msg_id;
      if (!taskId)
        throw new HttpError(502, `Gagal membuat task: ${body.error_code || created.status} ${body.msg || body.error || ""}`);
      const until = started + waitSeconds(wait, 45) * 1000;
      return reply(res, ROUTE, taskId, await waitUntil(() => check(client, taskId), until));
    } catch (err) {
      return fail(res, err);
    }
  },
};
