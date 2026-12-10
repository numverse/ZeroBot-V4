import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type InteractionEditReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface ModerationScripts {
  failedToPurge: string;
  purgedMessages: (n: number) => string;
  purgedMessagesFromUser: (n: number, userId: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, ModerationScripts>> = {
  "en-US": {
    failedToPurge: "Failed to purge messages.",
    purgedMessages: (n: number) => {
      return `Purged **${n}** messages.`;
    },
    purgedMessagesFromUser: (n: number, userId: string) => {
      return `Purged **${n}** messages from <@${userId}>.`;
    },
  },
  "ko": {
    failedToPurge: "메시지를 삭제하지 못했어요.",
    purgedMessages: (n: number) => {
      return `**${n}**개의 메시지를 삭제했어요.`;
    },
    purgedMessagesFromUser: (n: number, userId: string) => {
      return `<@${userId}>님의 **${n}**개의 메시지를 삭제했어요.`;
    },
  },
};

export class ModerationCommand extends BotCommand {
  constructor() {
    super({
      data: {
        dmPermission: false,
        description: "Moderation Commands.",
        descriptionLocalizations: {
          ko: "관리 명령어.",
        },
        name: "moderation",
        nameLocalizations: {
          ko: "관리",
        },
        options: [
          {
            description: "Purge messages.",
            descriptionLocalizations: {
              ko: "메시지를 삭제해요.",
            },
            name: "purge",
            nameLocalizations: {
              ko: "지우기",
            },
            options: [
              {
                description: "Amount of messages to delete.",
                descriptionLocalizations: {
                  ko: "삭제할 메시지 개수.",
                },
                maxValue: 100,
                name: "amount",
                nameLocalizations: {
                  ko: "개수",
                },
                required: true,
                type: ApplicationCommandOptionType.Integer,
              },
              {
                description: "User to delete messages from.",
                descriptionLocalizations: {
                  ko: "메시지를 삭제할 유저.",
                },
                name: "user",
                nameLocalizations: {
                  ko: "유저",
                },
                type: ApplicationCommandOptionType.User,
              },
            ],
            type: ApplicationCommandOptionType.Subcommand,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        botPermissions: ["ManageMessages"],
        userPermissions: ["ManageMessages"],
      },
    });
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions> {
    const subcommand = interaction.options.getSubcommand();
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    if (subcommand !== "purge" || interaction.channel === null || !("bulkDelete" in interaction.channel)) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.failedToPurge,
          },
        ],
      };
    }

    const amount = interaction.options.getInteger("amount", true);
    const target = interaction.options.getUser("user");

    await interaction.deferReply({
      flags: [MessageFlags.Ephemeral],
    });

    try {
      let deletedSize = 0;
      if (target === null) {
        const deleted = await interaction.channel.bulkDelete(amount, true);
        deletedSize = deleted.size;
      } else {
        const fetched = await interaction.channel.messages.fetch({
          cache: false,
          limit: amount,
        });
        const filtered = fetched.filter((m) => {
          return m.author.id === target.id;
        });
        const deleted = await interaction.channel.bulkDelete(filtered, true);
        deletedSize = deleted.size;
      }

      return {
        embeds: [
          {
            color: Colors.accent,
            description: target === null
              ? scripts.purgedMessages(deletedSize)
              : scripts.purgedMessagesFromUser(deletedSize, target.id),
          },
        ],
      };
    } catch {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.failedToPurge,
          },
        ],
      };
    }
  }
}
