import {
  type ApplicationCommandOptionChoiceData,
  ApplicationCommandOptionType,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import {
  getUser,
  hasUserInventory,
  setUser,
} from "~/database/repositories/gameRepo";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";

interface FarmPlantScripts {
  notHaveAnySeeds: string;
  notHaveSeeds: (seeds: string) => string;
  notSeed: string;
  plantedNCrops: (crop: string, count: number) => string;
}

const scriptsByLocale: Partial<Record<Locale, FarmPlantScripts>> = {
  "en-US": {
    notHaveAnySeeds: "You don't have any seeds.",
    notHaveSeeds: (seeds: string) => {
      return `You don't have **${seeds}**.`;
    },
    notSeed: "It's not a seed.",
    plantedNCrops: (crop: string, count: number) => {
      return `Planted **${count}** **${crop}**.`;
    },
  },
  "ko": {
    notHaveAnySeeds: "가지고 있는 씨앗이 없어요.",
    notHaveSeeds: (seeds: string) => {
      return `**${seeds}**을(를) 가지고 있지 않아요.`;
    },
    notSeed: "씨앗이 아니에요.",
    plantedNCrops: (crop: string, count: number) => {
      return `**${crop}**을 **${count}**개 심었어요.`;
    },
  },
};

export class GameFarmPlantSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Plant a seed in the farm.",
        descriptionLocalizations: {
          ko: "농장에 씨앗을 심어요.",
        },
        name: "plant",
        nameLocalizations: {
          ko: "심기",
        },
        options: [
          {
            autocomplete: true,
            description: "The crop to plant.",
            descriptionLocalizations: {
              ko: "심을 작물",
            },
            name: "crop",
            nameLocalizations: {
              ko: "작물",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "The amount of seeds to plant.",
            descriptionLocalizations: {
              ko: "심을 씨앗의 수량",
            },
            minValue: 1,
            name: "amount",
            nameLocalizations: {
              ko: "수량",
            },
            required: true,
            type: ApplicationCommandOptionType.Integer,
          },
        ],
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
    const crop = interaction.options.getString("crop", true);
    const item = itemService?.get(crop);

    if (crop === "none") {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.notHaveAnySeeds,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    if (item === undefined || !item.category.includes("seeds")) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.notSeed,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const hasCount = await hasUserInventory(interaction.user.id, crop);
    if (hasCount === 0) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.notHaveSeeds(item.getName(interaction.locale)),
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const farm = [...(await getUser(interaction.user.id, "farm") ?? [])];
    const requestedAmount = interaction.options.getInteger("amount") ?? 1;
    const targetCount = Math.min(requestedAmount, hasCount);
    const plantedAt = Date.now();
    let plantedCount = 0;

    for (const [index, slot] of farm.entries()) {
      if (plantedCount === targetCount) {
        break;
      }
      if (slot.crop === "none") {
        farm[index] = {
          crop,
          plantedAt,
        };
        plantedCount++;
      }
    }

    const remainingCount = hasCount - plantedCount;
    if (remainingCount > 0) {
      await setUser(
        {
          "_id": interaction.user.id,
          "inventory.id": crop,
        },
        {
          $set: {
            "inventory.$.count": remainingCount,
          },
          farm,
        },
      );
    } else {
      await setUser(
        {
          _id: interaction.user.id,
        },
        {
          $pull: {
            inventory: {
              id: crop,
            },
          },
          farm,
        },
      );
    }

    return {
      embeds: [
        {
          color: Colors.accent,
          description: scripts.plantedNCrops(item.getName(interaction.locale), plantedCount),
        },
      ],
      flags: [MessageFlags.Ephemeral],
    };
  }

  async autocomplete(
    core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]> {
    const itemService = core.getService<ItemService>("ItemService");
    if (itemService === undefined) {
      return [];
    }

    const seedIds = new Set(
      [...itemService.items.values()]
        .filter((item) => {
          return item.category.includes("seeds");
        })
        .map(({ id }) => {
          return id;
        }),
    );

    const inventory = await getUser(interaction.user.id, "inventory") ?? [];
    return inventory
      .filter((entry) => {
        return seedIds.has(entry.id);
      })
      .map((entry) => {
        const name = itemService.get(entry.id)?.getName(interaction.locale) ?? entry.id;
        return {
          name: `${name} (${entry.count})`,
          value: entry.id,
        };
      });
  }
}
