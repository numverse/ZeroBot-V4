import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { getUser } from "~/database/repositories/gameRepo";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";

interface InventoryScripts {
  itemCount: (n: string) => string;
  userInventory: (username: string) => string;
  userInventoryEmpty: string;
}

const scriptsByLocale: Partial<Record<Locale, InventoryScripts>> = {
  "en-US": {
    itemCount: (n: string) => {
      return n;
    },
    userInventory: (username: string) => {
      return `${username}'s Inventory`;
    },
    userInventoryEmpty: "Inventory is empty.",
  },
  "ko": {
    itemCount: (n: string) => {
      return `${n} 개`;
    },
    userInventory: (username: string) => {
      return `${username}님의 인벤토리`;
    },
    userInventoryEmpty: "인벤토리가 비어있습니다.",
  },
};

export class GameInventorySubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows your current inventory.",
        descriptionLocalizations: {
          ko: "현재 인벤토리를 보여줘요.",
        },
        name: "inventory",
        nameLocalizations: {
          ko: "인벤토리",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const itemService = core.getService<ItemService>("ItemService");
    const inventory = await getUser(interaction.user.id, "inventory") ?? [];

    return {
      embeds: [
        {
          color: Colors.accent,
          description: inventory.length > 0 ? undefined : scripts.userInventoryEmpty,
          fields: inventory.map((entry) => {
            return {
              inline: false,
              name: itemService?.get(entry.id)?.getName(interaction.locale) ?? entry.id,
              value: scripts.itemCount(entry.count.toLocaleString(interaction.locale)),
            };
          }),
          title: scripts.userInventory(interaction.user.tag),
        },
      ],
    };
  }
}
