import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  Collection,
} from "discord.js";

import { UtilityColorPickerSubcommand } from "~/commands/subcommands/utility/colorPicker";
import { UtilityKeyboardSubcommand } from "~/commands/subcommands/utility/keyboard";
import { UtilitySchoolMealSubcommand } from "~/commands/subcommands/utility/school/meal";
import { UtilitySchoolTimetableSubcommand } from "~/commands/subcommands/utility/school/timetable";
import { UtilitySearchGoogleSubcommand } from "~/commands/subcommands/utility/search/google";
import { UtilitySearchYoutubeSubcommand } from "~/commands/subcommands/utility/search/youtube";
import { UtilityTranslateSubcommand } from "~/commands/subcommands/utility/translate";
import {
  BotCommand,
  type Subcommand,
} from "~/core/types/BotCommand";

export class UtilityCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Utility commands.",
        descriptionLocalizations: {
          ko: "유틸리티 명령어.",
        },
        name: "utility",
        nameLocalizations: {
          ko: "유틸리티",
        },
        options: [
          {
            description: "Search Commands",
            descriptionLocalizations: {
              ko: "검색 명령어",
            },
            name: "search",
            nameLocalizations: {
              ko: "검색",
            },
            options: [],
            type: ApplicationCommandOptionType.SubcommandGroup,
          },
          {
            description: "School Commands",
            descriptionLocalizations: {
              ko: "학교 명령어",
            },
            name: "school",
            nameLocalizations: {
              ko: "학교",
            },
            options: [],
            type: ApplicationCommandOptionType.SubcommandGroup,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      subcommands: new Collection<string, Subcommand>(),
    });

    this.registerSubcommands([
      new UtilityColorPickerSubcommand(this),
      new UtilityKeyboardSubcommand(this),
      new UtilityTranslateSubcommand(this),
      new UtilitySchoolMealSubcommand(this),
      new UtilitySchoolTimetableSubcommand(this),
      new UtilitySearchGoogleSubcommand(this),
      new UtilitySearchYoutubeSubcommand(this),
    ]);
  }
}
