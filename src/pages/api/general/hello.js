import * as rl from "@/lib/rateLimit";
import * as lg from "@/server/log";

function handler(req, res) {
  return res.status(200).json({
    message: "Hello, world!",
  });
}

export default lg.wrap(rl.limit(handler));
