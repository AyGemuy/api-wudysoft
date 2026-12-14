export default {
  name: "video-girl",
  aliases: [],
  description: "Video Girl (sumber: tucdn.wpon.cn)",
  category: "random",
  example: "/api/random/video/girl",
  required: [],
  methods: ["GET"],
  path: "/api/random/video/girl",
  async execute({ req, res }) {
    try {
      const { mp4 } = await fetch("https://tucdn.wpon.cn/api-girl/index.php?wpon=json").then(function (r) {
        return r.json();
      });
      if (!mp4) return res.status(500).end();
      const video = await fetch(`https:${mp4.startsWith("//") ? mp4 : `//${mp4}`}`).then(function (r) {
        return r.arrayBuffer();
      });
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", 'inline; filename="video.mp4"');
      res.send(Buffer.from(video));
    } catch (err) {
      res.status(500).json({
        error: "Internal Server Error",
        details: err.message,
      });
    }
  },
};
