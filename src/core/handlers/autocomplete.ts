import { type AutocompleteInteraction } from "discord.js";

import type Core from "~/core/Core";
import { HandledInteractionError } from "~/core/handlers/shared";
import { type Subcommand } from "~/core/types/BotCommand";

export async function handleAutocomplete(
  core: Core,
  interaction: AutocompleteInteraction<"cached">,
): Promise<void> {
  const command = core.commands.get(interaction.commandName);
  if (command === undefined) {
    return;
  }

  let subcommand: Subcommand | undefined;
  if (command.subcommands !== undefined) {
    const subcommandGroup = interaction.options.getSubcommandGroup(false);
    const subcommandName = interaction.options.getSubcommand(false) ?? "";
    const key = subcommandGroup !== null && subcommandGroup !== ""
      ? `${subcommandGroup} ${subcommandName}`
      : subcommandName;
    subcommand = command.subcommands.get(key);
  }

  const handler = subcommand?.autocomplete !== undefined ? subcommand : command;
  if (handler.autocomplete === undefined) {
    return;
  }

  let choices;
  try {
    choices = await handler.autocomplete(core, interaction);
  } catch (error: unknown) {
    throw new HandledInteractionError(
      `AutoComplete Execution Error - ${interaction.commandName}`,
      error,
    );
  }

  try {
    await interaction.respond(choices);
  } catch (error: unknown) {
    throw new HandledInteractionError(
      `AutoComplete Respond Error - ${interaction.commandName}`,
      error,
    );
  }
}
