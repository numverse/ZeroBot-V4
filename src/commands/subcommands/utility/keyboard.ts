import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
} from "discord.js";
import {
  assemble,
  disassemble,
} from "hangul-js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface UtilityKeyboardScripts {
  input: string;
  output: string;
  title: string;
}

const scriptsByLocale: Partial<Record<Locale, UtilityKeyboardScripts>> = {
  "en-US": {
    input: "Input",
    output: "Output",
    title: "English <-> Korean",
  },
  "ko": {
    input: "입력",
    output: "출력",
    title: "알파벳 <-> 한글",
  },
};

const E2K: Record<string, string> = {
  A: "ㅁ",
  B: "ㅠ",
  C: "ㅊ",
  D: "ㅇ",
  E: "ㄸ",
  F: "ㄹ",
  G: "ㅎ",
  H: "ㅗ",
  I: "ㅑ",
  J: "ㅓ",
  K: "ㅏ",
  L: "ㅣ",
  M: "ㅡ",
  N: "ㅜ",
  O: "ㅒ",
  P: "ㅖ",
  Q: "ㅃ",
  R: "ㄲ",
  S: "ㄴ",
  T: "ㅆ",
  U: "ㅕ",
  V: "ㅍ",
  W: "ㅉ",
  X: "ㅌ",
  Y: "ㅛ",
  Z: "ㅋ",
  a: "ㅁ",
  b: "ㅠ",
  c: "ㅊ",
  d: "ㅇ",
  e: "ㄷ",
  f: "ㄹ",
  g: "ㅎ",
  h: "ㅗ",
  i: "ㅑ",
  j: "ㅓ",
  k: "ㅏ",
  l: "ㅣ",
  m: "ㅡ",
  n: "ㅜ",
  o: "ㅐ",
  p: "ㅔ",
  q: "ㅂ",
  r: "ㄱ",
  s: "ㄴ",
  t: "ㅅ",
  u: "ㅕ",
  v: "ㅍ",
  w: "ㅈ",
  x: "ㅌ",
  y: "ㅛ",
  z: "ㅋ",
};

const K2E: Record<string, string> = {
  ㄱ: "r",
  ㄲ: "R",
  ㄴ: "s",
  ㄷ: "e",
  ㄸ: "E",
  ㄹ: "f",
  ㅁ: "a",
  ㅂ: "q",
  ㅃ: "Q",
  ㅅ: "t",
  ㅆ: "T",
  ㅇ: "d",
  ㅈ: "w",
  ㅉ: "W",
  ㅊ: "C",
  ㅋ: "z",
  ㅌ: "x",
  ㅍ: "v",
  ㅎ: "g",
  ㅏ: "k",
  ㅐ: "o",
  ㅑ: "i",
  ㅒ: "O",
  ㅓ: "j",
  ㅔ: "p",
  ㅕ: "u",
  ㅖ: "P",
  ㅗ: "h",
  ㅛ: "y",
  ㅜ: "n",
  ㅠ: "b",
  ㅡ: "m",
  ㅣ: "l",
};

export class UtilityKeyboardSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Converts English-Korean according to the keyboard position",
        descriptionLocalizations: {
          ko: "키보드를 기준으로 영어-한글을 변환합니다.",
        },
        name: "keyboard",
        nameLocalizations: {
          ko: "키보드",
        },
        options: [
          {
            description: "The text to convert.",
            descriptionLocalizations: {
              ko: "변환할 텍스트.",
            },
            name: "text",
            nameLocalizations: {
              ko: "텍스트",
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
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const input = interaction.options.getString("text", true);
    const result = assemble(
      disassemble(input).map((char) => {
        return E2K[char] ?? K2E[char] ?? char;
      }),
    );

    return Promise.resolve({
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              name: scripts.input,
              value: input,
            },
            {
              name: scripts.output,
              value: result,
            },
          ],
          title: scripts.title,
        },
      ],
    });
  }
}
