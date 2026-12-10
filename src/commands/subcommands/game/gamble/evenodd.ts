import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import {
  getUser,
  setUser,
} from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface EvenOddScripts {
  balance: string;
  correct: string;
  notEnoughMoney: string;
  userEvenOdd: (username: string) => string;
  wrong: string;
}

const scriptsByLocale: Partial<Record<Locale, EvenOddScripts>> = {
  "en-US": {
    balance: "Balance",
    correct: "You got it right!",
    notEnoughMoney: "You don't have enough money to bet the minimum amount of **1,000**.",
    userEvenOdd: (username: string) => {
      return `${username}'s Even/Odd`;
    },
    wrong: "You got it wrong.",
  },
  "ko": {
    balance: "잔고",
    correct: "맞췄습니다!",
    notEnoughMoney: "소지금이 최소 베팅액인 **1,000**보다 부족해요.",
    userEvenOdd: (username: string) => {
      return `${username}님의 홀짝`;
    },
    wrong: "틀렸습니다.",
  },
};

const RETURNS: Record<0 | 1, number> = {
  0: 0,
  1: 1.9,
};

export class GameGambleEvenoddSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Reward: 1.9x",
        descriptionLocalizations: {
          ko: "배율: 1.9x",
        },
        name: "evenodd",
        nameLocalizations: {
          ko: "홀짝",
        },
        options: [
          {
            description: "Reward: 1.9x",
            descriptionLocalizations: {
              ko: "배율: 1.9x",
            },
            maxValue: 100_000,
            minValue: 1000,
            name: "bet",
            nameLocalizations: {
              ko: "베팅액",
            },
            required: true,
            type: ApplicationCommandOptionType.Integer,
          },
          {
            choices: [
              {
                name: "odd",
                nameLocalizations: {
                  ko: "홀",
                },
                value: 1,
              },
              {
                name: "even",
                nameLocalizations: {
                  ko: "짝",
                },
                value: 0,
              },
            ],
            description: "Reward: 1.9x",
            descriptionLocalizations: {
              ko: "배율: 1.9x",
            },
            name: "guess",
            nameLocalizations: {
              ko: "선택",
            },
            required: true,
            type: ApplicationCommandOptionType.Integer,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "gamble",
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    let betAmount = interaction.options.getInteger("bet", true);
    const guess = interaction.options.getInteger("guess", true);
    const wallet = await getUser(interaction.user.id, "wallet") ?? 0;

    if (wallet < betAmount) {
      betAmount = wallet;
    }
    if (betAmount < 1000) {
      return {
        content: scripts.notEnoughMoney,
        flags: [MessageFlags.Ephemeral],
      };
    }

    const evenOdd = core.utils.math.randomInRange(0, 1);
    const matching: 0 | 1 = guess === evenOdd ? 1 : 0;
    const reward = Math.floor(betAmount * RETURNS[matching]);
    const balance = wallet - betAmount + reward;

    await setUser(interaction.user.id, {
      wallet: balance,
    });

    return {
      embeds: [
        {
          color: matching === 1 ? Colors.accent : Colors.error,
          description: matching === 1 ? scripts.correct : scripts.wrong,
          fields: [
            {
              inline: true,
              name: scripts.balance,
              value: `${balance.toLocaleString(interaction.locale)} (${matching === 1 ? "+" : "-"}${Math.abs(balance - wallet).toLocaleString(interaction.locale)})`,
            },
          ],
          title: scripts.userEvenOdd(interaction.user.tag),
        },
      ],
    };
  }
}
