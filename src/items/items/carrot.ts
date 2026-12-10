import { Item } from "~/items/item";

export class Carrot extends Item {
  constructor() {
    super({
      category: ["crops", "seeds"],
      farm: {
        harvest: {
          id: "carrot",
          max: 4,
          min: 2,
        },
        sprite: "carrot",
        time: 15 * 60 * 1000,
      },
      id: "carrot",
      nameLocalizations: {
        "en-US": "Carrot",
        "ko": "당근",
      },
      shop: {
        buy: 1000,
        sell: 970,
      },
    });
  }
}
