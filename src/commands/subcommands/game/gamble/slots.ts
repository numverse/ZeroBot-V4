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

interface SlotsScripts {
  balance: string;
  notEnoughMoney: string;
  userSlots: (username: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, SlotsScripts>> = {
  "en-US": {
    balance: "Balance",
    notEnoughMoney: "You don't have enough money to bet the minimum amount of **1,000**.",
    userSlots: (username: string) => {
      return `${username}'s Slots`;
    },
  },
  "ko": {
    balance: "잔고",
    notEnoughMoney: "소지금이 최소 베팅액인 **1,000**보다 부족해요.",
    userSlots: (username: string) => {
      return `${username}님의 슬롯머신`;
    },
  },
};

const SYMBOLS = [
  "🍒",
  "🍋",
  "🍎",
  "🔔",
  "👑",
  "💎",
  "🏆",
  "7️⃣",
  "⭐",
  "🍇",
  "✨",
  "🍑",
  "🍍",
  "🍅",
  "🍉",
  "🍓",
  "🍈",
  "🍊",
  "🍌",
  "🍐",
];

const RETURNS: Record<number, number> = {
  1: 100,
  2: 5,
  3: 0,
};

export class GameGambleSlotsSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Rewards: Jackpot = 100x, 2 of a kind = 5x",
        descriptionLocalizations: {
          ko: "배율: 잭팟 = 100x, 2개 일치 = 5x",
        },
        name: "slots",
        nameLocalizations: {
          ko: "슬롯",
        },
        options: [
          {
            description: "Rewards: Jackpot = 100x, 2 of a kind = 5x",
            descriptionLocalizations: {
              ko: "배율: 잭팟 = 100x, 2개 일치 = 5x",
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
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      options: {
        cooldown: 5000,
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

    const slots: string[] = [];
    for (let i = 0; i < 3; i++) {
      slots.push(core.utils.math.randomInArray(SYMBOLS));
    }

    const matchingCount = new Set(slots).size;
    const reward = Math.floor(betAmount * (RETURNS[matchingCount] ?? 0));
    const balance = wallet - betAmount + reward;

    await setUser(interaction.user.id, {
      wallet: balance,
    });

    const isJackpot = matchingCount === 1;
    const isWin = matchingCount < 3;

    return {
      embeds: [
        {
          color: isWin ? Colors.accent : Colors.error,
          description: `${isJackpot ? "**JACKPOT**\n" : ""}${slots.join(" ")}${isJackpot ? "\n**JACKPOT**" : ""}`,
          fields: [
            {
              inline: true,
              name: scripts.balance,
              value: `${balance.toLocaleString(interaction.locale)} (${matchingCount === 3 ? "-" : "+"}${Math.abs(balance - wallet).toLocaleString(interaction.locale)})`,
            },
          ],
          title: scripts.userSlots(interaction.user.tag),
        },
      ],
    };
  }
}
