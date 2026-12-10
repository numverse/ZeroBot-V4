import { Item } from "~/items/item";

export class WheatSeeds extends Item {
  constructor() {
    super({
      category: ["seeds"],
      farm: {
        harvest: {
          id: "wheat",
          max: 1,
          min: 1,
        },
        sprite: "wheat",
        time: 15 * 60 * 1000,
      },
      id: "wheat_seeds",
      nameLocalizations: {
        "en-US": "Wheat Seeds",
        "ko": "밀씨앗",
      },
      shop: {
        buy: 100,
      },
    });
  }
}
