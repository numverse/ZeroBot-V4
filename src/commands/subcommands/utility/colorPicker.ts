import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  type InteractionReplyOptions,
  type Locale,
  MessageFlags,
} from "discord.js";
import sharp from "sharp";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

interface ColorPickerScripts {
  colorPicker: string;
  imageIsTooBig: string;
  invalidColor: string;
  invalidInput: string;
  optionRequired: string;
  unsupportedImage: string;
}

const scriptsByLocale: Partial<Record<Locale, ColorPickerScripts>> = {
  "en-US": {
    colorPicker: "Color Picker",
    imageIsTooBig: "Max image size is 1MB.",
    invalidColor: "Invalid color.",
    invalidInput: "Invalid input value.",
    optionRequired: "Please provide at least one option.",
    unsupportedImage: "Unsupported image format.",
  },
  "ko": {
    colorPicker: "색상 추출",
    imageIsTooBig: "1MB 이상의 이미지는 불러올 수 없어요.",
    invalidColor: "유효한 색깔이 아니에요.",
    invalidInput: "잘못된 입력값이에요.",
    optionRequired: "옵션을 최소 하나 입력해주세요.",
    unsupportedImage: "지원되지 않는 이미지 형식이에요.",
  },
};

export class UtilityColorPickerSubcommand extends Subcommand {
  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Pick a color from an image or a HEX/RGB value.",
        descriptionLocalizations: {
          ko: "이미지나 HEX/RGB 값에서 색상을 추출해요.",
        },
        name: "color-picker",
        nameLocalizations: {
          ko: "색상추출",
        },
        options: [
          {
            description: "The color to pick.",
            descriptionLocalizations: {
              ko: "추출할 색상을 입력해주세요.",
            },
            name: "color",
            nameLocalizations: {
              ko: "색상",
            },
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "The image to pick the color from.",
            descriptionLocalizations: {
              ko: "색상을 추출할 이미지를 첨부해주세요.",
            },
            name: "attachment",
            nameLocalizations: {
              ko: "이미지",
            },
            type: ApplicationCommandOptionType.Attachment,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const attachment = interaction.options.getAttachment("attachment");
    const color = interaction.options.getString("color");

    if ((color === null || color === "") && attachment === null) {
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.optionRequired,
          },
        ],
        flags: [MessageFlags.Ephemeral],
      };
    }

    try {
      let hex = "";
      let rgb = "";
      const embeds: NonNullable<InteractionReplyOptions["embeds"]> = [];
      const files: {
        attachment: Buffer;
        name: string;
      }[] = [];

      if (attachment !== null) {
        if (attachment.size > 1024 * 1024) {
          return {
            embeds: [
              {
                color: Colors.error,
                title: scripts.imageIsTooBig,
              },
            ],
            flags: [MessageFlags.Ephemeral],
          };
        }

        const response = await fetch(attachment.url);
        const arrayBuffer = await response.arrayBuffer();

        try {
          const { data } = await sharp(arrayBuffer).raw().toBuffer({
            resolveWithObject: true,
          });
          const r = data[0] ?? 0;
          const g = data[1] ?? 0;
          const b = data[2] ?? 0;
          hex = this.rgbToHex(r, g, b);
          rgb = `${r}, ${g}, ${b}`;
        } catch {
          return {
            embeds: [
              {
                color: Colors.error,
                title: scripts.unsupportedImage,
              },
            ],
            flags: [MessageFlags.Ephemeral],
          };
        }

        const previewBuffer = await sharp({
          create: {
            background: hex,
            channels: 4,
            height: 512,
            width: 512,
          },
        })
          .png()
          .toBuffer();

        embeds.push({
          color: Number.parseInt(hex.slice(1), 16),
          description: `RGB: ${rgb}\nHEX: ${hex}`,
          footer: {
            text: "Color Picker • ZeroBot",
          },
          image: {
            url: `attachment://${hex.slice(1)}.png`,
          },
          thumbnail: {
            url: attachment.url,
          },
          title: scripts.colorPicker,
        });
        files.push({
          attachment: previewBuffer,
          name: `${hex.slice(1)}.png`,
        });
      }

      if (color !== null && color !== "") {
        if (this.isValidRGB(color)) {
          const [r = 0, g = 0, b = 0] = color.split(",").map(Number);
          rgb = `${r}, ${g}, ${b}`;
          hex = this.rgbToHex(r, g, b);
        } else if (this.isValidHex(color)) {
          rgb = this.hexToRgb(color.slice(1)).join(", ");
          hex = color;
        } else if (this.isValidHex(`#${color}`)) {
          rgb = this.hexToRgb(color).join(", ");
          hex = `#${color}`;
        } else {
          return {
            embeds: [
              {
                color: Colors.error,
                title: scripts.invalidInput,
              },
            ],
            flags: [MessageFlags.Ephemeral],
          };
        }

        if (files[0]?.name !== `${hex.slice(1)}.png`) {
          const previewBuffer = await sharp({
            create: {
              background: hex,
              channels: 4,
              height: 512,
              width: 512,
            },
          })
            .png()
            .toBuffer();

          embeds.push({
            color: Number.parseInt(hex.slice(1), 16),
            description: `RGB: ${rgb}\nHEX: ${hex}`,
            footer: {
              text: "Color Picker • ZeroBot",
            },
            image: {
              url: `attachment://${hex.slice(1)}.png`,
            },
            title: scripts.colorPicker,
          });
          files.push({
            attachment: previewBuffer,
            name: `${hex.slice(1)}.png`,
          });
        }
      }

      return {
        embeds,
        files,
      };
    } catch (error: unknown) {
      console.error(error);
      return {
        embeds: [
          {
            color: Colors.error,
            title: scripts.invalidColor,
          },
        ],
      };
    }
  }

  private isValidRGB(rgb: string): boolean {
    return /(\d{1,3}\s*,\s*){2}\d{1,3}/.test(rgb);
  }

  private isValidHex(hex: string): boolean {
    return /(^#[0-9A-F]{6}$)|(^#[0-9A-F]{3}$)/i.test(hex);
  }

  private rgbToHex(r: number, g: number, b: number): string {
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  private hexToRgb(hex: string): number[] {
    const normalized = hex.length === 3
      ? [...hex].map((c) => {
          return `${c}${c}`;
        }).join("")
      : hex;
    const chunks = normalized.match(/.{1,2}/g) ?? ["0", "0", "0"];
    return [
      Number.parseInt(chunks[0] ?? "0", 16),
      Number.parseInt(chunks[1] ?? "0", 16),
      Number.parseInt(chunks[2] ?? "0", 16),
    ];
  }
}
