import {
  type ChatInputCommandInteraction,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import {
  getHandlerScripts,
  HandledInteractionError,
  replyCheckFailure,
  replyOrEdit,
} from "~/core/handlers/shared";
import { type Subcommand } from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

export async function handleChatInput(
  core: Core,
  interaction: ChatInputCommandInteraction<"cached">,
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

  const subcommandGroup = interaction.options.getSubcommandGroup(false);
  const subcommandName = interaction.options.getSubcommand(false);
  const commandFullName = [
    interaction.commandName,
    subcommandGroup,
    subcommandName,
  ]
    .filter((part) => {
      return part !== null && part !== "";
    })
    .join(" ")
    .trim();

  let subcommand: Subcommand | undefined;
  if (command.subcommands !== undefined) {
    const key = subcommandGroup !== null && subcommandGroup !== ""
      ? `${subcommandGroup} ${subcommandName ?? ""}`
      : (subcommandName ?? "");
    subcommand = command.subcommands.get(key);
    if (subcommand === undefined) {
      throw new HandledInteractionError(
        `Subcommand Error - ${commandFullName}`,
        new Error("Subcommand not found."),
      );
    }
  }

  const target = subcommand ?? command;
  const checkResult = await target.checkExecutable(core, interaction);
  if (!checkResult.executable) {
    await replyCheckFailure(core, interaction, checkResult);
    return;
  }

  if (target.chatInput === undefined) {
    return;
  }

  let response;
  try {
    response = await target.chatInput(core, interaction);
  } catch (error: unknown) {
    throw new HandledInteractionError(`Command Execution Error - ${commandFullName}`, error);
  }

  if (response !== undefined) {
    await replyOrEdit(interaction, response, `Command - ${commandFullName}`);
  }
}
