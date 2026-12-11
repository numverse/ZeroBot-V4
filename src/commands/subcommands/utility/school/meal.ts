import {
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type InteractionUpdateOptions,
  type StringSelectMenuInteraction,
  type User,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { getUser } from "~/database/repositories/userRepo";

import Colors from "~/utils/colors";
import {
  getMenuOptionPage,
  mentionCommand,
} from "~/utils/discord";

interface NeisSchoolInfoResponse {
  schoolInfo?: [unknown, {
    row?: {
      ATPT_OFCDC_SC_CODE: string;
      SCHUL_NM: string;
      SD_SCHUL_CODE: string;
    }[];
  }];
}

interface NeisMealRow {
  CAL_INFO?: string;
  DDISH_NM?: string;
  MMEAL_SC_CODE?: string;
  SCHUL_NM?: string;
}

interface NeisMealResponse {
  mealServiceDietInfo?: [unknown, {
    row?: NeisMealRow[];
  }];
}

const KST_OFFSET_MS = 32_400_000;
const DAY_MS = 86_400_000;

export class UtilitySchoolMealSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows meal information.",
        descriptionLocalizations: {
          ko: "급식 정보를 보여줘요.",
        },
        name: "meal",
        nameLocalizations: {
          ko: "급식",
        },
        options: [
          {
            autocomplete: true,
            description: "School name to check meal.",
            descriptionLocalizations: {
              ko: "급식을 확인할 학교 이름.",
            },
            name: "school",
            nameLocalizations: {
              ko: "학교",
            },
            required: false,
            type: ApplicationCommandOptionType.String,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
      subcommandGroup: "school",
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions> {
    await interaction.deferReply();
    const school = interaction.options.getString("school");
    const kstNow = new Date(Date.now() + KST_OFFSET_MS);

    if (school !== null && school !== "") {
      if (/^.+\|.+$/.test(school)) {
        return this.getMealInfo(core, interaction.user, kstNow, school.split("|"), true);
      }

      const response = await fetch(
        `https://open.neis.go.kr/hub/schoolInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&SCHUL_NM=${encodeURI(school)}`,
      );
      const data = await response.json() as NeisSchoolInfoResponse;
      const target = data.schoolInfo?.[1].row?.[0];
      if (target === undefined) {
        return {
          embeds: [
            {
              color: Colors.error,
              description: "다른 이름으로 다시 시도해보세요.",
              title: "학교를 찾을 수 없어요.",
            },
          ],
        };
      }

      return this.getMealInfo(
        core,
        interaction.user,
        kstNow,
        [target.ATPT_OFCDC_SC_CODE, target.SD_SCHUL_CODE],
        true,
      );
    }

    const userSchool = await getUser(interaction.user.id, "school");
    if (userSchool?.code === undefined) {
      return {
        embeds: [
          {
            color: Colors.error,
            description: `아래 명령어의 \`학교\` 옵션으로 학교를 설정해주세요.\n${mentionCommand(core, "account", "school")}`,
            title: "설정된 학교 정보가 없습니다.",
          },
        ],
      };
    }

    return this.getMealInfo(core, interaction.user, kstNow, userSchool.code);
  }

  async button(
    core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionUpdateOptions> {
    await interaction.deferUpdate();

    if (args[0] === "D") {
      const cur = new Date(Number(args[1]));
      const curMonth = cur.getMonth() + 1;
      const curDate = cur.getDate();
      const maxDate = new Date(new Date().getFullYear(), curMonth, 0).getDate();
      const dayOfWeek = new Date(new Date().getFullYear(), curMonth - 1, 1);
      const extraArgs = args.length > 3 ? `|${args.slice(3).join("|")}` : "";

      return {
        components: [
          {
            components: [
              {
                customId: `${interaction.user.id}|utility|school meal|selMon${extraArgs}`,
                options: Array.from({
                  length: 12,
                }, (_v, i) => {
                  return {
                    default: i + 1 === curMonth,
                    label: `${i + 1}월`,
                    value: `${i + 1}`,
                  };
                }),
                placeholder: "월을 선택해주세요.",
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
          {
            components: [
              {
                customId: `${interaction.user.id}|utility|school meal|selDat|${curMonth}${extraArgs}`,
                options: getMenuOptionPage({
                  data: Array.from({
                    length: maxDate,
                  }, (_v, i) => {
                    return i + 1;
                  }),
                  format: (date: number) => {
                    dayOfWeek.setDate(date);
                    return {
                      default: date === curDate,
                      label: dayOfWeek.toLocaleDateString("ko-KR", {
                        day: "numeric",
                        weekday: "short",
                      }),
                      value: `${date}`,
                    };
                  },
                  page: curDate > 24 ? 2 : 1,
                }),
                placeholder: "일을 선택해주세요.",
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
      };
    }

    const timeByMs = Number(args[1]) + (args[0] === "+" ? DAY_MS : -DAY_MS);
    const kst = new Date(timeByMs);
    const schCode = args.length > 2
      ? args.slice(2)
      : (await getUser(interaction.user.id, "school"))?.code;

    if (schCode === undefined) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: "설정된 학교 정보가 없습니다.",
          },
        ],
      };
    }

    return this.getMealInfo(core, interaction.user, kst, schCode, args.length > 2);
  }

  async stringSelect(
    core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionUpdateOptions> {
    await interaction.deferUpdate();

    if (args[0] === "selMon") {
      const select = Number(interaction.values[0]);
      const maxDate = new Date(new Date().getFullYear(), select, 0).getDate();
      const dayOfWeek = new Date(new Date().getFullYear(), select - 1, 1);
      const extraArgs = args.length > 1 ? `|${args.slice(1).join("|")}` : "";

      return {
        components: [
          {
            components: [
              {
                customId: `${interaction.user.id}|utility|school meal|selMon${extraArgs}`,
                options: Array.from({
                  length: 12,
                }, (_v, i) => {
                  return {
                    default: i + 1 === select,
                    label: `${i + 1}월`,
                    value: `${i + 1}`,
                  };
                }),
                placeholder: "월을 선택해주세요.",
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
          {
            components: [
              {
                customId: `${interaction.user.id}|utility|school meal|selDat|${select}${extraArgs}`,
                options: getMenuOptionPage({
                  data: Array.from({
                    length: maxDate,
                  }, (_v, i) => {
                    return i + 1;
                  }),
                  format: (date: number) => {
                    dayOfWeek.setDate(date);
                    return {
                      label: dayOfWeek.toLocaleDateString("ko-KR", {
                        day: "numeric",
                        weekday: "short",
                      }),
                      value: `${date}`,
                    };
                  },
                }),
                placeholder: "일을 선택해주세요.",
                type: ComponentType.StringSelect,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
      };
    }

    if (args[0] === "selDat") {
      const tarMonth = Number(args[1]);
      const maxDate = new Date(new Date().getFullYear(), tarMonth, 0).getDate();
      const value = interaction.values[0] ?? "";
      const dayOfWeek = new Date(new Date().getFullYear(), tarMonth - 1, 1);
      const extraArgs = args.length > 2 ? `|${args.slice(2).join("|")}` : "";

      if (value.endsWith("p")) {
        return {
          components: [
            {
              components: [
                {
                  customId: `${interaction.user.id}|utility|school meal|selMon${extraArgs}`,
                  options: Array.from({
                    length: 12,
                  }, (_v, i) => {
                    return {
                      default: i + 1 === tarMonth,
                      label: `${i + 1}월`,
                      value: `${i + 1}`,
                    };
                  }),
                  placeholder: "월을 선택해주세요.",
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
            {
              components: [
                {
                  customId: `${interaction.user.id}|utility|school meal|selDat|${tarMonth}${extraArgs}`,
                  options: getMenuOptionPage({
                    data: Array.from({
                      length: maxDate,
                    }, (_v, i) => {
                      return i + 1;
                    }),
                    format: (date: number) => {
                      dayOfWeek.setDate(date);
                      return {
                        label: dayOfWeek.toLocaleDateString("ko-KR", {
                          day: "numeric",
                          weekday: "short",
                        }),
                        value: `${date}`,
                      };
                    },
                    page: Number(value.slice(0, -1)),
                  }),
                  placeholder: "일을 선택해주세요.",
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
          ],
        };
      }

      const tarDate = Number(value);
      const schCode = args.length > 2
        ? args.slice(2)
        : (await getUser(interaction.user.id, "school"))?.code;

      if (schCode === undefined) {
        return {
          embeds: [
            {
              color: Colors.error,
              title: "설정된 학교 정보가 없습니다.",
            },
          ],
        };
      }

      return this.getMealInfo(
        core,
        interaction.user,
        new Date(new Date().getFullYear(), tarMonth - 1, tarDate),
        schCode,
        args.length > 2,
      );
    }

    return {};
  }

  private async getSchoolName(schCode: string[]): Promise<string | undefined> {
    const response = await fetch(
      `https://open.neis.go.kr/hub/schoolInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&ATPT_OFCDC_SC_CODE=${schCode[0] ?? ""}&SD_SCHUL_CODE=${schCode[1] ?? ""}`,
    );
    const data = await response.json() as NeisSchoolInfoResponse;
    return data.schoolInfo?.[1].row?.[0]?.SCHUL_NM;
  }

  private async getMealInfo(
    core: Core,
    user: User,
    date: Date,
    schCode: string[],
    showName = false,
  ): Promise<InteractionEditReplyOptions & InteractionUpdateOptions> {
    const ymd = this.dateFormat(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const response = await fetch(
      `https://open.neis.go.kr/hub/mealServiceDietInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&ATPT_OFCDC_SC_CODE=${schCode[0] ?? ""}&SD_SCHUL_CODE=${schCode[1] ?? ""}&MLSV_YMD=${ymd}`,
    );
    const mealJson = await response.json() as NeisMealResponse;
    const rows = mealJson.mealServiceDietInfo?.[1].row ?? [];
    const lunch = rows.find((r) => {
      return r.MMEAL_SC_CODE === "2";
    }) ?? (rows.length === 0 ? undefined : (rows.length < 3 ? rows[0] : rows[1]));

    const suffix = `${date.getTime()}${showName ? `|${schCode.join("|")}` : ""}`;
    let schoolName: string | undefined;
    if (showName) {
      schoolName = lunch?.SCHUL_NM ?? await this.getSchoolName(schCode);
    } else {
      schoolName = `${user.tag}님의 학교`;
    }

    if (schoolName === undefined || schoolName === "") {
      return {
        embeds: [
          {
            color: Colors.error,
            description: "다른 이름으로 다시 시도해보세요.",
            title: "학교를 찾을 수 없어요.",
          },
        ],
      };
    }

    const dishText = (lunch?.DDISH_NM ?? "급식 정보를 가져오지 못했어요.")
      .replaceAll("<br/>", "\n")
      .replaceAll(/\(\d+(\.\d+)*\.?\)/g, "");

    return {
      components: [
        {
          components: [
            {
              customId: `${user.id}|utility|school meal|-|${suffix}`,
              label: "전날",
              style: ButtonStyle.Primary,
              type: ComponentType.Button,
            },
            {
              customId: `${user.id}|utility|school meal|D|${suffix}`,
              label: "날짜 선택",
              style: ButtonStyle.Secondary,
              type: ComponentType.Button,
            },
            {
              customId: `${user.id}|utility|school meal|+|${suffix}`,
              label: "다음날",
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
          description: `\`\`\`${dishText}\`\`\``,
          footer: {
            text: `Provided by open.neis.go.kr • ${lunch?.CAL_INFO !== undefined ? `${lunch.CAL_INFO} • ` : ""}${core.client.user?.username ?? ""}`,
          },
          title: `${date.toLocaleDateString("ko-KR", {
            day: "numeric",
            month: "long",
            weekday: "short",
          })} ${schoolName} 급식`,
        },
      ],
    };
  }

  private dateFormat(year: number, month: number, day: number): string {
    return `${String(year).padStart(4, "0")}${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  }
}
