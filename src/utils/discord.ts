import {
  Collection,
  type SelectMenuComponentOptionData,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";
import {
  decodeUnicodeToDecimalButString,
  encodeDecimalToUnicode,
} from "~/core/utils/number";

interface MessageSelectMenuPageOptions<T> {
  contentSize?: number;
  data: Collection<string, T> | T[];
  format(value: T, index: number, array: T[]): SelectMenuComponentOptionData;
  language?: string;
  page?: number;
}

export function getMenuOptionPage<T>({
  contentSize = 25,
  data,
  format,
  page = 1,
}: MessageSelectMenuPageOptions<T>): SelectMenuComponentOptionData[] {
  const items = data instanceof Collection ? [...data.values()] : data;
  const max = Math.ceil(Math.max((items.length - contentSize) / (contentSize - 2), 0)) + 1;
  const options: SelectMenuComponentOptionData[] = [];

  if (max === 1) {
    options.push(...items.map(format));
  } else if (max === page) {
    options.push(
      {
        emoji: "⬅️",
        label: `${page - 1}p`,
        value: `${page - 1}p`,
      },
      ...items.slice(1 - contentSize - items.length + contentSize + (contentSize - 2) * (max - 1)).map(format),
    );
  } else {
    if (page !== 1) {
      options.push({
        emoji: "⬅️",
        label: `${page - 1}p`,
        value: `${page - 1}p`,
      });
    }
    options.push(
      ...items
        .slice(
          contentSize - (page === 1 ? 2 : 1) + (contentSize - 2) * (page - 2),
          contentSize - 1 + (contentSize - 2) * (page - 1),
        )
        .map(format),
      {
        emoji: "➡️",
        label: `${page + 1}p`,
        value: `${page + 1}p`,
      },
    );
  }

  return options;
}

export function getArgsFromCustomId(customId: string): (number | string)[] {
  return customId.split("|").map((arg) => {
    if (/[\u2710-\uC34F]/.test(arg)) {
      return Number(decodeUnicodeToDecimalButString(arg));
    }
    if (/^\d+$/.test(arg)) {
      return Number(arg);
    }
    return arg;
  });
}

interface CreateCustomIdOptions {
  args: (number | string)[];
  command: BotCommand | Subcommand;
  userId?: string;
}

export function createCustomId({
  args,
  command,
  userId,
}: CreateCustomIdOptions): string {
  const parts: (number | string)[] = [...args];
  if (command instanceof Subcommand) {
    if (command.subcommandGroup !== undefined && command.subcommandGroup !== "") {
      parts.unshift(`${command.subcommandGroup} ${command.parent.data.name}`);
    } else {
      parts.unshift(command.parent.data.name);
    }
  }
  parts.unshift(command.data.name);
  parts.unshift(userId ?? "");

  return parts.map((arg) => {
    if (typeof arg === "number") {
      return encodeDecimalToUnicode(arg);
    }
    if (/^\d+$/.test(arg)) {
      return encodeDecimalToUnicode(Number(arg));
    }
    return arg;
  }).join("|");
}

export function mentionCommand(
  core: Core,
  cmd: string,
  subcmdgroup?: string,
  subcmd?: string,
): string {
  const command = core.commands.get(cmd);
  const id = core.client.application?.commands.cache.find((c) => {
    return c.name === command?.data.name;
  })?.id;
  const fullName = [cmd, subcmdgroup, subcmd].filter((part) => {
    return part !== undefined && part !== "";
  }).join(" ");

  if (id === undefined) {
    return `\`/${fullName}\``;
  }
  return `</${fullName}:${id}>`;
}
