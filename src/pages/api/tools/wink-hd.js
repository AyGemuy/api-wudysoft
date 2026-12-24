import { VesdkClient, randomGid } from "@/lib/meitu/wink/api";
import { buildDelivery } from "@/lib/meitu/wink/delivery";
import { FEATURES, applyFeature, resolveFeature } from "@/lib/meitu/wink/features";
import { deliverWithRetry } from "@/lib/meitu/wink/hd";
import { mediaFields } from "@/lib/meitu/wink/media";
import { uploadBuffer, VIDEO_TYPE, PHOTO_TYPE } from "@/lib/meitu/upload";
import { HttpError, loadMedia, waitUntil, waitSeconds, reply, fail } from "@/lib/meitu/input";

const ROUTE = "/api/tools/wink-hd";
// Hanya fitur peningkatan kualitas yang dibuka.
const ALLOWED = [
  "quality-hd",
  "super-res",
  "portrait-enhance",
  "face-hd",
  "old-photo-restore",
  "concert-restore",
  "cinematic-photo",
  "denoise",
  "night-enhance",
  "color-enhance",
  "color-unify",
  "de-gray",
  "super-res-video",
  "night-enhance-video",
  "color-enhance-video",
  "frame-interpolation",
];
// 0 = sukses, 29901 = task belum terlihat di antrean.
const PENDING = new Set([0, 29901]);

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: "20mb" } } };

async function check(client, taskId) {
  const q = await client.query(taskId);
  const json = JSON.parse(q.body);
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

function buildFields(media, sourceUrl, { feature, gear, level }) {
  if (!feature) {
    const max = media.video ? 4 : 3;
    const lv = level === undefined || level === "" ? 1 : Number(level);
    if (!Number.isInteger(lv) || lv < 1 || lv > max) throw new HttpError(400, `level harus 1..${max}`);
    return buildDelivery("ai_repair", sourceUrl, { video: media.video, operations: [["quality", lv]] });
  }
  let f;
  try {
    f = resolveFeature(feature, { gear: gear || undefined });
  } catch (e) {
    throw new HttpError(400, e.message);
  }
  if (!ALLOWED.includes(f.key)) throw new HttpError(400, `feature tidak tersedia: ${feature}`);
  if (f.video !== media.video)
    throw new HttpError(400, `feature '${f.key}' hanya untuk ${f.video ? "video" : "foto"}`);
  // Antrean render menahan task bila ukuran/durasi media tidak dikirim.
  const info = media.video
    ? mediaFields(media.data, "video")
    : { width: String(media.width), height: String(media.height), size: String(media.data.length) };
  const opts = applyFeature({ feature: f.key, gear: gear || undefined });
  return buildDelivery("plain", sourceUrl, { type: opts.type, params: { ...info, ...opts.params } });
}

export default {
  name: "wink-hd",
  aliases: [],
  description: "Wink HD (Meitu): perjelas foto & video. level 1-4 atau pilih feature; status via action=status",
  example: "?url=https://example.com/photo.jpg",
  required: [],
  optional: ["url", "image", "level", "feature", "gear", "action", "task_id", "wait"],
  options: {
    action: ["hd", "status", "features"],
    gear: ["1080p", "2k", "4k", "8k"],
  },
  methods: ["GET", "POST"],
  limit: { limit: 30, windowMs: 60000 },
  async execute({ res, action = "hd", url, image, level, feature, gear, task_id, wait }) {
    const started = Date.now();
    try {
      if (action === "features")
        return {
          ok: true,
          features: ALLOWED.map((key) => ({
            key,
            media: FEATURES[key].media,
            title: FEATURES[key].title,
            gears: Object.keys(FEATURES[key].gears || {}),
          })),
        };

      const client = new VesdkClient({ gid: randomGid() });
      if (action === "status") {
        if (!task_id) throw new HttpError(400, "Parameter 'task_id' diperlukan");
        return reply(res, ROUTE, String(task_id), await check(client, String(task_id)));
      }
      if (action !== "hd") throw new HttpError(400, "action harus hd | status | features");

      const media = await loadMedia(url || image);
      // Susun & validasi parameter sebelum upload, supaya input salah tidak membuang waktu.
      const fields = buildFields(media, "", { feature, gear, level });
      const up = await uploadBuffer(media.data, {
        type: media.video ? VIDEO_TYPE : PHOTO_TYPE,
        filename: media.filename,
        mime: media.mime,
      });
      fields.source_url = up.url;
      const sent = await deliverWithRetry(client, fields, { retries: 6 });
      const taskId = sent.response.msg_id;
      const until = started + waitSeconds(wait, media.video ? 0 : 45) * 1000;
      return reply(res, ROUTE, taskId, await waitUntil(() => check(client, taskId), until));
    } catch (err) {
      return fail(res, err);
    }
  },
};
