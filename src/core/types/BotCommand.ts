import {
  type ApplicationCommandData,
  type ApplicationCommandOptionChoiceData,
  type ApplicationCommandOptionData,
  ApplicationCommandOptionType,
  type ApplicationCommandSubCommandData,
  type ApplicationCommandSubGroupData,
  type AutocompleteInteraction,
  type ButtonInteraction,
  type ChatInputApplicationCommandData,
  type ChatInputCommandInteraction,
  Collection,
  type InteractionEditReplyOptions,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type MessageContextMenuCommandInteraction,
  type ModalSubmitInteraction,
  type PermissionResolvable,
  type RepliableInteraction,
  type StringSelectMenuInteraction,
  type UserContextMenuCommandInteraction,
} from "discord.js";

import type Core from "~/core/Core";
import { existsUser } from "~/database/repositories/userRepo";

export interface CommandOptions {
  botPermissions?: PermissionResolvable[];
  cooldown?: number;
  guilds?: string[];
  registrationRequired?: boolean;
  userPermissions?: PermissionResolvable[];
  whitelist?: string[];
}

export interface BotCommandData<T extends CommandOptions = CommandOptions> {
  data: ApplicationCommandData;
  options?: T;
  subcommands?: Collection<string, Subcommand<T>>;
}

export interface SubcommandData<T extends CommandOptions = CommandOptions> {
  data: ApplicationCommandSubCommandData;
  options?: T;
  parent: BotCommand<T>;
  subcommandGroup?: string;
}

export type CheckExecutableReason =
  | "bot_permissions"
  | "cooldown"
  | "registration_required"
  | "user_permissions"
  | "whitelist";

export interface CheckExecutableResult {
  cooldownUntil?: number;
  executable: boolean;
  missingPermissions?: PermissionResolvable[];
  reason?: CheckExecutableReason;
}

abstract class BaseCommand<T extends CommandOptions> {
  readonly cooldowns?: Collection<string, number>;
  readonly options?: T;

  protected constructor(options?: T) {
    this.options = options;
    if (options?.cooldown !== undefined) {
      this.cooldowns = new Collection<string, number>();
    }
  }

  async checkExecutable(
    _core: Core,
    interaction: RepliableInteraction<"cached">,
  ): Promise<CheckExecutableResult> {
    const command = this instanceof Subcommand ? this.parent : (this as unknown as BotCommand<T>);
    const subcommand = this instanceof Subcommand ? this : undefined;

    if (
      (subcommand?.options?.whitelist !== undefined
        && !subcommand.options.whitelist.includes(interaction.user.id))
      || (command.options?.whitelist !== undefined
        && !command.options.whitelist.includes(interaction.user.id))
    ) {
      return {
        executable: false,
        reason: "whitelist",
      };
    }

    const userPermissions = subcommand?.options?.userPermissions ?? command.options?.userPermissions ?? [];
    if (userPermissions.length > 0 && !interaction.member.permissions.has(userPermissions)) {
      return {
        executable: false,
        missingPermissions: userPermissions,
        reason: "user_permissions",
      };
    }

    const botPermissions = subcommand?.options?.botPermissions ?? command.options?.botPermissions ?? [];
    if (botPermissions.length > 0 && !(interaction.guild.members.me?.permissions.has(botPermissions) ?? false)) {
      return {
        executable: false,
        missingPermissions: botPermissions,
        reason: "bot_permissions",
      };
    }

    if (subcommand?.options?.cooldown !== undefined && subcommand.cooldowns !== undefined) {
      const cooldown = subcommand.cooldowns.get(interaction.user.id) ?? 0;
      if (Date.now() < cooldown) {
        return {
          cooldownUntil: cooldown,
          executable: false,
          reason: "cooldown",
        };
      }
      subcommand.cooldowns.set(interaction.user.id, Date.now() + subcommand.options.cooldown);
    } else if (command.options?.cooldown !== undefined && command.cooldowns !== undefined) {
      const cooldown = command.cooldowns.get(interaction.user.id) ?? 0;
      if (Date.now() < cooldown) {
        return {
          cooldownUntil: cooldown,
          executable: false,
          reason: "cooldown",
        };
      }
      command.cooldowns.set(interaction.user.id, Date.now() + command.options.cooldown);
    }

    if (subcommand?.options?.registrationRequired === true || command.options?.registrationRequired === true) {
      const exists = await existsUser(interaction.user.id);
      if (!exists) {
        return {
          executable: false,
          reason: "registration_required",
        };
      }
    }

    return {
      executable: true,
    };
  }

  hasOption(optionName: keyof T): boolean {
    return this.options !== undefined && optionName in this.options;
  }

  getOption<K extends keyof T>(optionName: K): T[K] | undefined {
    return this.options?.[optionName];
  }

  autocomplete?(
    core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]>;
  button?(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions | InteractionUpdateOptions | void>;
  chatInput?(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions | void>;
  messageContextMenu?(
    core: Core,
    interaction: MessageContextMenuCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions | void>;
  modalSubmit?(
    core: Core,
    interaction: ModalSubmitInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions | void>;
  stringSelect?(
    core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions | InteractionUpdateOptions | void>;
  userContextMenu?(
    core: Core,
    interaction: UserContextMenuCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions | InteractionReplyOptions | void>;
}

export abstract class BotCommand<T extends CommandOptions = CommandOptions> extends BaseCommand<T> {
  readonly data: ApplicationCommandData;
  readonly subcommands?: Collection<string, Subcommand<T>>;

  protected constructor(data: BotCommandData<T>) {
    super(data.options);
    this.data = data.data;
    this.subcommands = data.subcommands;
  }

  protected registerSubcommands(subcommands: Subcommand<T>[]): void {
    if (this.subcommands === undefined) {
      throw new Error(`${this.data.name}: subcommands collection is not initialized.`);
    }

    const chatInputData = this.data as ChatInputApplicationCommandData;
    const existingOptions: ApplicationCommandOptionData[] = chatInputData.options
      ? [...chatInputData.options]
      : [];

    for (const subcommand of subcommands) {
      if (subcommand.subcommandGroup !== undefined && subcommand.subcommandGroup !== "") {
        const key = `${subcommand.subcommandGroup} ${subcommand.data.name}`;
        this.subcommands.set(key, subcommand);

        const groupIndex = existingOptions.findIndex((option) => {
          return (
            option.type === ApplicationCommandOptionType.SubcommandGroup
            && option.name === subcommand.subcommandGroup
          );
        });

        if (groupIndex === -1) {
          throw new Error(
            `${this.data.name}: SubcommandGroup "${subcommand.subcommandGroup}" not found in options.`,
          );
        }

        const group = existingOptions[groupIndex] as ApplicationCommandSubGroupData;
        existingOptions[groupIndex] = {
          ...group,
          options: [
            ...group.options,
            subcommand.data,
          ],
        };
      } else {
        this.subcommands.set(subcommand.data.name, subcommand);
        existingOptions.push(subcommand.data);
      }
    }

    chatInputData.options = existingOptions;
  }
}

export abstract class Subcommand<T extends CommandOptions = CommandOptions> extends BaseCommand<T> {
  readonly data: ApplicationCommandSubCommandData;
  readonly parent: BotCommand<T>;
  readonly subcommandGroup?: string;

  protected constructor(data: SubcommandData<T>) {
    super(data.options);
    this.data = data.data;
    this.parent = data.parent;
    this.subcommandGroup = data.subcommandGroup;
  }
}
