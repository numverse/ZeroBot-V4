import {
  type MessageContextMenuCommandInteraction,
  MessageFlags,
  type UserContextMenuCommandInteraction,
} from "discord.js";

import type Core from "~/core/Core";
import {
  getHandlerScripts,
  HandledInteractionError,
  replyCheckFailure,
  replyOrEdit,
} from "~/core/handlers/shared";

import Colors from "~/utils/colors";

export async function handleMessageContextMenu(
  core: Core,
  interaction: MessageContextMenuCommandInteraction<"cached">,
): Promise<void> {
  const scripts = getHandlerScripts(interaction.locale);
  const command = core.commands.get(interaction.commandName);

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

  const checkResult = await command.checkExecutable(core, interaction);
  if (!checkResult.executable) {
    await replyCheckFailure(core, interaction, checkResult);
    return;
  }

  if (command.messageContextMenu === undefined) {
    return;
  }

  let response;
  try {
    response = await command.messageContextMenu(core, interaction);
  } catch (error: unknown) {
    throw new HandledInteractionError(
      `MessageContextMenu Execution Error - ${interaction.commandName}`,
      error,
    );
  }

  if (response !== undefined) {
    await replyOrEdit(interaction, response, `MessageContextMenu - ${interaction.commandName}`);
  }
}

export async function handleUserContextMenu(
  core: Core,
  interaction: UserContextMenuCommandInteraction<"cached">,
): Promise<void> {
  const scripts = getHandlerScripts(interaction.locale);
  const command = core.commands.get(interaction.commandName);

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

  const checkResult = await command.checkExecutable(core, interaction);
  if (!checkResult.executable) {
    await replyCheckFailure(core, interaction, checkResult);
    return;
  }

  if (command.userContextMenu === undefined) {
    return;
  }

  let response;
  try {
    response = await command.userContextMenu(core, interaction);
  } catch (error: unknown) {
    throw new HandledInteractionError(
      `UserContextMenu Execution Error - ${interaction.commandName}`,
      error,
    );
  }

  if (response !== undefined) {
    await replyOrEdit(interaction, response, `UserContextMenu - ${interaction.commandName}`);
  }
}
