import {
  type ApplicationCommandOptionChoiceData,
  ApplicationCommandOptionType,
  type AutocompleteInteraction,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  ComponentType,
  type InteractionEditReplyOptions,
  type InteractionUpdateOptions,
  MessageFlags,
  type StringSelectMenuInteraction,
} from "discord.js";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { UserModel } from "~/database/models/user";

import Colors from "~/utils/colors";
import { mentionCommand } from "~/utils/discord";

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

const SCHOOL_KIND_MAP: Record<string, string> = {
  고등학교: "high",
  중학교: "middle",
  초등학교: "elementary",
};

export class AccountSchoolSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "School settings.",
        descriptionLocalizations: {
          ko: "학교 정보를 설정해요.",
        },
        name: "school",
        nameLocalizations: {
          ko: "학교",
        },
        options: [
          {
            autocomplete: true,
            description: "School name to set.",
            descriptionLocalizations: {
              ko: "설정할 학교 이름.",
            },
            name: "school",
            nameLocalizations: {
              ko: "학교",
            },
            required: false,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "Your grade.",
            descriptionLocalizations: {
              ko: "학년.",
            },
            name: "grade",
            nameLocalizations: {
              ko: "학년",
            },
            required: false,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "Your class number.",
            descriptionLocalizations: {
              ko: "반.",
            },
            name: "class",
            nameLocalizations: {
              ko: "반",
            },
            required: false,
            type: ApplicationCommandOptionType.String,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  async autocomplete(
    _core: Core,
    interaction: AutocompleteInteraction<"cached">,
  ): Promise<ApplicationCommandOptionChoiceData[]> {
    const query = interaction.options.getFocused().trim();
    if (query === "") {
      return [];
    }

    const schools = await this.searchSchools(query);
    return schools.slice(0, 25).map((school) => {
      return {
        name: `${school.SCHUL_NM} (${school.ORG_RDNMA})`.slice(0, 100),
        value: `${school.ATPT_OFCDC_SC_CODE}|${school.SD_SCHUL_CODE}`,
      };
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionEditReplyOptions> {
    await interaction.deferReply({
      flags: [MessageFlags.Ephemeral],
    });

    const schoolInput = interaction.options.getString("school")?.trim() ?? "";
    const grade = interaction.options.getString("grade")?.trim() ?? "";
    const classNum = interaction.options.getString("class")?.trim() ?? "";

    if (schoolInput === "" && grade === "" && classNum === "") {
      return this.showCurrentSettings(core, interaction.user.id);
    }

    const schoolInfo = await this.resolveSchool(interaction.user.id, schoolInput);
    if (schoolInfo === undefined) {
      return {
        embeds: [
          {
            color: Colors.error,
            description: schoolInput === ""
              ? `${mentionCommand(core, this.parent.data.name, this.data.name)} 명령어의 \`학교\` 옵션을 먼저 입력해주세요.`
              : "다른 학교 이름으로 다시 시도해보세요.",
            title: schoolInput === "" ? "설정된 학교 정보가 없어요." : "학교를 찾을 수 없어요.",
          },
        ],
      };
    }

    const code: [string, string] = [
      schoolInfo.ATPT_OFCDC_SC_CODE,
      schoolInfo.SD_SCHUL_CODE,
    ];
    const kind = SCHOOL_KIND_MAP[schoolInfo.SCHUL_KND_SC_NM] ?? "";

    if (grade !== "" && classNum !== "") {
      return this.saveWithClass(interaction.user.id, schoolInfo.SCHUL_NM, code, kind, grade, classNum);
    }

    await UserModel.findByIdAndUpdate(interaction.user.id, {
      $set: {
        school: {
          code,
          ...(grade === ""
            ? {}
            : {
                grade,
              }),
          kind,
        },
      },
    });

    return {
      embeds: [
        {
          color: Colors.accent,
          description: grade === "" ? schoolInfo.SCHUL_NM : `${schoolInfo.SCHUL_NM}\n${grade}학년`,
          title: "학교 설정 업데이트",
        },
      ],
    };
  }

  async stringSelect(
    _core: Core,
    interaction: StringSelectMenuInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionUpdateOptions> {
    if (args[0] !== "selectClass") {
      return {};
    }

    await interaction.deferUpdate();

    const [grade = "", classNum = "", department = ""] = (interaction.values[0] ?? "").split("|");
    const code = args.slice(1, 3);
    const kind = args[3] ?? "";

    await UserModel.findByIdAndUpdate(interaction.user.id, {
      $set: {
        school: {
          classNum,
          code,
          department,
          grade,
          kind,
        },
      },
    });

    const schoolInfo = code.length === 2
      ? await this.fetchSchoolByCode([code[0] ?? "", code[1] ?? ""])
      : undefined;

    return {
      components: [],
      embeds: [
        {
          color: Colors.accent,
          description: `${schoolInfo?.SCHUL_NM ?? ""}\n${grade} - ${classNum} ${department}`.trim(),
          title: "학교 설정 업데이트",
        },
      ],
    };
  }

  async button(
    _core: Core,
    interaction: ButtonInteraction<"cached">,
    args: string[],
  ): Promise<InteractionEditReplyOptions | InteractionUpdateOptions | void> {
    if (args[0] !== "deleteInfo") {
      return;
    }

    await interaction.deferUpdate();
    await UserModel.findByIdAndUpdate(interaction.user.id, {
      $unset: {
        school: "",
      },
    });

    return {
      components: [],
      embeds: [
        {
          color: Colors.accent,
          description: "학교 정보가 삭제되었어요.",
          title: "학교 정보 삭제",
        },
      ],
    };
  }

  private async showCurrentSettings(
    core: Core,
    userId: string,
  ): Promise<InteractionEditReplyOptions> {
    const user = await UserModel.findById(userId, "school");
    if (user?.school === undefined) {
      return {
        embeds: [
          {
            color: Colors.accent,
            description: `${mentionCommand(core, this.parent.data.name, this.data.name)} 명령어의 \`학교\` 옵션에 학교 이름을 입력해 설정할 수 있어요.\n(선택 사항으로 \`학년\`, \`반\`도 함께 입력할 수 있어요.)`,
            footer: {
              text: "나이스에 등록된 학교만 지원합니다.",
            },
            title: "설정된 학교 정보가 없어요.",
          },
        ],
      };
    }

    const schoolInfo = await this.fetchSchoolByCode(user.school.code);
    const gradeDisplay = Number(user.school.grade) || user.school.grade;
    const classDisplay = Number(user.school.classNum) || user.school.classNum;
    const hasGrade = Boolean(gradeDisplay);
    const detail = hasGrade
      ? `${gradeDisplay} - ${classDisplay} ${user.school.department}`.trim()
      : undefined;

    return {
      components: [
        {
          components: [
            {
              customId: `${userId}|${this.parent.data.name}|${this.data.name}|deleteInfo`,
              emoji: "🗑️",
              label: "정보 삭제",
              style: ButtonStyle.Danger,
              type: ComponentType.Button,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          description: detail,
          footer: {
            text: `${mentionCommand(core, this.parent.data.name, this.data.name)} 에서 학교/학년/반 옵션으로 바로 변경할 수 있어요.`,
          },
          title: schoolInfo?.SCHUL_NM ?? "학교 정보",
        },
      ],
    };
  }

  private async saveWithClass(
    userId: string,
    schoolName: string,
    code: [string, string],
    kind: string,
    grade: string,
    classNum: string,
  ): Promise<InteractionEditReplyOptions> {
    const data = await this.fetchClassInfo(code, grade);
    const classes = data.filter((v) => {
      return Number(v.CLASS_NM) === Number(classNum) || v.CLASS_NM === classNum;
    });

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
      const target = classes[0];
      const department = target.DDDEP_NM ?? target.DEPT_NM ?? "";

      await UserModel.findByIdAndUpdate(userId, {
        $set: {
          school: {
            classNum,
            code,
            department,
            grade,
            kind,
          },
        },
      });

      return {
        embeds: [
          {
            color: Colors.accent,
            description: `${schoolName}\n${grade} - ${classNum} ${department}`.trim(),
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
              customId: `${userId}|${this.parent.data.name}|${this.data.name}|selectClass|${code[0]}|${code[1]}|${kind}`,
              options: classes.slice(0, 25).map((c) => {
                const department = c.DDDEP_NM ?? c.DEPT_NM ?? "";
                return {
                  description: department === "" ? undefined : department,
                  label: `${grade} - ${c.CLASS_NM}`,
                  value: `${grade}|${c.CLASS_NM}|${department}`,
                };
              }),
              placeholder: "학과/반을 선택해주세요.",
              type: ComponentType.StringSelect,
            },
          ],
          type: ComponentType.ActionRow,
        },
      ],
      embeds: [
        {
          color: Colors.accent,
          description: `${schoolName} (${grade}학년 ${classNum}반)`,
          title: "학과를 선택해주세요.",
        },
      ],
    };
  }

  private async resolveSchool(
    userId: string,
    schoolInput: string,
  ): Promise<NeisSchoolRow | undefined> {
    if (schoolInput === "") {
      const user = await UserModel.findById(userId, "school");
      if (user?.school === undefined) {
        return undefined;
      }
      return this.fetchSchoolByCode(user.school.code);
    }

    if (/^[^|]+\|[^|]+$/.test(schoolInput)) {
      const [atptCode = "", sdCode = ""] = schoolInput.split("|");
      return this.fetchSchoolByCode([atptCode, sdCode]);
    }

    const schools = await this.searchSchools(schoolInput);
    return schools[0];
  }

  private async searchSchools(schoolName: string): Promise<NeisSchoolRow[]> {
    const response = await fetch(
      `https://open.neis.go.kr/hub/schoolInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&SCHUL_NM=${encodeURI(schoolName)}`,
    );
    const data = await response.json() as NeisSchoolResponse;
    return data.schoolInfo?.[1].row ?? [];
  }

  private async fetchSchoolByCode(code: [string, string]): Promise<NeisSchoolRow | undefined> {
    const response = await fetch(
      `https://open.neis.go.kr/hub/schoolInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&ATPT_OFCDC_SC_CODE=${code[0]}&SD_SCHUL_CODE=${code[1]}`,
    );
    const data = await response.json() as NeisSchoolResponse;
    return data.schoolInfo?.[1].row?.[0];
  }

  private async fetchClassInfo(code: [string, string], grade: string): Promise<NeisClassRow[]> {
    const response = await fetch(
      `https://open.neis.go.kr/hub/classInfo?KEY=${process.env["NEIS_TOKEN"] ?? ""}&Type=json&ATPT_OFCDC_SC_CODE=${code[0]}&SD_SCHUL_CODE=${code[1]}&AY=${new Date().getFullYear()}&GRADE=${grade}`,
    );
    const data = await response.json() as NeisClassResponse;
    return data.classInfo?.[1].row ?? [];
  }
}
