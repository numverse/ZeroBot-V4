import { Item } from "~/items/item";

export class Melon extends Item {
  constructor() {
    super({
      category: ["crops"],
      id: "melon",
      nameLocalizations: {
        "en-US": "Melon",
        "ko": "수박",
      },
      shop: {
        sell: 4700,
      },
    });
  }
}
