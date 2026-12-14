import axios from "axios";
import crypto from "crypto";

function blake3(input, key) {
  const BLOCK = 64;
  const CHUNK = 1024;
  const IV = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
  function rotr(x, n) {
    return ((x >>> n) | (x << (32 - n))) >>> 0;
  }

  function g(s, a, b, c, d, mx, my) {
    s[a] = (s[a] + s[b] + mx) >>> 0;
    s[d] = rotr(s[d] ^ s[a], 16);
    s[c] = (s[c] + s[d]) >>> 0;
    s[b] = rotr(s[b] ^ s[c], 12);
    s[a] = (s[a] + s[b] + my) >>> 0;
    s[d] = rotr(s[d] ^ s[a], 8);
    s[c] = (s[c] + s[d]) >>> 0;
    s[b] = rotr(s[b] ^ s[c], 7);
  }

  function roundFn(s, m) {
    g(s, 0, 4, 8, 12, m[0], m[1]);
    g(s, 1, 5, 9, 13, m[2], m[3]);
    g(s, 2, 6, 10, 14, m[4], m[5]);
    g(s, 3, 7, 11, 15, m[6], m[7]);
    g(s, 0, 5, 10, 15, m[8], m[9]);
    g(s, 1, 6, 11, 12, m[10], m[11]);
    g(s, 2, 7, 8, 13, m[12], m[13]);
    g(s, 3, 4, 9, 14, m[14], m[15]);
  }

  function compress(cv, blockWords, counter, blockLen, flags) {
    const s = [
      cv[0],
      cv[1],
      cv[2],
      cv[3],
      cv[4],
      cv[5],
      cv[6],
      cv[7],
      IV[0],
      IV[1],
      IV[2],
      IV[3],
      counter >>> 0,
      Math.floor(counter / 0x100000000) >>> 0,
      blockLen,
      flags,
    ];
    const m = blockWords;
    for (let r = 0; r < 7; r++) {
      roundFn(s, m);
      const prev = m.slice();
      for (let i = 0; i < 16; i++) m[i] = prev[PERM[i]];
    }
    const out = new Array(16);
    for (let i = 0; i < 8; i++) out[i] = (s[i] ^ s[i + 8]) >>> 0;
    for (let i = 0; i < 8; i++) out[i + 8] = (s[i + 8] ^ cv[i]) >>> 0;
    return out;
  }

  function wordsFromLE(bytes, nWords) {
    const w = new Array(nWords).fill(0);
    for (let i = 0; i < bytes.length && i < nWords * 4; i++) {
      w[i >> 2] |= bytes[i] << ((i & 3) * 8);
    }
    return w;
  }

  const CHUNK_START = 1;
  const CHUNK_END = 2;
  const PARENT = 4;
  const ROOT = 8;
  const KEYED_HASH = 16;

  input = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  const outLen = 32;

  let baseCv;
  let baseFlags = 0;
  if (key) {
    if (key.length !== 32) throw new Error("key must be 32 bytes");
    baseCv = wordsFromLE(key, 8);
    baseFlags = KEYED_HASH;
  } else {
    baseCv = IV.slice();
  }

  function compressCv(cv, words, counter, blockLen, flags) {
    return compress(cv, words, counter, blockLen, flags).slice(0, 8);
  }

  function cvBytes(cv) {
    const b = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
      b[i * 4] = cv[i] & 0xff;
      b[i * 4 + 1] = (cv[i] >>> 8) & 0xff;
      b[i * 4 + 2] = (cv[i] >>> 16) & 0xff;
      b[i * 4 + 3] = (cv[i] >>> 24) & 0xff;
    }
    return b;
  }

  function hashChunk(chunk, counter) {
    let cv = baseCv.slice();
    const blocks = [];
    if (chunk.length === 0) blocks.push(new Uint8Array(0));
    for (let off = 0; off < chunk.length; off += BLOCK) {
      blocks.push(chunk.subarray(off, Math.min(off + BLOCK, chunk.length)));
    }
    const nBlocks = blocks.length;
    for (let i = 0; i < nBlocks; i++) {
      const last = i === nBlocks - 1;
      let fl = baseFlags;
      if (i === 0) fl |= CHUNK_START;
      if (last) fl |= CHUNK_END;
      const words = wordsFromLE(blocks[i], 16);
      if (last) {
        return { cvBefore: cv, words, counter, blockLen: blocks[i].length, flags: fl | ROOT };
      }
      cv = compressCv(cv, words, counter, blocks[i].length, fl);
    }
    return { cv };
  }

  function parentOutput(leftCv, rightCv) {
    const b = new Uint8Array(64);
    b.set(cvBytes(leftCv), 0);
    b.set(cvBytes(rightCv), 32);
    return {
      cvBefore: baseCv.slice(),
      words: wordsFromLE(b, 16),
      counter: 0,
      blockLen: BLOCK,
      flags: baseFlags | PARENT | ROOT,
    };
  }

  const chunks = [];
  for (let off = 0; off < input.length; off += CHUNK) {
    chunks.push(input.subarray(off, Math.min(off + CHUNK, input.length)));
  }

  let out;
  if (chunks.length === 0) {
    out = hashChunk(new Uint8Array(0), 0);
  } else if (chunks.length === 1) {
    out = hashChunk(chunks[0], 0);
  } else {
    const leafCv = chunks.map(function (c, i) {
      return hashChunk(c, i).cv;
    });
    let lvl = leafCv;
    let lastPair = null;
    while (lvl.length > 1) {
      const next = [];
      for (let i = 0; i < lvl.length; i += 2) {
        if (i + 1 < lvl.length) {
          lastPair = [lvl[i], lvl[i + 1]];
          const b = new Uint8Array(64);
          b.set(cvBytes(lvl[i]), 0);
          b.set(cvBytes(lvl[i + 1]), 32);
          next.push(compressCv(baseCv, wordsFromLE(b, 16), 0, BLOCK, baseFlags | PARENT));
        } else next.push(lvl[i]);
      }
      lvl = next;
    }
    out = parentOutput(lastPair[0], lastPair[1]);
  }

  const result = [];
  for (let i = 0; i * 32 < outLen; i++) {
    const r = compress(out.cvBefore, out.words.slice(), out.counter + i, out.blockLen, out.flags);
    for (let w = 0; w < 8; w++) {
      result.push(r[w] & 0xff, (r[w] >>> 8) & 0xff, (r[w] >>> 16) & 0xff, (r[w] >>> 24) & 0xff);
    }
  }
  return new Uint8Array(result.slice(0, outLen));
}

class SimsimiClient {
  constructor() {
    this.base = "https://kube-appserver.simsimi.com:30443";
    this.av = "9.2.6";
  }

  b64e(obj) {
    try {
      return Buffer.from(JSON.stringify(obj || {})).toString("base64");
    } catch {
      return "";
    }
  }

  b64d(str) {
    try {
      return str ? JSON.parse(Buffer.from(str, "base64").toString("utf-8")) : {};
    } catch {
      return {};
    }
  }

  genUuid() {
    return crypto.randomBytes(8).toString("hex") + Date.now();
  }

  ctx(state, params = {}) {
    const d = this.b64d(state);
    return {
      uuid: params.uuid || d?.uuid || null,
      uid: params.uid ? Number(params.uid) : d?.uid ? Number(d.uid) : null,
      fid: params.fid ?? d?.fid ?? null,
      logUID: d?.logUID || (d?.uid ? String(d.uid) : null),
    };
  }

  genSignature(uid, uuid) {
    const enc = new TextEncoder();
    const key = new Uint8Array(32);
    key.set(enc.encode(String(uuid || "").slice(0, 10) + "0".repeat(22)).slice(0, 32));
    const msg = enc.encode(String(Number(uid)));
    return Buffer.from(blake3(msg, key)).toString("hex");
  }

  headers(uid, uuid) {
    return {
      Accept: "application/json, text/plain, */*",
      "Accept-Encoding": "gzip",
      os: "a",
      av: this.av,
      "x-signature": this.genSignature(uid, uuid),
      "Content-Type": "application/json",
      "User-Agent": "okhttp/4.10.0",
    };
  }

  baseBody(c, opts = {}) {
    return {
      av: this.av,
      os: "a",
      lc: opts.lc || "id",
      cc: opts.cc || "ID",
      tz: opts.tz || "Asia/Jakarta",
      cv: "",
      uid: c.uid,
      fid: opts.fid !== undefined ? opts.fid : c.fid,
      logUID: c.logUID,
      reg_now_days: 0,
    };
  }

  async api(c, p, body) {
    const uid = body?.uid ?? c?.uid ?? 0;
    const r = await axios.post(`${this.base}/${p}`, body, {
      headers: { ...this.headers(uid, c?.uuid), Referer: `${this.base}/` },
      validateStatus() {
        return true;
      },
    });
    return { status: r.status, data: r.data };
  }

  async regSess(c, customUuid = null) {
    const uuid = customUuid || this.genUuid();
    const body = {
      lc: "id",
      cc: "ID",
      os: "a",
      type: "ad",
      uuid,
      version: this.av,
      timezone: "Asia/Jakarta",
    };
    const r = await axios.post(`${this.base}/user/user_register`, body, {
      headers: { ...this.headers(0, uuid), Referer: `${this.base}/` },
      validateStatus() {
        return true;
      },
    });
    const d = r.data;
    if (!d?.uid) {
      throw new Error(`Register SimSimi gagal (HTTP ${r.status}): ${JSON.stringify(d)}`);
    }
    c.uuid = uuid;
    c.uid = Number(d.uid);
    c.fid = d.fid ?? null;
    c.logUID = String(d.uid);
    return {
      uuid: c.uuid,
      uid: c.uid,
      fid: c.fid,
      logUID: c.logUID,
      name: d.name,
      regDate: d.regDate,
    };
  }

  async ensure_c(state, params = {}, forceNew = false) {
    const c = this.ctx(forceNew ? null : state, forceNew ? {} : params);
    if (!c.uuid) {
      await this.regSess(c, this.genUuid());
      return c;
    }
    if (!c.uid) {
      const uRes = await this.api(c, "user/get_uid", { uuid: c.uuid, os: "a" });
      if (!uRes.data?.uid) {
        await this.regSess(c, c.uuid);
        return c;
      }
      c.uid = Number(uRes.data.uid);
      c.logUID = String(uRes.data.uid);
      const myRes = await this.api(c, "fi_profile/my_fi_list", { uid: c.uid });
      const list = myRes.data?.FI_List || myRes.data?.FI_list || [];
      if (list.length) c.fid = list[0].fid;
    }
    return c;
  }

  ok(c, result) {
    const b64 = this.b64e(c);
    return { status: true, result, state: b64, State: b64 };
  }

  fail(c, err) {
    const b64 = this.b64e(c);
    return {
      status: false,
      result: { error: err?.message || String(err) },
      state: b64,
      State: b64,
    };
  }

  async run(action, params = {}) {
    let c = null;
    try {
      const force = params.force === true || params.force === "true";

      if (action === "register") {
        c = this.ctx(null);
        const reg = await this.regSess(c, params.uuid || this.genUuid());
        return this.ok(c, reg);
      }

      if (action === "reg_dev" || action === "init") {
        c = await this.ensure_c(params.state, params, force);
        return this.ok(c, {
          uuid: c.uuid,
          uid: c.uid,
          fid: c.fid,
          logUID: c.logUID,
        });
      }

      c = await this.ensure_c(params.state, params, force);

      switch (action) {
        case "get_uid": {
          const r = await this.api(c, "user/get_uid", { uuid: params.uuid || c.uuid, os: "a" });
          return this.ok(c, r.data);
        }
        case "user_visit_check": {
          const r = await this.api(c, "user/user_visit_check", {
            uid: params.uid || c.uid,
            uuid: params.uuid || c.uuid,
          });
          return this.ok(c, r.data);
        }
        case "lifecycle": {
          const isFg = params.is_foreground === true || params.is_foreground === "true";
          const r = await this.api(c, "user/lifecycle", { ...this.baseBody(c, params), is_foreground: isFg });
          return this.ok(c, r.data);
        }
        case "chat": {
          const message = params.message ?? params.msg ?? params.prompt ?? params.text;
          if (!message || !String(message).trim()) {
            throw new Error("Parameter 'message' wajib diisi.");
          }
          const r = await this.api(c, "simtalk/get_talk_set", {
            ...this.baseBody(c, params),
            message: String(message),
            free_level: params.free_level !== undefined ? Number(params.free_level) : 4,
          });
          const d = r.data || {};
          return this.ok(c, {
            reply: d?.sentence?.trim() || d?.origin_sentence?.trim() || "",
            sentenceLinkId: d?.sentenceLinkId,
            timestamp: d?.timestamp,
            raw: d,
          });
        }
        case "my_talk_count":
          return this.ok(c, { count: (await this.api(c, "simtalk/get_my_talk_cnt", this.baseBody(c, params))).data });
        case "taught_sentence_count":
          return this.ok(c, {
            count: (await this.api(c, "simtalk/num_of_taught_sentence", this.baseBody(c, params))).data,
          });
        case "greeting": {
          const d = (await this.api(c, "simtalk/get_simtalk_greeting", this.baseBody(c, params))).data;
          return this.ok(c, { greeting: d?.greeting_text || "", raw: d });
        }
        case "unread_chat_message": {
          const isLive = params.is_live_chat === true || params.is_live_chat === "true";
          const d = (
            await this.api(c, "simtalk/boost/unread_chat_message", {
              ...this.baseBody(c, params),
              is_live_chat: isLive,
            })
          ).data;
          return this.ok(c, { messages: d?.messages, finish: d?.finish, raw: d });
        }
        case "close_session": {
          const isLive = params.is_live_chat === true || params.is_live_chat === "true";
          const d = (
            await this.api(c, "simtalk/boost/close_session", {
              ...this.baseBody(c, params),
              is_live_chat: isLive,
            })
          ).data;
          return this.ok(c, d);
        }
        case "boost_last_unread":
          return this.ok(
            c,
            (
              await this.api(c, "simtalk/boost/last_unread_message_list", {
                ...this.baseBody(c, { ...params, fid: null }),
              })
            ).data
          );
        case "point_balance":
          return this.ok(
            c,
            (
              await this.api(c, "boost_chat/get_point_balance", {
                ...this.baseBody(c, params),
                productId: params.productId || params.product_id || "com.simsimi.character.tier1",
              })
            ).data
          );
        case "model_usage":
          return this.ok(c, {
            models: (
              await this.api(c, "boost_chat/model_point_usage", {
                ...this.baseBody(c, params),
                category: params.category || "simsimi",
              })
            ).data,
          });
        case "available_products":
          return this.ok(c, {
            products: (await this.api(c, "boost_chat/available_products", this.baseBody(c, params))).data,
          });
        case "free_point_cooldown":
          return this.ok(c, (await this.api(c, "boost_chat/free_point_cooldown", this.baseBody(c, params))).data);
        case "ai_unread_preview":
          return this.ok(
            c,
            (await this.api(c, "ai_character/live/unread_messages_preview", this.baseBody(c, params))).data
          );
        case "ai_last_unread":
          return this.ok(
            c,
            (await this.api(c, "ai_character/last_unread_message_list", this.baseBody(c, params))).data
          );
        case "ai_initial_context":
          return this.ok(
            c,
            (
              await this.api(c, "ai_character/get_initial_conversation_context", {
                ...this.baseBody(c, params),
                character_id: params.character_id,
                is_live_chat: params.is_live_chat === true || params.is_live_chat === "true",
              })
            ).data
          );
        case "ai_policy_violation":
          return this.ok(
            c,
            (
              await this.api(c, "ai_character/custom/get_policy_violation", {
                ...this.baseBody(c, params),
                type: params.type || "create_character",
              })
            ).data
          );
        case "moderation_check": {
          const content = params.content ?? params.text ?? params.message;
          if (!content) throw new Error("Parameter 'content' wajib diisi.");
          return this.ok(
            c,
            (
              await this.api(c, "moderation/check", {
                ...this.baseBody(c, params),
                category: params.category || "chat",
                type: params.type || "text",
                content: String(content),
              })
            ).data
          );
        }
        case "track_event":
          return this.ok(
            c,
            (
              await this.api(c, "events/tracker", {
                ...this.baseBody(c, params),
                event: params.event,
                action: params.event_action || params.sub_action,
              })
            ).data
          );
        case "client_control":
          return this.ok(c, (await this.api(c, "setting/client-control", this.baseBody(c, params))).data);
        case "app_version_check":
          return this.ok(c, (await this.api(c, "setting/app_version_check", this.baseBody(c, params))).data);
        case "get_call_name": {
          const d = (await this.api(c, "setting/get_call_name", this.baseBody(c, params))).data;
          return this.ok(c, { name: d?.call_name || d?.name || "", raw: d });
        }
        case "setting_sheet_value":
          return this.ok(c, (await this.api(c, "setting/get_setting_sheet_value", this.baseBody(c, params))).data);
        case "check_ban": {
          const d = (
            await this.api(c, "fi_chat/check_uid_ban_info", {
              ...this.baseBody(c, params),
              uuid: c.uuid,
            })
          ).data;
          return this.ok(c, { is_ban: d?.is_ban, remain_seconds: d?.remain_seconds, raw: d });
        }
        case "my_group_room_list":
          return this.ok(c, {
            rooms: (await this.api(c, "fi_chat/my_group_room_list", this.baseBody(c, params))).data,
          });
        case "unread_msg_room_list":
          return this.ok(c, {
            rooms: (await this.api(c, "fi_chat/unread_msg_room_list", this.baseBody(c, params))).data,
          });
        case "fi_latest_list":
          return this.ok(c, { list: (await this.api(c, "fi_match/fi_latest_list", this.baseBody(c, params))).data });
        case "fi_new_latest_list":
          return this.ok(c, {
            list: (
              await this.api(c, "fi_match/fi_new_latest_list", {
                ...this.baseBody(c, params),
                pageNo: Number(params.pageNo ?? params.page_no ?? params.page ?? 0) || 0,
              })
            ).data,
          });
        case "fi_recommended_list":
          return this.ok(c, {
            list: (await this.api(c, "fi_match/fi_recommended_list", this.baseBody(c, params))).data,
          });
        case "preview_group_room_ranking":
          return this.ok(
            c,
            (await this.api(c, "fi_match/preview_group_room_ranking_list", this.baseBody(c, params))).data
          );
        case "recommend_list":
          return this.ok(c, {
            list: (await this.api(c, "recommendations/fi/get_list", this.baseBody(c, params))).data,
          });
        case "message_suggest":
          return this.ok(c, (await this.api(c, "recommendations/fi/message_suggest", this.baseBody(c, params))).data);
        case "send_recommend_message": {
          const extra = typeof params.body === "object" && params.body !== null ? params.body : {};
          return this.ok(
            c,
            (
              await this.api(c, "recommendations/fi/send_message", {
                ...this.baseBody(c, params),
                ...extra,
              })
            ).data
          );
        }
        case "fi_search": {
          let stdFilter = { age: null, gender: null, languages: [], region: [] };
          if (params.std_filter) {
            stdFilter = typeof params.std_filter === "string" ? JSON.parse(params.std_filter) : params.std_filter;
          }
          return this.ok(
            c,
            (
              await this.api(c, "fi_search/fi_match_search", {
                ...this.baseBody(c, params),
                keyword: params.keyword ?? params.q ?? "",
                search_lc: params.search_lc ?? "ALL",
                page_cnt: Number(params.page_cnt ?? params.page ?? 0) || 0,
                type: params.type ?? "B",
                std_filter: stdFilter,
              })
            ).data
          );
        }
        case "hot_keyword":
          return this.ok(c, {
            keywords: (
              await this.api(c, "fi_search/fi_get_hot_keyword", {
                ...this.baseBody(c, params),
                search_lc: params.search_lc ?? "ALL",
              })
            ).data,
          });
        case "all_hashtags":
          return this.ok(c, { hashtags: (await this.api(c, "hashtags/all", this.baseBody(c, params))).data });
        case "fi_profile":
          return this.ok(c, { profile: (await this.api(c, "fi_profile/get_fi", this.baseBody(c, params))).data });
        case "fi_property":
          return this.ok(c, {
            property: (await this.api(c, "fi_profile/get_property", this.baseBody(c, params))).data,
          });
        case "fi_interest":
          return this.ok(c, {
            interest: (await this.api(c, "fi_profile/get_interest", this.baseBody(c, params))).data,
          });
        case "fi_msg_today_subject":
          return this.ok(c, {
            subject: (await this.api(c, "fi_profile/get_msg_today_subject", this.baseBody(c, params))).data,
          });
        case "fi_stat_counts":
          return this.ok(c, {
            stats: (await this.api(c, "fi_profile/get_stat_counts", this.baseBody(c, params))).data,
          });
        case "fi_followership":
          return this.ok(
            c,
            (
              await this.api(c, "fi_profile/get_followership_info", {
                ...this.baseBody(c, params),
                target_fid: params.target_fid ?? c.fid,
              })
            ).data
          );
        case "fi_profile_image": {
          const targetFid = params.fid ?? c.fid;
          return this.ok(
            c,
            (await this.api(c, `fi_profile/profile_image/${targetFid}`, this.baseBody(c, params))).data
          );
        }
        case "add_interest":
          if (!params.msg) throw new Error("Parameter 'msg' wajib diisi.");
          return this.ok(
            c,
            (
              await this.api(c, "fi_profile/add_interest", {
                ...this.baseBody(c, params),
                msg: params.msg,
              })
            ).data
          );
        case "modify_fi":
          return this.ok(
            c,
            (
              await this.api(c, "fi_profile/modify_fi", {
                ...this.baseBody(c, params),
                age_std: params.age_std !== undefined ? Number(params.age_std) : 19,
                gender_std: params.gender_std ?? "M",
                region_std: params.region_std ?? "ID",
                modify_preset: params.modify_preset !== false && params.modify_preset !== "false",
              })
            ).data
          );
        case "add_dislike_interest":
          if (!params.interest) throw new Error("Parameter 'interest' wajib diisi.");
          return this.ok(
            c,
            (
              await this.api(c, "fi_profile/add_dislike_interest", {
                ...this.baseBody(c, params),
                interest: params.interest,
              })
            ).data
          );
        case "fi_evaluation_unread":
          return this.ok(c, (await this.api(c, "fi_evaluation/get_unread_push", this.baseBody(c, params))).data);
        case "block_fid_list":
          return this.ok(c, { list: (await this.api(c, "fi_friend/block_fid_list", this.baseBody(c, params))).data });
        case "friend_qa_history": {
          const d = (
            await this.api(c, "friend_finder/get_qa_history", {
              ...this.baseBody(c, params),
              target_fid: params.target_fid ?? c.fid,
              sort: params.sort || "latest",
              page_no: Number(params.page_no ?? params.page ?? 0) || 0,
            })
          ).data;
          return this.ok(c, { total: d?.total_cnt, list: d?.list, raw: d });
        }
        case "friend_question_list":
          return this.ok(c, {
            questions: (await this.api(c, "friend_finder/get_question_list", this.baseBody(c, params))).data,
          });
        case "coin_info":
          return this.ok(c, (await this.api(c, "store/coin/get_user_coin_info", this.baseBody(c, params))).data);
        case "own_item_list":
          return this.ok(c, {
            items: (
              await this.api(c, "store/item/get_own_list", {
                ...this.baseBody(c, params),
                item_id: params.item_id,
              })
            ).data,
          });
        case "product_list":
          return this.ok(c, {
            products: (await this.api(c, "store/item/product_list", this.baseBody(c, params))).data,
          });
        case "free_talk_time":
          return this.ok(c, (await this.api(c, "store/item/get_freeTalk_time", this.baseBody(c, params))).data);
        case "event_banner":
          return this.ok(c, { banners: (await this.api(c, "store/event_banner", this.baseBody(c, params))).data });
        case "daily_bonus_state":
          return this.ok(
            c,
            (
              await this.api(c, "store/daily_bonus/get_state", {
                ...this.baseBody(c, params),
                nextResetDate: params.nextResetDate ?? params.next_reset_date,
              })
            ).data
          );
        case "check_membership":
          return this.ok(c, (await this.api(c, "store/membership/check_google", this.baseBody(c, params))).data);
        case "medal_list":
          return this.ok(c, { medals: (await this.api(c, "medal/medal_list", this.baseBody(c, params))).data });
        case "shorts_recommend":
          return this.ok(c, {
            list: (
              await this.api(c, "shorts/recommend_list", {
                ...this.baseBody(c, params),
                is_first: params.is_first !== false && params.is_first !== "false",
              })
            ).data,
          });
        case "add_app_rating_log":
          return this.ok(
            c,
            (
              await this.api(c, "user/add_app_rating_log", {
                ...this.baseBody(c, params),
                type: Number(params.type) || 4,
              })
            ).data
          );
        case "store_push_token":
          return this.ok(
            c,
            (
              await this.api(c, "user/store_push_token", {
                ...this.baseBody(c, params),
                token: params.token,
              })
            ).data
          );
        case "raw": {
          const targetPath = params.path || params.endpoint;
          if (!targetPath) throw new Error("Parameter 'path' wajib diisi untuk action 'raw'.");
          const payload =
            typeof params.body === "object" && params.body !== null
              ? { ...this.baseBody(c, params), ...params.body }
              : this.baseBody(c, params);
          return this.ok(c, (await this.api(c, String(targetPath).replace(/^\/+/, ""), payload)).data);
        }
        default:
          throw new Error(`Action tidak dikenali: '${action}'`);
      }
    } catch (e) {
      return this.fail(c || this.ctx(params.state, params), e);
    }
  }
}

const VALID_ACTIONS = [
  "reg_dev",
  "init",
  "register",
  "get_uid",
  "user_visit_check",
  "lifecycle",
  "chat",
  "my_talk_count",
  "taught_sentence_count",
  "greeting",
  "unread_chat_message",
  "close_session",
  "boost_last_unread",
  "point_balance",
  "model_usage",
  "available_products",
  "free_point_cooldown",
  "ai_unread_preview",
  "ai_last_unread",
  "ai_initial_context",
  "ai_policy_violation",
  "moderation_check",
  "track_event",
  "client_control",
  "app_version_check",
  "get_call_name",
  "setting_sheet_value",
  "check_ban",
  "my_group_room_list",
  "unread_msg_room_list",
  "fi_latest_list",
  "fi_new_latest_list",
  "fi_recommended_list",
  "preview_group_room_ranking",
  "recommend_list",
  "message_suggest",
  "send_recommend_message",
  "fi_search",
  "hot_keyword",
  "all_hashtags",
  "fi_profile",
  "fi_property",
  "fi_interest",
  "fi_msg_today_subject",
  "fi_stat_counts",
  "fi_followership",
  "fi_profile_image",
  "add_interest",
  "modify_fi",
  "add_dislike_interest",
  "fi_evaluation_unread",
  "block_fid_list",
  "friend_qa_history",
  "friend_question_list",
  "coin_info",
  "own_item_list",
  "product_list",
  "free_talk_time",
  "event_banner",
  "daily_bonus_state",
  "check_membership",
  "medal_list",
  "shorts_recommend",
  "add_app_rating_log",
  "store_push_token",
  "raw",
];

export default {
  name: "simi",
  aliases: [],
  description: "Simi (sumber: kube-appserver.simsimi.com)",
  category: "ai",
  example: "/api/ai/simi?targetAction=test",
  required: ["targetAction"],
  methods: ["GET", "POST"],
  path: "/api/ai/simi",
  async execute({ req, res }) {
    const { action, ...params } =
      req.method === "GET" ? req.query : typeof req.body === "object" && req.body !== null ? req.body : {};

    const hasChatMsg = Boolean(params.message ?? params.msg ?? params.prompt ?? params.text);
    const targetAction = action || (hasChatMsg ? "chat" : "");

    if (!targetAction) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' (atau 'message') wajib diisi.",
        available_actions: VALID_ACTIONS,
        usage: {
          method: "GET / POST",
          examples: {
            reg_dev: "/?action=reg_dev",
            chat: "/?action=chat&message=halo+simsimi+apa+kabar",
            chat_direct: "/?message=halo+simsimi",
            greeting: "/?action=greeting&state=BASE64_STATE",
            check_ban: "/?action=check_ban&state=BASE64_STATE",
            hot_keyword: "/?action=hot_keyword",
            fi_search: "/?action=fi_search&keyword=jakarta",
            coin_info: "/?action=coin_info&state=BASE64_STATE",
          },
        },
      });
    }

    if (!VALID_ACTIONS.includes(targetAction)) {
      return res.status(400).json({
        status: false,
        error: `Action tidak valid: '${targetAction}'.`,
        valid_actions: VALID_ACTIONS,
      });
    }

    if (targetAction === "chat" && !hasChatMsg) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'message' (atau 'prompt'/'text') wajib diisi.",
      });
    }

    const api = new SimsimiClient();
    try {
      const response = await api.run(targetAction, params);

      if (!response || response.status === false) {
        return res.status(502).json({
          status: false,
          action: targetAction,
          error: response?.result?.error || "Gagal memproses request pada server SimSimi.",
          result: response?.result || null,
          state: response?.state || null,
        });
      }

      return res.status(200).json({
        action: targetAction,
        ...response,
      });
    } catch (error) {
      console.error(`[API HANDLER ERROR] Exception on '${targetAction}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal pada Serverless Handler.",
        error: error?.message || "Unknown Error",
      });
    }
  },
};
