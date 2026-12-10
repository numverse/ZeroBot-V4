import {
  ActivityType,
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type InteractionEditReplyOptions,
  MessageFlags,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";

import { SUPPORT_GUILD_ID } from "~/config";
import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

export class RestartCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Restart the bot.",
        name: "restart",
        options: [
          {
            description: "Restart all shards.",
            name: "all",
            required: false,
            type: ApplicationCommandOptionType.Boolean,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        guilds: [SUPPORT_GUILD_ID],
        whitelist: ["532239959281893397", "285229678443102218"],
      },
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions> {
    await interaction.deferReply({
      flags: [MessageFlags.Ephemeral],
    });

    const configPath = path.join(import.meta.dirname, "../config.json");
    const restartAll = interaction.options.getBoolean("all") ?? false;

    fs.writeFileSync(
      configPath,
      JSON.stringify(
        {
          timestamp: Date.now(),
          type: restartAll ? "all" : "single",
        },
        undefined,
        2,
      ),
    );

    const shard = core.client.shard;
    if (shard !== null && shard.count > 1 && restartAll) {
      await shard.broadcastEval(
        (client, activityType) => {
          client.user?.setPresence({
            activities: [
              {
                name: "Restarting...",
                type: activityType,
              },
            ],
            status: "idle",
          });
        },
        {
          context: ActivityType.Playing,
        },
      );

      await interaction.editReply({
        embeds: [
          {
            color: Colors.warn,
            title: "Restarting All Shards...",
          },
        ],
      });

      await shard.respawnAll();
      return {
        embeds: [
          {
            color: Colors.warn,
            title: "Restarting All Shards...",
          },
        ],
      };
    }

    core.client.user?.setPresence({
      activities: [
        {
          name: "Restarting...",
          type: ActivityType.Playing,
        },
      ],
      status: "idle",
    });

    await interaction.editReply({
      embeds: [
        {
          color: Colors.warn,
          title: "Restarting...",
        },
      ],
    });

    // eslint-disable-next-line unicorn/no-process-exit
    process.exit(1);
  }
}
