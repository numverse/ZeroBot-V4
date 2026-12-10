import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  type ChatInputCommandInteraction,
  type InteractionEditReplyOptions,
  type InteractionReplyOptions,
  MessageFlags,
} from "discord.js";
import util from "node:util";

import { SUPPORT_GUILD_ID } from "~/config";
import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";
import { ellipsis } from "~/core/utils/string";

import Colors from "~/utils/colors";

export class EvalCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Evaluate the code(TS).",
        name: "eval",
        options: [
          {
            description: "The code to evaluate.",
            name: "code",
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "Whether to not send the output to the channel.",
            name: "silent",
            required: false,
            type: ApplicationCommandOptionType.Boolean,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        guilds: [SUPPORT_GUILD_ID],
        whitelist: ["532239959281893397", "656348235203477513"],
      },
    });
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions> {
    const code = interaction.options.getString("code", true);
    const silent = interaction.options.getBoolean("silent", false) ?? true;

    await interaction.deferReply({
      flags: silent ? [MessageFlags.Ephemeral] : undefined,
    });

    const startTime = performance.now();
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const rawResult = await eval(code);
      const output = typeof rawResult === "string"
        ? `"${rawResult}"`
        : util.inspect(rawResult, {
            depth: 1,
          });

      return {
        embeds: [
          {
            color: Colors.accent,
            fields: [
              {
                inline: false,
                name: "Input",
                value: `\`\`\`ts\n${ellipsis(code, 1000)}\`\`\``,
              },
              {
                inline: false,
                name: "Output",
                value: `\`\`\`js\n${ellipsis(output, 1000)}\`\`\``,
              },
            ],
            footer: {
              text: `${(performance.now() - startTime).toFixed(1)}ms`,
            },
            title: "Eval",
          },
        ],
      };
    } catch (error: unknown) {
      const errorStr = error instanceof Error
        ? (error.stack ?? error.message)
        : String(error);

      return {
        embeds: [
          {
            color: Colors.error,
            fields: [
              {
                inline: false,
                name: "Input",
                value: `\`\`\`ts\n${ellipsis(code, 1000)}\`\`\``,
              },
              {
                inline: false,
                name: "Output",
                value: `\`\`\`js\n${errorStr.length > 1000 ? `${errorStr.slice(0, 1000)}\n\n...` : errorStr}\`\`\``,
              },
            ],
            footer: {
              text: `${(performance.now() - startTime).toFixed(1)}ms`,
            },
            title: "Eval Error",
          },
        ],
      };
    }
  }
}
