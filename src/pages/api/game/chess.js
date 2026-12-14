import * as $db from "@/db";
import { Chess, validateFen } from "chess.js";
import * as gm from "@/db/repos/games";
const chessSession = gm.chess;
const chessMove = gm.chessMove;
const DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export default {
  name: "chess",
  aliases: [],
  description: "Chess (sumber: chess.com)",
  category: "game",
  example: "/api/game/chess?action=test",
  required: ["action"],
  optional: ["id", "from", "to", "fen", "promotion"],
  methods: ["GET", "POST"],
  path: "/api/game/chess",
  async execute({ action, id, from, to, fen, promotion, req, res }) {
    const { method } = req;

    await $db.open();
    if (!action) {
      return res.status(400).json({
        message: "Action parameter is required",
      });
    }
    if (fen && !validateFen(fen).ok) {
      return res.status(400).json({
        message: "Invalid FEN format",
      });
    }
    if (action === "create") {
      try {
        const newGame = await chessSession.create({
          boardConfiguration: fen || DEFAULT_FEN,
          turn: "white",
          isFinished: false,
        });
        const encodedFen = encodeURIComponent(fen || DEFAULT_FEN);
        const boardImageUrl = `https://www.chess.com/dynboard?fen=${encodedFen}&board=graffiti&piece=graffiti&size=3&coordinates=inside`;
        return res.status(201).json({
          message: "Game created successfully",
          gameId: newGame._id,
          boardImageUrl: boardImageUrl,
          currentTurn: "white",
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error creating game",
          error: error,
        });
      }
    }
    if (action === "move") {
      if (!id || !from || !to) {
        return res.status(400).json({
          message: "Missing parameters for move action (id, from, to are required)",
        });
      }
      try {
        const gameData = await chessSession.getById(id);
        if (!gameData) {
          return res.status(404).json({
            message: "Game not found",
          });
        }
        const chess = new Chess(gameData.boardConfiguration || DEFAULT_FEN);
        let move = null;
        try {
          move = chess.move({
            from: from,
            to: to,
            promotion: promotion || "q",
          });
        } catch {
          move = null;
        }
        if (!move) {
          return res.status(400).json({
            message: "Invalid move",
          });
        }
        const isFinished = chess.isGameOver();
        const comments =
          (gameData.moves || []).find(function (moveRecord) {
            return moveRecord.from === from && moveRecord.to === to;
          })?.comments || [];
        gameData.boardConfiguration = chess.fen();
        gameData.turn = chess.turn() === "w" ? "white" : "black";
        gameData.isFinished = isFinished;
        gameData.moves = [
          ...(gameData.moves || []),
          chessMove({
            from: from,
            to: to,
            san: move.san,
          }),
        ];
        await chessSession.save(gameData);
        const flipParam = chess.turn() === "w" ? "" : "&flip=true";
        const encodedFen = encodeURIComponent(chess.fen());
        const boardImageUrl = `https://www.chess.com/dynboard?fen=${encodedFen}&board=graffiti&piece=graffiti&size=3&coordinates=inside${flipParam}`;
        return res.status(200).json({
          gameId: id,
          boardImageUrl: boardImageUrl,
          currentTurn: chess.turn() === "w" ? "white" : "black",
          inCheck: chess.inCheck(),
          isCheckmate: chess.isCheckmate(),
          isStalemate: chess.isStalemate(),
          isDraw: chess.isDraw(),
          isGameOver: chess.isGameOver(),
          isThreefoldRepetition: chess.isThreefoldRepetition(),
          moveComments: comments,
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error processing move",
          error: error,
        });
      }
    }
    if (action === "list") {
      try {
        const games = await chessSession.list({
          sort: "created",
          dir: "asc",
        });
        const gameIds = games.map(function (game) {
          return game._id;
        });
        return res.status(200).json({
          gameIds: gameIds,
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error fetching game list",
          error: error,
        });
      }
    }
    if (action === "delete") {
      if (!id) {
        return res.status(400).json({
          message: "Game ID is required for deletion",
        });
      }
      try {
        const deleted = await chessSession.deleteById(id);
        if (!deleted) {
          return res.status(404).json({
            message: "Game not found",
          });
        }
        return res.status(200).json({
          message: "Game deleted successfully",
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error deleting game",
          error: error,
        });
      }
    }
    if (action === "clearAll") {
      try {
        const deletedCount = await chessSession.deleteAll();
        return res.status(200).json({
          message: `${deletedCount} games deleted successfully`,
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error clearing all games",
          error: error,
        });
      }
    }
    if (action === "details") {
      if (!id) {
        return res.status(400).json({
          message: "Game ID is required for fetching details",
        });
      }
      try {
        const gameData = await chessSession.getById(id);
        if (!gameData) {
          return res.status(404).json({
            message: "Game not found",
          });
        }
        const chess = new Chess(gameData.boardConfiguration || DEFAULT_FEN);
        const encodedFen = encodeURIComponent(chess.fen());
        const boardImageUrl = `https://www.chess.com/dynboard?fen=${encodedFen}&board=graffiti&piece=graffiti&size=3&coordinates=inside`;
        return res.status(200).json({
          gameId: id,
          boardConfiguration: chess.fen(),
          currentTurn: gameData.turn,
          isGameOver: chess.isGameOver(),
          isCheckmate: chess.isCheckmate(),
          isStalemate: chess.isStalemate(),
          boardImageUrl: boardImageUrl,
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error fetching game details",
          error: error,
        });
      }
    }
    return res.status(400).json({
      message: 'Invalid action. Valid actions are "create", "move", "list", "delete", "clearAll", and "details".',
    });
  },
};
