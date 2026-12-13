import * as cfg from "@/config/api";

/** Ambil ID video dari URL youtube / youtu.be / embed. */
const getId = (url) =>
  url.match(/(?:https?:\/\/)?(?:www\.|m\.)?youtu(?:be)?\.(?:com|be)(?:\/watch\/?\?v=|\/embed\/|\/)([^\s&\?\/\#]+)/)[1];

/** Info unduhan YouTube lewat layanan YTDL internal. */
const YTDL = async (url) => {
  try {
    const id = getId(url);
    if (!id) throw new Error("Invalid YouTube URL");
    const response = await fetch(`https://${cfg.DOMAIN_KOYEB}/ytdl?id=${id}`);
    if (!response.ok) throw new Error("YTDL API request failed");
    return await response.json();
  } catch (error) {
    throw new Error(`YTDL Fetch Error: ${error.message}`);
  }
};

export { getId, YTDL };
