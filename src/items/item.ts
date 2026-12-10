import { type Locale } from "discord.js";

export type ItemCategory = "crops" | "seeds";

export interface ItemOptions {
  category: ItemCategory[];
  farm?: {
    harvest: {
      id: string;
      max: number;
      min: number;
    };
    sprite: string;
    time: number;
  };
  id: string;
  nameLocalizations: Partial<Record<Locale, string>>;
  shop?: {
    buy?: number;
    sell?: number;
  };
}

export class Item {
  readonly category: ItemOptions["category"];
  readonly farm: ItemOptions["farm"];
  readonly id: ItemOptions["id"];
  readonly nameLocalizations: ItemOptions["nameLocalizations"];
  readonly shop: ItemOptions["shop"];

  constructor(options: ItemOptions) {
    this.category = options.category;
    this.farm = options.farm;
    this.id = options.id;
    this.nameLocalizations = options.nameLocalizations;
    this.shop = options.shop;
  }

  getName(locale: Locale): string {
    return this.nameLocalizations[locale] ?? this.nameLocalizations["en-US"]!;
  }
}
