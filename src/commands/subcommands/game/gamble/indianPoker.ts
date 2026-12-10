import {
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  Colors as DiscordColors,
  ComponentType,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import {
  addUserWallet,
  getUser,
  subtractUserWallet,
} from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface IndianPokerScripts {
  balance: string;
  bet: string;
  description: string;
  die: (bot: string, user: string, result: string) => string;
  draw: string;
  lose: string;
  notEnoughMoney: string;
  userIndianPoker: (username: string) => string;
  win: string;
}

const scriptsByLocale: Partial<Record<Locale, IndianPokerScripts>> = {
  "en-US": {
    balance: "Balance",
    bet: "Bet",
    description: "Choose whether to **Go** or **Die**.",
    die: (bot: string, user: string, result: string) => {
      return `You have surrendered.\nOpponent: \`${bot}\`, You: \`${user}\` - ${result}.`;
    },
    draw: "Draw",
    lose: "Lose",
    notEnoughMoney: "You don't have enough money to bet the minimum amount of **1,000**.",
    userIndianPoker: (username: string) => {
      return `${username}'s Indian Poker`;
    },
    win: "Win",
  },
  "ko": {
    balance: "잔고",
    bet: "베팅액",
    description: "도전(Go)할지 포기(Die)할지 고르세요.",
    die: (bot: string, user: string, result: string) => {
      return `포기했습니다.\n상대는 \`${bot}\`, 당신은 \`${user}\`로 \`${result}\`였습니다.`;
    },
    draw: "무승부",
    lose: "패배",
    notEnoughMoney: "소지금이 최소 베팅액인 **1,000**보다 부족해요.",
    userIndianPoker: (username: string) => {
      return `${username}님의 인디언 포커`;
    },
    win: "승리",
  },
};

const SYMBOLS = ["♣️", "♥️", "♦️", "♠️"] as const;
const SYMBOL_NAMES = ["clubs", "hearts", "diamonds", "spades"] as const;
const NUM_TO_TEXT: Record<number, string> = {
  1: "A",
  11: "J",
  12: "Q",
  13: "K",
};

export class GameGambleIndianPokerSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Reward: 1.8x",
        descriptionLocalizations: {
          ko: "배율: 1.8x",
        },
        name: "indian-poker",
        nameLocalizations: {
          ko: "인디언포커",
        },
        options: [
          {
            description: "Reward: 1.8x",
            descriptionLocalizations: {
              ko: "배율: 1.8x",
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
      parent,
      subcommandGroup: "gamble",
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    let betAmount = interaction.options.getInteger("bet", true);
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const subcommandName = `${interaction.options.getSubcommandGroup() ?? ""} ${interaction.options.getSubcommand()}`;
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

    await subtractUserWallet(interaction.user.id, betAmount);

    const botSuit = core.utils.math.randomInRange(0, 3);
    const botRank = core.utils.math.randomInRange(1, 13);

    return {
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${interaction.commandName}|${subcommandName}|${betAmount}|go|${botSuit}|${botRank}`,
              label: "⚔️ Go",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `${interaction.user.id}|${interaction.commandName}|${subcommandName}|${betAmount}|die|${botSuit}|${botRank}`,
              label: "🛡️ Die",
              style: ButtonStyle.Danger,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          description: scripts.description,
          fields: [
            {
              name: scripts.bet,
              value: `> ${betAmount.toLocaleString(interaction.locale)}`,
            },
          ],
          footer: {
            text: "A < 2-10 < J < Q < K",
          },
          image: {
            url: `https://raw.githubusercontent.com/zero624dev/ZeroBotPlayingCard/main/playingCards/${SYMBOL_NAMES[botSuit] ?? "clubs"}${botRank}.png`,
          },
          thumbnail: {
            url: "https://raw.githubusercontent.com/zero624dev/ZeroBotPlayingCard/main/playingCards/backside.png",
          },
          title: scripts.userIndianPoker(interaction.user.tag),
        },
      ],
    };
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const wallet = await getUser(interaction.user.id, "wallet") ?? 0;

    const betAmount = Number.parseInt(args[0] ?? "0", 10);
    const action = args[1] ?? "";
    const botSuit = Number(args[2]);
    const botRank = Number(args[3]);
    const reward = Math.round(betAmount * 1.8);

    const userSuit = core.utils.math.randomInRange(0, 3);
    let userRank = 1;
    if (botSuit === userSuit) {
      if (botRank === 1) {
        userRank = core.utils.math.randomInRange(2, 13);
      } else if (botRank === 13) {
        userRank = core.utils.math.randomInRange(1, 12);
      } else {
        userRank = core.utils.math.randomBoolean()
          ? core.utils.math.randomInRange(1, botRank - 1)
          : core.utils.math.randomInRange(botRank + 1, 13);
      }
    } else {
      userRank = core.utils.math.randomInRange(1, 13);
    }

    const baseEmbed = {
      color: Colors.accent,
      footer: {
        text: "A < 2-10 < J < Q < K",
      },
      image: {
        url: `https://raw.githubusercontent.com/zero624dev/ZeroBotPlayingCard/main/playingCards/${SYMBOL_NAMES[botSuit] ?? "clubs"}${botRank}.png`,
      },
      thumbnail: {
        url: `https://raw.githubusercontent.com/zero624dev/ZeroBotPlayingCard/main/playingCards/${SYMBOL_NAMES[userSuit] ?? "clubs"}${userRank}.png`,
      },
      title: scripts.userIndianPoker(interaction.user.tag),
    };

    if (action === "die") {
      const refund = Math.round(betAmount / 2);
      await addUserWallet(interaction.user.id, refund);

      const resultText = botRank > userRank
        ? scripts.lose
        : (botRank === userRank ? scripts.draw : scripts.win);

      return {
        components: [],
        embeds: [
          {
            ...baseEmbed,
            color: DiscordColors.Orange,
            description: scripts.die(
              `${SYMBOLS[botSuit] ?? ""}${NUM_TO_TEXT[botRank] ?? botRank}`,
              `${SYMBOLS[userSuit] ?? ""}${NUM_TO_TEXT[userRank] ?? userRank}`,
              resultText,
            ),
            fields: [
              {
                name: scripts.balance,
                value: `> ${wallet.toLocaleString(interaction.locale)} (+${refund.toLocaleString(interaction.locale)})`,
              },
            ],
          },
        ],
      };
    }

    if (botRank < userRank) {
      await addUserWallet(interaction.user.id, reward);
      return {
        components: [],
        embeds: [
          {
            ...baseEmbed,
            description: `**${scripts.win}**`,
            fields: [
              {
                name: scripts.balance,
                value: `> ${wallet.toLocaleString(interaction.locale)} (+${reward.toLocaleString(interaction.locale)})`,
              },
            ],
          },
        ],
      };
    }

    if (botRank === userRank) {
      await addUserWallet(interaction.user.id, betAmount);
      return {
        components: [],
        embeds: [
          {
            ...baseEmbed,
            color: DiscordColors.Orange,
            description: `**${scripts.draw}**`,
            fields: [
              {
                name: scripts.balance,
                value: `> ${wallet.toLocaleString(interaction.locale)} (+${betAmount.toLocaleString(interaction.locale)})`,
              },
            ],
          },
        ],
      };
    }

    return {
      components: [],
      embeds: [
        {
          ...baseEmbed,
          color: Colors.error,
          description: `**${scripts.lose}**`,
          fields: [
            {
              name: scripts.balance,
              value: `> ${wallet.toLocaleString(interaction.locale)} (-${betAmount.toLocaleString(interaction.locale)})`,
            },
          ],
        },
      ],
    };
  }
}
