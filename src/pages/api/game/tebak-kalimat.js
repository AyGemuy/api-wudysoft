import * as rl from "@/lib/rateLimit";
import * as lg from "@/server/log";
async function handler(req, res) {
  try {
    const src = await (
      await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/tebakkalimat.json")
    ).json();
    const json = src[Math.floor(Math.random() * src.length)];
    return res.status(200).json(json);
  } catch {
    res.status(500).json({
      error: "Failed to fetch data",
    });
  }
}

export default lg.wrap(rl.limit(handler));
