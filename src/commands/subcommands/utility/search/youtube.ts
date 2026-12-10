import {
  type ApplicationCommandOptionChoiceData,
  ApplicationCommandOptionType,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type InteractionUpdateOptions,
  LimitedCollection,
  type Locale,
  type StringSelectMenuInteraction,
} from "discord.js";
import YouTube, { type Video } from "youtube-sr";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";
import { ellipsis } from "~/core/utils/string";

import Colors from "~/utils/colors";

interface YoutubeSearchScripts {
  noResult: string;
  youtubeSearchForQuery: (query: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, YoutubeSearchScripts>> = {
  "en-US": {
    noResult: "There's no result",
    youtubeSearchForQuery: (query: string) => {
      return `Youtube Search for "${query}"`;
    },
  },
  "ko": {
    noResult: "결과가 없습니다",
    youtubeSearchForQuery: (query: string) => {
      return `유튜브 "${query}" 검색 결과`;
    },
  },
};

const YOUTUBE_ICON_URL = "https://www.youtube.com/s/desktop/1c21ae68/img/favicon_144x144.png";

export class UtilitySearchYoutubeSubcommand extends Subcommand {
  private readonly history = new LimitedCollection<string, Video[]>({
    maxSize: 100,
  });

  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Search on YouTube.",
        descriptionLocalizations: {
          ko: "유튜브에 검색해요.",
        },
        name: "youtube",
        nameLocalizations: {
          ko: "유튜브",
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
  ): Promise<InteractionEditReplyOptions> {
    await interaction.deferReply();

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

    const results = await this.getSearchResult(query);
    if (results.length === 0) {
      return {
        embeds: [
          {
            author: {
              icon_url: YOUTUBE_ICON_URL,
              name: scripts.youtubeSearchForQuery(query),
            },
            color: Colors.accent,
            description: scripts.noResult,
            footer: {
              text: `Provided by Youtube Search • ${core.client.user?.username ?? ""}`,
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
              customId: `${interaction.user.id}|${interaction.commandName}|${interaction.options.getSubcommandGroup() ?? ""} ${interaction.options.getSubcommand()}`,
              options: results.slice(0, 25).map((item, i) => {
                return {
                  default: i === index,
                  label: ellipsis(`${ellipsis(item.channel?.name, 25)} - ${item.title ?? ""}`, 100),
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
            icon_url: YOUTUBE_ICON_URL,
            name: scripts.youtubeSearchForQuery(query),
          },
          color: Colors.accent,
          description: selected.description,
          footer: {
            text: `Provided by Youtube Search • ${core.client.user?.username ?? ""}`,
          },
          image: {
            url: selected.thumbnail?.url ?? "",
          },
          title: ellipsis(`${ellipsis(selected.channel?.name, 25)} - ${selected.title ?? ""}`, 100),
          url: selected.url,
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

    const results = await this.getSearchResult(query);
    if (results.length === 0) {
      return {
        embeds: [
          {
            author: {
              icon_url: YOUTUBE_ICON_URL,
              name: scripts.youtubeSearchForQuery(query),
            },
            color: Colors.accent,
            description: scripts.noResult,
            footer: {
              text: `Provided by Youtube Search • ${core.client.user?.username ?? ""}`,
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
                  label: ellipsis(`${ellipsis(item.channel?.name, 25)} - ${item.title ?? ""}`, 100),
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
            icon_url: YOUTUBE_ICON_URL,
            name: scripts.youtubeSearchForQuery(query),
          },
          color: Colors.accent,
          description: selected.description,
          footer: {
            text: `Provided by Youtube Search • ${core.client.user?.username ?? ""}`,
          },
          image: {
            url: selected.thumbnail?.url ?? "",
          },
          title: ellipsis(`${ellipsis(selected.channel?.name, 25)} - ${selected.title ?? ""}`, 100),
          url: selected.url,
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

    const results = await this.getSearchResult(query);
    return results.slice(0, 10).map((item, index) => {
      return {
        name: ellipsis(`${ellipsis(item.channel?.name, 25)} - ${item.title ?? ""}`, 100),
        value: `${query}|${index}`,
      };
    });
  }

  private async getSearchResult(query: string): Promise<Video[]> {
    const cached = this.history.get(query);
    if (cached !== undefined) {
      return cached;
    }

    const results = await YouTube.search(query, {
      limit: 25,
      type: "video",
    });
    this.history.set(query, results);
    return results;
  }
}
