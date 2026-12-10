import { Item } from "~/items/item";

export class MelonSeeds extends Item {
  constructor() {
    super({
      category: ["seeds"],
      farm: {
        harvest: {
          id: "melon",
          max: 1,
          min: 1,
        },
        sprite: "melon",
        time: 30 * 60 * 1000,
      },
      id: "melon_seeds",
      nameLocalizations: {
        "en-US": "Melon Seeds",
        "ko": "수박씨앗",
      },
      shop: {
        buy: 1000,
      },
    });
  }
}
