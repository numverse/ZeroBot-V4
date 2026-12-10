import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import { formatFarmCrops } from "~/commands/subcommands/game/farm/status";
import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import {
  addUserInventory,
  getUser,
  setUser,
} from "~/database/repositories/gameRepo";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";

interface FarmHarvestScripts {
  noHarvest: string;
  noLand: string;
}

const scriptsByLocale: Partial<Record<Locale, FarmHarvestScripts>> = {
  "en-US": {
    noHarvest: "There's no crop to harvest.",
    noLand: "You don't have any land.",
  },
  "ko": {
    noHarvest: "수확할 작물이 없어요.",
    noLand: "가지고 있는 땅이 없어요.",
  },
};

export class GameFarmHarvestSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Harvest the fully grown crops in your farm.",
        descriptionLocalizations: {
          ko: "농장에 다 자란 작물을 수확해요.",
        },
        name: "harvest",
        nameLocalizations: {
          ko: "수확",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "farm",
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const itemService = core.getService<ItemService>("ItemService");
    const farmData = await getUser(interaction.user.id, "farm");

    if (farmData === undefined) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.noLand,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const farm = [...farmData];
    const harvests: Record<string, number> = {};

    for (const [index, slot] of farm.entries()) {
      if (slot.crop === "none") {
        continue;
      }

      const cropInfo = itemService?.get(slot.crop)?.farm;
      if (cropInfo === undefined) {
        throw new Error(`${slot.crop}: crop info not found`);
      }

      if (Date.now() - slot.plantedAt >= cropInfo.time) {
        const yieldCount = core.utils.math.randomInRange(cropInfo.harvest.min, cropInfo.harvest.max);
        harvests[cropInfo.harvest.id] = (harvests[cropInfo.harvest.id] ?? 0) + yieldCount;
        farm[index] = {
          crop: "none",
          plantedAt: 0,
        };
      }
    }

    const harvestCrops = Object.keys(harvests);
    const cropText = formatFarmCrops(farm, itemService, interaction.locale, "> ");

    if (harvestCrops.length === 0) {
      return {
        embeds: [
          {
            color: Colors.error,
            description: cropText,
            title: scripts.noHarvest,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    for (const crop of harvestCrops) {
      const amount = harvests[crop] ?? 0;
      await addUserInventory(interaction.user.id, crop, amount, true);
    }

    await setUser(interaction.user.id, {
      farm,
    });

    const summary = harvestCrops
      .map((crop) => {
        const name = itemService?.get(crop)?.getName(interaction.locale) ?? crop;
        const amount = (harvests[crop] ?? 0).toLocaleString(interaction.locale);
        return `**${name}**: **${amount}**`;
      })
      .join("\n");

    return {
      embeds: [
        {
          color: Colors.accent,
          description: `${summary}\n${cropText}`,
        },
      ],
      flags: [MessageFlags.Ephemeral],
    };
  }
}
