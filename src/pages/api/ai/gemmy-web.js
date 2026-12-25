/** gemmy-web: chat, buat & edit gambar lewat akun Gemmy/Jimmy AI milik pemanggil. POST saja (berisi kredensial). */
import * as gemmy from "@/lib/gemmy";
import * as meitu from "@/lib/meitu/input";

const ACTIONS = ["chat", "image", "edit", "credits", "models"];

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: "20mb" } } };

async function toDataUrl(input) {
  const media = await meitu.loadMedia(input);
  if (media.video) throw new meitu.HttpError(400, "Hanya gambar yang bisa diedit");
  return `data:${media.mime};base64,${media.data.toString("base64")}`;
}

function need(value, name) {
  if (typeof value !== "string" || !value.trim()) throw new meitu.HttpError(400, `Parameter '${name}' diperlukan`);
  return value;
}

const route = {
  name: "gemmy-web",
  aliases: [],
  description:
    "Gemmy AI: chat, buat gambar, edit gambar, cek kredit. Pakai akun sendiri (token, refresh_token, atau email + password)",
  example: "?action=models",
  required: [],
  optional: ["action", "prompt", "model", "ratio", "image", "images", "token", "refresh_token", "email", "password"],
  options: {
    action: ACTIONS,
    model: Object.keys(gemmy.MODELS),
    ratio: [...gemmy.IMAGE_ASPECT_RATIOS],
  },
  methods: ["POST"],
  limit: { limit: 20, windowMs: 6e4 },
  async execute({
    req,
    res,
    action = "chat",
    prompt,
    model,
    ratio,
    image,
    images,
    token,
    refresh_token,
    email,
    password,
  }) {
    try {
      if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        throw new meitu.HttpError(405, "Gunakan POST agar kredensial tidak masuk URL");
      }
      if (!ACTIONS.includes(action)) throw new meitu.HttpError(400, `action harus ${ACTIONS.join(" | ")}`);
      if (action === "models") return { ok: true, default: gemmy.DEFAULT_MODEL, models: gemmy.MODELS };
      if (!token && !refresh_token && !(email && password))
        throw new meitu.HttpError(401, "Sertakan token, refresh_token, atau email + password akun Gemmy Anda");
      const client = new gemmy.Gemmy({
        idToken: token,
        refreshToken: refresh_token,
        email,
        password,
        timeoutMs: 55e3,
      });
      if (action === "credits") return { ok: true, credits: await client.getCredits() };
      need(prompt, "prompt");
      if (action === "chat") {
        if (model && !Object.hasOwn(gemmy.MODELS, model))
          throw new meitu.HttpError(400, `model tidak dikenal: ${model}`);
        const out = await client.generateText(prompt, { model: model || undefined });
        return { ok: true, text: out.text, model: out.model, chatId: out.chatId };
      }
      if (action === "image") {
        if (ratio && !gemmy.IMAGE_ASPECT_RATIOS.includes(ratio))
          throw new meitu.HttpError(400, `ratio harus ${gemmy.IMAGE_ASPECT_RATIOS.join(" | ")}`);
        const out = await client.generateImage(prompt, { aspectRatio: ratio || undefined });
        return { ok: true, image: out.image.dataUrl };
      }
      const inputs = [].concat(images || image || []).filter(Boolean);
      if (!inputs.length || inputs.length > 4)
        throw new meitu.HttpError(400, "Kirim 1..4 gambar di 'image' atau 'images'");
      const out = await client.editImage(prompt, await Promise.all(inputs.map(toDataUrl)));
      return { ok: true, image: out.image.dataUrl };
    } catch (err) {
      if (err instanceof gemmy.GemmyError) {
        const status = err.status >= 400 ? err.status : 502;
        res.status(status).json({ ok: false, error: err.message, code: err.code });
        return res;
      }
      return meitu.fail(res, err);
    }
  },
};

export { route as default };
