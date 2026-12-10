import mongoose from "mongoose";

import { MONGODB_URI } from "~/config";
import { type BotService } from "~/core/types/BotService";

import "~/database/models/game";
import "~/database/models/log";
import "~/database/models/presence";
import "~/database/models/server";
import "~/database/models/user";

function setRunValidators(this: mongoose.Query<unknown, unknown>): void {
  this.setOptions({
    runValidators: true,
  });
}

export class DatabaseService implements BotService {
  readonly description = "Manages the MongoDB connection via Mongoose.";
  readonly name = "DatabaseService";
  readonly version = "1.0.0";

  async start(): Promise<void> {
    mongoose.set("strictQuery", true);

    mongoose.plugin((schema: mongoose.Schema) => {
      schema.pre("findOneAndUpdate", setRunValidators);
      schema.pre("updateMany", setRunValidators);
      schema.pre("updateOne", setRunValidators);
    });

    mongoose.connection.on("error", (error: unknown) => {
      console.error("Mongoose default connection error:", error);
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("Mongoose default connection disconnected.");
    });

    await mongoose.connect(MONGODB_URI, {
      autoIndex: true,
      connectTimeoutMS: 60_000,
      socketTimeoutMS: 45_000,
    });
  }

  async stop(): Promise<void> {
    await mongoose.disconnect();
  }
}
