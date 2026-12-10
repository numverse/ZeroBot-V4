import {
  ApplicationCommandType,
  Collection,
} from "discord.js";

import { AccountCreateSubcommand } from "~/commands/subcommands/account/create";
import { AccountDeleteSubcommand } from "~/commands/subcommands/account/delete";
import { AccountSettingsSubcommand } from "~/commands/subcommands/account/settings";
import {
  BotCommand,
  type Subcommand,
} from "~/core/types/BotCommand";

export class AccountCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Account management command.",
        descriptionLocalizations: {
          ko: "계정 관리 명령어",
        },
        name: "account",
        nameLocalizations: {
          ko: "계정",
        },
        options: [],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        cooldown: 5000,
      },
      subcommands: new Collection<string, Subcommand>(),
    });

    this.registerSubcommands([
      new AccountCreateSubcommand(this),
      new AccountDeleteSubcommand(this),
      new AccountSettingsSubcommand(this),
    ]);
  }
}
