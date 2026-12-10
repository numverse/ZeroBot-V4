import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  Collection,
  type InteractionReplyOptions,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

export class MemeBluearchiveLogoSubcommand extends Subcommand {
  private readonly fontDir: string;
  private readonly sprites = new Collection<string, Buffer>();

  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Generates a BlueArchive-style logo.",
        descriptionLocalizations: {
          ko: "블루아카이브 스타일의 로고를 생성해요.",
        },
        name: "bluearchive-logo",
        nameLocalizations: {
          ko: "블루아카이브로고",
        },
        options: [
          {
            description: "The preceding text",
            descriptionLocalizations: {
              ko: "앞 텍스트",
            },
            maxLength: 25,
            name: "blue",
            nameLocalizations: {
              ko: "블루",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "The following text",
            descriptionLocalizations: {
              ko: "뒷 텍스트",
            },
            maxLength: 25,
            name: "archive",
            nameLocalizations: {
              ko: "아카이브",
            },
            required: true,
            type: ApplicationCommandOptionType.String,
          },
          {
            description: "The under text",
            descriptionLocalizations: {
              ko: "아래 텍스트",
            },
            maxLength: 25,
            name: "subtitle",
            nameLocalizations: {
              ko: "부제",
            },
            required: false,
            type: ApplicationCommandOptionType.String,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });

    this.fontDir = path.join(
      import.meta.dirname,
      "../../../media/fonts/BlueArchiveTitle-Bold.otf",
    );

    const spriteDir = path.join(
      import.meta.dirname,
      "../../../media/sprites/meme/bluearchive",
    );
    for (const spr of fs.readdirSync(spriteDir)) {
      const key = spr.split(".")[0] ?? spr;
      this.sprites.set(key, fs.readFileSync(path.join(spriteDir, spr)));
    }
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const blue = interaction.options.getString("blue", true);
    const archive = interaction.options.getString("archive", true);
    const subtitle = interaction.options.getString("subtitle");

    const bluearchive = await sharp({
      text: {
        dpi: 1000,
        font: "BlueArchiveTitle",
        fontfile: this.fontDir,
        rgba: true,
        text: `<span foreground="#128AFA">${blue}</span><span foreground="#2B2B2B">${archive}</span>`,
      },
    })
      .affine([1, -0.4, 0, 1], {
        background: {
          alpha: 0,
          b: 0,
          g: 0,
          r: 0,
        },
      })
      .png()
      .toBuffer({
        resolveWithObject: true,
      });

    const blueInfo = await sharp({
      text: {
        dpi: 1000,
        font: "BlueArchiveTitle",
        fontfile: this.fontDir,
        rgba: true,
        text: blue,
      },
    }).toBuffer({
      resolveWithObject: true,
    });

    const blueWidth = blueInfo.info.width;
    const archiveWidth = bluearchive.info.width - blueWidth;
    const margin = Math.round(
      ((blueWidth + 25 > 250 ? 25 : 250 - blueWidth)
        + (archiveWidth + 25 > 250 ? 25 : 250 - archiveWidth))
      / 2,
    );
    const haloOffset = blueWidth + margin;
    const logoWidth = bluearchive.info.width + 2 * margin;
    const haloLeft = logoWidth > 500 ? Math.max(0, haloOffset - 145) : 0;

    const alphaChannel = await sharp(bluearchive.data)
      .extractChannel("alpha")
      .blur(2)
      .negate()
      .toBuffer();
    const logoMask = await sharp(alphaChannel)
      .blur(5)
      .unflatten()
      .png()
      .toBuffer();

    const logoComposites: sharp.OverlayOptions[] = [
      {
        input: this.sprites.get("halo"),
        left: haloLeft,
        top: 0,
      },
      {
        blend: "dest-out",
        input: logoMask,
        left: margin,
        top: 350 - bluearchive.info.height,
      },
      {
        input: bluearchive.data,
        left: margin,
        top: 350 - bluearchive.info.height,
      },
      {
        blend: "dest-out",
        input: this.sprites.get("cross-mask"),
        left: haloLeft,
        top: 0,
      },
      {
        input: this.sprites.get("cross"),
        left: haloLeft,
        top: 0,
      },
    ];

    if (subtitle !== null && subtitle !== "") {
      const underText = sharp({
        text: {
          dpi: 450,
          font: "BlueArchiveTitle",
          fontfile: this.fontDir,
          rgba: true,
          text: `<span foreground="#2B2B2B">${subtitle}</span>`,
        },
      }).affine([1, -0.4, 0, 1], {
        background: {
          alpha: 0,
          b: 0,
          g: 0,
          r: 0,
        },
      });

      const metadata = await underText.metadata();
      let underTextWidth = metadata.width;

      const maxWidth = logoWidth > 500 ? logoWidth - haloOffset - 150 : archiveWidth;
      if (underTextWidth > maxWidth) {
        underText.resize(maxWidth);
        underTextWidth = maxWidth;
      }

      logoComposites.push({
        input: await underText.png().toBuffer(),
        left: logoWidth > 500
          ? haloOffset + 50 + (maxWidth - underTextWidth)
          : 160 + (maxWidth - underTextWidth),
        top: 375,
      });
    }

    const logoBuffer = await sharp({
      create: {
        background: {
          alpha: 0,
          b: 0,
          g: 0,
          r: 0,
        },
        channels: 4,
        height: 500,
        width: logoWidth,
      },
    })
      .composite(logoComposites)
      .png()
      .toBuffer();

    return {
      files: [
        {
          attachment: logoBuffer,
          name: "logo.png",
        },
      ],
    };
  }
}
