import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  Collection,
  type InteractionReplyOptions,
  type User,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import GIF from "sharp-gif";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import Colors from "~/utils/colors";

const WIDTH_OFFSETS = [0, 4, 10, 14, 16, 14, 10, 4, 0];
const HEIGHT_OFFSETS = [0, 15, 20, 23, 25, 23, 20, 15, 0];
const LEFT_OFFSETS = [0, 2, 5, 7, 8, 7, 5, 2, 0];

export class MemePetpetSubcommand extends Subcommand {
  private readonly sprites = new Collection<string, Buffer>();

  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Generates Pet The User gif.",
        descriptionLocalizations: {
          ko: "유저를 쓰다듬는 움짤을 생성해요.",
        },
        name: "petpet",
        nameLocalizations: {
          ko: "쓰다듬기",
        },
        options: [
          {
            description: "The user to pet.",
            descriptionLocalizations: {
              ko: "쓰다듬을 유저.",
            },
            name: "user",
            nameLocalizations: {
              ko: "유저",
            },
            required: false,
            type: ApplicationCommandOptionType.User,
          },
        ],
        type: ApplicationCommandOptionType.Subcommand,
      },
      options: {
        cooldown: 5000,
      },
      parent,
    });

    const spriteDir = path.join(import.meta.dirname, "../../../media/sprites/meme/hand");
    for (const spr of fs.readdirSync(spriteDir)) {
      const key = `hand${spr.split(".")[0] ?? spr}`;
      this.sprites.set(key, fs.readFileSync(path.join(spriteDir, spr)));
    }
  }

  async chatInput(
    _core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const stream = await this.getPetPet(user);

    return {
      embeds: [
        {
          color: Colors.accent,
          image: {
            url: "attachment://Pet_The.gif",
          },
          title: `Pet The ${user.username}`,
        },
      ],
      files: [
        {
          attachment: stream,
          name: "Pet_The.gif",
        },
      ],
    };
  }

  private async getPetPet(user: User): Promise<Buffer> {
    const response = await fetch(
      user.displayAvatarURL({
        extension: "png",
        size: 128,
      }),
    );
    const av = Buffer.from(await response.arrayBuffer());

    const gif = GIF.createGif({
      delay: 30,
      height: 128,
      repeat: Infinity,
      transparent: "#000000",
      width: 128,
    });

    for (let i = 0; i < 9; i++) {
      const hand = this.sprites.get(`hand${i}`);
      if (hand === undefined) {
        throw new Error(`Hand[${i}] sprite not found.`);
      }

      const wOffset = WIDTH_OFFSETS[i] ?? 0;
      const hOffset = HEIGHT_OFFSETS[i] ?? 0;
      const lOffset = LEFT_OFFSETS[i] ?? 0;

      const resizedAvatar = await sharp(av)
        .resize({
          fit: "fill",
          height: 80 - hOffset,
          width: 80 + wOffset,
        })
        .toBuffer();

      gif.addFrame(
        sharp({
          create: {
            background: {
              alpha: 0,
              b: 0,
              g: 0,
              r: 0,
            },
            channels: 3,
            height: 128,
            width: 128,
          },
        }).composite([
          {
            input: resizedAvatar,
            left: 20 - lOffset,
            top: 30 + hOffset,
          },
          {
            input: hand,
            left: 0,
            top: 0,
          },
        ]),
      );
    }

    return gif.toBuffer();
  }
}
