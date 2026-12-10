import {
  type ApplicationCommandOptionChoiceData,
  ApplicationCommandOptionType,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  LimitedCollection,
  type Locale,
  type StringSelectMenuInteraction,
} from "discord.js";
import { searchWithPages } from "google-sr";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";
import { ellipsis } from "~/core/utils/string";

import Colors from "~/utils/colors";

interface GoogleSearchScripts {
  googleSearchForQuery: (query: string) => string;
  noResult: string;
}

interface GoogleSearchResult {
  description?: string;
  link?: string;
  title?: string;
}

const scriptsByLocale: Partial<Record<Locale, GoogleSearchScripts>> = {
  "en-US": {
    googleSearchForQuery: (query: string) => {
      return `Google Search for "${query}"`;
    },
    noResult: "There's no result",
  },
  "ko": {
    googleSearchForQuery: (query: string) => {
      return `구글 "${query}" 검색 결과`;
    },
    noResult: "결과가 없습니다",
  },
};

const GOOGLE_ICON_URL = "https://www.stickpng.com/assets/images/5a951939c4ffc33e8c148af2.png";

export class UtilitySearchGoogleSubcommand extends Subcommand {
  private readonly history = new LimitedCollection<string, GoogleSearchResult[]>({
    maxSize: 100,
  });

  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Google something.",
        descriptionLocalizations: {
          ko: "검색어를 구글에 검색해요.",
        },
        name: "google",
        nameLocalizations: {
          ko: "구글",
        },
        options: [
          {
            autocomplete: true,
            description: "Search query.",
            descriptionLocalizations: {
              ko: "검색할 내용.",
            },
            maxLength: 98,
            name: "query",
            nameLocalizations: {
              ko: "검색어",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "search",
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const splits = interaction.options.getString("query", true).split("|");
    const last = splits.pop() ?? "";
    let index = 0;
    if (/^\d$/.test(last)) {
      index = Number.parseInt(last, 10);
    } else {
      splits.push(last);
    }
    const query = splits.join("|");

    const results = await this.googleSearch(query);
    if (results.length === 0) {
      return {
        embeds: [
          {
            author: {
              icon_url: GOOGLE_ICON_URL,
              name: scripts.googleSearchForQuery(query),
            },
            color: Colors.accent,
            description: scripts.noResult,
            footer: {
              text: `Provided by Google APIs • ${core.client.user?.username ?? ""}`,
            },
          },
        ],
      };
    }

    const selected = results[index] ?? results[0]!;
    return {
      embeds: [
        {
          author: {
            icon_url: GOOGLE_ICON_URL,
            name: scripts.googleSearchForQuery(query),
          },
          color: Colors.accent,
          description: ellipsis(selected.description, 4000),
          footer: {
            text: `Provided by Google APIs • ${core.client.user?.username ?? ""}`,
          },
          title: ellipsis(selected.title, 250),
          url: selected.link,
        },
      ],
    };
  }

  async stringSelect(
    core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
  ): Promise<InteractionUpdateOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const selectedValue = interaction.values[0] ?? "";
    const query = selectedValue.slice(0, -2);
    const index = Number.parseInt(selectedValue.slice(-2), 10) || 0;

    const results = await this.googleSearch(query);
    if (results.length === 0) {
      return {
        embeds: [
          {
            author: {
              icon_url: GOOGLE_ICON_URL,
              name: scripts.googleSearchForQuery(query),
            },
            color: Colors.accent,
            description: scripts.noResult,
            footer: {
              text: `Provided by Google APIs • ${core.client.user?.username ?? ""}`,
            },
          },
        ],
      };
    }

    const selected = results[index] ?? results[0]!;
    return {
      components: [
        {
          components: [
            {
              customId: interaction.customId,
              options: results.slice(0, 25).map((item, i) => {
                return {
                  default: i === index,
                  label: ellipsis(item.title ?? "Untitled", 100),
                  value: `${query}${String(i).padStart(2, "0")}`,
                };
              }),
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          author: {
            icon_url: GOOGLE_ICON_URL,
            name: scripts.googleSearchForQuery(query),
          },
          color: Colors.accent,
          description: selected.description,
          footer: {
            text: `Provided by Google APIs • ${core.client.user?.username ?? ""}`,
          },
          title: selected.title,
          url: selected.link,
        },
      ],
    };
  }

  async autocomplete(
    _core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]> {
    const query = interaction.options.getString("query", true).slice(0, 96);
    if (query === "") {
      return [];
    }

    const results = await this.googleSearch(query);
    return results
      .slice(0, 10)
      .filter((item) => {
        return item.title !== undefined && item.title !== "";
      })
      .map((item, index) => {
        return {
          name: ellipsis(item.title, 100),
          value: `${query}|${index}`,
        };
      });
  }

  private async googleSearch(query: string): Promise<GoogleSearchResult[]> {
    const cached = this.history.get(query);
    if (cached !== undefined) {
      return cached;
    }

    const pages = await searchWithPages({
      pages: 3,
      query,
    }) as GoogleSearchResult[][];
    const results: GoogleSearchResult[] = [];
    for (const page of pages) {
      results.push(...page);
    }

    this.history.set(query, results);
    return results;
  }
}
