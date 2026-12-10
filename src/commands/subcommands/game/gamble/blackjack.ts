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

interface Card {
  num: number | string;
  symbol: string;
}

interface BlackjackData {
  bet: number;
  botCards: Card[];
  playerCards: Card[];
  turn: number;
  wallet: number;
}

interface BlackjackScripts {
  balance: string;
  bet: string;
  computer: string;
  draw: string;
  lose: string;
  notEnoughMoney: string;
  player: string;
  userBlackjack: (username: string) => string;
  win: string;
}

const scriptsByLocale: Partial<Record<Locale, BlackjackScripts>> = {
  "en-US": {
    balance: "Balance",
    bet: "Bet",
    computer: "Computer",
    draw: "Draw",
    lose: "Lose",
    notEnoughMoney: "You don't have enough money to bet the minimum amount of **1,000**.",
    player: "Player",
    userBlackjack: (username: string) => {
      return `${username}'s Blackjack`;
    },
    win: "Win",
  },
  "ko": {
    balance: "잔고",
    bet: "베팅액",
    computer: "컴퓨터",
    draw: "무승부",
    lose: "패배",
    notEnoughMoney: "소지금이 최소 베팅액인 **1,000**보다 부족해요.",
    player: "플레이어",
    userBlackjack: (username: string) => {
      return `${username}님의 블랙잭`;
    },
    win: "승리",
  },
};

const RETURNS = {
  lose: 0,
  neutral: 1,
  win: 1.9,
} as const;

const CARD_SYMBOLS = ["♠", "♥", "♣", "♦"] as const;
const CARD_NUMBERS: (number | string)[] = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"];

export class GameGambleBlackjackSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Reward: 1.9x",
        descriptionLocalizations: {
          ko: "배율: 1.9x",
        },
        name: "blackjack",
        nameLocalizations: {
          ko: "블랙잭",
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

    const bjData: BlackjackData = {
      bet: betAmount,
      botCards: [],
      playerCards: [],
      turn: 1,
      wallet: wallet - betAmount,
    };

    for (let i = 0; i < 2; i++) {
      bjData.playerCards.push(
        this.generateCard(core, [...bjData.playerCards, ...bjData.botCards]),
      );
      bjData.botCards.push(
        this.generateCard(core, [...bjData.playerCards, ...bjData.botCards]),
      );
    }

    return this.runGame(core, interaction, bjData);
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions> {
    const [
      action = "",
      bet = "0",
      playerCardsRaw = "",
      botCardsRaw = "",
      turn = "1",
    ] = args;

    const wallet = await getUser(interaction.user.id, "wallet") ?? 0;
    const parseCards = (raw: string): Card[] => {
      return raw.split(",").map((card) => {
        const prefix = card.slice(0, -1);
        return {
          num: Number.parseInt(prefix, 10) || prefix,
          symbol: card.slice(-1),
        };
      });
    };

    return this.runGame(
      core,
      interaction,
      {
        bet: Number.parseInt(bet, 10),
        botCards: parseCards(botCardsRaw),
        playerCards: parseCards(playerCardsRaw),
        turn: Number.parseInt(turn, 10),
        wallet,
      },
      action,
    );
  }

  private generateCard(core: Core, excludes: Card[]): Card {
    const cardSymbol = core.utils.math.randomInArray([...CARD_SYMBOLS]);
    const available = CARD_NUMBERS.filter((num) => {
      return !excludes.some((c) => {
        return c.num === num && c.symbol === cardSymbol;
      });
    });
    const cardNum = core.utils.math.randomInArray(available);

    return {
      num: cardNum,
      symbol: cardSymbol,
    };
  }

  private getValue(cards: Card[]): number {
    let value = 0;
    let numAces = 0;

    for (const card of cards) {
      if (card.num === "A") {
        value += 11;
        numAces += 1;
      } else if (typeof card.num === "string") {
        value += 10;
      } else {
        value += card.num;
      }
    }

    while (value > 21 && numAces > 0) {
      value -= 10;
      numAces -= 1;
    }

    return value;
  }

  private async runGame(
    core: Core,
    interaction: ButtonInteraction<"cached"> | ChatInputCommandInteraction<"cached">,
    bjData: BlackjackData,
    action?: string,
  ): Promise<InteractionReplyOptions & InteractionUpdateOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    const outcomes = {
      lose: {
        color: DiscordColors.Red,
        text: scripts.lose,
      },
      neutral: {
        color: DiscordColors.Grey,
        text: scripts.draw,
      },
      win: {
        color: DiscordColors.Blurple,
        text: scripts.win,
      },
    };

    if (action === "hit") {
      bjData.playerCards.push(
        this.generateCard(core, [...bjData.playerCards, ...bjData.botCards]),
      );
      bjData.turn += 1;
    } else if (action === "stand") {
      while (this.getValue(bjData.botCards) < 17) {
        bjData.botCards.push(
          this.generateCard(core, [...bjData.playerCards, ...bjData.botCards]),
        );
        bjData.turn += 1;
      }
    }

    const playerValue = this.getValue(bjData.playerCards);
    const botValue = this.getValue(bjData.botCards);
    let gameEnd = true;
    let gameResult: "lose" | "neutral" | "win" = "neutral";

    if (action === "hit") {
      if (playerValue > 21) {
        gameResult = "lose";
      } else if (playerValue === 21) {
        gameResult = "win";
      } else {
        gameEnd = false;
      }
    } else if (action === "stand") {
      if (botValue > 21 || playerValue > botValue) {
        gameResult = "win";
      } else if (playerValue < botValue) {
        gameResult = "lose";
      } else {
        gameResult = "neutral";
      }
    } else {
      gameEnd = false;
    }

    const bjDataString = [
      bjData.bet,
      bjData.playerCards.map((c) => {
        return `${c.num}${c.symbol}`;
      }).join(","),
      bjData.botCards.map((c) => {
        return `${c.num}${c.symbol}`;
      }).join(","),
      bjData.turn,
    ].join("|");

    const outcome = Math.floor(bjData.bet * RETURNS[gameResult]);
    if (gameEnd && outcome > 0) {
      await addUserWallet(interaction.user.id, outcome);
    }

    const refCmd = interaction.isChatInputCommand()
      ? `${interaction.commandName}|${interaction.options.getSubcommandGroup() ?? ""} ${interaction.options.getSubcommand()}`
      : interaction.customId.split("|").slice(1, 3).join("|");

    const firstBotCard = bjData.botCards[0];
    const botDisplay = gameEnd
      ? bjData.botCards.map((c) => {
          return `\`${c.num}${c.symbol}\``;
        }).join(" ")
      : `\`${firstBotCard?.num ?? ""}${firstBotCard?.symbol ?? ""}\` \`?\``;

    return {
      components: gameEnd
        ? []
        : [
            {
              components: [
                {
                  customId: `${interaction.user.id}|${refCmd}|hit|${bjDataString}`,
                  label: "⚔️ Hit",
                  style: ButtonStyle.Primary,
                  type: ComponentType.Button,
                },
                {
                  customId: `${interaction.user.id}|${refCmd}|stand|${bjDataString}`,
                  label: "🛡️ Stand",
                  style: ButtonStyle.Danger,
                  type: ComponentType.Button,
                },
              ],
              type: ComponentType.ActionRow,
            },
          ],
      embeds: [
        {
          color: outcomes[gameResult].color,
          description: gameEnd ? `**${outcomes[gameResult].text}**` : undefined,
          fields: [
            {
              inline: true,
              name: `${scripts.player} [${playerValue}]`,
              value: bjData.playerCards.map((c) => {
                return `\`${c.num}${c.symbol}\``;
              }).join(" "),
            },
            {
              inline: true,
              name: `${scripts.computer} [${gameEnd ? botValue : "?"}]`,
              value: botDisplay,
            },
            {
              inline: false,
              name: gameEnd ? scripts.balance : scripts.bet,
              value: gameEnd
                ? `${bjData.wallet.toLocaleString(interaction.locale)} (${gameResult === "lose" ? "-" : "+"}${(outcome > 0 ? outcome : bjData.bet).toLocaleString(interaction.locale)})`
                : bjData.bet.toLocaleString(interaction.locale),
            },
          ],
          footer: {
            text: `A = 1 or 11, J Q K = 10 | Turn ${bjData.turn}`,
          },
          title: scripts.userBlackjack(interaction.user.tag),
        },
      ],
    };
  }
}
