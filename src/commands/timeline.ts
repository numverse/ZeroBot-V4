import {
  ApplicationCommandType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
  type StringSelectMenuInteraction,
  type User,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

import type Core from "~/core/Core";
import { BotCommand } from "~/core/types/BotCommand";

import { type IPresence } from "~/database/models/presence";
import {
  getPresenceByDate,
  getPresenceLatestDate,
} from "~/database/repositories/presenceRepo";

import Colors from "~/utils/colors";
import { getMenuOptionPage } from "~/utils/discord";

interface TimelineScripts {
  dnd: string;
  idle: string;
  offline: string;
  online: string;
  userTimeline: (username: string) => string;
}

interface DurationFormatConstructor {
  new (locale: Locale, options: { style: string }): {
    format(duration: {
      hours: number;
      minutes: number;
      seconds: number;
    }): string;
  };
}

const scriptsByLocale: Partial<Record<Locale, TimelineScripts>> = {
  "en-US": {
    dnd: "Do not disturb",
    idle: "Idle",
    offline: "Offline",
    online: "Online",
    userTimeline: (username: string) => {
      return `${username}'s timeline`;
    },
  },
  "ko": {
    dnd: "방해금지",
    idle: "자리비움",
    offline: "오프라인",
    online: "온라인",
    userTimeline: (username: string) => {
      return `${username}님의 타임라인`;
    },
  },
};

const STATUS_COLORS = [
  {
    b: 113,
    g: 103,
    r: 95,
  },
  {
    b: 26,
    g: 166,
    r: 250,
  },
  {
    b: 129,
    g: 181,
    r: 67,
  },
  {
    b: 71,
    g: 71,
    r: 240,
  },
] as const;

const KST_OFFSET_MS = 32_400_000;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export class TimelineCommand extends BotCommand {
  private readonly coverImage: Buffer;
  private readonly maskImage: Buffer;

  constructor() {
    super({
      data: {
        description: "Shows your Discord timeline.",
        descriptionLocalizations: {
          ko: "디스코드 타임라인을 보여줍니다.",
        },
        name: "timeline",
        nameLocalizations: {
          ko: "타임라인",
        },
        type: ApplicationCommandType.ChatInput,
      },
      options: {
        cooldown: 5000,
        registrationRequired: true,
      },
    });

    this.coverImage = fs.readFileSync(
      path.join(import.meta.dirname, "../media/images/timeline_table.png"),
    );
    this.maskImage = Buffer.from(
      "<svg><rect x=\"0\" y=\"0\" width=\"456\" height=\"25\" rx=\"5\" ry=\"5\"/></svg>",
    );
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions> {
    const startTime = this.getKSTMidnight();
    await interaction.deferReply();
    const targetUser = interaction.options.getUser("user") ?? interaction.user;
    return this.getTimelineMessage(interaction.locale, targetUser, startTime);
  }

  async button(
    _core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions> {
    await interaction.deferUpdate();
    const row = interaction.message.components[0];
    const dateButton = row !== undefined && "components" in row ? row.components[1] : undefined;
    const labelStr = dateButton !== undefined && "label" in dateButton && dateButton.label !== null
      ? dateButton.label
      : "";

    if (args[0] === "date") {
      const from = await getPresenceLatestDate(interaction.user.id) ?? new Date();
      const now = new Date(Date.now() + KST_OFFSET_MS);
      const monthDiff = (now.getUTCFullYear() - from.getUTCFullYear()) * 12 + (now.getUTCMonth() - from.getUTCMonth());
      const cur = new Date(labelStr);
      const curMonthDiff = (cur.getUTCFullYear() - from.getUTCFullYear()) * 12 + (cur.getUTCMonth() - from.getUTCMonth());
      const curYear = cur.getFullYear();
      const curMonth = cur.getMonth() + 1;
      const curDate = cur.getDate();

      return this.buildDateSelector({
        curDate,
        curMonth,
        curMonthDiff,
        curYear,
        datePage: curDate > 24 ? 2 : 1,
        from,
        locale: interaction.locale,
        maxDate: monthDiff - curMonthDiff > 0 ? new Date(curYear, curMonth, 0).getDate() : now.getDate(),
        monthDiff,
        monthPage: Math.ceil(Math.max((curMonthDiff - 24) / 23, 0)) + 1,
        startDate: 1,
        userId: interaction.user.id,
      });
    }

    let startTime = 0;
    let endTime = 0;
    if (args[0] === "yday") {
      endTime = new Date(labelStr).getTime() - KST_OFFSET_MS;
      startTime = endTime - DAY_MS;
    } else {
      startTime = new Date(labelStr).getTime() - KST_OFFSET_MS + DAY_MS;
      endTime = startTime + DAY_MS;
    }

    return this.getTimelineMessage(
      interaction.locale,
      interaction.user,
      new Date(startTime),
      new Date(Math.min(Date.now(), endTime)),
    );
  }

  async stringSelect(
    _core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions> {
    await interaction.deferUpdate();
    const now = new Date(Date.now() + KST_OFFSET_MS);
    const value = interaction.values[0] ?? "";
    const from = await getPresenceLatestDate(interaction.user.id) ?? new Date();

    if (args[0] === "selectMonth") {
      const monthDiff = (now.getUTCFullYear() - from.getUTCFullYear()) * 12 + (now.getUTCMonth() - from.getUTCMonth());

      if (value.endsWith("p")) {
        return {
          components: [
            {
              components: [
                {
                  customId: `${interaction.user.id}|${this.data.name}|selectMonth`,
                  options: getMenuOptionPage({
                    data: Array.from({
                      length: monthDiff + 1,
                    }, (_v, i) => {
                      return i;
                    }),
                    format: (index: number) => {
                      let year = from.getUTCFullYear();
                      let month = from.getUTCMonth() + 1 + index;
                      if (month > 12) {
                        year += Math.floor(month / 12);
                        month %= 12;
                      }
                      return {
                        label: new Date(year, month - 1).toLocaleDateString(interaction.locale, {
                          month: "long",
                          year: "numeric",
                        }),
                        value: `${year}|${month}`,
                      };
                    },
                    page: Number(value.slice(0, -1)),
                  }),
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
            {
              components: [
                {
                  customId: "disabled",
                  disabled: true,
                  options: [
                    {
                      label: "dummy",
                      value: "dummy",
                    },
                  ],
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
          ],
        };
      }

      const [yearStr, monthStr] = value.split("|");
      const curYear = Number(yearStr);
      const curMonth = Number(monthStr);
      const dayOfWeek = new Date(curYear, curMonth - 1, 1);
      const curMonthDiff = (dayOfWeek.getUTCFullYear() - from.getUTCFullYear()) * 12 + (dayOfWeek.getUTCMonth() - from.getUTCMonth());

      return this.buildDateSelector({
        curDate: 0,
        curMonth,
        curMonthDiff,
        curYear,
        datePage: 1,
        from,
        locale: interaction.locale,
        maxDate: monthDiff - curMonthDiff > 0 ? new Date(curYear, curMonth, 0).getDate() : now.getDate(),
        monthDiff,
        monthPage: Math.ceil(Math.max((curMonthDiff - 24) / 23, 0)) + 1,
        startDate: curMonthDiff < 1 ? new Date(from.getTime() + KST_OFFSET_MS).getDate() : 1,
        userId: interaction.user.id,
      });
    }

    if (args[0] === "selectDate") {
      const tarYear = Number(args[1]);
      const tarMonth = Number(args[2]);
      const fromMonthDiff = (tarYear - from.getUTCFullYear()) * 12 + (tarMonth - 1 - from.getUTCMonth());
      const startDate = fromMonthDiff < 1 ? new Date(from.getTime() + KST_OFFSET_MS).getDate() : 1;

      if (value.endsWith("p")) {
        const nowMonthDiff = (now.getUTCFullYear() - tarYear) * 12 + (now.getUTCMonth() - tarMonth + 1);
        const dayCount = (nowMonthDiff > 0 ? new Date(tarYear, tarMonth, 0).getDate() : now.getDate()) - startDate + 1;

        return {
          components: [
            interaction.message.components[0]!,
            {
              components: [
                {
                  customId: `${interaction.user.id}|${this.data.name}|selectDate|${tarYear}|${tarMonth}`,
                  options: getMenuOptionPage({
                    data: Array.from({
                      length: dayCount,
                    }, (_v, i) => {
                      return i + startDate;
                    }),
                    format: (date: number) => {
                      return {
                        label: new Date(tarYear, tarMonth - 1, date).toLocaleDateString(interaction.locale, {
                          day: "2-digit",
                          weekday: "short",
                        }),
                        value: `${date}`,
                      };
                    },
                    page: Number(value.slice(0, -1)),
                  }),
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
          ],
        };
      }

      const startTime = new Date(new Date(tarYear, tarMonth - 1, Number(value)).getTime() - KST_OFFSET_MS);
      return this.getTimelineMessage(
        interaction.locale,
        interaction.user,
        startTime,
        new Date(Math.min(Date.now(), startTime.getTime() + DAY_MS)),
      );
    }

    return {};
  }

  private buildDateSelector(params: {
    curDate: number;
    curMonth: number;
    curMonthDiff: number;
    curYear: number;
    datePage: number;
    from: Date;
    locale: Locale;
    maxDate: number;
    monthDiff: number;
    monthPage: number;
    startDate: number;
    userId: string;
  }): InteractionEditReplyOptions {
    const {
      curDate,
      curMonth,
      curMonthDiff,
      curYear,
      datePage,
      from,
      locale,
      maxDate,
      monthDiff,
      monthPage,
      startDate,
      userId,
    } = params;

    return {
      components: [
        {
          components: [
            {
              customId: `${userId}|${this.data.name}|selectMonth`,
              options: getMenuOptionPage({
                data: Array.from({
                  length: monthDiff + 1,
                }, (_v, i) => {
                  return i;
                }),
                format: (index: number) => {
                  let year = from.getUTCFullYear();
                  let month = from.getUTCMonth() + 1 + index;
                  if (month > 12) {
                    year += Math.floor(month / 12);
                    month %= 12;
                  }
                  return {
                    default: curMonthDiff === index,
                    label: new Date(year, month - 1).toLocaleDateString(locale, {
                      month: "long",
                      year: "numeric",
                    }),
                    value: `${year}|${month}`,
                  };
                },
                page: monthPage,
              }),
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
        {
          components: [
            {
              customId: `${userId}|${this.data.name}|selectDate|${curYear}|${curMonth}`,
              options: getMenuOptionPage({
                data: Array.from({
                  length: maxDate - startDate + 1,
                }, (_v, i) => {
                  return i + startDate;
                }),
                format: (date: number) => {
                  return {
                    default: date === curDate,
                    label: new Date(curYear, curMonth - 1, date).toLocaleDateString(locale, {
                      day: "2-digit",
                      weekday: "short",
                    }),
                    value: `${date}`,
                  };
                },
                page: datePage,
              }),
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
    };
  }

  private async getTimelineMessage(
    locale: Locale,
    user: User,
    startTime: Date,
    endTime = new Date(),
  ): Promise<InteractionEditReplyOptions & InteractionUpdateOptions> {
    const scripts = scriptsByLocale[locale] ?? scriptsByLocale["en-US"]!;
    let existPrev = false;
    const result = await getPresenceByDate(user.id, startTime, endTime);

    const items = result.items.filter((value, index, array) => {
      if (index === 0) {
        return true;
      }
      const prev = array[index - 1]!;
      const currStatus = Math.max(
        value.status & 0b11,
        (value.status >> 2) & 0b11,
        (value.status >> 4) & 0b11,
      );
      const prevStatus = Math.max(
        prev.status & 0b11,
        (prev.status >> 2) & 0b11,
        (prev.status >> 4) & 0b11,
      );
      return currStatus !== prevStatus;
    });

    if (items.length === 0 && result.lastItem[0] !== undefined) {
      items.push({
        ...result.lastItem[0],
        timestamp: startTime,
      } as IPresence);
    }

    if (result.firstItem[0] !== undefined) {
      existPrev = true;
      items.unshift({
        ...result.firstItem[0],
        timestamp: startTime,
      } as IPresence);
    }

    const {
      attachment,
      totalHours,
    } = await this.getTimelineImage(items, startTime, endTime);

    return {
      components: [
        {
          components: [
            {
              customId: `${user.id}|${this.data.name}|yday`,
              disabled: !existPrev,
              emoji: "⬅️",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `${user.id}|${this.data.name}|date`,
              label: new Date(startTime).toLocaleDateString(locale, {
                day: "2-digit",
                month: "2-digit",
                timeZone: "Asia/Seoul",
                year: "numeric",
              }),
              style: ButtonStyle.Secondary,
              type: ComponentType.Button,
            },
            {
              customId: `${user.id}|${this.data.name}|tmr`,
              disabled: startTime.getTime() === this.getKSTMidnight().getTime(),
              emoji: "➡️",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          author: {
            icon_url: user.displayAvatarURL({
              size: 2048,
            }),
            name: user.tag,
          },
          color: Colors.accent,
          fields: [
            {
              inline: false,
              name: `<:online:1219186855690375241> ${scripts.online}`,
              value: this.formatDuration((totalHours[2] ?? 0) / 1000, locale),
            },
            {
              inline: false,
              name: `<:idle:1219183950115639316> ${scripts.idle}`,
              value: this.formatDuration((totalHours[1] ?? 0) / 1000, locale),
            },
            {
              inline: false,
              name: `<:dnd:1219187323481100389> ${scripts.dnd}`,
              value: this.formatDuration((totalHours[3] ?? 0) / 1000, locale),
            },
            {
              inline: false,
              name: `<:offline:1219187156321308692> ${scripts.offline}`,
              value: this.formatDuration((totalHours[0] ?? 0) / 1000, locale),
            },
          ].filter(({ value }) => {
            return value !== "";
          }),
          image: {
            url: "attachment://timeline.png",
          },
        },
      ],
      files: [
        {
          attachment,
          name: "timeline.png",
        },
      ],
    };
  }

  private async getTimelineImage(
    timeline: IPresence[],
    startTime: Date,
    endTime = new Date(),
  ): Promise<{
    attachment: Buffer;
    totalHours: number[];
  }> {
    const totalHours = [0, 0, 0, 0];
    const previewComposite: sharp.OverlayOptions[] = [];
    const composite: sharp.OverlayOptions[] = [];

    for (const [index, entry] of timeline.entries()) {
      const nextTimestamp = timeline[index + 1]?.timestamp ?? endTime;
      const duration = nextTimestamp.getTime() - entry.timestamp.getTime();
      const status = Math.max(
        entry.status & 0b11,
        (entry.status >> 2) & 0b11,
        (entry.status >> 4) & 0b11,
      );
      totalHours[status] = (totalHours[status] ?? 0) + duration;

      const color = STATUS_COLORS[status] ?? STATUS_COLORS[0];

      previewComposite.push({
        input: {
          create: {
            background: color,
            channels: 3,
            height: 25,
            width: Math.max(Math.ceil((456 / DAY_MS) * duration), 1),
          },
        },
        left: Math.round((456 / DAY_MS) * (entry.timestamp.getTime() - startTime.getTime())),
        top: 0,
      });

      const h1 = Math.floor((entry.timestamp.getTime() - startTime.getTime()) / HOUR_MS);
      const h2 = Math.floor((nextTimestamp.getTime() - startTime.getTime()) / HOUR_MS);
      const start = Math.round(0.0001 * ((entry.timestamp.getTime() - startTime.getTime()) % HOUR_MS));

      if (h1 === h2) {
        const size = Math.ceil(
          0.0001 * ((nextTimestamp.getTime() - startTime.getTime()) % HOUR_MS) - start,
        );
        composite.push({
          input: {
            create: {
              background: color,
              channels: 3,
              height: Math.max(size, 1),
              width: 18,
            },
          },
          left: 30 + 18 * h1,
          top: 443 - size - start,
        });
      } else {
        composite.push({
          input: {
            create: {
              background: color,
              channels: 3,
              height: Math.max(360 - start, 1),
              width: 18,
            },
          },
          left: 30 + 18 * h1,
          top: 83,
        });
        for (let j = 1; j < h2 - h1; j++) {
          composite.push({
            input: {
              create: {
                background: color,
                channels: 3,
                height: 360,
                width: 18,
              },
            },
            left: 30 + 18 * (h1 + j),
            top: 83,
          });
        }
        const size = Math.ceil(0.0001 * ((nextTimestamp.getTime() - startTime.getTime()) % HOUR_MS));
        if (size > 0) {
          composite.push({
            input: {
              create: {
                background: color,
                channels: 3,
                height: size,
                width: 18,
              },
            },
            left: 30 + 18 * h2,
            top: 443 - size,
          });
        }
      }
    }

    const preview = await sharp({
      create: {
        background: {
          b: 51,
          g: 51,
          r: 51,
        },
        channels: 3,
        height: 25,
        width: 456,
      },
    })
      .composite([
        ...previewComposite,
        {
          blend: "dest-in",
          input: this.maskImage,
        },
      ])
      .png()
      .toBuffer();

    const attachment = await sharp({
      create: {
        background: {
          b: 24,
          g: 24,
          r: 24,
        },
        channels: 3,
        height: 480,
        width: 480,
      },
    })
      .composite([
        ...composite,
        {
          input: preview,
          left: 11,
          top: 23,
        },
        {
          input: this.coverImage,
        },
      ])
      .png()
      .toBuffer();

    return {
      attachment,
      totalHours,
    };
  }

  private formatDuration(sec: number, locale: Locale): string {
    const DurationFormat = (Intl as unknown as { DurationFormat?: DurationFormatConstructor }).DurationFormat;
    if (DurationFormat === undefined) {
      return "";
    }
    return new DurationFormat(locale, {
      style: "long",
    }).format({
      hours: Math.floor((sec % 86_400) / 3600),
      minutes: Math.floor((sec % 3600) / 60),
      seconds: Math.floor(sec % 60),
    });
  }

  private getKSTMidnight(): Date {
    const now = new Date();
    const utcMidnight = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0,
      0,
      0,
      0,
    );
    return new Date(utcMidnight - KST_OFFSET_MS);
  }
}
