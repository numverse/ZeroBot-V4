import {
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
  type StringSelectMenuInteraction,
} from "discord.js";

import { DEEPL_TOKEN } from "~/config";
import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";
import { getMenuOptionPage } from "~/utils/discord";

interface TranslateScripts {
  language: Record<string, string>;
  resultEmbedTitle: string;
  sourceLanguage: (lang: string) => string;
  sourceLanguagePlaceholder: string;
  targetLanguage: (lang: string) => string;
  targetLanguagePlaceholder: string;
}

interface DeepLResponse {
  errorCode?: number;
  errorMessage?: string;
  message?: string;
  translations?: {
    detected_source_language: string;
    text: string;
  }[];
}

const SUPPORTED_LANGS = [
  "BG", "CS", "DA", "DE", "EL",
  "EN", "ES", "ET", "FI", "FR",
  "HU", "ID", "IT", "JA", "KO",
  "LT", "LV", "NB", "NL", "PL",
  "PT", "RO", "RU", "SK", "SL",
  "SV", "TR", "UK", "ZH",
] as const;

const LANG_TO_EMOJI: Record<string, string> = {
  BG: "🇧🇬",
  CS: "🇨🇿",
  DA: "🇩🇰",
  DE: "🇩🇪",
  EL: "🇬🇷",
  EN: "🇬🇧",
  ES: "🇪🇸",
  ET: "🇪🇪",
  FI: "🇫🇮",
  FR: "🇫🇷",
  HU: "🇭🇺",
  ID: "🇮🇩",
  IT: "🇮🇹",
  JA: "🇯🇵",
  KO: "🇰🇷",
  LT: "🇱🇹",
  LV: "🇱🇻",
  NB: "🇳🇴",
  NL: "🇳🇱",
  PL: "🇵🇱",
  PT: "🇵🇹",
  RO: "🇷🇴",
  RU: "🇷🇺",
  SK: "🇸🇰",
  SL: "🇸🇮",
  SV: "🇸🇪",
  TR: "🇹🇷",
  UK: "🇺🇦",
  ZH: "🇨🇳",
};

const scriptsByLocale: Partial<Record<Locale, TranslateScripts>> = {
  "en-US": {
    language: {
      BG: "Bulgarian",
      CS: "Czech",
      DA: "Danish",
      DE: "German",
      EL: "Greek",
      EN: "English",
      ES: "Spanish",
      ET: "Estonian",
      FI: "Finnish",
      FR: "French",
      HU: "Hungarian",
      ID: "Indonesian",
      IT: "Italian",
      JA: "Japanese",
      KO: "Korean",
      LT: "Lithuanian",
      LV: "Latvian",
      NB: "Norwegian",
      NL: "Dutch",
      PL: "Polish",
      PT: "Portuguese",
      RO: "Romanian",
      RU: "Russian",
      SK: "Slovak",
      SL: "Slovenian",
      SV: "Swedish",
      TR: "Turkish",
      UK: "Ukrainian",
      ZH: "Chinese",
    },
    resultEmbedTitle: "Translate",
    sourceLanguage: (lang: string) => {
      return `Source : ${lang}`;
    },
    sourceLanguagePlaceholder: "Please select a source language.",
    targetLanguage: (lang: string) => {
      return `Result : ${lang}`;
    },
    targetLanguagePlaceholder: "Please select a result language.",
  },
  "ko": {
    language: {
      BG: "불가리아어",
      CS: "체코어",
      DA: "덴마크어",
      DE: "독일어",
      EL: "그리스어",
      EN: "영어",
      ES: "스페인어",
      ET: "에스토니아어",
      FI: "핀란드어",
      FR: "프랑스어",
      HU: "헝가리어",
      ID: "인도네시아어",
      IT: "이탈리아어",
      JA: "일본어",
      KO: "한국어",
      LT: "리투아니아어",
      LV: "라트비아어",
      NB: "노르웨이어",
      NL: "네덜란드어",
      PL: "폴란드어",
      PT: "포르투갈어",
      RO: "루마니아어",
      RU: "러시아어",
      SK: "슬로바키아어",
      SL: "슬로베니아어",
      SV: "스웨덴어",
      TR: "터키어",
      UK: "우크라이나어",
      ZH: "중국어",
    },
    resultEmbedTitle: "번역기",
    sourceLanguage: (lang: string) => {
      return `번역 대상 : ${lang}`;
    },
    sourceLanguagePlaceholder: "번역 대상 언어를 선택해주세요.",
    targetLanguage: (lang: string) => {
      return `번역 결과 : ${lang}`;
    },
    targetLanguagePlaceholder: "번역 결과 언어를 선택해주세요.",
  },
};

export class UtilityTranslateSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Translate text to another language.",
        name: "translate",
        options: [
          {
            description: "The text to translate.",
            descriptionLocalizations: {
              ko: "번역할 텍스트.",
            },
            maxLength: 200,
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
      options: {
        cooldown: 5000,
        registrationRequired: true,
      },
      parent,
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const text = interaction.options.getString("text", true);

    let hangulCount = 0;
    for (const ch of text) {
      if (/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(ch)) {
        hangulCount++;
      }
    }
    const targetLang = hangulCount / text.length > 0.5 ? "EN" : "KO";
    const data = await this.translate(text, undefined, targetLang);

    if (data.errorCode !== undefined) {
      return {
        embeds: [
          {
            color: Colors.error,
            footer: {
              text: `Error Occurred • ${data.errorCode} • ${core.client.user?.username ?? ""}`,
            },
            title: data.errorMessage ?? "Translation error",
          },
        ],
      };
    }

    const translation = data.translations?.[0];
    const sourceLang = translation?.detected_source_language ?? "EN";
    const translatedText = translation?.text ?? "";

    return this.buildResultPayload({
      botName: core.client.user?.username ?? "",
      scripts,
      sourceLang,
      targetLang,
      text,
      translatedText,
      userId: interaction.user.id,
    });
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const [action = "", srcLang = "EN", tarLang = "KO"] = args;

    if (action === "changeLang") {
      const text = interaction.message.embeds[0]?.fields[1]?.value ?? "";
      const data = await this.translate(text, tarLang, srcLang);

      if (data.message !== undefined && data.message !== "") {
        return {
          embeds: [
            {
              color: Colors.error,
              title: data.message,
            },
          ],
        };
      }

      const translatedText = data.translations?.[0]?.text ?? "";
      return this.buildResultPayload({
        botName: core.client.user?.username ?? "",
        scripts,
        sourceLang: tarLang,
        targetLang: srcLang,
        text,
        translatedText,
        userId: interaction.user.id,
      });
    }

    return {
      components: [
        interaction.message.components[0]!,
        {
          components: [
            {
              customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|${action}|${srcLang}|${tarLang}|`,
              options: getMenuOptionPage({
                data: SUPPORTED_LANGS.filter((lang) => {
                  return lang !== (action === "selectSrcLang" ? srcLang : tarLang);
                }),
                format: (lang) => {
                  return {
                    emoji: LANG_TO_EMOJI[lang],
                    label: scripts.language[lang] ?? lang,
                    value: lang,
                  };
                },
              }),
              placeholder: action === "selectSrcLang"
                ? scripts.sourceLanguagePlaceholder
                : scripts.targetLanguagePlaceholder,
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: interaction.message.embeds,
    };
  }

  async stringSelect(
    core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const text = interaction.message.embeds[0]?.fields[0]?.value ?? "";
    const select = interaction.values[0] ?? "";
    const [action = "", initialSrcLang = "EN", initialTarLang = "KO"] = args;
    let srcLang = initialSrcLang;
    let tarLang = initialTarLang;

    if (/^\d+p$/.test(select)) {
      return {
        components: [
          interaction.message.components[0]!,
          {
            components: [
              {
                customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|${action}|${srcLang}|${tarLang}|`,
                options: getMenuOptionPage({
                  data: SUPPORTED_LANGS.filter((lang) => {
                    return lang !== (action === "selectSrcLang" ? srcLang : tarLang);
                  }),
                  format: (lang) => {
                    return {
                      emoji: LANG_TO_EMOJI[lang],
                      label: scripts.language[lang] ?? lang,
                      value: lang,
                    };
                  },
                  page: Number.parseInt(select.slice(0, -1), 10),
                }),
                placeholder: action === "selectSrcLang"
                  ? scripts.sourceLanguagePlaceholder
                  : scripts.targetLanguagePlaceholder,
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
        embeds: interaction.message.embeds,
      };
    }

    if (action === "selectSrcLang") {
      if (select === tarLang) {
        tarLang = srcLang;
      }
      srcLang = select;
    } else if (action === "selectTarLang") {
      if (select === srcLang) {
        srcLang = tarLang;
      }
      tarLang = select;
    }

    const data = await this.translate(text, srcLang, tarLang);
    if (data.message !== undefined && data.message !== "") {
      return {
        embeds: [
          {
            color: Colors.error,
            title: data.message,
          },
        ],
      };
    }

    const translatedText = data.translations?.[0]?.text ?? "";
    return this.buildResultPayload({
      botName: core.client.user?.username ?? "",
      scripts,
      sourceLang: srcLang,
      targetLang: tarLang,
      text,
      translatedText,
      userId: interaction.user.id,
    });
  }

  private buildResultPayload(params: {
    botName: string;
    scripts: TranslateScripts;
    sourceLang: string;
    targetLang: string;
    text: string;
    translatedText: string;
    userId: string;
  }): InteractionReplyOptions & InteractionUpdateOptions {
    const {
      botName,
      scripts,
      sourceLang,
      targetLang,
      text,
      translatedText,
      userId,
    } = params;

    return {
      components: [
        {
          components: [
            {
              customId: `${userId}|${this.parent.data.name}|${this.data.name}|selectSrcLang|${sourceLang}|${targetLang}`,
              label: scripts.language[sourceLang] ?? sourceLang,
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `${userId}|${this.parent.data.name}|${this.data.name}|changeLang|${sourceLang}|${targetLang}`,
              emoji: "🔁",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `${userId}|${this.parent.data.name}|${this.data.name}|selectTarLang|${sourceLang}|${targetLang}`,
              label: scripts.language[targetLang] ?? targetLang,
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              inline: false,
              name: scripts.sourceLanguage(scripts.language[sourceLang] ?? sourceLang),
              value: text,
            },
            {
              inline: false,
              name: scripts.targetLanguage(scripts.language[targetLang] ?? targetLang),
              value: translatedText,
            },
          ],
          footer: {
            icon_url: "https://static.deepl.com/img/favicon/tile_144.png",
            text: `Provided by DeepL API • ${botName}`,
          },
          title: scripts.resultEmbedTitle,
        },
      ],
    };
  }

  private async translate(
    text: string,
    source: string | undefined,
    target: string,
  ): Promise<DeepLResponse> {
    const response = await fetch("https://api-free.deepl.com/v2/translate", {
      body: JSON.stringify({
        source_lang: source ?? null,
        target_lang: target,
        text: [text],
      }),
      headers: {
        "Authorization": `DeepL-Auth-Key ${DEEPL_TOKEN ?? ""}`,
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    return await response.json() as DeepLResponse;
  }
}
