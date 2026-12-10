import {
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { UserModel } from "~/database/models/user";

import Colors from "~/utils/colors";
import { mentionCommand } from "~/utils/discord";

interface AccountDeleteScripts {
  agreeToDeletion: string;
  completeDeletion: string;
  createAccountWithCommand: (command: string) => string;
  declineDeletion: string;
  deleteAccountDescription: string;
  deleteAccountTitle: string;
  noAccount: string;
}

const scriptsByLocale: Partial<Record<Locale, AccountDeleteScripts>> = {
  "en-US": {
    agreeToDeletion: "You have agreed to the deletion of the account.",
    completeDeletion: "Your account has been deleted.",
    createAccountWithCommand: (command: string) => {
      return `You can create an account with ${command}.`;
    },
    declineDeletion: "You have declined the deletion of the account.",
    deleteAccountDescription: "It may interfere with the use of some commands.",
    deleteAccountTitle: "Are you sure you want to delete the account?",
    noAccount: "The account does not exist.",
  },
  "ko": {
    agreeToDeletion: "계정 삭제에 동의하셨어요.",
    completeDeletion: "계정을 삭제했어요.",
    createAccountWithCommand: (command: string) => {
      return `${command}으로 계정을 생성할 수 있어요.`;
    },
    declineDeletion: "계정 삭제를 취소하셨어요.",
    deleteAccountDescription: "일부 명령어를 사용하는데 지장이 있을 수 있어요.",
    deleteAccountTitle: "정말 계정을 삭제하시겠어요?",
    noAccount: "계정이 존재하지 않아요.",
  },
};

export class AccountDeleteSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Delete the account.",
        descriptionLocalizations: {
          ko: "계정을 삭제합니다.",
        },
        name: "delete",
        nameLocalizations: {
          ko: "삭제",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const exists = await UserModel.exists({
      _id: interaction.user.id,
    });

    if (exists === null) {
      return {
        embeds: [
          {
            color: Colors.error,
            description: scripts.createAccountWithCommand(
              mentionCommand(core, this.parent.data.name, "create"),
            ),
            title: scripts.noAccount,
          },
        ],
      };
    }

    return {
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${interaction.commandName}|${this.data.name}|agree`,
              emoji: "⭕",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `${interaction.user.id}|${interaction.commandName}|${this.data.name}|decline`,
              emoji: "❌",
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
          description: scripts.deleteAccountDescription,
          title: scripts.deleteAccountTitle,
        },
      ],
    };
  }

  async button(
    _core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionUpdateOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    if (args[0] === "agree") {
      await UserModel.deleteOne({
        _id: interaction.user.id,
      });
      return {
        components: [],
        embeds: [
          {
            color: Colors.accent,
            description: scripts.completeDeletion,
            title: scripts.agreeToDeletion,
          },
        ],
      };
    }

    return {
      components: [],
      embeds: [
        {
          color: Colors.error,
          title: scripts.declineDeletion,
        },
      ],
    };
  }
}
