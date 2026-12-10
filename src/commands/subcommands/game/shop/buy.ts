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
import { similarity } from "~/core/utils/string";

import {
  addUserInventory,
  getUser,
  subtractUserWallet,
} from "~/database/repositories/gameRepo";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";

interface ShopBuyScripts {
  bought: (item: string, amount: string, price: string) => string;
  cannotBuy: string;
  itemEachPrice: (item: string, price: string) => string;
  noItem: string;
  notEnoughMoney: (shortage: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, ShopBuyScripts>> = {
  "en-US": {
    bought: (item: string, amount: string, price: string) => {
      return `Purchased **${amount}** **${item}** for **${price}**.`;
    },
    cannotBuy: "You can't purchase this item.",
    itemEachPrice: (item: string, price: string) => {
      return `${item} (${price} each)`;
    },
    noItem: "The item does not exist.",
    notEnoughMoney: (shortage: string) => {
      return `You are short of ${shortage} won.`;
    },
  },
  "ko": {
    bought: (item: string, amount: string, price: string) => {
      return `**${item}** **${amount}**개를 **${price}**에 구매했어요.`;
    },
    cannotBuy: "해당 아이템은 구매할 수 없어요.",
    itemEachPrice: (item: string, price: string) => {
      return `${item} (개당 ${price})`;
    },
    noItem: "존재하지 않는 아이템이에요.",
    notEnoughMoney: (shortage: string) => {
      return `${shortage} 원이 부족해요.`;
    },
  },
};

export class GameShopBuySubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Buy item from the shop.",
        descriptionLocalizations: {
          ko: "상점에서 아이템을 구매합니다.",
        },
        name: "buy",
        nameLocalizations: {
          ko: "구매",
        },
        options: [
          {
            autocomplete: true,
            description: "Select the item to buy.",
            descriptionLocalizations: {
              ko: "구매할 아이템을 선택합니다.",
            },
            name: "item",
            nameLocalizations: {
              ko: "아이템",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "Amount of item to buy",
            descriptionLocalizations: {
              ko: "구매할 아이템의 개수",
            },
            minValue: 1,
            name: "amount",
            nameLocalizations: {
              ko: "개수",
            },
            required: true,
            type: ApplicationCommandOptionType.Integer,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "shop",
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const itemService = core.getService<ItemService>("ItemService");
    const itemId = interaction.options.getString("item", true);
    const item = itemService?.get(itemId);

    if (item === undefined) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.noItem,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const buyPrice = item.shop?.buy;
    if (buyPrice === undefined || buyPrice === 0) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.cannotBuy,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const amount = interaction.options.getInteger("amount", true);
    const price = amount * buyPrice;
    const wallet = await getUser(interaction.user.id, "wallet") ?? 0;

    if (wallet < price) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.notEnoughMoney((price - wallet).toLocaleString(interaction.locale)),
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    await addUserInventory(interaction.user.id, itemId, amount);
    await subtractUserWallet(interaction.user.id, price);

    return {
      embeds: [
        {
          color: Colors.accent,
          description: scripts.bought(
            item.getName(interaction.locale),
            amount.toLocaleString(interaction.locale),
            price.toLocaleString(interaction.locale),
          ),
        },
      ],
      flags: [MessageFlags.Ephemeral],
    };
  }

  autocomplete(
    core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const itemService = core.getService<ItemService>("ItemService");
    if (itemService === undefined) {
      return Promise.resolve([]);
    }

    const search = (interaction.options.getString("item") ?? "").trim();
    const candidates = [...itemService.items.values()]
      .map((item) => {
        const localName = item.getName(interaction.locale);
        const matchScore = Math.max(
          similarity(item.id, search),
          ...Object.values(item.nameLocalizations).map((name) => {
            return similarity(name ?? "", search);
          }),
        );
        return {
          item,
          localName,
          matchScore,
        };
      })
      .filter(({ item, matchScore }) => {
        return item.shop?.buy !== undefined && (search === "" || matchScore > 0);
      });

    const sorted = search === ""
      ? candidates.toSorted((a, b) => {
          return a.localName.localeCompare(b.localName);
        })
      : candidates.toSorted((a, b) => {
          return b.matchScore - a.matchScore;
        });

    return Promise.resolve(
      sorted.slice(0, 25).map(({ item, localName }) => {
        return {
          name: scripts.itemEachPrice(
            localName,
            (item.shop?.buy ?? 0).toLocaleString(interaction.locale),
          ),
          value: item.id,
        };
      }),
    );
  }
}
