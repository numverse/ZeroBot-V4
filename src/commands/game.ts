import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  Collection,
} from "discord.js";

import { GameBegSubcommand } from "~/commands/subcommands/game/beg";
import { GameCompSubcommand } from "~/commands/subcommands/game/comp";
import { GameFarmExpandSubcommand } from "~/commands/subcommands/game/farm/expand";
import { GameFarmHarvestSubcommand } from "~/commands/subcommands/game/farm/harvest";
import { GameFarmPlantSubcommand } from "~/commands/subcommands/game/farm/plant";
import { GameFarmStatusSubcommand } from "~/commands/subcommands/game/farm/status";
import { GameGambleBlackjackSubcommand } from "~/commands/subcommands/game/gamble/blackjack";
import { GameGambleEvenoddSubcommand } from "~/commands/subcommands/game/gamble/evenodd";
import { GameGambleIndianPokerSubcommand } from "~/commands/subcommands/game/gamble/indianPoker";
import { GameGambleSlotsSubcommand } from "~/commands/subcommands/game/gamble/slots";
import { GameInventorySubcommand } from "~/commands/subcommands/game/inventory";
import { GameRankingsSubcommand } from "~/commands/subcommands/game/rankings";
import { GameShopBuySubcommand } from "~/commands/subcommands/game/shop/buy";
import { GameShopItemsSubcommand } from "~/commands/subcommands/game/shop/items";
import { GameShopSellSubcommand } from "~/commands/subcommands/game/shop/sell";
import { GameWalletSubcommand } from "~/commands/subcommands/game/wallet";
import {
  BotCommand,
  type Subcommand,
} from "~/core/types/BotCommand";

export class GameCommand extends BotCommand {
  constructor() {
    super({
      data: {
        description: "Game commands.",
        descriptionLocalizations: {
          ko: "게임 명령어.",
        },
        name: "game",
        nameLocalizations: {
          ko: "게임",
        },
        options: [
          {
            description: "Farm Commands",
            descriptionLocalizations: {
              ko: "농사 명령어",
            },
            name: "farm",
            nameLocalizations: {
              ko: "농사",
            },
            options: [],
            type: ApplicationCommandOptionType.SubcommandGroup,
          },
          {
            description: "Gamble Commands",
            descriptionLocalizations: {
              ko: "도박 명령어",
            },
            name: "gamble",
            nameLocalizations: {
              ko: "도박",
            },
            options: [],
            type: ApplicationCommandOptionType.SubcommandGroup,
          },
          {
            description: "shop commands",
            descriptionLocalizations: {
              ko: "상점 명령어",
            },
            name: "shop",
            nameLocalizations: {
              ko: "상점",
            },
            options: [],
            type: ApplicationCommandOptionType.SubcommandGroup,
          },
        ],
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        registrationRequired: true,
      },
      subcommands: new Collection<string, Subcommand>(),
    });

    this.registerSubcommands([
      new GameBegSubcommand(this),
      new GameCompSubcommand(this),
      new GameInventorySubcommand(this),
      new GameRankingsSubcommand(this),
      new GameWalletSubcommand(this),
      new GameFarmExpandSubcommand(this),
      new GameFarmHarvestSubcommand(this),
      new GameFarmPlantSubcommand(this),
      new GameFarmStatusSubcommand(this),
      new GameGambleBlackjackSubcommand(this),
      new GameGambleEvenoddSubcommand(this),
      new GameGambleIndianPokerSubcommand(this),
      new GameGambleSlotsSubcommand(this),
      new GameShopBuySubcommand(this),
      new GameShopItemsSubcommand(this),
      new GameShopSellSubcommand(this),
    ]);
  }
}
