import {
  ActivityType,
  Events,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";

import { SUPPORT_GUILD_ID } from "~/config";
import { defineEvent } from "~/core/helpers/defineEvent";
import {
  sendLog,
  sendPendingLogs,
} from "~/core/utils/discordLogger";

import Colors from "~/utils/colors";

interface RestartConfig {
  timestamp: number;
  type: "all" | "single";
}

export const clientReadyEvent = defineEvent({
  name: Events.ClientReady,
  once: true,

  async execute(core) {
    const configPath = path.join(import.meta.dirname, "../config.json");
    core.logger.info(`Bot started on ${process.pid}`);

    if (fs.existsSync(configPath)) {
      const restartConfig = JSON.parse(fs.readFileSync(configPath, "utf8")) as RestartConfig;
      core.client.user?.setPresence({
        activities: [
          {
            name: `Restarted! (${((Date.now() - restartConfig.timestamp) / 1000).toFixed(1)}s)`,
            type: ActivityType.Playing,
          },
        ],
        status: "online",
      });

      const shard = core.client.shard;
      const isLastShard = shard !== null && shard.ids.includes(shard.count - 1);
      const supportShardId = shard !== null
        ? Number((BigInt(SUPPORT_GUILD_ID) >> 22n) % BigInt(shard.count))
        : 0;
      const isSingleTarget = restartConfig.type === "single"
        && (shard === null || shard.ids.includes(supportShardId));

      if (isLastShard || isSingleTarget) {
        fs.rmSync(configPath);
      }
    } else {
      let startedByWatchtower = false;

      if (fs.existsSync("BUILD_ID")) {
        startedByWatchtower = true;
        if (core.client.shard?.ids.includes(core.client.shard.count - 1) === true) {
          fs.unlinkSync("BUILD_ID");
        }
      }

      const baseTitle = startedByWatchtower ? "Updated" : "Online after Crash";
      const baseColor = startedByWatchtower ? Colors.accent : Colors.error;
      const shardCount = core.client.shard?.count ?? 0;

      const title = shardCount > 1
        ? `Shard ${core.client.shard?.ids.join(", ") ?? ""} ${baseTitle}`
        : `Bot ${baseTitle}`;

      await sendLog(core.client, {
        embeds: [
          {
            color: baseColor,
            description: `<t:${Math.floor(Date.now() / 1000)}:R>`,
            title,
          },
        ],
      });

      core.client.user?.setPresence({
        activities: [
          {
            name: "Restarted!",
            type: ActivityType.Playing,
          },
        ],
        status: "online",
      });
    }

    setInterval(() => {
      void (async () => {
        const shard = core.client.shard;
        let guilds = core.client.guilds.cache.size;
        if (shard !== null && shard.count > 1) {
          const results = await shard.fetchClientValues("guilds.cache.size") as number[];
          let total = 0;
          for (const count of results) {
            total += count;
          }
          guilds = total;
        }
        core.client.user?.setPresence({
          activities: [
            {
              name: `${guilds.toLocaleString()} Servers`,
              type: ActivityType.Watching,
            },
          ],
          afk: false,
          status: "online",
        });
      })();
    }, 60_000);

    await sendPendingLogs(core.client);
  },
});
