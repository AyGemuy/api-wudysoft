import { Server } from "socket.io";
import axios from "axios";
let io;
async function fetchAllApiData(host) {
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;
  const apiEndpoints = [
    "/api/general/system-stats",
    "/api/user/info",
    "/api/user/stats",
    "/api/user/user",
    "/api/visitor/info",
    "/api/visitor/stats",
    "/api/visitor/all",
    "/api/routes",
  ];
  const results = {};
  for (const path of apiEndpoints) {
    const url = `${baseUrl}${path}`;
    try {
      const endpointName = path.split("/").pop();
      const response = await axios.get(url);
      results[endpointName] = response.data;
    } catch (error) {
      console.error(`Gagal mengambil data dari ${url}:`, error.message);
      results[path] = {
        error: "Failed to fetch data",
      };
    }
  }
  return results;
}
export default {
  name: "api-stats",
  aliases: [],
  description: "Endpoint Api Stats",
  category: "general",
  example: "/api/general/api-stats",
  required: [],
  methods: ["GET"],
  path: "/api/general/api-stats",
  async execute({ req, res }) {
    const srv = res.socket?.server;
    if (!srv || typeof srv.on !== "function") {
      return res
        .status(200)
        .json({ ok: false, transport: "http", reason: "WebSocket tidak didukung di lingkungan serverless" });
    }
    if (!srv.io) {
      io = new Server(srv, {
        path: "/api/general/api-stats",
        addTrailingSlash: false,
      });
      srv.io = io;
      io.on("connection", async function (socket) {
        const host = req.headers.host;
        if (!host) {
          return socket.emit("apiDataComplete", {
            status: "error",
            message: "Host tidak terdefinisi.",
          });
        }
        console.log("Klien terhubung. Mengambil semua data API...");
        try {
          const combinedData = await fetchAllApiData(host);
          socket.emit("apiDataComplete", {
            status: "success",
            data: combinedData,
          });
          console.log("Data berhasil dikirim ke klien.");
        } catch (error) {
          console.error("Terjadi kesalahan saat mengambil data:", error);
          socket.emit("apiDataComplete", {
            status: "error",
            message: "Gagal mengambil data dari API.",
          });
        }
        socket.on("disconnect", function () {
          console.log("Klien terputus.");
        });
      });
    }
    res.end();
  },
};
