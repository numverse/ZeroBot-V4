import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
} from "discord.js";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

export class TestCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "test command.",
        name: "test",
        options: [
          {
            description: "test",
            name: "user",
            required: false,
            type: ApplicationCommandOptionType.User,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        guilds: [process.env["SUPPORT_GUILD_ID"] ?? "678566031874064394"],
        whitelist: ["532239959281893397"],
      },
    });
  }

  chatInput(
    _core: Core,
    _interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    return Promise.resolve({
      content: "Test command works!",
    });
  }
}
