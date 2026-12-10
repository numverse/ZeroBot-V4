import {
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type Guild,
  type InteractionReplyOptions,
  version as discordJsVersion,
} from "discord.js";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import { UserModel } from "~/database/models/user";

import Colors from "~/utils/colors";

const BOT_VERSION = "4.0.0-dev";
const DEVELOPER_ID = "532239959281893397";

export class BotInfoCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Shows information about the bot.",
        descriptionLocalizations: {
          ko: "봇에 대한 정보를 보여줘요.",
        },
        name: "botinfo",
        nameLocalizations: {
          ko: "봇정보",
        },
        type: ApplicationCommandType.ChatInput,
      },
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const developer = await core.client.users.fetch(DEVELOPER_ID).catch(() => {
      return undefined;
    });

    const shard = core.client.shard;
    let guilds = core.client.guilds.cache.size;
    let users = 0;

    if (shard !== null && shard.count > 1) {
      const guildCounts = await shard.fetchClientValues("guilds.cache.size") as number[];
      guilds = 0;
      for (const count of guildCounts) {
        guilds += count;
      }

      const guildMaps = await shard.fetchClientValues("guilds.cache") as Map<string, Guild>[];
      for (const guildMap of guildMaps) {
        for (const guild of guildMap.values()) {
          users += guild.memberCount;
        }
      }
    } else {
      for (const guild of core.client.guilds.cache.values()) {
        users += guild.memberCount;
      }
    }

    const registeredCount = await UserModel.countDocuments({});
    const runtimeVersion = typeof Bun === "undefined"
      ? `**node.js** \`${process.version}\``
      : `**bun.sh** \`v${Bun.version}\``;
    const ping = core.client.ws.ping < 0
      ? Date.now() - interaction.createdTimestamp
      : core.client.ws.ping;

    return {
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              inline: true,
              name: "Ping",
              value: `> \`${ping}ms\``,
            },
            {
              inline: true,
              name: "Uptime",
              value: `> <t:${Math.round((Date.now() - (core.client.uptime ?? 0)) / 1000)}:R>`,
            },
            {
              inline: true,
              name: "Since",
              value: "> <t:1564747861:D>",
            },
            {
              inline: true,
              name: "Servers",
              value: `> \`${guilds.toLocaleString()}\``,
            },
            {
              inline: true,
              name: "Users (Registered / All)",
              value: `> \`${registeredCount.toLocaleString()}\` / \`${users.toLocaleString()}\``,
            },
            {
              inline: false,
              name: "Using",
              value: `>>> ${runtimeVersion}\n **discord.js** \`v${discordJsVersion}\`\n`,
            },
          ],
          footer: developer === undefined
            ? undefined
            : {
                icon_url: developer.displayAvatarURL(),
                text: `Dev by ${developer.tag} • Working on ${process.platform}`,
              },
          thumbnail: {
            url: core.client.user?.displayAvatarURL() ?? "",
          },
          timestamp: new Date().toISOString(),
          title: `ZeroBot ${BOT_VERSION}`,
          url: `https://discord.com/oauth2/authorize?client_id=${core.client.user?.id ?? ""}&scope=bot%20applications.commands`,
        },
      ],
    };
  }
}
