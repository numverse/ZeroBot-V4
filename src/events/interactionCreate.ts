import { Events } from "discord.js";
import util from "node:util";

import { HandledInteractionError } from "~/core/handlers/shared";
import { interactionHandler } from "~/core/handlers/interactionHandler";
import { defineEvent } from "~/core/helpers/defineEvent";
import { sendLog } from "~/core/utils/discordLogger";
import { ellipsis } from "~/core/utils/string";

import { LogModel } from "~/database/models/log";

import Colors from "~/utils/colors";

export const interactionCreateEvent = defineEvent({
  name: Events.InteractionCreate,

  async execute(core, interaction) {
    if (!interaction.inCachedGuild()) {
      return;
    }

    LogModel.create({
      data: JSON.stringify(interaction.toJSON(), (_key, value: unknown) => {
        return typeof value === "bigint" ? value.toString() : value;
      }),
      uid: interaction.user.id,
    }).catch((error: unknown) => {
      core.logger.error("Failed to save interaction log:", error);
    });

    try {
      await interactionHandler(core, interaction);
    } catch (error: unknown) {
      if (error instanceof HandledInteractionError) {
        core.logger.error(error.handled, error.causeError);
        const detail = error.causeError instanceof Error
          ? error.causeError.toString()
          : util.inspect(error.causeError);
        await sendLog(core.client, {
          embeds: [
            {
              color: Colors.error,
              description: `\`\`\`\n${ellipsis(detail, 4000)}\n\`\`\``,
              title: error.handled,
            },
          ],
        });
      } else {
        core.logger.error("Event Error - interactionCreate:", error);
        const detail = error instanceof Error ? error.toString() : util.inspect(error);
        await sendLog(core.client, {
          embeds: [
            {
              color: Colors.error,
              description: `\`\`\`\n${ellipsis(detail, 4000)}\n\`\`\``,
              title: "Event Error - interactionCreate",
            },
          ],
        });
      }
    }
  },
});
