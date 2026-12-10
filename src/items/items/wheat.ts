import { Item } from "~/items/item";

export class Wheat extends Item {
  constructor() {
    super({
      category: ["crops"],
      id: "wheat",
      nameLocalizations: {
        "en-US": "Wheat",
        "ko": "밀",
      },
      shop: {
        sell: 2050,
      },
    });
  }
}
