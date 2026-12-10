import { Item } from "~/items/item";

export class Potato extends Item {
  constructor() {
    super({
      category: ["crops", "seeds"],
      farm: {
        harvest: {
          id: "potato",
          max: 4,
          min: 2,
        },
        sprite: "potato",
        time: 15 * 60 * 1000,
      },
      id: "potato",
      nameLocalizations: {
        "en-US": "Potato",
        "ko": "감자",
      },
      shop: {
        buy: 1000,
        sell: 970,
      },
    });
  }
}
