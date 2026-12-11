import "dotenv/config";
import {
  type Shard,
  ShardingManager,
} from "discord.js";
import path from "node:path";

const isDev = import.meta.url.endsWith(".ts");
const botFileName = isDev ? "bot.ts" : "bot.js";

const botPath = path.join(import.meta.dirname, botFileName);

const manager = new ShardingManager(botPath, {
  mode: "process",
  token: process.env.DISCORD_TOKEN,
  totalShards: "auto",
});

manager.on("shardCreate", (shard: Shard) => {
  console.log(`Shard ${shard.id} launched`);
});

// eslint-disable-next-line unicorn/prefer-top-level-await -- PM2's Bun container loads the entry point via require(), which rejects top-level await
manager.spawn().catch((error: unknown) => {
  console.error("Error spawning shards:", error);
});
