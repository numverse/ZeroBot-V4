import {
  ApplicationCommandOptionType,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type Interaction,
  type InteractionEditReplyOptions,
  type InteractionReplyOptions,
  type InteractionUpdateOptions,
  type Locale,
  MessageFlags,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  TextInputStyle,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { UserModel } from "~/database/models/user";

import Colors from "~/utils/colors";

interface AccountSettingsScripts {
  accountSettingMenu: string;
  pleaseSelectMenu: string;
  schoolSetting: string;
  schoolSettingDesc: string;
}

interface NeisSchoolRow {
  ATPT_OFCDC_SC_CODE: string;
  ORG_RDNMA: string;
  SCHUL_KND_SC_NM: string;
  SCHUL_NM: string;
  SD_SCHUL_CODE: string;
}

interface NeisClassRow {
  CLASS_NM: string;
  DDDEP_NM?: string;
  DEPT_NM?: string;
}

interface NeisSchoolResponse {
  schoolInfo?: [unknown, { row?: NeisSchoolRow[] }];
}

interface NeisClassResponse {
  classInfo?: [unknown, { row?: NeisClassRow[] }];
}

const scriptsByLocale: Partial<Record<Locale, AccountSettingsScripts>> = {
  "en-US": {
    accountSettingMenu: "Account Setting Menu",
    pleaseSelectMenu: "Please select the menu to set.",
    schoolSetting: "School Setting",
    schoolSettingDesc: "Set the information to use in school-related commands.",
  },
  "ko": {
    accountSettingMenu: "계정 설정 메뉴",
    pleaseSelectMenu: "설정할 메뉴를 선택해주세요.",
    schoolSetting: "학교 설정",
    schoolSettingDesc: "학교 관련 명령어에서 사용할 정보를 설정합니다.",
  },
};

const SCHOOL_KIND_MAP: Record<string, string> = {
  고등학교: "high",
  중학교: "middle",
  초등학교: "elementary",
};

export class AccountSettingsSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Account settings.",
        descriptionLocalizations: {
          ko: "계정을 설정해요.",
        },
        name: "settings",
        nameLocalizations: {
          ko: "설정",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    return Promise.resolve(this.getMenu(interaction, "main"));
  }

  async stringSelect(
    _core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionUpdateOptions> {
    if (args[0] === "selectSchool") {
      const select = interaction.values[0] ?? "";
      const schoolInfo = select.split("|");
      const matchedOption = interaction.component.options.find((o) => {
        return o.value === select;
      });
      const schoolName = matchedOption?.label ?? "";

      await interaction.deferUpdate();

      const gradeArg = args[1];
      const classArg = args[2];
      if (gradeArg !== undefined && gradeArg !== "") {
        const data = await this.getClassInfo(schoolInfo, gradeArg);
        const classes = classArg !== undefined && classArg !== ""
          ? data.filter((v) => {
              return Number(v.CLASS_NM) === Number(classArg) || v.CLASS_NM === classArg;
            })
          : data;

        if (classes.length === 0) {
          return {
            embeds: [
              {
                color: Colors.error,
                title: "반을 찾을 수 없어요.",
              },
            ],
          };
        }

        if (classes.length === 1) {
          await UserModel.findByIdAndUpdate(interaction.user.id, {
            $set: {
              school: {
                classNum: classArg,
                code: schoolInfo.slice(0, 2),
                grade: gradeArg,
                kind: schoolInfo[2],
              },
            },
          });

          return {
            components: [],
            embeds: [
              {
                color: Colors.accent,
                description: `${schoolName}\n${gradeArg} - ${classArg ?? ""} ${classes[0]?.DEPT_NM ?? ""}`,
                title: "학교 설정 업데이트",
              },
            ],
          };
        }

        return {
          components: [
            {
              components: [
                {
                  customId: schoolName,
                  disabled: true,
                  options: interaction.component.options.map((o) => {
                    return {
                      default: o.value === select,
                      description: o.description ?? undefined,
                      label: o.label,
                      value: o.value,
                    };
                  }),
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
            {
              components: [
                {
                  customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|selectClass|${select}`,
                  options: classes.slice(0, 25).map((c) => {
                    return {
                      description: c.DDDEP_NM,
                      label: `${gradeArg} - ${c.CLASS_NM}`,
                      value: `${gradeArg}|${c.CLASS_NM}|${c.DDDEP_NM ?? ""}`,
                    };
                  }),
                  placeholder: "반을 선택해주세요.",
                  type: ComponentType.StringSelect,
                },
              ],
              type: ComponentType.ActionRow,
            },
          ],
        };
      }

      await UserModel.findByIdAndUpdate(interaction.user.id, {
        $set: {
          school: {
            code: schoolInfo.slice(0, 2),
            kind: schoolInfo[2],
          },
        },
      });

      return {
        components: [],
        embeds: [
          {
            color: Colors.accent,
            description: schoolName,
            title: "학교 설정 업데이트",
          },
        ],
      };
    }

    if (args[0] === "selectClass") {
      const select = interaction.values[0] ?? "";
      const classParts = select.split("|");

      await interaction.deferUpdate();

      await UserModel.findByIdAndUpdate(interaction.user.id, {
        $set: {
          school: {
            classNum: classParts[1],
            code: args.slice(1, 3),
            department: classParts[2],
            grade: classParts[0],
            kind: args[3],
          },
        },
      });

      const firstRow = interaction.message.components[0];
      const firstComp = firstRow !== undefined && "components" in firstRow ? firstRow.components[0] : undefined;
      const savedSchoolName = firstComp !== undefined && "customId" in firstComp && firstComp.customId !== null
        ? firstComp.customId
        : "";

      return {
        components: [],
        embeds: [
          {
            color: Colors.accent,
            description: `${savedSchoolName}\n${classParts[0] ?? ""} - ${classParts[1] ?? ""} ${classParts[2] ?? ""}`,
            title: "학교 설정 업데이트",
          },
        ],
      };
    }

    const value = interaction.values[0] ?? "main";
    return this.getMenu(interaction, value);
  }

  async button(
    _core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionUpdateOptions | void> {
    if (args[0] === "back") {
      return this.getMenu(interaction, "main");
    }

    if (args[0] === "school") {
      if (args[1] === "showInfo") {
        await interaction.deferReply({
          flags: [MessageFlags.Ephemeral],
        });
        const user = await UserModel.findById(interaction.user.id, "school");
        if (user?.school === undefined) {
          await interaction.editReply({
            embeds: [
              {
                color: Colors.error,
                title: "설정된 학교 정보가 없어요.",
              },
            ],
          });
          return;
        }

        const schoolInfo = await this.getSchool(user.school.code);
        const gradeDisplay = Number(user.school.grade) || user.school.grade;
        const classDisplay = Number(user.school.classNum) || user.school.classNum;

        await interaction.editReply({
          embeds: [
            {
              color: Colors.accent,
              description: user.school.grade
                ? `${gradeDisplay} - ${classDisplay} ${user.school.department}`
                : undefined,
              title: schoolInfo?.SCHUL_NM ?? "학교 정보",
            },
          ],
        });
        return;
      }

      if (args[1] === "deleteInfo") {
        await interaction.deferReply({
          flags: [MessageFlags.Ephemeral],
        });
        await UserModel.findByIdAndUpdate(interaction.user.id, {
          $unset: {
            school: "",
          },
        });
        return {
          embeds: [
            {
              color: Colors.accent,
              description: "학교 정보가 삭제되었어요.",
              title: "학교 정보 삭제",
            },
          ],
        };
      }

      if (args[1] === "setSchool") {
        await interaction.showModal({
          components: [
            {
              components: [
                {
                  customId: "schoolName",
                  label: "학교 이름",
                  maxLength: 50,
                  required: true,
                  style: TextInputStyle.Short,
                  type: ComponentType.TextInput,
                },
              ],
              type: ComponentType.ActionRow,
            },
            {
              components: [
                {
                  customId: "grade",
                  label: "학년",
                  maxLength: 3,
                  required: false,
                  style: TextInputStyle.Short,
                  type: ComponentType.TextInput,
                },
              ],
              type: ComponentType.ActionRow,
            },
            {
              components: [
                {
                  customId: "classNum",
                  label: "반",
                  maxLength: 3,
                  required: false,
                  style: TextInputStyle.Short,
                  type: ComponentType.TextInput,
                },
              ],
              type: ComponentType.ActionRow,
            },
          ],
          customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|searchSchool|reply`,
          title: "학교 설정",
        });
      }
    }
  }

  async modalSubmit(
    _core: Core,
    interaction: ModalSubmitInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions> {
    if (args[0] !== "searchSchool") {
      return {};
    }

    const schoolName = interaction.fields.getTextInputValue("schoolName");
    const grade = interaction.fields.getTextInputValue("grade");
    const classNum = interaction.fields.getTextInputValue("classNum");

    await interaction.deferReply({
      flags: [MessageFlags.Ephemeral],
    });

    const response = await fetch(
      `https://open.neis.go.kr/hub/schoolInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&SCHUL_NM=${encodeURI(schoolName)}`,
    );
    const data = await response.json() as NeisSchoolResponse;
    const result = data.schoolInfo?.[1].row;

    if (result === undefined || result.length === 0) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: "학교를 찾을 수 없어요.",
          },
        ],
      };
    }

    return {
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|selectSchool|${grade}|${classNum}`,
              options: result.slice(0, 25).map((school) => {
                return {
                  description: school.ORG_RDNMA,
                  label: school.SCHUL_NM,
                  value: `${school.ATPT_OFCDC_SC_CODE}|${school.SD_SCHUL_CODE}|${SCHOOL_KIND_MAP[school.SCHUL_KND_SC_NM] ?? ""}`,
                };
              }),
              placeholder: "학교를 선택해주세요.",
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          title: `나이스 "${schoolName}" 검색 결과`,
        },
      ],
    };
  }

  private getMenu(
    interaction: Interaction,
    menu: string,
  ): InteractionReplyOptions & InteractionUpdateOptions {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;

    if (menu === "school") {
      return {
        components: [
          {
            components: [
              {
                customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|school|showInfo`,
                label: "내 정보",
                style: ButtonStyle.Success,
                type: ComponentType.Button,
              },
              {
                customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|school|setSchool`,
                label: "학교 설정",
                style: ButtonStyle.Primary,
                type: ComponentType.Button,
              },
              {
                customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|school|deleteInfo`,
                emoji: "🗑️",
                label: "정보 삭제",
                style: ButtonStyle.Danger,
                type: ComponentType.Button,
              },
            ],
            type: ComponentType.ActionRow,
          },
          {
            components: [
              {
                customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}|back`,
                label: "뒤로 가기",
                style: ButtonStyle.Secondary,
                type: ComponentType.Button,
              },
            ],
            type: ComponentType.ActionRow,
          },
        ],
        embeds: [
          {
            color: Colors.accent,
            description: "아래 버튼을 클릭해 설정창을 열어주세요.",
            footer: {
              text: "나이스에 등록된 학교만 지원합니다.",
            },
            title: "학교 설정",
          },
        ],
      };
    }

    if (menu === "timezone") {
      return {};
    }

    return {
      components: [
        {
          components: [
            {
              customId: `${interaction.user.id}|${this.parent.data.name}|${this.data.name}`,
              options: [
                {
                  description: scripts.schoolSettingDesc,
                  emoji: "🏫",
                  label: scripts.schoolSetting,
                  value: "school",
                },
              ],
              placeholder: scripts.pleaseSelectMenu,
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          title: scripts.accountSettingMenu,
        },
      ],
    };
  }

  private async getSchool(code: [string, string]): Promise<NeisSchoolRow | undefined> {
    const response = await fetch(
      `https://open.neis.go.kr/hub/schoolInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&ATPT_OFCDC_SC_CODE=${code[0]}&SD_SCHUL_CODE=${code[1]}`,
    );
    const data = await response.json() as NeisSchoolResponse;
    return data.schoolInfo?.[1].row?.[0];
  }

  private async getClassInfo(code: string[], grade?: string): Promise<NeisClassRow[]> {
    const response = await fetch(
      `https://open.neis.go.kr/hub/classInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&ATPT_OFCDC_SC_CODE=${code[0] ?? ""}&SD_SCHUL_CODE=${code[1] ?? ""}&AY=${new Date().getFullYear()}&GRADE=${grade ?? ""}`,
    );
    const data = await response.json() as NeisClassResponse;
    return data.classInfo?.[1].row ?? [];
  }
}
