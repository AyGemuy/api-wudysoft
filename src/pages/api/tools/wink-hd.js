/** wink-hd: foto & video HD. Klien Meitu ada di src/lib/meitu. */
import * as wink from "@/lib/meitu/wink";
import * as features from "@/lib/meitu/features";
import * as delivery from "@/lib/meitu/delivery";
import * as mediaInfo from "@/lib/meitu/media";
import * as meitu from "@/lib/meitu/input";

const ROUTE = "/api/tools/wink-hd";
const PENDING = new Set([0, 29901]);
// color-unify butuh gambar acuan kedua, yang belum didukung route ini.
const FEATURES = features.featureList().filter((f) => f.key !== "color-unify");

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: "20mb" } } };

async function check(client, taskId) {
  const json = JSON.parse((await client.query(taskId)).body);
  const r = json.response || {};
  if (r.error_code === 0 && r.media_info_list?.length) {
    const info = r.media_info_list[0];
    return { status: "done", result: info.media_data, profile: info.media_profiles || {} };
  }
  if (r.error_code && !PENDING.has(r.error_code))
    return { status: "failed", error: `${r.error_code} ${r.error_msg || ""}`.trim() };
  if (json.meta?.code) return { status: "failed", error: json.meta.error || `code ${json.meta.code}` };
  return { status: "processing" };
}

/** Disusun sebelum upload supaya parameter yang salah ditolak lebih awal. */
function buildFields(media, { feature, gear, level }) {
  if (!feature) {
    const lv = level === undefined || level === "" ? 1 : Number(level);
    if (!Number.isInteger(lv) || lv < 1 || lv > 4) throw new meitu.HttpError(400, "level harus 1..4");
    return delivery.buildDelivery("ai_repair", "", { video: media.video, operations: [["quality", lv]] });
  }
  let f;
  try {
    f = features.resolveFeature(feature, { gear: gear || undefined });
  } catch (e) {
    throw new meitu.HttpError(400, e.message);
  }
  if (!FEATURES.some((x) => x.key === f.key)) throw new meitu.HttpError(400, `feature tidak tersedia: ${feature}`);
  if (f.video !== media.video)
    throw new meitu.HttpError(400, `feature '${f.key}' hanya untuk ${f.video ? "video" : "foto"}`);
  const info = media.video
    ? mediaInfo.mediaFields(media.data, "video")
    : { width: String(media.width), height: String(media.height), size: String(media.data.length) };
  const opts = features.applyFeature({ feature: f.key, gear: gear || undefined });
  return delivery.buildDelivery("plain", "", { type: opts.type, params: { ...info, ...opts.params } });
}

const route = {
  name: "wink-hd",
  aliases: [],
  description:
    "Wink HD (Meitu): perjelas/perbaiki foto & video. level 1-4 (4 = AI UHD) atau pilih feature; status via action=status",
  example: "?url=https://example.com/photo.jpg",
  required: [],
  optional: ["url", "image", "level", "feature", "gear", "action", "task_id", "wait"],
  options: {
    action: ["hd", "status", "features"],
    feature: FEATURES.map((f) => f.key),
    gear: ["1080p", "2k", "4k", "8k"],
  },
  methods: ["GET", "POST"],
  limit: { limit: 30, windowMs: 6e4 },
  async execute({ res, action = "hd", url, image, level, feature, gear, task_id, wait }) {
    const started = Date.now();
    try {
      if (action === "features")
        return {
          ok: true,
          features: FEATURES.map(({ key, media, title, gears, note }) => ({
            key,
            media,
            title,
            gears: Object.keys(gears || {}),
            note,
          })),
        };
      const client = new wink.VesdkClient({ gid: wink.randomGid() });
      if (action === "status") {
        if (!task_id) throw new meitu.HttpError(400, "Parameter 'task_id' diperlukan");
        return meitu.reply(res, ROUTE, String(task_id), await check(client, String(task_id)));
      }
      if (action !== "hd") throw new meitu.HttpError(400, "action harus hd | status | features");
      const media = await meitu.loadMedia(url || image);
      const fields = buildFields(media, { feature, gear, level });
      const up = await wink.uploadSource(media.data, { filename: media.filename, mime: media.mime });
      fields.source_url = up.url;
      const sent = await wink.deliverWithRetry(client, fields, { retries: 6 });
      const taskId = sent.response.msg_id;
      const until = started + meitu.waitSeconds(wait, media.video ? 0 : 45) * 1e3;
      return meitu.reply(res, ROUTE, taskId, await meitu.waitUntil(() => check(client, taskId), until));
    } catch (err) {
      return meitu.fail(res, err);
    }
  },
};

export { route as default };
