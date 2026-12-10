import {
  ApplicationCommandOptionType,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";

import { KOREANBOTS_TOKEN } from "~/config";
import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import {
  getUser,
  setUser,
} from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";

interface CompScripts {
  balance: string;
  onePer12h: string;
  pleaseVote: string;
  userCompReward: (username: string) => string;
  voteAndRetry: string;
}

interface KoreanbotsVoteResponse {
  data?: {
    lastVote?: number;
    voted?: boolean;
  };
}

const scriptsByLocale: Partial<Record<Locale, CompScripts>> = {
  "en-US": {
    balance: "Balance",
    onePer12h: "You can receive it once every 12 hours.",
    pleaseVote: "Please Press the Heart",
    userCompReward: (username: string) => {
      return `${username}'s Comp Reward`;
    },
    voteAndRetry: "Please vote and try again.",
  },
  "ko": {
    balance: "잔고",
    onePer12h: "12시간마다 한 번씩 받을 수 있습니다.",
    pleaseVote: "하트를 눌러주세요",
    userCompReward: (username: string) => {
      return `${username}님의 출석 보상`;
    },
    voteAndRetry: "하트를 누른 후 다시 명령어를 실행해주세요.",
  },
};

const REWARD_RANGE: [number, number] = [50_000, 100_000];
const TWELVE_HOURS_MS = 43_200_000;

export class GameCompSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Takes the reward for comp.",
        descriptionLocalizations: {
          ko: "출석 보상을 받아요.",
        },
        name: "comp",
        nameLocalizations: {
          ko: "출석",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      options: {
        cooldown: 5000,
      },
      parent,
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions | void> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const botId = core.client.user?.id ?? "";

    const response = await fetch(
      `https://koreanbots.dev/api/v2/bots/${botId}/vote?userID=${interaction.user.id}`,
      {
        headers: {
          "Authorization": KOREANBOTS_TOKEN ?? "",
          "Content-Type": "application/json",
        },
      },
    );
    const json = await response.json() as KoreanbotsVoteResponse;
    const voteData = json.data;

    if (voteData?.lastVote === undefined || voteData.lastVote === 0 || voteData.voted !== true) {
      await interaction.reply({
        components: [
          {
            components: [
              {
                emoji: "💖",
                style: ButtonStyle.Link,
                type: ComponentType.Button,
                url: `https://koreanbots.dev/bots/${botId}/vote`,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
        embeds: [
          {
            color: Colors.error,
            description: scripts.voteAndRetry,
            image: {
              url: "https://cdn.discordapp.com/attachments/843156045865418752/848215715239690290/comp.gif",
            },
            title: scripts.pleaseVote,
            url: `https://koreanbots.dev/bots/${botId}/vote`,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
      return;
    }

    const userRecord = await getUser(interaction.user.id, ["lastVote", "wallet"]);
    const userLastVote = userRecord?.lastVote ?? 0;
    const userWallet = userRecord?.wallet ?? 0;

    if (voteData.lastVote === userLastVote) {
      await interaction.reply({
        embeds: [
          {
            color: Colors.error,
            description: `<t:${Math.round((TWELVE_HOURS_MS + userLastVote) / 1000)}:R>`,
            title: scripts.onePer12h,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      });
      return;
    }

    await interaction.deferReply();
    const reward = core.utils.math.randomInRange(REWARD_RANGE[0], REWARD_RANGE[1]);
    await setUser(
      interaction.user.id,
      {
        $inc: {
          wallet: reward,
        },
        lastVote: voteData.lastVote,
      },
      true,
    );

    return {
      embeds: [
        {
          color: Colors.accent,
          fields: [
            {
              inline: true,
              name: scripts.balance,
              value: `${(userWallet + reward).toLocaleString(interaction.locale)} (+${reward.toLocaleString(interaction.locale)})`,
            },
          ],
          title: scripts.userCompReward(interaction.user.tag),
        },
      ],
    };
  }
}
