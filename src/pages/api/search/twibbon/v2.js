import axios from "axios";
const BASE_URL = "https://twibify.com";
const STORAGE_URL = "https://twibify.com/storage";
const HEADERS = {
  accept: "application/json",
  "accept-language": "id-ID",
  "cache-control": "no-cache",
  pragma: "no-cache",
  referer: "https://twibify.com/explore",
  "user-agent":
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
  "x-requested-with": "XMLHttpRequest",
};
class Twibify {
  constructor() {
    this.client = axios.create({
      baseURL: BASE_URL,
      headers: HEADERS,
    });
  }
  parseImageUrl(path) {
    if (!path) return null;
    return path.startsWith("http") ? path : `${STORAGE_URL}/${path}`;
  }
  async search({ query, page = 1, perPage = 12, sort = "newest" }) {
    console.log(`[Twibify] Searching: "${query}" (Page: ${page})`);
    try {
      const response = await this.client.get("/explore/search", {
        params: {
          search: query,
          sort: sort,
          page: page,
          per_page: perPage,
        },
      });
      const data = response.data;
      if (!data.success) {
        throw new Error("API Twibify mengembalikan status gagal.");
      }
      const campaigns = data.campaigns.map(
        function (c) {
          return {
            id: c.id,
            title: c.judul,
            url: c.link,
            image: this.parseImageUrl(c.image),
            thumbnail: this.parseImageUrl(c.image_thumbnail),
            hashtags: c.hashtags,
            createdAt: c.created_at,
            stats: {
              clicks: c.clicks_count,
              downloads: c.downloads_count,
            },
            creator: {
              name: c.user?.name,
              avatar: c.user?.profile_photo_url ? this.parseImageUrl(c.user.profile_photo_url) : null,
            },
          };
        }.bind(this)
      );
      return {
        total: data.total_count,
        currentPage: data.current_page,
        hasMore: data.has_more,
        results: campaigns,
      };
    } catch (error) {
      console.error("[Twibify] Error:", error.message);
      return null;
    }
  }
}
export default {
  name: "twibbon-v2",
  aliases: [],
  description: "Twibbon V2 (sumber: twibify.com)",
  category: "search",
  example: "/api/search/twibbon/v2?query=halo",
  required: ["query"],
  methods: ["GET", "POST"],
  path: "/api/search/twibbon/v2",
  async execute({ req, res, ...params }) {
    if (!params.query) {
      return res.status(400).json({
        error: "Parameter 'query' diperlukan",
      });
    }
    const api = new Twibify();
    try {
      const data = await api.search(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses URL";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
