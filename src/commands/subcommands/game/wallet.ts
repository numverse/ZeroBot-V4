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

import { getUser } from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface WalletScripts {
  balance: string;
  cashNotation: (value: string) => string;
  userWallet: (username: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, WalletScripts>> = {
  "en-US": {
    balance: "Balance",
    cashNotation: (value: string) => {
      return value;
    },
    userWallet: (username: string) => {
      return `${username}'s Wallet`;
    },
  },
  "ko": {
    balance: "잔고",
    cashNotation: (value: string) => {
      return value;
    },
    userWallet: (username: string) => {
      return `${username}님의 지갑`;
    },
  },
};

export class GameWalletSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows your current wallet.",
        descriptionLocalizations: {
          ko: "현재 지갑을 보여줘요.",
        },
        name: "wallet",
        nameLocalizations: {
          ko: "지갑",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const wallet = await getUser(interaction.user.id, "wallet") ?? 0;

    return {
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              inline: false,
              name: scripts.balance,
              value: scripts.cashNotation(wallet.toLocaleString(interaction.locale)),
            },
          ],
          title: scripts.userWallet(interaction.user.tag),
        },
      ],
    };
  }
}
