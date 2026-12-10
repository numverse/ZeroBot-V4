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

interface AccountCreateScripts {
  agreeToTermsAndConditions: string;
  cancelRegistration: string;
  completeRegistration: string;
  createAccountDescription: string;
  createAccountFooter: string;
  createAccountTitle: string;
  declineTermsAndConditions: string;
  deleteAccountWithCommand: (command: string) => string;
  onlyOneAccountCanBeCreated: string;
}

const scriptsByLocale: Partial<Record<Locale, AccountCreateScripts>> = {
  "en-US": {
    agreeToTermsAndConditions: "You have agreed to the Terms & Conditions Agreement.",
    cancelRegistration: "You have canceled the registration.",
    completeRegistration: "You have completed your registration.",
    createAccountDescription: "[Terms of Service](https://zerobot.kr/terms), [Privacy Policy](https://zerobot.kr/privacy)",
    createAccountFooter: "You can agree by pressing the ⭕ button below.",
    createAccountTitle: "Terms & Conditions Agreement",
    declineTermsAndConditions: "You have declined the Terms & Conditions Agreement.",
    deleteAccountWithCommand: (command: string) => {
      return `You can delete the account with ${command}.`;
    },
    onlyOneAccountCanBeCreated: "You can only create one account.",
  },
  "ko": {
    agreeToTermsAndConditions: "서비스 이용약관에 동의하셨어요.",
    cancelRegistration: "계정 생성을 취소했어요.",
    completeRegistration: "계정 생성을 완료했어요.",
    createAccountDescription: "[서비스 이용약관](https://zerobot-policies.pages.dev/terms), [개인정보 처리방침](https://zerobot-policies.pages.dev/privacy)",
    createAccountFooter: "아래 ⭕ 버튼을 눌러 약관에 동의해주세요.",
    createAccountTitle: "이용약관 동의",
    declineTermsAndConditions: "서비스 이용약관에 거부하셨어요.",
    deleteAccountWithCommand: (command: string) => {
      return `${command}으로 계정을 삭제할 수 있어요.`;
    },
    onlyOneAccountCanBeCreated: "계정은 하나만 생성할 수 있어요.",
  },
};

export class AccountCreateSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Create an account.",
        descriptionLocalizations: {
          ko: "계정을 생성합니다.",
        },
        name: "create",
        nameLocalizations: {
          ko: "생성",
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

    if (exists !== null) {
      return {
        embeds: [
          {
            color: Colors.error,
            description: scripts.deleteAccountWithCommand(
              mentionCommand(core, this.parent.data.name, "delete"),
            ),
            title: scripts.onlyOneAccountCanBeCreated,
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
          description: scripts.createAccountDescription,
          footer: {
            icon_url: interaction.user.displayAvatarURL(),
            text: scripts.createAccountFooter,
          },
          title: scripts.createAccountTitle,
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
      await UserModel.create({
        _id: interaction.user.id,
      });
      return {
        components: [],
        embeds: [
          {
            color: Colors.accent,
            description: scripts.completeRegistration,
            title: scripts.agreeToTermsAndConditions,
          },
        ],
      };
    }

    return {
      components: [],
      embeds: [
        {
          color: Colors.error,
          description: scripts.cancelRegistration,
          title: scripts.declineTermsAndConditions,
        },
      ],
    };
  }
}
