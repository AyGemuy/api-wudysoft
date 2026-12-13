import * as $db from "@/db";
import * as ds from "@/db/repos/dataStore";
import { randomUUID } from "crypto";
export default {
  name: "db",
  aliases: [],
  description: "Endpoint Db",
  category: "tools",
  example: "/api/tools/db",
  required: [],
  methods: ["GET"],
  path: "/api/tools/db",
  async execute({ req, res }) {
    await $db.open();
    const {
      method,
      query: { id, customId },
      body,
    } = req;
    try {
      switch (method) {
        case "POST": {
          if (!body || typeof body !== "object") {
            return res.status(400).json({
              error: "Invalid body data. Expecting a JSON object.",
            });
          }
          const newUser = await ds.add({
            customId: customId?.trim() || randomUUID(),
            data: body,
          });
          return res.status(201).json({
            message: "Token created",
            user: newUser,
          });
        }
        case "GET": {
          if (customId?.trim()) {
            const user = await ds.byCid(customId.trim());
            if (!user)
              return res.status(404).json({
                error: `Data not found for customId: ${customId}`,
              });
            return res.status(200).json({
              user: user,
            });
          }
          const users = await ds.all();
          if (!users.length)
            return res.status(404).json({
              error: "No data found.",
            });
          return res.status(200).json({
            users: users,
          });
        }
        case "PUT": {
          if (!customId?.trim())
            return res.status(400).json({
              error: "customId is required for updating data.",
            });
          if (!body || typeof body !== "object") {
            return res.status(400).json({
              error: "Invalid body data. Expecting a JSON object.",
            });
          }
          const updatedUser = await ds.upd(customId.trim(), body);
          if (!updatedUser)
            return res.status(404).json({
              error: `Data not found for customId: ${customId}`,
            });
          return res.status(200).json({
            message: "Data updated",
            user: updatedUser,
          });
        }
        case "DELETE": {
          if (customId?.trim()) {
            const deletedUser = await ds.del(customId.trim());
            if (!deletedUser)
              return res.status(404).json({
                error: `Data not found for customId: ${customId}`,
              });
            return res.status(200).json({
              message: "Data deleted",
              user: deletedUser,
            });
          }
          const deletedCount = await ds.delAll();
          if (!deletedCount)
            return res.status(404).json({
              error: "No data found to delete.",
            });
          return res.status(200).json({
            message: "All data deleted",
            deletedCount,
          });
        }
        default:
          return res.status(405).json({
            error: "Method not allowed.",
          });
      }
    } catch (error) {
      console.error("Error:", error);
      return res.status(500).json({
        error: "Internal Server Error",
        details: error.message,
      });
    }
  },
};
