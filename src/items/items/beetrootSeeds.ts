import { Item } from "~/items/item";

export class BeetrootSeeds extends Item {
  constructor() {
    super({
      category: ["seeds"],
      farm: {
        harvest: {
          id: "beetroot",
          max: 4,
          min: 2,
        },
        sprite: "beetroot",
        time: 20 * 60 * 1000,
      },
      id: "beetroot_seeds",
      nameLocalizations: {
        "en-US": "Beetroot Seeds",
        "ko": "비트씨앗",
      },
      shop: {
        buy: 1500,
      },
    });
  }
}
