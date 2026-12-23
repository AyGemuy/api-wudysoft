import axios from "axios";

const BASE = "https://api.pintarnya.com";
const UA = "okhttp/4.12.0";

const FILTER_FIELDS = [
  "sort",
  "age_options",
  "gender_options",
  "type_of_experience",
  "education_level",
  "type_of_employment",
  "min_salary",
  "max_salary",
  "employer_id",
  "job_category",
  "filter_big_brand_highlighted_jobs",
  "is_professional_service",
  "filter_active_recruiter",
  "filter_no_experience",
  "type_of_shift",
  "type_of_work",
  "filter_walk_in_interview",
  "province_id",
  "city_id",
];

class Pintarnya {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 20_000,
      headers: {
        "user-agent": this.ua,
        accept: "application/json",
      },
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this._snake(item));
    }
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key
          .replace(/([a-z])([A-Z])/g, "$1_$2")
          .replace(/@/g, "at_")
          .toLowerCase();
        result[snakeKey] = this._snake(obj[key]);
      }
      return result;
    }
    return obj;
  }

  async _req(path, params = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        value.forEach((item) => query.append(key, String(item)));
      } else {
        query.set(key, String(value));
      }
    }
    const suffix = query.toString() ? `?${query}` : "";
    const res = await this.client.get(`${path}${suffix}`);
    const body = res.data && typeof res.data === "object" ? res.data : null;

    if (res.status >= 400 || !body || body.error) {
      const msg = `${path} answered ${res.status} ${body?.error?.code || ""} ${body?.error?.message || ""}`.trim();
      throw new Error(msg);
    }
    return body.data;
  }

  _named(value) {
    return value ? { id: value.id, name: value.name } : null;
  }

  _employerOf(employer) {
    return employer
      ? {
          id: employer.id,
          name: employer.name,
          about: employer.about || "",
          logoUrl: employer.logo_url || "",
          isBigBrand: Boolean(employer.is_bigbrand),
          slug: employer.slug || "",
        }
      : null;
  }

  _jobOf(job) {
    return {
      id: job.id,
      slug: job.slug,
      title: job.title,
      category: this._named(job.job_category),
      employments: (job.type_of_employments || []).map((e) => this._named(e)),
      shift: this._named(job.type_of_shift),
      workType: this._named(job.type_of_work),
      source: this._named(job.type_of_source),
      minSalary: job.min_salary,
      maxSalary: job.max_salary,
      minEducation: this._named(job.min_education_level),
      gender: job.gender,
      minAge: job.min_age,
      maxAge: job.max_age,
      yearsOfExperience: job.years_of_experience,
      isVerified: Boolean(job.is_verified),
      totalVacancies: job.total_vacancies,
      publishedAt: job.published_at,
      expiredAt: job.expired_at,
      employer: this._employerOf(job.employer),
      province: this._named(job.province),
      city: this._named(job.city),
      skills: (job.skills || []).map((s) => s.name),
      documents: (job.documents || []).map((d) => this._named(d)),
      isUrgentlyNeeded: Boolean(job.is_urgently_needed),
      interviewType: job.interview_type,
      applyQuota: job.apply_quota,
    };
  }

  _pageOf(data) {
    return {
      items: (data.list || []).map((j) => this._jobOf(j)),
      page: data.pagination?.page,
      pageSize: data.pagination?.page_size,
      totalPage: data.pagination?.total_page,
      totalData: data.pagination?.total_data,
    };
  }

  async searchJobs(options = {}) {
    console.log("[Pintarnya] Menjalankan 'search'...");
    try {
      const params = {
        page: Number(options.page) || 1,
        page_size: Number(options.page_size || options.pageSize || options.limit) || 10,
      };
      const kw = String(options.query || options.q || options.search || options.keyword || "").trim();
      if (kw) params.search = kw;

      for (const field of FILTER_FIELDS) {
        if (options[field] !== undefined && options[field] !== "") {
          params[field] = options[field];
        }
      }

      const data = await this._req("/api/pk/job", params);
      return { status: true, result: this._snake(this._pageOf(data)) };
    } catch (e) {
      console.error("[Pintarnya][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async similarJobs({ id = "", job_id = "", jobId = "" } = {}) {
    console.log("[Pintarnya] Menjalankan 'similar'...");
    try {
      const targetId = String(job_id || jobId || id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' (atau 'job_id') wajib diisi.");
      const data = await this._req(`/api/pk/similar-job/${encodeURIComponent(targetId)}`);
      return {
        status: true,
        result: this._snake((data.list || []).map((j) => this._jobOf(j))),
      };
    } catch (e) {
      console.error("[Pintarnya][ERR] similar:", e.message);
      return { status: false, result: e.message };
    }
  }

  async employerJobs({ employer_id = "", employerId = "", id = "", ...rest } = {}) {
    console.log("[Pintarnya] Menjalankan 'employer_jobs'...");
    const empId = String(employer_id || employerId || id || "").trim();
    if (!empId) return { status: false, result: "Parameter 'employer_id' (atau 'id') wajib diisi." };
    return this.searchJobs({ ...rest, employer_id: empId });
  }

  async filters() {
    console.log("[Pintarnya] Menjalankan 'filters'...");
    try {
      const data = await this._req("/api/pk/job-filters");
      const list = (data.list || []).map((f) => ({
        slug: f.slug,
        name: f.name,
        type: f.filter_type,
        displayType: f.filter_display_type,
        options: (f.options || []).map((opt) => ({
          name: opt.name.trim(),
          field: opt.field?.name,
          value: opt.field?.value,
        })),
      }));
      return { status: true, result: this._snake(list) };
    } catch (e) {
      console.error("[Pintarnya][ERR] filters:", e.message);
      return { status: false, result: e.message };
    }
  }

  async categories() {
    console.log("[Pintarnya] Menjalankan 'categories'...");
    try {
      const data = await this._req("/api/pk/job-category");
      const list = (data.list || []).map((c) => ({
        id: c.id,
        name: c.name,
        imageUrl: c.url || "",
      }));
      return { status: true, result: this._snake(list) };
    } catch (e) {
      console.error("[Pintarnya][ERR] categories:", e.message);
      return { status: false, result: e.message };
    }
  }

  async locations({ page = 1, page_size = 100, pageSize, limit, q = "", query = "" } = {}) {
    console.log("[Pintarnya] Menjalankan 'locations'...");
    try {
      const data = await this._req("/api/location", {
        page: Number(page) || 1,
        page_size: Number(page_size || pageSize || limit) || 100,
      });
      let items = (data.list || []).map((place) => ({
        id: place.id,
        provinceId: place.province_id,
        type: place.type,
        name: place.name,
        latitude: place.latitude,
        longitude: place.longitude,
      }));

      const kw = String(q || query || "").trim().toLowerCase();
      if (kw) {
        items = items.filter((p) => String(p.name || "").toLowerCase().includes(kw));
      }

      return {
        status: true,
        result: this._snake({
          items,
          page: data.pagination?.page,
          pageSize: data.pagination?.page_size,
          totalPage: data.pagination?.total_page,
          totalData: data.pagination?.total_data,
        }),
      };
    } catch (e) {
      console.error("[Pintarnya][ERR] locations:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchSuggestions() {
    console.log("[Pintarnya] Menjalankan 'suggestions'...");
    try {
      const data = await this._req("/api/pk/search-suggestions");
      return {
        status: true,
        result: this._snake({
          keywords: data.keywords || [],
          verifiedPartners: (data.verified_partners || []).map((p) => ({
            id: p.id,
            name: p.name,
            logoUrl: p.logo_url || "",
            companyId: p.company_id ?? null,
          })),
          jobCategories: data.job_categories || [],
        }),
      };
    } catch (e) {
      console.error("[Pintarnya][ERR] suggestions:", e.message);
      return { status: false, result: e.message };
    }
  }

  async merchandising() {
    console.log("[Pintarnya] Menjalankan 'merchandising'...");
    try {
      const data = await this._req("/api/pk/merchandising");
      const list = (data.list || []).map((s) => ({
        id: s.id,
        name: s.name,
        type: s.type,
        slug: s.slug || "",
      }));
      return { status: true, result: this._snake(list) };
    } catch (e) {
      console.error("[Pintarnya][ERR] merchandising:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "pintarnya",
  aliases: ["loker_pintarnya", "pintarnya_jobs"],
  description: "Pintarnya Job Listings, Categories, Filters & Locations API (sumber: api.pintarnya.com)",
  example: "?action=search&q=kurir&city_id=152",
  required: ["action"],
  options: {
    action: [
      "search",
      "similar",
      "employer_jobs",
      "filters",
      "categories",
      "locations",
      "suggestions",
      "merchandising",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "search",
      "similar",
      "employer_jobs",
      "filters",
      "categories",
      "locations",
      "suggestions",
      "merchandising",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Pintarnya();
    try {
      let response;
      switch (action) {
        case "search":
        case "jobs":
          response = await api.searchJobs(params);
          break;
        case "similar":
        case "similar_jobs":
          response = await api.similarJobs(params);
          break;
        case "employer_jobs":
          response = await api.employerJobs(params);
          break;
        case "filters":
          response = await api.filters();
          break;
        case "categories":
          response = await api.categories();
          break;
        case "locations":
          response = await api.locations(params);
          break;
        case "suggestions":
        case "search_suggestions":
          response = await api.searchSuggestions();
          break;
        case "merchandising":
          response = await api.merchandising();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Gagal pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal.",
        error: error.message || "Unknown Error",
      });
    }
  },
};