import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
} from "discord.js";

import { SUPPORT_GUILD_ID } from "~/config";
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
        guilds: [SUPPORT_GUILD_ID],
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
