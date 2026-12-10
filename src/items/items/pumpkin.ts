import { Item } from "~/items/item";

export class Pumpkin extends Item {
  constructor() {
    super({
      category: ["crops"],
      id: "pumpkin",
      nameLocalizations: {
        "en-US": "Pumpkin",
        "ko": "호박",
      },
      shop: {
        sell: 4700,
      },
    });
  }
}
