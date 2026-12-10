import {
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  MessageFlags,
  type ModalSubmitInteraction,
} from "discord.js";

import type Core from "~/core/Core";
import {
  getHandlerScripts,
  HandledInteractionError,
  replyOrEdit,
  updateOrEditComponent,
} from "~/core/handlers/shared";
import { type Subcommand } from "~/core/types/BotCommand";

import { existsUser } from "~/database/repositories/userRepo";

import Colors from "~/utils/colors";
import { mentionCommand } from "~/utils/discord";

export async function handleComponentOrModal(
  core: Core,
  interaction: AnySelectMenuInteraction<"cached"> | ButtonInteraction<"cached"> | ModalSubmitInteraction<"cached">,
): Promise<void> {
  const scripts = getHandlerScripts(interaction.locale);
  const [id, rawCommandName, ...args] = interaction.customId.split("|");
  let commandName = rawCommandName ?? "";

  const command = core.commands.get(commandName);
  if (command === undefined) {
    await interaction.reply({
      embeds: [
        {
          color: Colors.error,
          title: scripts.commandNotFound,
        },
      ],
      flags: [MessageFlags.Ephemeral],
    });
    return;
  }

  let subcommand: Subcommand | undefined;
  if (command.subcommands !== undefined) {
    const subcommandName = args.shift() ?? "";
    commandName = `${commandName} ${subcommandName}`;
    subcommand = command.subcommands.get(subcommandName);
    if (subcommand === undefined) {
      throw new HandledInteractionError(
        `Subcommand Error - ${commandName}`,
        new Error(`${subcommandName}: Subcommand not found.`),
      );
    }
  }

  if (id !== interaction.user.id && id !== "all" && id !== "") {
    await interaction.reply({
      embeds: [
        {
          color: Colors.error,
          title: scripts.otherInteraction,
        },
      ],
      flags: [MessageFlags.Ephemeral],
    });
    return;
  }

  if (
    subcommand?.options?.registrationRequired === true
    || command.options?.registrationRequired === true
  ) {
    const exists = await existsUser(interaction.user.id);
    if (!exists) {
      await interaction.reply({
        embeds: [
          {
            color: Colors.error,
            description: scripts.registerWithCommand(mentionCommand(core, "account", "create")),
            title: scripts.needToRegister,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
      return;
    }
  }

  if (interaction.isButton()) {
    const handler = subcommand?.button !== undefined ? subcommand : command;
    if (handler.button === undefined) {
      return;
    }
    let response;
    try {
      response = await handler.button(core, interaction, args);
    } catch (error: unknown) {
      throw new HandledInteractionError(`Button Execution Error - ${commandName}`, error);
    }
    if (response !== undefined) {
      await updateOrEditComponent(interaction, response, `Button - ${commandName}`);
    }
    return;
  }

  if (interaction.isStringSelectMenu()) {
    const handler = subcommand?.stringSelect !== undefined ? subcommand : command;
    if (handler.stringSelect === undefined) {
      return;
    }
    let response;
    try {
      response = await handler.stringSelect(core, interaction, args);
    } catch (error: unknown) {
      throw new HandledInteractionError(`Select Menu Execution Error - ${commandName}`, error);
    }
    if (response !== undefined) {
      await updateOrEditComponent(interaction, response, `SelectMenu - ${commandName}`);
    }
    return;
  }

  if (interaction.isModalSubmit()) {
    const handler = subcommand?.modalSubmit !== undefined ? subcommand : command;
    if (handler.modalSubmit === undefined) {
      return;
    }
    let response;
    try {
      response = await handler.modalSubmit(core, interaction, args);
    } catch (error: unknown) {
      throw new HandledInteractionError(`Modal Execution Error - ${commandName}`, error);
    }
    if (response !== undefined) {
      await replyOrEdit(interaction, response, `Modal - ${commandName}`);
    }
  }
}
