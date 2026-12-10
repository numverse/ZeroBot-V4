import { Collection } from "discord.js";

import { type BotService } from "~/core/types/BotService";

import { type Item } from "~/items/item";
import { Beetroot } from "~/items/items/beetroot";
import { BeetrootSeeds } from "~/items/items/beetrootSeeds";
import { Carrot } from "~/items/items/carrot";
import { Melon } from "~/items/items/melon";
import { MelonSeeds } from "~/items/items/melonSeeds";
import { Potato } from "~/items/items/potato";
import { Pumpkin } from "~/items/items/pumpkin";
import { PumpkinSeeds } from "~/items/items/pumpkinSeeds";
import { Wheat } from "~/items/items/wheat";
import { WheatSeeds } from "~/items/items/wheatSeeds";

export class ItemService implements BotService {
  readonly description = "Registry of game items.";
  readonly items = new Collection<string, Item>();
  readonly name = "ItemService";
  readonly version = "1.0.0";

  start(): Promise<void> {
    const itemList: Item[] = [
      new Beetroot(),
      new BeetrootSeeds(),
      new Carrot(),
      new Melon(),
      new MelonSeeds(),
      new Potato(),
      new Pumpkin(),
      new PumpkinSeeds(),
      new Wheat(),
      new WheatSeeds(),
    ];

    for (const item of itemList) {
      this.items.set(item.id, item);
    }

    return Promise.resolve();
  }

  get(id: string): Item | undefined {
    return this.items.get(id);
  }
}
