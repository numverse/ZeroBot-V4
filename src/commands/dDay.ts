import {
  type ApplicationCommandOptionChoiceData,
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type AutocompleteInteraction,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
} from "discord.js";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import { type IUserSchedule } from "~/database/models/user";
import {
  getUser,
  setUserSchedule,
} from "~/database/repositories/userRepo";

import Colors from "~/utils/colors";
import { mentionCommand } from "~/utils/discord";

interface DDayScripts {
  invalidDateFormatEntered: string;
  invalidDateFormatEnteredDescription: () => string;
  notExistDDay: (index: number) => string;
}

const scriptsByLocale: Partial<Record<Locale, DDayScripts>> = {
  "en-US": {
    invalidDateFormatEntered: "Invalid date format entered.",
    invalidDateFormatEnteredDescription: () => {
      return `Please enter it in \`YYYY-MM-DD\` format.\nEx) \`${new Date().getUTCFullYear()}-06-24\``;
    },
    notExistDDay: (index: number) => {
      return `The ${index}th D-Day does not exist.`;
    },
  },
  "ko": {
    invalidDateFormatEntered: "잘못된 날짜 포맷이 입력되었어요.",
    invalidDateFormatEnteredDescription: () => {
      return `\`YYYY-MM-DD\`의 형태로 입력해주세요.\n예시) \`${new Date().getUTCFullYear()}-06-24\``;
    },
    notExistDDay: (index: number) => {
      return `${index}번째 디데이가 존재하지 않아요.`;
    },
  },
};

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function buildDDayPayload(
  core: Core,
  userId: string,
  commandName: string,
  schedules: IUserSchedule[],
): InteractionEditReplyOptions & InteractionUpdateOptions {
  const kst = Date.now() + KST_OFFSET_MS;

  return {
    components: [
      {
        components: [
          {
            customId: `${userId}|${commandName}|refresh`,
            disabled: schedules.length === 0,
            emoji: "🔄",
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
        description: schedules.length > 0 ? undefined : mentionCommand(core, "d-day", "add"),
        fields: schedules.length > 0
          ? schedules.map((schedule, index) => {
              const daysDiff = Math.ceil((schedule.date - kst) / DAY_MS);
              const dDayLabel = daysDiff === 0 ? "day" : String(daysDiff);
              return {
                inline: false,
                name: `${index + 1}) ${schedule.name ?? ""}`,
                value: `<t:${Math.round(schedule.date / 1000)}:D> (<t:${Math.round(schedule.date / 1000)}:R>)\n\`D-${dDayLabel}\``.replace("--", "+"),
              };
            })
          : undefined,
        title: "D-Day",
      },
    ],
  };
}

export class DDayCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Shows the D-Days.",
        descriptionLocalizations: {
          ko: "저장된 디데이를 보여줘요.",
        },
        name: "d-day",
        nameLocalizations: {
          ko: "디데이",
        },
        options: [
          {
            description: "Add a D-Day.",
            descriptionLocalizations: {
              ko: "디데이를 추가해요.",
            },
            name: "add",
            nameLocalizations: {
              ko: "추가",
            },
            options: [
              {
                description: "The name of the D-Day.",
                descriptionLocalizations: {
                  ko: "디데이의 이름",
                },
                maxLength: 50,
                name: "name",
                nameLocalizations: {
                  ko: "이름",
                },
                required: true,
                type: ApplicationCommandOptionType.String,
              },
              {
                description: "The date of the D-Day. (YYYY-MM-DD)",
                descriptionLocalizations: {
                  ko: "디데이의 날짜 (YYYY-MM-DD)",
                },
                name: "date",
                nameLocalizations: {
                  ko: "날짜",
                },
                required: true,
                type: ApplicationCommandOptionType.String,
              },
            ],
            type: ApplicationCommandOptionType.Subcommand,
          },
          {
            description: "Remove a D-Day.",
            descriptionLocalizations: {
              ko: "디데이를 삭제해요.",
            },
            name: "remove",
            nameLocalizations: {
              ko: "삭제",
            },
            options: [
              {
                autocomplete: true,
                description: "The index of the D-Day to remove.",
                descriptionLocalizations: {
                  ko: "삭제할 디데이의 인덱스",
                },
                name: "index",
                nameLocalizations: {
                  ko: "인덱스",
                },
                required: true,
                type: ApplicationCommandOptionType.Integer,
              },
            ],
            type: ApplicationCommandOptionType.Subcommand,
          },
          {
            description: "List of D-Days.",
            descriptionLocalizations: {
              ko: "디데이 목록을 보여줘요.",
            },
            name: "list",
            nameLocalizations: {
              ko: "목록",
            },
            type: ApplicationCommandOptionType.Subcommand,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        cooldown: 5000,
        registrationRequired: true,
      },
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    await interaction.deferReply();

    const dDayData = await getUser(interaction.user.id, "d_day");
    let schedules = [...(dDayData?.schedules ?? [])];

    switch (interaction.options.getSubcommand()) {
      case "add": {
        const name = interaction.options.getString("name", true);
        const date = new Date(interaction.options.getString("date", true));
        if (Number.isNaN(date.getTime())) {
          return {
            embeds: [
              {
                color: Colors.error,
                description: scripts.invalidDateFormatEnteredDescription(),
                title: scripts.invalidDateFormatEntered,
              },
            ],
          };
        }
        schedules.push({
          date: date.getTime(),
          name,
        });
        schedules = schedules.toSorted((a, b) => {
          return a.date - b.date;
        });
        await setUserSchedule(interaction.user.id, schedules);
        break;
      }
      case "remove": {
        const index = interaction.options.getInteger("index", true);
        if (index < 0 || index >= schedules.length) {
          return {
            embeds: [
              {
                color: Colors.error,
                title: scripts.notExistDDay(index),
              },
            ],
          };
        }
        schedules.splice(index, 1);
        await setUserSchedule(interaction.user.id, schedules);
        break;
      }
      default: {
        break;
      }
    }

    return buildDDayPayload(core, interaction.user.id, interaction.commandName, schedules);
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
  ): Promise<InteractionUpdateOptions> {
    const dDayData = await getUser(interaction.user.id, "d_day");
    const schedules = dDayData?.schedules ?? [];
    return buildDDayPayload(core, interaction.user.id, this.data.name, schedules);
  }

  async autocomplete(
    _core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]> {
    const dDayData = await getUser(interaction.user.id, "d_day");
    const schedules = dDayData?.schedules ?? [];

    return schedules.map((schedule, index) => {
      const formattedDate = new Date(schedule.date).toLocaleDateString(interaction.locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      return {
        name: `${schedule.name ?? ""} (${formattedDate})`,
        value: index,
      };
    });
  }
}
