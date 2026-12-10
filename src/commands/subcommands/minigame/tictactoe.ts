import {
  type ActionRowData,
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
  type MessageActionRowComponentData,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface TicTacToeScripts {
  draw: string;
  gameTitle: string;
  notParticipant: string;
  participantsFieldName: string;
  userTurn: (username: string) => string;
  userVictory: (username: string) => string;
  waitForOpponent: string;
  waitYourTurn: string;
}

const scriptsByLocale: Partial<Record<Locale, TicTacToeScripts>> = {
  "en-US": {
    draw: "Draw!",
    gameTitle: "Tic-Tac-Toe",
    notParticipant: "You are not a participant.",
    participantsFieldName: "Participants",
    userTurn: (username: string) => {
      return `${username}'s turn.`;
    },
    userVictory: (username: string) => {
      return `${username} won!`;
    },
    waitForOpponent: "Waiting for opponent.",
    waitYourTurn: "Please wait your turn.",
  },
  "ko": {
    draw: "무승부예요!",
    gameTitle: "틱택토",
    notParticipant: "당신은 참가자가 아니에요.",
    participantsFieldName: "참가자",
    userTurn: (username: string) => {
      return `${username}님의 차례예요.`;
    },
    userVictory: (username: string) => {
      return `${username}님이 이겼어요!`;
    },
    waitForOpponent: "상대방을 기다리는 중이에요.",
    waitYourTurn: "차례를 기다려주세요.",
  },
};

const EMPTY_EMOJI = "<:toomyeong:851385935282700310>";
const SYMBOLS = ["❌", "⭕"] as const;

export class MinigameTictactoeSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Starts a tic-tac-toe game.",
        descriptionLocalizations: {
          ko: "틱택토 게임을 시작합니다.",
        },
        name: "tictactoe",
        nameLocalizations: {
          ko: "틱택토",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const commandName = interaction.commandName;
    const subcommandName = interaction.options.getSubcommand();
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    const emptyBoard = [
      [Number.NaN, Number.NaN, Number.NaN],
      [Number.NaN, Number.NaN, Number.NaN],
      [Number.NaN, Number.NaN, Number.NaN],
    ];

    return Promise.resolve({
      components: this.getBoard(commandName, subcommandName, emptyBoard),
      embeds: [
        {
          color: Colors.accent,
          description: scripts.userTurn(`<@${interaction.user.id}>(❌)`),
          fields: [
            {
              inline: true,
              name: scripts.participantsFieldName,
              value: `__<@${interaction.user.id}>__`,
            },
          ],
          title: scripts.gameTitle,
        },
      ],
    });
  }

  async button(
    _core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions | void> {
    const embed = interaction.message.embeds[0];
    const players = embed?.fields[0]?.value.match(/\d+/g) ?? [];
    const turn = embed?.description?.includes("❌") === true ? 0 : 1;
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    if (!players.includes(interaction.user.id) && players.length !== 1) {
      await interaction.reply({
        embeds: [
          {
            color: Colors.error,
            title: scripts.notParticipant,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
      return;
    }

    const [, commandName = "", subcommandName = ""] = interaction.customId.split("|");

    if (players[turn] !== undefined && interaction.user.id !== players[turn]) {
      await interaction.reply({
        embeds: [
          {
            color: Colors.error,
            title: scripts.waitYourTurn,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
      return;
    }

    players[turn] ??= interaction.user.id;
    const board: number[][] = interaction.message.components.map((row) => {
      const comps = "components" in row ? row.components : [];
      return comps.map((btn) => {
        const btnArgs = (btn.customId ?? "").split("|");
        if (btnArgs[3] === args[0]) {
          return turn;
        }
        return btnArgs[4] === undefined ? Number.NaN : Number(btnArgs[4]);
      });
    });

    if (this.isWin(board, turn)) {
      return {
        components: this.getBoard(commandName, subcommandName, board, true),
        embeds: [
          {
            color: Colors.accent,
            description: scripts.userVictory(`<@${players[turn]}>(${SYMBOLS[turn]})`),
            fields: [
              {
                inline: true,
                name: scripts.participantsFieldName,
                value: players.map((v) => {
                  return `<@${v}>`;
                }).join(" vs "),
              },
            ],
            title: scripts.gameTitle,
          },
        ],
      };
    }

    if (board.some((row) => {
      return row.some((cell) => {
        return Number.isNaN(cell);
      });
    })) {
      const nextTurn = turn === 0 ? 1 : 0;
      return {
        components: this.getBoard(commandName, subcommandName, board),
        embeds: [
          {
            color: Colors.accent,
            description: players.length === 1
              ? scripts.waitForOpponent
              : scripts.userTurn(`<@${players[nextTurn] ?? ""}>(${SYMBOLS[nextTurn]})`),
            fields: [
              {
                inline: true,
                name: scripts.participantsFieldName,
                value: players
                  .map((v, i) => {
                    return i === turn ? `<@${v}>` : `__<@${v}>__`;
                  })
                  .join(" vs "),
              },
            ],
            title: scripts.gameTitle,
          },
        ],
      };
    }

    return {
      components: this.getBoard(commandName, subcommandName, board),
      embeds: [
        {
          color: Colors.accent,
          description: scripts.draw,
          fields: [
            {
              inline: true,
              name: scripts.participantsFieldName,
              value: players.map((v) => {
                return `<@${v}>`;
              }).join(" vs "),
            },
          ],
          title: scripts.gameTitle,
        },
      ],
    };
  }

  private getBoard(
    commandName: string,
    subcommandName: string,
    board: number[][],
    isEnd = false,
  ): ActionRowData<MessageActionRowComponentData>[] {
    return board.map((row, i) => {
      return {
        components: row.map((cell, j): MessageActionRowComponentData => {
          const placed = Number.isNaN(cell) ? "" : String(cell);
          return {
            customId: `all|${commandName}|${subcommandName}|${3 * i + j}${placed === "" ? "" : `|${placed}`}`,
            disabled: !Number.isNaN(cell) || isEnd,
            emoji: SYMBOLS[cell] ?? EMPTY_EMOJI,
            style: ButtonStyle.Primary,
            type: ComponentType.Button,
          };
        }),
        type: ComponentType.ActionRow,
      };
    });
  }

  private isWin(board: number[][], turn: number): boolean {
    for (let i = 0; i < 3; i++) {
      if (board[i]?.[0] === turn && board[i]?.[1] === turn && board[i]?.[2] === turn) {
        return true;
      }
      if (board[0]?.[i] === turn && board[1]?.[i] === turn && board[2]?.[i] === turn) {
        return true;
      }
    }
    if (board[0]?.[0] === turn && board[1]?.[1] === turn && board[2]?.[2] === turn) {
      return true;
    }
    if (board[0]?.[2] === turn && board[1]?.[1] === turn && board[2]?.[0] === turn) {
      return true;
    }
    return false;
  }
}
