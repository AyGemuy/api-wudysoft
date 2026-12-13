import * as cfg from "@/config/api";
import * as site from "@/config/site";
import * as db from "@/db";

export default {
  name: "health",
  aliases: [],
  description: "Endpoint Health",
  category: "general",
  example: "/api/health",
  required: [],
  methods: ["GET"],
  path: "/api/health",
  async execute({ req, res }) {
    res.status(200).json({
      status: "online",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      configLoaded: {
        source: "hardcoded (src/config/api.js)",
        hasSessionSecret: Boolean(cfg.JWT_SECRET),
        hasTurso: Boolean(cfg.turso?.url),
        dbMode: db.mode() || "idle",
        hasGithubAuth: Boolean(cfg.GITHUB_ID && cfg.GITHUB_SECRET),
        hasGoogleAuth: Boolean(cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET),
        rateLimitMax: cfg.LIMIT_POINTS,
        appUrl: site.SITE_URL,
      },
    });
  },
};
