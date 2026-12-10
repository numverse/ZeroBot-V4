import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface MagicConchScripts {
  answer: string;
  answerDialogues: string[];
  magicConchShell: string;
  question: string;
}

const scriptsByLocale: Partial<Record<Locale, MagicConchScripts>> = {
  "en-US": {
    answer: "Answer",
    answerDialogues: [
      "Maybe someday.",
      "Nothing.",
      "Neither.",
      "I don't think so.",
      "Yes.",
      "Try asking again.",
      "No.",
    ],
    magicConchShell: "Magic Conch Shell",
    question: "Question",
  },
  "ko": {
    answer: "대답",
    answerDialogues: [
      "언젠가는.",
      "가만히 있어.",
      "둘 다 안 돼.",
      "그것도 안 돼.",
      "그럼.",
      "다시 한 번 물어봐.",
      "안 돼.",
    ],
    magicConchShell: "마법의 소라고동",
    question: "질문",
  },
};

export class MemeMagicConchSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Asks a <question> to the Magic Conch Shell.",
        descriptionLocalizations: {
          ko: "마법의 소라고동에게 질문해요.",
        },
        name: "magic-conch",
        nameLocalizations: {
          ko: "마법의소라고동",
        },
        options: [
          {
            description: "The question to ask.",
            descriptionLocalizations: {
              ko: "질문할 내용.",
            },
            name: "question",
            nameLocalizations: {
              ko: "질문",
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

    return Promise.resolve({
      embeds: [
        {
          author: {
            icon_url: "https://media.discordapp.net/attachments/843156045865418752/959647592994725888/91YDA4kSb-L.png",
            name: scripts.magicConchShell,
          },
          color: Colors.accent,
          fields: [
            {
              inline: false,
              name: scripts.question,
              value: interaction.options.getString("question", true),
            },
            {
              inline: false,
              name: scripts.answer,
              value: core.utils.math.randomInArray(scripts.answerDialogues),
            },
          ],
        },
      ],
    });
  }
}
