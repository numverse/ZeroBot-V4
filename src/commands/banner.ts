import {
  ApplicationCommandType,
  type InteractionReplyOptions,
  type Locale,
  type UserContextMenuCommandInteraction,
} from "discord.js";
import sharp from "sharp";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

interface BannerScripts {
  userBanner: (username: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, BannerScripts>> = {
  "en-US": {
    userBanner: (username: string) => {
      return `${username}'s banner`;
    },
  },
  "ko": {
    userBanner: (username: string) => {
      return `${username}님의 배너`;
    },
  },
};

export class BannerCommand extends BotCommand {
  constructor() {
    super({
      data: {
        dmPermission: false,
        name: "show banner",
        nameLocalizations: {
          ko: "배너 보기",
        },
        type: ApplicationCommandType.User,
      },
    });
  }

  async userContextMenu(
    core: Core,
    interaction: UserContextMenuCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const user = await core.client.users.fetch(interaction.targetId, {
      force: true,
    });

    if ((user.banner === null || user.banner === undefined) && user.accentColor !== null && user.accentColor !== undefined) {
      const buffer = await sharp({
        create: {
          background: `#${user.accentColor.toString(16).padStart(6, "0")}`,
          channels: 4,
          height: 240,
          width: 600,
        },
      })
        .png()
        .toBuffer();

      return {
        embeds: [
          {
            color: user.accentColor,
            image: {
              url: "attachment://banner.png",
            },
            title: scripts.userBanner(user.username),
          },
        ],
        files: [
          {
            attachment: buffer,
            name: "banner.png",
          },
        ],
      };
    }

    return {
      embeds: [
        {
          color: user.accentColor ?? undefined,
          image: {
            url: user.bannerURL({
              size: 2048,
            }) ?? "",
          },
          title: scripts.userBanner(user.username),
        },
      ],
    };
  }
}
