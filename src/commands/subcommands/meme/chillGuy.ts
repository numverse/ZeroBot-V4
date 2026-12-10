import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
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

export class MemeChillGuySubcommand extends Subcommand {
  private readonly chillBody: Buffer;
  private chillFace: Buffer | undefined;

  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Makes the user CHILL.",
        descriptionLocalizations: {
          ko: "유저를 chill하게 만들어줘요.",
        },
        name: "chill-guy",
        nameLocalizations: {
          ko: "칠가이",
        },
        options: [
          {
            description: "The user to chill",
            descriptionLocalizations: {
              ko: "chill하게 할 유저",
            },
            name: "user",
            nameLocalizations: {
              ko: "유저",
            },
            required: false,
            type: ApplicationCommandOptionType.User,
          },
          {
            description: "Whether to add facial expressions or not.",
            descriptionLocalizations: {
              ko: "표정을 추가할지 여부",
            },
            name: "face",
            nameLocalizations: {
              ko: "표정",
            },
            required: false,
            type: ApplicationCommandOptionType.Boolean,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      parent,
    });

    const spriteDir = path.join(import.meta.dirname, "../../../media/sprites/meme");
    this.chillBody = fs.readFileSync(path.join(spriteDir, "chill_body.png"));
    void sharp(path.join(spriteDir, "chill_eyes.png"))
      .resize(200)
      .toBuffer()
      .then((buff) => {
        this.chillFace = buff;
      });
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const target = interaction.options.getUser("user") ?? interaction.member;
    const addFace = interaction.options.getBoolean("face") ?? false;
    const roundedCorners = Buffer.from(
      "<svg><rect x=\"0\" y=\"0\" width=\"512\" height=\"512\" rx=\"512\" ry=\"512\"/></svg>",
    );

    const response = await fetch(
      target.displayAvatarURL({
        extension: "png",
        size: 512,
      }),
    );
    const avatarBuffer = Buffer.from(await response.arrayBuffer());

    const chillHead = await sharp(avatarBuffer)
      .resize(512, 512)
      .composite([
        {
          blend: "dest-in",
          input: roundedCorners,
        },
      ])
      .toBuffer();

    const composites: sharp.OverlayOptions[] = [
      {
        input: chillHead,
        left: 49,
        top: 25,
      },
    ];

    if (addFace && this.chillFace !== undefined) {
      composites.push({
        input: this.chillFace,
        left: 200,
        top: 100,
      });
    }

    composites.push({
      input: this.chillBody,
      left: 48,
      top: 412,
    });

    const output = await sharp({
      create: {
        background: {
          b: 119,
          g: 136,
          r: 122,
        },
        channels: 3,
        height: 1287,
        width: 650,
      },
    })
      .composite(composites)
      .png()
      .toBuffer();

    return {
      files: [
        {
          attachment: output,
          name: "chill_guy.png",
        },
      ],
    };
  }
}
