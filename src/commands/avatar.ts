import {
  ApplicationCommandType,
  type InteractionReplyOptions,
  type Locale,
  type UserContextMenuCommandInteraction,
} from "discord.js";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface AvatarScripts {
  userAvatar: (username: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, AvatarScripts>> = {
  "en-US": {
    userAvatar: (username: string) => {
      return `${username}'s avatar`;
    },
  },
  "ko": {
    userAvatar: (username: string) => {
      return `${username}님의 아바타`;
    },
  },
};

export class AvatarCommand extends BotCommand {
  constructor() {
    super({
      data: {
        dmPermission: false,
        name: "show avatar",
        nameLocalizations: {
          ko: "아바타 보기",
        },
        type: ApplicationCommandType.User,
      },
    });
  }

  userContextMenu(
    _core: Core,
    interaction: UserContextMenuCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const target = interaction.targetMember ?? interaction.targetUser;

    return Promise.resolve({
      embeds: [
        {
          color: Colors.accent,
          image: {
            url: target.displayAvatarURL({
              extension: "png",
              size: 2048,
            }),
          },
          title: scripts.userAvatar(interaction.targetUser.username),
        },
      ],
    });
  }
}
