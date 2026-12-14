/**
 * Repositori sesi game di Turso. Dokumen dikembalikan dalam bentuk yang sama dengan dokumen Mongoose
 * sebelumnya (`_id`, `createdAt`/`updatedAt` sebagai Date, `__v`, nilai default bersarang), sehingga
 * respons JSON route tidak berubah. Mutasi dilakukan pada objek lalu disimpan eksplisit dengan `save(doc)`.
 */
import { randomUUID } from "node:crypto";
import * as d from "../client.js";

const TTL_MS = 24 * 60 * 60 * 1000;
const FRESH = "updated_at > ?";
function cutoff() {
  return Date.now() - TTL_MS;
}

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

/** Lengkapi nilai yang hilang dari `defaults` secara rekursif (objek saja; array/primitif dipertahankan). */
function fill(defaults, value) {
  if (value === undefined || value === null) return clone(defaults);
  if (
    defaults &&
    typeof defaults === "object" &&
    !Array.isArray(defaults) &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    const out = { ...value };
    for (const [k, d] of Object.entries(defaults)) out[k] = fill(d, value[k]);
    return out;
  }
  return value;
}

function chkErr(model, problems) {
  const e = new Error(`${model} validation failed: ${problems.join(", ")}`);
  e.name = "ValidationError";
  return e;
}

function makeStore(kind, { model, defaults, idFn = d.nid, validate, extend }) {
  function hydrate(row) {
    const data = JSON.parse(row.data);
    const doc = {
      _id: row.id,
      ...fill(defaults(), data),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      __v: 0,
    };
    if (extend) extend(doc);
    return doc;
  }
  function payload(doc) {
    const { _id, createdAt, updatedAt, __v, ...rest } = doc;
    return JSON.stringify(rest);
  }

  const store = {
    kind,
    /** Bangun dokumen baru (belum disimpan) lengkap dengan default. */
    build(input = {}) {
      const { _id, ...rest } = input;
      const t = new Date();
      const doc = { _id: _id ?? idFn(), ...fill(defaults(), clone(rest)), createdAt: t, updatedAt: t, __v: 0 };
      if (extend) extend(doc);
      return doc;
    },
    /** Validasi lalu INSERT. Duplikat id melempar error dengan `code = 11000` (seperti MongoDB). */
    async create(input = {}) {
      const doc = store.build(input);
      if (validate) {
        const problems = validate(doc);
        if (problems.length) throw chkErr(model, problems);
      }
      try {
        await d.exec("INSERT INTO wd_game_sessions(kind,id,data,created_at,updated_at) VALUES(?,?,?,?,?)", [
          kind,
          String(doc._id),
          payload(doc),
          doc.createdAt.getTime(),
          doc.updatedAt.getTime(),
        ]);
      } catch (e) {
        if (/UNIQUE|constraint|PRIMARY/i.test(String(e?.message))) {
          const err = new Error(`E11000 duplicate key error: ${model} _id ${doc._id}`);
          err.code = 11000;
          throw err;
        }
        throw e;
      }
      return doc;
    },
    async getById(id) {
      if (id === undefined || id === null || id === "") return null;
      const row = await d.one(`SELECT * FROM wd_game_sessions WHERE kind=? AND id=? AND ${FRESH}`, [
        kind,
        String(id),
        cutoff(),
      ]);
      return row ? hydrate(row) : null;
    },
    /** Simpan perubahan dokumen (memperbarui `updatedAt`, seperti `doc.save()`). */
    async save(doc) {
      if (validate) {
        const problems = validate(doc);
        if (problems.length) throw chkErr(model, problems);
      }
      const t = Date.now();
      await d.exec("UPDATE wd_game_sessions SET data=?, updated_at=? WHERE kind=? AND id=?", [
        payload(doc),
        t,
        kind,
        String(doc._id),
      ]);
      doc.updatedAt = new Date(t);
      return doc;
    },
    /** Hapus satu dokumen; mengembalikan true bila ada yang terhapus. */
    async deleteById(id) {
      const r = await d.exec("DELETE FROM wd_game_sessions WHERE kind=? AND id=?", [kind, String(id)]);
      return r.changes > 0;
    },
    /** Hapus semua; mengembalikan jumlah terhapus. */
    async deleteAll() {
      const r = await d.exec("DELETE FROM wd_game_sessions WHERE kind=?", [kind]);
      return r.changes;
    },
    async list({ sort = "updated", dir = "desc", skip = 0, limit = 0 } = {}) {
      const col = sort === "created" ? "created_at" : "updated_at";
      const order = dir === "asc" ? "ASC" : "DESC";
      const lim = limit > 0 ? `LIMIT ${Math.floor(limit)} OFFSET ${Math.max(0, Math.floor(skip))}` : "";
      const rows = await d.all(
        `SELECT * FROM wd_game_sessions WHERE kind=? AND ${FRESH} ORDER BY ${col} ${order}, id ${order} ${lim}`,
        [kind, cutoff()]
      );
      return rows.map(hydrate);
    },
    async count() {
      const r = await d.one(`SELECT COUNT(*) AS n FROM wd_game_sessions WHERE kind=? AND ${FRESH}`, [kind, cutoff()]);
      return Number(r?.n || 0);
    },
  };
  return store;
}

/* ---------------- TicTacToe ---------------- */
const ticTacToe = (function () {
  const base = makeStore("tictactoe", {
    model: "TicTacToe",
    // _id (ObjectId) terpisah dari gameId; kunci tabel = gameId.
    defaults() {
      return {
        gameId: "",
        board: Array.from({ length: 3 }, function () {
          return Array(3).fill(null);
        }),
        currentPlayer: "X",
        winner: null,
        _oid: "",
      };
    },
    validate(d) {
      const p = [];
      if (!d.gameId) p.push("gameId: Path `gameId` is required.");
      if (!["X", "O"].includes(d.currentPlayer))
        p.push(`currentPlayer: \`${d.currentPlayer}\` is not a valid enum value for path \`currentPlayer\`.`);
      if (![null, "X", "O", "draw"].includes(d.winner))
        p.push(`winner: \`${d.winner}\` is not a valid enum value for path \`winner\`.`);
      return p;
    },
    // `_id` publik adalah ObjectId; id baris = gameId.
    extend(d) {
      Object.defineProperty(d, "toJSON", {
        enumerable: false,
        value() {
          const { _oid, ...r } = this;
          return { ...r, _id: _oid };
        },
      });
    },
  });
  return {
    build: base.build,
    /** Kunci baris = gameId; `_id` publik (ObjectId) disimpan di `_oid` dan dikembalikan lewat toJSON. */
    create(input) {
      return base.create({ ...input, _id: String(input.gameId), _oid: d.nid() });
    },
    findByGameId(gameId) {
      return base.getById(gameId);
    },
    save: base.save,
    deleteByGameId: base.deleteById,
  };
})();

/* ---------------- Chess ---------------- */
const chess = makeStore("chess", {
  model: "Chess",
  defaults() {
    return { boardConfiguration: "", turn: "white", isFinished: false, winner: null, moves: [] };
  },
  validate(d) {
    const p = [];
    if (!d.boardConfiguration) p.push("boardConfiguration: Path `boardConfiguration` is required.");
    if (!["white", "black"].includes(d.turn))
      p.push(`turn: \`${d.turn}\` is not a valid enum value for path \`turn\`.`);
    return p;
  },
});

/** Tambah langkah catur (komentar default []). */
function chessMove({ from, to, san }) {
  return { from, to, san, comments: [] };
}

/* ---------------- Deck (blackjack) ---------------- */
const DECK_STATUSES = ["active", "player_bust", "dealer_bust", "player_win", "dealer_win", "push", "cleared"];
const deck = makeStore("deck", {
  model: "Deck",
  idFn: randomUUID,
  defaults() {
    return {
      deckApiId: "",
      playerHand: [],
      dealerHand: [],
      playerScore: 0,
      dealerScore: 0,
      status: "active",
      message: "New game created. Player's turn to 'hit' or 'stand'.",
      winner: null,
    };
  },
  validate(d) {
    const p = [];
    if (!d.deckApiId) p.push("deckApiId: Path `deckApiId` is required.");
    if (!DECK_STATUSES.includes(d.status))
      p.push(`status: \`${d.status}\` is not a valid enum value for path \`status\`.`);
    return p;
  },
});

/* ---------------- Ludo ---------------- */
function pieces() {
  return { a: 0, b: 0, c: 0, d: 0 };
}
const ludo = makeStore("ludo", {
  model: "Ludo",
  idFn: randomUUID,
  defaults() {
    return { bg: "", totalPlayers: 2, state: { p1: pieces(), p2: pieces(), p3: null, p4: null }, meta: {} };
  },
  validate(d) {
    const p = [];
    if (!d.bg) p.push("bg: Path `bg` is required.");
    if (![2, 3, 4].includes(d.totalPlayers))
      p.push(`totalPlayers: \`${d.totalPlayers}\` is not a valid enum value for path \`totalPlayers\`.`);
    return p;
  },
});

/* ---------------- Akinator v1 (sesi lengkap) ---------------- */
const UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36";
const akinatorV1 = makeStore("akinator_v1", {
  model: "AkinatorSession",
  defaults() {
    return {
      session: "",
      signature: "",
      step: 0,
      progression: 0,
      region: "id",
      gameState: {
        cookieJar: {},
        finished: false,
        currentTheme: "",
        childMode: "false",
        stepLastProposition: "",
        proposition: {
          pid: "",
          pidbase: "",
          name: "",
          description: "",
          photo: "",
          flagPhoto: "",
          nbElements: "0",
          noQuestion: "0",
        },
      },
      userAgent: UA,
      ipAddress: "",
      gameHistory: [],
    };
  },
  validate(d) {
    const p = [];
    if (!d.session) p.push("session: Path `session` is required.");
    if (!d.signature) p.push("signature: Path `signature` is required.");
    return p;
  },
  // toJSON ala skema lama: `session_id` menggantikan `_id`, virtual `id` & `gameDuration`, tanpa `__v`.
  extend(d) {
    Object.defineProperty(d, "toJSON", {
      enumerable: false,
      value() {
        const { _id, __v, ...r } = this;
        return { ...r, id: String(_id), gameDuration: this.updatedAt - this.createdAt, session_id: _id };
      },
    });
  },
});

/* ---------------- Akinator v2 & v4 ---------------- */
function akiDefaults() {
  return {
    region: "",
    childMode: false,
    currentStep: 0,
    stepLastProposition: "",
    progress: "0.00000",
    answers: [],
    question: null,
    session: "",
    signature: "",
    guessed: { id: null, name: null, description: null, photo: null },
    akiWin: null,
  };
}

const akinatorV2 = makeStore("akinator_v2", {
  model: "AkinatorV2",
  defaults: akiDefaults,
  validate(d) {
    const p = [];
    if (!d.region) p.push("region: Path `region` is required.");
    if (!d.session) p.push("session: Path `session` is required.");
    if (!d.signature) p.push("signature: Path `signature` is required.");
    return p;
  },
});

const AKI_V4_REGIONS = ["en", "ar", "cn", "de", "es", "fr", "il", "it", "jp", "kr", "nl", "pt", "ru", "tr", "id"];
const akinatorV4 = makeStore("akinator_v4", {
  model: "AkinatorV4",
  defaults: akiDefaults,
  validate(d) {
    const p = [];
    if (!d.region) p.push("region: Path `region` is required.");
    else if (!AKI_V4_REGIONS.includes(d.region))
      p.push(`region: \`${d.region}\` is not a valid enum value for path \`region\`.`);
    if (!d.question) p.push("question: Path `question` is required.");
    if (!d.session) p.push("session: Path `session` is required.");
    if (!d.signature) p.push("signature: Path `signature` is required.");
    return p;
  },
});

export { ticTacToe, chess, chessMove, DECK_STATUSES, deck, ludo, akinatorV1, akinatorV2, AKI_V4_REGIONS, akinatorV4 };
