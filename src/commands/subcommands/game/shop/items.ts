import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
  type ModalActionRowComponentData,
  MessageFlags,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  TextInputStyle,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import {
  addUserInventory,
  addUserWallet,
  getUser,
  hasUserInventory,
  setUser,
  subtractUserWallet,
} from "~/database/repositories/gameRepo";

import { type ItemCategory } from "~/items/item";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";

interface ShopItemsScripts {
  shop: string;
}

const scriptsByLocale: Partial<Record<Locale, ShopItemsScripts>> = {
  "en-US": {
    shop: "Shop",
  },
  "ko": {
    shop: "상점",
  },
};

export class GameShopItemsSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows the items in the shop.",
        descriptionLocalizations: {
          ko: "상점에 있는 아이템을 보여줘요.",
        },
        name: "items",
        nameLocalizations: {
          ko: "항목",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "shop",
    });
  }

  chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    return Promise.resolve({
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${interaction.commandName}|${interaction.options.getSubcommandGroup() ?? ""} ${interaction.options.getSubcommand()}|category`,
              options: [
                {
                  emoji: {
                    name: "🌾",
                  },
                  label: "농작물",
                  value: "crops",
                },
                {
                  emoji: {
                    name: "🌱",
                  },
                  label: "씨앗",
                  value: "seeds",
                },
              ],
              placeholder: "카테고리를 선택해주세요.",
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          title: scripts.shop,
        },
      ],
    });
  }

  async stringSelect(
    core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions | void> {
    const itemService = core.getService<ItemService>("ItemService");
    if (itemService === undefined) {
      return;
    }

    if (args[0] === "category") {
      const category = (interaction.values[0] ?? "") as ItemCategory;
      const filteredItems = [...itemService.items.values()].filter((item) => {
        return item.category.includes(category) && item.shop !== undefined;
      });
      const refCmd = interaction.customId.split("|").slice(1, 3).join("|");

      return {
        components: [
          {
            components: [
              {
                customId: `${interaction.user.id}|${refCmd}|category`,
                options: [
                  {
                    default: category === "crops",
                    description: "농작물을 판매할 수 있습니다.",
                    emoji: {
                      name: "🌾",
                    },
                    label: "농작물",
                    value: "crops",
                  },
                  {
                    default: category === "seeds",
                    description: "씨앗을 구매할 수 있습니다.",
                    emoji: {
                      name: "🌱",
                    },
                    label: "씨앗",
                    value: "seeds",
                  },
                ],
                placeholder: "카테고리를 선택해주세요.",
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
          {
            components: [
              {
                customId: `${interaction.user.id}|${refCmd}|item`,
                options: filteredItems.map((item) => {
                  const {
                    buy,
                    sell,
                  } = item.shop ?? {};
                  return {
                    description: `판매가: ${sell?.toLocaleString() ?? "X"} 원 / 구매가: ${buy?.toLocaleString() ?? "X"} 원`,
                    label: item.getName(interaction.locale),
                    value: item.id,
                  };
                }),
                placeholder: "아이템을 선택해주세요.",
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
      };
    }

    if (args[0] === "item") {
      const itemId = interaction.values[0] ?? "";
      const itemInfo = itemService.get(itemId);

      if (itemInfo === undefined) {
        throw new Error(`items["${itemId}"] is not defined`);
      }

      const components: {
        components: ModalActionRowComponentData[];
        type: ComponentType.ActionRow;
      }[] = [];

      if (itemInfo.shop?.sell !== undefined) {
        components.push({
          components: [
            {
              customId: "sell",
              label: "판매 개수",
              maxLength: 16,
              minLength: 1,
              placeholder: `개당 ${itemInfo.shop.sell.toLocaleString()} 원`,
              required: false,
              style: TextInputStyle.Short,
              type: ComponentType.TextInput,
            },
          ],
          type: ComponentType.ActionRow,
        });
      }

      if (itemInfo.shop?.buy !== undefined) {
        components.push({
          components: [
            {
              customId: "buy",
              label: "구매 개수",
              maxLength: 16,
              minLength: 1,
              placeholder: `개당 ${itemInfo.shop.buy.toLocaleString()} 원`,
              required: false,
              style: TextInputStyle.Short,
              type: ComponentType.TextInput,
            },
          ],
          type: ComponentType.ActionRow,
        });
      }

      await interaction.showModal({
        components,
        customId: `${interaction.user.id}|${interaction.customId.split("|").slice(1, 3).join("|")}|trade|${itemId}`,
        title: itemInfo.getName(interaction.locale),
      });
    }
  }

  async modalSubmit(
    core: Core,
    interaction: ModalSubmitInteraction<"cached">,
    args: string[],
  ): Promise<InteractionReplyOptions> {
    if (args[0] !== "trade") {
      return {
        content: "아무 일도 일어나지 않았어요.",
        flags: [MessageFlags.Ephemeral],
      };
    }

    const itemService = core.getService<ItemService>("ItemService");
    const itemId = args[1] ?? "";
    const itemInfo = itemService?.get(itemId);

    if (itemInfo === undefined) {
      throw new Error(`items["${itemId}"] is not defined`);
    }

    const sell = interaction.fields.fields.has("sell")
      ? Number.parseInt(interaction.fields.getTextInputValue("sell"), 10) || 0
      : 0;
    const buy = interaction.fields.fields.has("buy")
      ? Number.parseInt(interaction.fields.getTextInputValue("buy"), 10) || 0
      : 0;

    let text = "";
    let wallet = await getUser(interaction.user.id, "wallet") ?? 0;

    if (sell !== 0) {
      if (sell < 0) {
        text += "판매 개수는 0보다 작을 수 없어요.\n";
      } else {
        const itemCount = await hasUserInventory(interaction.user.id, itemId);
        if (itemCount === 0) {
          text += "해당 아이템을 가지고 있지 않아요.\n";
        } else {
          const resultCount = Math.max(itemCount - sell, 0);
          if (resultCount > 0) {
            await setUser(
              {
                "_id": interaction.user.id,
                "inventory.id": itemId,
              },
              {
                $set: {
                  "inventory.$.count": resultCount,
                },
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
                    id: itemId,
                  },
                },
              },
            );
          }

          const count = Math.min(itemCount, sell);
          if (itemInfo.shop?.sell === undefined) {
            throw new Error(`items["${itemId}"].shop.sell is not defined`);
          }

          const price = count * itemInfo.shop.sell;
          await addUserWallet(interaction.user.id, price);
          wallet += price;

          text += `${itemId} ${count}개를 ${price.toLocaleString()} 원에 판매했어요. (소지금: ${wallet.toLocaleString()} 원)\n`;
        }
      }
    }

    if (buy !== 0) {
      if (itemInfo.shop?.buy === undefined) {
        throw new Error(`items["${itemId}"].shop.buy is not defined`);
      }

      const price = buy * itemInfo.shop.buy;
      if (buy < 0) {
        text += "구매 개수는 0보다 작을 수 없어요.\n";
      } else if (wallet < price) {
        text += `${(price - wallet).toLocaleString()} 원이 부족해요. (소지금: ${wallet.toLocaleString()} 원)\n`;
      } else {
        await addUserInventory(interaction.user.id, itemId, buy);
        await subtractUserWallet(interaction.user.id, price);
        text += `${itemId} ${buy.toLocaleString()}개를 ${price.toLocaleString()} 원에 구매했어요. (소지금: ${(wallet - price).toLocaleString()} 원)\n`;
      }
    }

    return {
      content: text === "" ? "아무 일도 일어나지 않았어요." : text,
      flags: [MessageFlags.Ephemeral],
    };
  }
}
