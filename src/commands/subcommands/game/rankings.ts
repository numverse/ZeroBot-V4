import {
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type Locale,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { getRankedUsersByWallet } from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface RankingsScripts {
  cashNotation: (value: string) => string;
  nthPlace: (place: number | string) => string;
  walletRank: string;
}

const scriptsByLocale: Partial<Record<Locale, RankingsScripts>> = {
  "en-US": {
    cashNotation: (value: string) => {
      return value;
    },
    nthPlace: (place: number | string) => {
      return `${place}th`;
    },
    walletRank: "Wallet Rankings",
  },
  "ko": {
    cashNotation: (value: string) => {
      return value;
    },
    nthPlace: (place: number | string) => {
      return `${place}위`;
    },
    walletRank: "지갑 순위",
  },
};

const MEDALS = ["🥇", "🥈", "🥉"] as const;

export class GameRankingsSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows currency rankings",
        descriptionLocalizations: {
          ko: "화폐 보유 순위를 보여줘요.",
        },
        name: "rankings",
        nameLocalizations: {
          ko: "순위",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    await interaction.deferReply();

    const {
      count,
      users,
    } = await getRankedUsersByWallet(15, 0);
    const resolvedUsers = await this.setUsername(core, users);

    return {
      components: [
        {
          components: [
            {
              customId: "disabled1",
              disabled: true,
              label: "◀",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: "disabled2",
              disabled: true,
              label: `1 / ${Math.ceil(count / 15)}`,
              style: ButtonStyle.Secondary,
              type: ComponentType.Button,
            },
            {
              customId: `${interaction.user.id}|${interaction.commandName}|${interaction.options.getSubcommand()}|2`,
              disabled: count <= 15,
              label: "▶",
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
          fields: resolvedUsers.map((entry, index) => {
            return {
              inline: true,
              name: MEDALS[index] ?? scripts.nthPlace(index + 1),
              value: `**@${entry.username}**\n> ${scripts.cashNotation(entry.wallet.toLocaleString(interaction.locale))}`,
            };
          }),
          title: `${scripts.walletRank} (${scripts.nthPlace(`1-${Math.min(15, count)}`)})`,
        },
      ],
    };
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions> {
    const page = Number.parseInt(args[0] ?? "1", 10);

    await interaction.update({
      components: [
        {
          components: [
            {
              customId: "disabled1",
              disabled: true,
              label: "◀",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: "disabled2",
              disabled: true,
              emoji: {
                animated: true,
                id: "1078092859611283498",
                name: "loading",
              },
              style: ButtonStyle.Secondary,
              type: ComponentType.Button,
            },
            {
              customId: "disabled3",
              disabled: true,
              label: "▶",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
    });

    const {
      count,
      users,
    } = await getRankedUsersByWallet(page * 15, (page - 1) * 15);
    const resolvedUsers = await this.setUsername(core, users);

    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const [, commandName = "", subcommandName = ""] = interaction.customId.split("|");
    const maxPage = Math.ceil(count / 15);

    return {
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${commandName}|${subcommandName}|${page - 1}`,
              disabled: page === 1,
              label: "◀",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: "disabled2",
              disabled: true,
              label: `${page} / ${maxPage}`,
              style: ButtonStyle.Secondary,
              type: ComponentType.Button,
            },
            {
              customId: `${interaction.user.id}|${commandName}|${subcommandName}|${page + 1}`,
              disabled: page === maxPage,
              label: "▶",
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
          fields: resolvedUsers.map((entry, index) => {
            const globalIndex = index + (page - 1) * 15;
            return {
              inline: true,
              name: MEDALS[globalIndex] ?? scripts.nthPlace(globalIndex + 1),
              value: `**@${entry.username}**\n> ${scripts.cashNotation(entry.wallet.toLocaleString(interaction.locale))}`,
            };
          }),
          title: `${scripts.walletRank} (${scripts.nthPlace(`${(page - 1) * 15 + 1}-${page === maxPage ? count : page * 15}`)})`,
        },
      ],
    };
  }

  private async setUsername(
    core: Core,
    users: {
      id: string;
      wallet: number;
    }[],
  ): Promise<{
    id: string;
    username: string;
    wallet: number;
  }[]> {
    const result: {
      id: string;
      username: string;
      wallet: number;
    }[] = [];

    for (const entry of users) {
      const user = await core.client.users.fetch(entry.id);
      result.push({
        id: entry.id,
        username: user.tag,
        wallet: entry.wallet,
      });
    }
    return result;
  }
}
