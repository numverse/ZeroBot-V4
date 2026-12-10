import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

export class UtilitySchoolTimetableSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows timetable information.",
        descriptionLocalizations: {
          ko: "시간표 정보를 보여줘요.",
        },
        name: "timetable",
        nameLocalizations: {
          ko: "시간표",
        },
        options: [
          {
            autocomplete: true,
            description: "School name to check timetable.",
            descriptionLocalizations: {
              ko: "시간표를 확인할 학교 이름.",
            },
            name: "school",
            nameLocalizations: {
              ko: "학교",
            },
            required: false,
            type: ApplicationCommandOptionType.String,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "school",
    });
  }

  chatInput(
    _core: Core,
    _interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    return Promise.resolve({
      content: "soon:tm:",
      flags: [MessageFlags.Ephemeral],
    });
  }
}
