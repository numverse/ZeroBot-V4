import {
  ApplicationCommandType,
  Collection,
} from "discord.js";

import { MinigamePirateRouletteSubcommand } from "~/commands/subcommands/minigame/pirateRoulette";
import { MinigameTictactoeSubcommand } from "~/commands/subcommands/minigame/tictactoe";
import {
  BotCommand,
  type Subcommand,
} from "~/core/types/BotCommand";

export class MinigameCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Minigame commands.",
        descriptionLocalizations: {
          ko: "미니게임 명령어.",
        },
        name: "minigame",
        nameLocalizations: {
          ko: "미니게임",
        },
        options: [],
        type: ApplicationCommandType.ChatInput,
      },
      subcommands: new Collection<string, Subcommand>(),
    });

    this.registerSubcommands([
      new MinigamePirateRouletteSubcommand(this),
      new MinigameTictactoeSubcommand(this),
    ]);
  }
}
