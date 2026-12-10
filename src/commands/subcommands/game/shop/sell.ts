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
  addUserWallet,
  getUser,
  subtractUserInventory,
} from "~/database/repositories/gameRepo";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";

interface ShopSellScripts {
  cannotSell: string;
  itemNEachPrice: (item: string, count: string, price: string) => string;
  noItem: string;
  notHaveItem: string;
  sold: (item: string, amount: string, price: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, ShopSellScripts>> = {
  "en-US": {
    cannotSell: "You can't sell this item.",
    itemNEachPrice: (item: string, count: string, price: string) => {
      return `${item} x${count} (${price} each)`;
    },
    noItem: "The item does not exist.",
    notHaveItem: "You don't have the item.",
    sold: (item: string, amount: string, price: string) => {
      return `Sold **${amount}** **${item}** for **${price}**.`;
    },
  },
  "ko": {
    cannotSell: "해당 아이템은 판매할 수 없어요.",
    itemNEachPrice: (item: string, count: string, price: string) => {
      return `${item} x${count} (개당 ${price})`;
    },
    noItem: "존재하지 않는 아이템이에요.",
    notHaveItem: "해당 아이템을 가지고 있지 않아요.",
    sold: (item: string, amount: string, price: string) => {
      return `**${item}** **${amount}개**를 **${price}**에 판매했어요.`;
    },
  },
};

export class GameShopSellSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Sell item to the shop.",
        descriptionLocalizations: {
          ko: "상점에서 아이템을 판매합니다.",
        },
        name: "sell",
        nameLocalizations: {
          ko: "판매",
        },
        options: [
          {
            autocomplete: true,
            description: "Select the item to sell.",
            descriptionLocalizations: {
              ko: "판매할 아이템을 선택합니다.",
            },
            name: "item",
            nameLocalizations: {
              ko: "아이템",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "Amount of item to sell",
            descriptionLocalizations: {
              ko: "판매할 아이템의 개수",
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

    const sellPrice = item.shop?.sell;
    if (sellPrice === undefined || sellPrice === 0) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.cannotSell,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const amount = interaction.options.getInteger("amount", true);
    const subtractAmount = await subtractUserInventory(interaction.user.id, itemId, amount);

    if (subtractAmount === 0) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.notHaveItem,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    const price = subtractAmount * sellPrice;
    await addUserWallet(interaction.user.id, price);

    return {
      content: scripts.sold(
        item.getName(interaction.locale),
        subtractAmount.toLocaleString(interaction.locale),
        price.toLocaleString(interaction.locale),
      ),
      flags: [MessageFlags.Ephemeral],
    };
  }

  async autocomplete(
    core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const itemService = core.getService<ItemService>("ItemService");
    if (itemService === undefined) {
      return [];
    }

    const search = (interaction.options.getString("item") ?? "").trim();
    const inventory = await getUser(interaction.user.id, "inventory") ?? [];

    const candidates = inventory
      .map(({ count, id }) => {
        const item = itemService.get(id);
        const localName = item?.getName(interaction.locale) ?? id;
        const matchScore = Math.max(
          similarity(id, search),
          ...Object.values(item?.nameLocalizations ?? {}).map((name) => {
            return similarity(name ?? "", search);
          }),
        );
        return {
          item,
          itemCount: count,
          localName,
          matchScore,
        };
      })
      .filter(({ item, matchScore }) => {
        return item?.shop?.sell !== undefined && (search === "" || matchScore > 0);
      });

    const sorted = search === ""
      ? candidates.toSorted((a, b) => {
          return a.localName.localeCompare(b.localName);
        })
      : candidates.toSorted((a, b) => {
          return b.matchScore - a.matchScore;
        });

    return sorted.slice(0, 25).map(({ item, itemCount, localName }) => {
      return {
        name: scripts.itemNEachPrice(
          localName,
          itemCount.toLocaleString(interaction.locale),
          (item?.shop?.sell ?? 0).toLocaleString(interaction.locale),
        ),
        value: item?.id ?? "",
      };
    });
  }
}
