import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import { type SnipeService } from "~/services/snipeService";

import Colors from "~/utils/colors";

interface SnipeScripts {
  notAvailableChannel: (channel: string) => string;
  pleaseAddTagToChannelTopic: string;
  thereAreNoMessagesOnChannelToSnipe: (channel: string) => string;
  thereAreNoMessagesToSnipeFromUserOnChannel: (user: string, channel: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, SnipeScripts>> = {
  "en-US": {
    notAvailableChannel: (channel: string) => {
      return `Snipe is not available on ${channel}.`;
    },
    pleaseAddTagToChannelTopic: "Please add #snipe to the channel topic.\nThe recorded messages will be deleted within 5 hours.",
    thereAreNoMessagesOnChannelToSnipe: (channel: string) => {
      return `There are no messages to snipe on ${channel}.`;
    },
    thereAreNoMessagesToSnipeFromUserOnChannel: (user: string, channel: string) => {
      return `There are no messages to snipe from ${user} on ${channel}.`;
    },
  },
  "ko": {
    notAvailableChannel: (channel: string) => {
      return `${channel}에서는 이 명령어를 사용할 수 없는 채널이에요.`;
    },
    pleaseAddTagToChannelTopic: "채널 주제에 #snipe를 추가해주세요.\n저장된 메시지는 5시간 후 삭제돼요.",
    thereAreNoMessagesOnChannelToSnipe: (channel: string) => {
      return `${channel}에는 스나이프할 메시지가 없어요.`;
    },
    thereAreNoMessagesToSnipeFromUserOnChannel: (user: string, channel: string) => {
      return `${channel}에는 ${user}님에게서 스나이프할 메시지가 없어요.`;
    },
  },
};

export class SnipeCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "snipe command.",
        descriptionLocalizations: {
          ko: "스나이프 명령어.",
        },
        dmPermission: false,
        name: "snipe",
        nameLocalizations: {
          ko: "스나이프",
        },
        options: [
          {
            description: "Shows the previous content of the edited message.",
            descriptionLocalizations: {
              ko: "수정된 메시지의 이전 내용을 보여줘요.",
            },
            name: "edit",
            nameLocalizations: {
              ko: "수정",
            },
            options: [
              {
                description: "The channel to snipe.",
                descriptionLocalizations: {
                  ko: "스나이프할 채널.",
                },
                name: "channel",
                nameLocalizations: {
                  ko: "채널",
                },
                required: false,
                type: ApplicationCommandOptionType.Channel,
              },
              {
                description: "The user to snipe.",
                descriptionLocalizations: {
                  ko: "스나이프할 유저.",
                },
                name: "user",
                nameLocalizations: {
                  ko: "유저",
                },
                required: false,
                type: ApplicationCommandOptionType.User,
              },
            ],
            type: ApplicationCommandOptionType.Subcommand,
          },
          {
            description: "Shows the content of the deleted message.",
            descriptionLocalizations: {
              ko: "삭제된 메시지의 내용을 보여줘요.",
            },
            name: "delete",
            nameLocalizations: {
              ko: "삭제",
            },
            options: [
              {
                description: "The channel to snipe.",
                descriptionLocalizations: {
                  ko: "스나이프할 채널.",
                },
                name: "channel",
                nameLocalizations: {
                  ko: "채널",
                },
                required: false,
                type: ApplicationCommandOptionType.Channel,
              },
              {
                description: "The user to snipe.",
                descriptionLocalizations: {
                  ko: "스나이프할 유저.",
                },
                name: "user",
                nameLocalizations: {
                  ko: "유저",
                },
                required: false,
                type: ApplicationCommandOptionType.User,
              },
            ],
            type: ApplicationCommandOptionType.Subcommand,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
    });
  }

  chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const subcommand = interaction.options.getSubcommand();
    const channel = interaction.options.getChannel("channel") ?? interaction.channel;
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    if (channel === null) {
      return Promise.resolve({
        embeds: [
          {
            color: Colors.error,
            title: scripts.pleaseAddTagToChannelTopic,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
    }

    const target = channel.isThread() ? channel.parent : channel;
    if (
      target === null
      || !target.isTextBased()
      || target.isVoiceBased()
      || !("topic" in target)
      || target.topic?.includes("#snipe") !== true
    ) {
      return Promise.resolve({
        embeds: [
          {
            color: Colors.error,
            description: scripts.pleaseAddTagToChannelTopic,
            title: scripts.notAvailableChannel(`<#${channel.id}>`),
          },
        ],
      });
    }

    const snipeService = core.getService<SnipeService>("SnipeService");
    const user = interaction.options.getUser("user");
    const result = subcommand === "edit"
      ? snipeService?.popEdited(channel.id, user?.id)
      : snipeService?.popDeleted(channel.id, user?.id);

    if (result === undefined || !result.hasAny) {
      return Promise.resolve({
        embeds: [
          {
            color: Colors.error,
            title: scripts.thereAreNoMessagesOnChannelToSnipe(`<#${channel.id}>`),
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
    }

    if (result.message === undefined) {
      return Promise.resolve({
        embeds: [
          {
            color: Colors.error,
            title: scripts.thereAreNoMessagesToSnipeFromUserOnChannel(
              `@${user?.tag ?? ""}`,
              `<#${channel.id}>`,
            ),
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
    }

    const sniped = result.message;
    const timestamp = subcommand === "edit"
      ? sniped.editedAt?.toISOString()
      : sniped.createdAt.toISOString();

    return Promise.resolve({
      embeds: [
        {
          author: {
            icon_url: sniped.author.displayAvatarURL(),
            name: sniped.author.tag,
          },
          color: Colors.accent,
          description: `${sniped.reference ?? `<#${channel.id}>`}\n${sniped.content}`,
          timestamp,
        },
      ],
    });
  }
}
