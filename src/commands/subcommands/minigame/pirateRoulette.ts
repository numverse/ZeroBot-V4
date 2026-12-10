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

interface PirateRouletteScripts {
  endInUserTurn: (username: string) => string;
  gameIsFull: string;
  gameTitle: string;
  joinButtonLabel: string;
  notParticipant: string;
  participantsFieldName: string;
  pleaseStartGame: string;
  rotateButtonLabel: string;
  startButtonLabel: string;
  userTurn: (username: string) => string;
  waitYourTurn: string;
  youHaveAlreadyJoined: string;
}

const scriptsByLocale: Partial<Record<Locale, PirateRouletteScripts>> = {
  "en-US": {
    endInUserTurn: (username: string) => {
      return `Ended in ${username}'s turn.`;
    },
    gameIsFull: "Game is full.",
    gameTitle: "Pirate Roulette",
    joinButtonLabel: "Join",
    notParticipant: "You are not a participant.",
    participantsFieldName: "Players",
    pleaseStartGame: "Please start the game.",
    rotateButtonLabel: "Turn it to the back.",
    startButtonLabel: "Start",
    userTurn: (username: string) => {
      return `${username}'s turn.`;
    },
    waitYourTurn: "Please wait your turn.",
    youHaveAlreadyJoined: "You've already participated.",
  },
  "ko": {
    endInUserTurn: (username: string) => {
      return `${username}님의 차례에서 끝났어요.`;
    },
    gameIsFull: "인원이 가득찼어요.",
    gameTitle: "해적 룰렛",
    joinButtonLabel: "참가",
    notParticipant: "당신은 참가자가 아니에요.",
    participantsFieldName: "참가자",
    pleaseStartGame: "게임을 시작해주세요.",
    rotateButtonLabel: "뒷면으로 돌리기",
    startButtonLabel: "시작",
    userTurn: (username: string) => {
      return `${username}님의 차례에요.`;
    },
    waitYourTurn: "차례를 기다려주세요.",
    youHaveAlreadyJoined: "이미 참가 중이에요.",
  },
};

const EMPTY_EMOJI = "<:toomyeong:851385935282700310>";

export class MinigamePirateRouletteSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Starts a pirate roulette game.",
        descriptionLocalizations: {
          ko: "해적룰렛 게임을 시작합니다.",
        },
        name: "pirate-roulette",
        nameLocalizations: {
          ko: "해적룰렛",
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
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    return Promise.resolve({
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${commandName}|${this.data.name}|start`,
              label: scripts.startButtonLabel,
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `all|${commandName}|${this.data.name}|join`,
              label: scripts.joinButtonLabel,
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              inline: true,
              name: scripts.participantsFieldName,
              value: `<@${interaction.user.id}>`,
            },
          ],
          title: scripts.gameTitle,
        },
      ],
    });
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions | void> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const embedField = interaction.message.embeds[0]?.fields[0];
    const participants = embedField?.value.match(/\d+/g) ?? [];
    const [, commandName = "", subcommandName = ""] = interaction.customId.split("|");
    const action = args[0] ?? "";

    if (action === "start") {
      const shuffled = core.utils.math.shuffleArray(participants);
      const first = shuffled.shift() ?? "";

      return {
        components: [
          ...this.getBoard(
            commandName,
            subcommandName,
            Array.from({
              length: 10,
            }, () => {
              return ["0", "0"] as [string, string];
            }),
          ),
          {
            components: [
              {
                customId: `all|${commandName}|${subcommandName}|rotate`,
                emoji: "🔄",
                label: scripts.rotateButtonLabel,
                style: ButtonStyle.Secondary,
                type: ComponentType.Button,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
        embeds: [
          {
            color: Colors.accent,
            description: scripts.userTurn(`<@${first}>`),
            fields: [
              {
                inline: true,
                name: scripts.participantsFieldName,
                value: `__<@${first}>__ ${shuffled.map((v) => {
                  return `<@${v}>`;
                }).join(" ")}`,
              },
            ],
            footer: {
              text: `20 remain • 5% • ${core.client.user?.username ?? ""}`,
            },
            image: {
              url: "https://cdn.discordapp.com/attachments/843156045865418752/973202912727683152/PirateRoulette.png",
            },
            title: scripts.gameTitle,
          },
        ],
      };
    }

    if (action === "join") {
      if (participants.includes(interaction.user.id)) {
        await interaction.reply({
          embeds: [
            {
              color: Colors.error,
              title: scripts.youHaveAlreadyJoined,
            },
          ],
          flags: [MessageFlags.Ephemeral],
        });
        return;
      }

      if (participants.length < 6) {
        participants.push(interaction.user.id);
        return {
          embeds: [
            {
              color: Colors.accent,
              description: participants.length === 5
                ? `${scripts.gameIsFull}\n${scripts.pleaseStartGame}`
                : undefined,
              fields: [
                {
                  inline: true,
                  name: scripts.participantsFieldName,
                  value: `<@${participants.join("> <@")}>`,
                },
              ],
              title: scripts.gameTitle,
            },
          ],
        };
      }

      await interaction.reply({
        embeds: [
          {
            color: Colors.error,
            footer: {
              text: `Game Is Full • ${core.client.user?.username ?? ""}`,
            },
            title: scripts.gameIsFull,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
      return;
    }

    const turnMatch = embedField?.value.match(/__\D+\d+\D+__/);
    const turn = (turnMatch?.[0] ?? "").replaceAll(/\D+/g, "");

    if (!participants.includes(interaction.user.id)) {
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

    if (turn !== interaction.user.id) {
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

    const row0 = interaction.message.components[0];
    const row1 = interaction.message.components[1];
    const rowComponents = [
      ...(row0 !== undefined && "components" in row0 ? row0.components : []),
      ...(row1 !== undefined && "components" in row1 ? row1.components : []),
    ];

    if (action.startsWith("knife")) {
      let nextIndex = participants.indexOf(turn) + 1;
      if (nextIndex > participants.length - 1) {
        nextIndex = 0;
      }

      const board = rowComponents.map((comp): [string, string] => {
        const parts = (comp.customId ?? "").split("|").slice(-2);
        return [parts[0] ?? "0", parts[1] ?? "0"];
      });
      const knifeIndex = Number.parseInt(action.slice(5), 10);
      const cell = board[knifeIndex];
      if (cell !== undefined) {
        cell[0] = "1";
      }

      let remain = 20;
      for (const [front, back] of board) {
        remain -= Number(front) + Number(back);
      }
      const isJump = Math.random() * 100 < (1 / (remain + 1)) * 100;

      return {
        components: isJump
          ? []
          : [
              ...this.getBoard(commandName, subcommandName, board),
              {
                components: [
                  {
                    customId: `all|${commandName}|${subcommandName}|flip`,
                    emoji: "🔄",
                    label: scripts.rotateButtonLabel,
                    style: ButtonStyle.Secondary,
                    type: ComponentType.Button,
                  },
                ],
                type: ComponentType.ActionRow,
              },
            ],
        embeds: [
          {
            color: Colors.accent,
            description: isJump
              ? scripts.endInUserTurn(`<@${interaction.user.id}>`)
              : scripts.userTurn(`<@${participants[nextIndex] ?? ""}>`),
            fields: [
              {
                inline: true,
                name: scripts.participantsFieldName,
                value: participants
                  .map((v, i) => {
                    return i === nextIndex && !isJump ? `__<@${v}>__` : `<@${v}>`;
                  })
                  .join(" "),
              },
            ],
            footer: {
              text: isJump
                ? `END • ${core.client.user?.username ?? ""}`
                : `${remain} remain • ${((1 / remain) * 100).toFixed(2)}% • ${core.client.user?.username ?? ""}`,
            },
            image: {
              url: isJump
                ? "https://cdn.discordapp.com/attachments/843156045865418752/973202912425680906/PirateRouletteJump.png"
                : "https://cdn.discordapp.com/attachments/843156045865418752/973202912727683152/PirateRoulette.png",
            },
            title: scripts.gameTitle,
          },
        ],
      };
    }

    const rotatedBoard = rowComponents.map((comp): [string, string] => {
      const parts = (comp.customId ?? "").split("|").slice(-2);
      return [parts[1] ?? "0", parts[0] ?? "0"];
    });

    return {
      components: [
        ...this.getBoard(commandName, subcommandName, rotatedBoard),
        {
          components: [
            {
              customId: `all|${commandName}|${subcommandName}|rotate`,
              emoji: "🔄",
              label: scripts.rotateButtonLabel,
              style: ButtonStyle.Secondary,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
    };
  }

  private getBoard(
    commandName: string,
    subcommandName: string,
    board: [string, string][],
  ): ActionRowData<MessageActionRowComponentData>[] {
    const buttons: MessageActionRowComponentData[] = board.map(([front, back], i) => {
      return {
        customId: `all|${commandName}|${subcommandName}|knife${i}|${front}|${back}`,
        disabled: front === "1",
        emoji: front === "1" ? "🗡️" : EMPTY_EMOJI,
        style: ButtonStyle.Primary,
        type: ComponentType.Button,
      };
    });

    return [
      {
        components: buttons.slice(0, 5),
        type: ComponentType.ActionRow,
      },
      {
        components: buttons.slice(5, 10),
        type: ComponentType.ActionRow,
      },
    ];
  }
}
