import axios from "axios";
class YouTubeDownloader {
  constructor() {
    this.baseURL = "https://p.oceansaver.in";
  }
  async downloadVideo(link, format = "360") {
    try {
      const { data } = await axios.get(
        `${this.baseURL}/ajax/download.php?copyright=0&format=${format}&url=${encodeURIComponent(link)}&api=dfcb6d76f2f6a9894gjkege8a4ab232222`
      );
      console.log("Download data:", data);
      if (data.success) {
        let progress = 0;
        while (progress < 1e3) {
          const { data: progressData } = await axios.get(`${this.baseURL}/ajax/progress.php?id=${data.id}`);
          console.log("Progress:", progressData);
          if (progressData.progress === 1e3) return progressData;
          progress = progressData.progress || progress;
          await this.delay(1e3);
        }
      }
    } catch (error) {
      console.error("Error:", error.message);
    }
  }
  delay(ms) {
    return new Promise(function (resolve) {
      return setTimeout(resolve, ms);
    });
  }
}
export default {
  name: "youtube-v28",
  aliases: [],
  description: "Youtube V28 (sumber: p.oceansaver.in)",
  category: "download",
  example: "/api/download/youtube/v28?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  optional: ["format"],
  methods: ["GET", "POST"],
  path: "/api/download/youtube/v28",
  async execute({ url, format = "360", req, res }) {
    if (!url)
      return res.status(400).json({
        error: "Invalid YouTube URL",
      });
    try {
      const downloader = new YouTubeDownloader();
      const result = await downloader.downloadVideo(url, format);
      return res.status(200).json({
        result: result,
      });
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
