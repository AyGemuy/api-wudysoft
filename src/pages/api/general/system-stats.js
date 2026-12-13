import * as oa from "@/lib/openapi";

export default {
  name: "system-stats",
  aliases: [],
  description: "Endpoint System Stats",
  category: "general",
  example: "/api/general/system-stats",
  required: [],
  methods: ["GET"],
  path: "/api/general/system-stats",
  async execute({ req, res }) {
    try {
      const totalRoutes = Object.keys(oa.getSpec().paths || {}).length;
      const mem = process.memoryUsage();
      const stats = {
        Memory: {
          total: formatBytes(mem.heapTotal),
          used: formatBytes(mem.heapUsed),
          free: formatBytes(Math.max(0, mem.heapTotal - mem.heapUsed)),
          rss: formatBytes(mem.rss),
        },
        Uptime: formatUptime(process.uptime()),
        Platform: process.platform,
        Architecture: process.arch,
        NodeVersion: process.version,
      };
      return res.status(200).json({
        Statistik: stats,
        TotalRoute: totalRoutes,
      });
    } catch (error) {
      console.error("Error loading system stats:", error);
      return res.status(500).json({
        Pesan: "Terjadi kesalahan saat memuat data sistem atau rute.",
        error: error?.message,
      });
    }
  },
};

function formatBytes(bytes) {
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  if (!bytes || bytes <= 0) return "0 Byte";
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return (bytes / Math.pow(1024, i)).toFixed(2) + " " + sizes[i];
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / (24 * 3600));
  const hours = Math.floor((seconds % (24 * 3600)) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}
