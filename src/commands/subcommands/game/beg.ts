import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { addUserWallet } from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface BegScripts {
  balance: string;
  userBeg: (username: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, BegScripts>> = {
  "en-US": {
    balance: "Balance",
    userBeg: (username: string) => {
      return `${username}'s Begging`;
    },
  },
  "ko": {
    balance: "잔고",
    userBeg: (username: string) => {
      return `${username}님의 구걸`;
    },
  },
};

export class GameBegSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Beg for money.",
        descriptionLocalizations: {
          ko: "돈 구걸하기",
        },
        name: "beg",
        nameLocalizations: {
          ko: "구걸",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      options: {
        cooldown: 1000 * 60 * 5,
      },
      parent,
    });
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const outcome = Math.floor(1.086_48 ** (Math.random() * 100) + 999);
    const userWallet = await addUserWallet(interaction.user.id, outcome, true);

    return {
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              inline: true,
              name: scripts.balance,
              value: `${userWallet.toLocaleString(interaction.locale)} (+${Math.abs(outcome).toLocaleString(interaction.locale)})`,
            },
          ],
          title: scripts.userBeg(interaction.user.tag),
        },
      ],
    };
  }
}
