import { Item } from "~/items/item";

export class PumpkinSeeds extends Item {
  constructor() {
    super({
      category: ["seeds"],
      farm: {
        harvest: {
          id: "pumpkin",
          max: 1,
          min: 1,
        },
        sprite: "pumpkin",
        time: 30 * 60 * 1000,
      },
      id: "pumpkin_seeds",
      nameLocalizations: {
        "en-US": "Pumpkin Seeds",
        "ko": "호박씨앗",
      },
      shop: {
        buy: 1000,
      },
    });
  }
}
