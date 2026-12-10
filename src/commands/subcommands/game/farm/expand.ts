import {
  ApplicationCommandOptionType,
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
  setUser,
} from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface FarmExpandScripts {
  expanded: (count: number) => string;
  noMoreExpansion: string;
  notEnoughMoney: (shortage: string, wallet: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, FarmExpandScripts>> = {
  "en-US": {
    expanded: (count: number) => {
      return `Expanded the farm ${count} times.`;
    },
    noMoreExpansion: "You can't expand the farm anymore.",
    notEnoughMoney: (shortage: string, wallet: string) => {
      return `You don't have enough money. (Short of ${shortage} won, Wallet: ${wallet})`;
    },
  },
  "ko": {
    expanded: (count: number) => {
      return `농장을 ${count}번 확장했어요.`;
    },
    noMoreExpansion: "농장을 더 이상 확장할 수 없어요.",
    notEnoughMoney: (shortage: string, wallet: string) => {
      return `${shortage}원이 부족해요. (소지금: ${wallet})`;
    },
  },
};

const MAX_LAND_COUNT = 80;

export class GameFarmExpandSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Expand your farm.",
        descriptionLocalizations: {
          ko: "농장을 확장해요.",
        },
        name: "expand",
        nameLocalizations: {
          ko: "확장",
        },
        options: [
          {
            description: "The amount of land to expand.",
            descriptionLocalizations: {
              ko: "확장할 땅 칸수",
            },
            minValue: 1,
            name: "amount",
            nameLocalizations: {
              ko: "칸수",
            },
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
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const userRecord = await getUser(interaction.user.id, ["farm", "wallet"]);
    const farm = userRecord?.farm ?? [];
    const wallet = userRecord?.wallet ?? 0;

    if (farm.length >= MAX_LAND_COUNT) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.noMoreExpansion,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const amount = Math.min(
      interaction.options.getInteger("amount") ?? 1,
      MAX_LAND_COUNT - farm.length,
    );

    const tiers: [number, number, number][] = [
      [8, 0, 50_000],
      [24, 8, 100_000],
      [48, 24, 250_000],
      [80, 48, 500_000],
    ];

    let price = 0;
    let expandCount = 0;
    for (const [upperBound, lowerBound, unitPrice] of tiers) {
      if (farm.length < upperBound) {
        const tierCapacity = upperBound - lowerBound;
        const alreadyOwnedInTier = farm.length >= lowerBound ? farm.length - lowerBound : 0;
        const count = farm.length + amount < upperBound
          ? amount - expandCount
          : tierCapacity - alreadyOwnedInTier;
        price += unitPrice * count;
        expandCount += count;
      }
    }

    if (wallet < price) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.notEnoughMoney(
              (price - wallet).toLocaleString(interaction.locale),
              wallet.toLocaleString(interaction.locale),
            ),
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const newSlots = Array.from({
      length: amount,
    }, () => {
      return {
        crop: "none",
        plantedAt: 0,
      };
    });

    await setUser(
      interaction.user.id,
      {
        $push: {
          farm: {
            $each: newSlots,
          },
        },
        wallet: wallet - price,
      },
      true,
    );

    return {
      embeds: [
        {
          color: Colors.accent,
          title: scripts.expanded(amount),
        },
      ],
      flags: [MessageFlags.Ephemeral],
    };
  }
}
