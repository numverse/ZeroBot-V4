import {
  ApplicationCommandType,
  Collection,
} from "discord.js";

import { MemeBluearchiveLogoSubcommand } from "~/commands/subcommands/meme/bluearchiveLogo";
import { MemeChillGuySubcommand } from "~/commands/subcommands/meme/chillGuy";
import { MemeMagicConchSubcommand } from "~/commands/subcommands/meme/magicConch";
import { MemePetpetSubcommand } from "~/commands/subcommands/meme/petpet";
import { MemeShipSubcommand } from "~/commands/subcommands/meme/ship";
import {
  BotCommand,
  type Subcommand,
} from "~/core/types/BotCommand";

export class MemeCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Meme commands.",
        descriptionLocalizations: {
          ko: "밈 명령어.",
        },
        name: "meme",
        nameLocalizations: {
          ko: "밈",
        },
        options: [],
        type: ApplicationCommandType.ChatInput,
      },
      subcommands: new Collection<string, Subcommand>(),
    });

    this.registerSubcommands([
      new MemeBluearchiveLogoSubcommand(this),
      new MemeChillGuySubcommand(this),
      new MemeMagicConchSubcommand(this),
      new MemePetpetSubcommand(this),
      new MemeShipSubcommand(this),
    ]);
  }
}
