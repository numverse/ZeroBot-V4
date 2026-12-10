import { Item } from "~/items/item";

export class Beetroot extends Item {
  constructor() {
    super({
      category: ["crops"],
      id: "beetroot",
      nameLocalizations: {
        "en-US": "Beetroot",
        "ko": "비트",
      },
      shop: {
        sell: 1350,
      },
    });
  }
}
