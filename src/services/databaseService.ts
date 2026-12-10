import mongoose from "mongoose";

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

    const mongoUser = encodeURIComponent(process.env["MONGO_USER"] ?? "");
    const mongoPass = encodeURIComponent(process.env["MONGO_PASS"] ?? "");
    const mongoHost = process.env["MONGO_HOST"] ?? "localhost";
    const mongoPort = process.env["MONGO_PORT"] ?? "27017";
    const mongoName = process.env["MONGO_NAME"] ?? "zerobot";
    const mongoOptions = process.env["MONGO_OPTIONS"] ?? "";
    const mongoUri = (mongoUser !== "" && mongoPass !== "")
      ? `mongodb://${mongoUser}:${mongoPass}@${mongoHost}:${mongoPort}/${mongoName}?${mongoOptions}`
      : `mongodb://${mongoHost}:${mongoPort}/${mongoName}?${mongoOptions}`;

    await mongoose.connect(mongoUri, {
      autoIndex: true,
      connectTimeoutMS: 60_000,
      socketTimeoutMS: 45_000,
    });
  }

  async stop(): Promise<void> {
    await mongoose.disconnect();
  }
}
