import { type Interaction } from "discord.js";

import type Core from "~/core/Core";
import { handleAutocomplete } from "~/core/handlers/autocomplete";
import { handleChatInput } from "~/core/handlers/chatInput";
import { handleComponentOrModal } from "~/core/handlers/component";
import {
  handleMessageContextMenu,
  handleUserContextMenu,
} from "~/core/handlers/contextMenu";

export async function interactionHandler(
  core: Core,
  interaction: Interaction<"cached">,
): Promise<void> {
  if (interaction.isChatInputCommand()) {
    await handleChatInput(core, interaction);
    return;
  }
  if (interaction.isMessageContextMenuCommand()) {
    await handleMessageContextMenu(core, interaction);
    return;
  }
  if (interaction.isUserContextMenuCommand()) {
    await handleUserContextMenu(core, interaction);
    return;
  }
  if (interaction.isMessageComponent() || interaction.isModalSubmit()) {
    await handleComponentOrModal(core, interaction);
    return;
  }
  if (interaction.isAutocomplete()) {
    try {
      await handleAutocomplete(core, interaction);
    } catch {
      // Autocomplete timeouts or expired tokens are non-fatal
    }
  }
}
