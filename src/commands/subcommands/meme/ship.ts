import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";
import crypto from "node:crypto";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface ShipScripts {
  sameInput: string;
  shipMachine: string;
  shipMessages: string[];
}

const scriptsByLocale: Partial<Record<Locale, ShipScripts>> = {
  "en-US": {
    sameInput: "What are you trying to do here.",
    shipMachine: ":heartpulse: **SHIP MACHINE** :heartpulse:",
    shipMessages: [
      "Awful :sob:",
      "Bad :cry:",
      "Pretty Low :frowning:",
      "Not Too Great :confused:",
      "Worse Than Average :neutral_face:",
      "Barely :no_mouth:",
      "Not Bad :slight_smile:",
      "Pretty Good :smiley:",
      "Great :smile:",
      "Amazing! :heart_eyes:",
      "PERFECT!! :heart:",
    ],
  },
  "ko": {
    sameInput: "같은 걸 비교할 수 없어요.",
    shipMachine: ":heartpulse: **궁합 머신** :heartpulse:",
    shipMessages: [
      "끔찍해요 :sob:",
      "나빠요 :cry:",
      "상당히 낮아요 :frowning:",
      "낮아요 :confused:",
      "평균보다 낮아요 :neutral_face:",
      "겨우 절반이에요 :no_mouth:",
      "나쁘지 않아요 :slight_smile:",
      "꽤 좋아요 :smiley:",
      "대단해요 :smile:",
      "놀라워요! :heart_eyes:",
      "완벽해요!! :heart:",
    ],
  },
};

const SHIP_COLOR = 0xFF_99_FF;

export class MemeShipSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows the ship between <ship1> and <ship2>.",
        descriptionLocalizations: {
          ko: "두 대상의 궁합을 확인합니다.",
        },
        name: "ship",
        nameLocalizations: {
          ko: "궁합",
        },
        options: [
          {
            description: "The first thing to ship.",
            descriptionLocalizations: {
              ko: "궁합을 확인할 첫 번째 대상.",
            },
            maxLength: 50,
            name: "ship1",
            nameLocalizations: {
              ko: "대상1",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "The second thing to ship.",
            descriptionLocalizations: {
              ko: "궁합을 확인할 두 번째 대상.",
            },
            maxLength: 50,
            name: "ship2",
            nameLocalizations: {
              ko: "대상2",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const ship1 = interaction.options.getString("ship1", true);
    const ship2 = interaction.options.getString("ship2", true);

    if (ship1 === ship2) {
      return Promise.resolve({
        embeds: [
          {
            color: Colors.error,
            title: scripts.sameInput,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
    }

    const hash1 = Number.parseInt(crypto.createHash("md5").update(ship1).digest("hex"), 16);
    const hash2 = Number.parseInt(crypto.createHash("md5").update(ship2).digest("hex"), 16);
    const percentage = (hash1 + hash2) % 101;
    const messageIndex = Math.max(0, Math.ceil((percentage + 0.1) / 10) - 1);
    const message = scripts.shipMessages[messageIndex] ?? "";

    return Promise.resolve({
      embeds: [
        {
          color: SHIP_COLOR,
          description: `:small_red_triangle_down: \`${ship1}\`\n:small_red_triangle: \`${ship2}\`\n**${percentage}%** [\`${this.getBar(core, percentage)}\`](https://shipping.fandom.com/wiki/Shipping) ${message}`,
          title: scripts.shipMachine,
        },
      ],
    });
  }

  private getBar(core: Core, percentage: number): string {
    const ratio = core.utils.math.clamp(Math.round(percentage / 10), 0, 10);
    return `${"█".repeat(ratio)}${"\u2003\u200B".repeat(10 - ratio)}`;
  }
}
