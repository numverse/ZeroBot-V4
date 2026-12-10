import {
  ApplicationCommandOptionType,
  type ChatInputCommandInteraction,
  Collection,
  type InteractionReplyOptions,
  type Locale,
} from "discord.js";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

import type Core from "~/core/Core";
import {
  type BotCommand,
  Subcommand,
} from "~/core/types/BotCommand";

import { type IGameFarmSlot } from "~/database/models/game";
import { getUser } from "~/database/repositories/gameRepo";

import { type ItemService } from "~/services/itemService";

import Colors from "~/utils/colors";
import { mentionCommand } from "~/utils/discord";

interface FarmStatusScripts {
  expandLandWithCommand: (command: string) => string;
  noLand: string;
  userFarm: (username: string) => string;
}

const scriptsByLocale: Partial<Record<Locale, FarmStatusScripts>> = {
  "en-US": {
    expandLandWithCommand: (command: string) => {
      return `You can expand your farm with ${command}.`;
    },
    noLand: "You don't have any land.",
    userFarm: (username: string) => {
      return `${username}'s Farm`;
    },
  },
  "ko": {
    expandLandWithCommand: (command: string) => {
      return `${command}로 농장을 확장할 수 있어요.`;
    },
    noLand: "가지고 있는 땅이 없어요.",
    userFarm: (username: string) => {
      return `${username}님의 농장`;
    },
  },
};

export function formatFarmCrops(
  farm: IGameFarmSlot[],
  itemService: ItemService | undefined,
  locale: Locale,
  linePrefix = "",
): string {
  const grouped: {
    count: number;
    crop: string;
    time: number;
  }[] = [];

  for (const slot of farm) {
    if (slot.crop === "none") {
      continue;
    }
    const growTime = itemService?.get(slot.crop)?.farm?.time ?? 0;
    const readyAt = slot.plantedAt + growTime;
    const last = grouped.at(-1);

    if (last !== undefined && last.crop === slot.crop && Math.abs(last.time - readyAt) < 1000) {
      last.count++;
    } else {
      grouped.push({
        count: 1,
        crop: slot.crop,
        time: readyAt,
      });
    }
  }

  return grouped
    .map((entry) => {
      const name = itemService?.get(entry.crop)?.getName(locale) ?? entry.crop;
      return `${linePrefix}${name}(x${entry.count}) <t:${Math.floor(entry.time / 1000)}:R>`;
    })
    .join("\n");
}

export class GameFarmStatusSubcommand extends Subcommand {
  private readonly sprites = new Collection<string, Buffer>();
  private readonly spritesReady: Promise<void>;

  constructor(parent: BotCommand) {
    super({
      data: {
        description: "Shows the current status of a farm",
        descriptionLocalizations: {
          ko: "현재 농장의 상태를 보여줘요.",
        },
        name: "status",
        nameLocalizations: {
          ko: "상태",
        },
        type: ApplicationCommandOptionType.Subcommand,
      },
      options: {
        cooldown: 5000,
      },
      parent,
      subcommandGroup: "farm",
    });

    const spriteDir = path.join(import.meta.dirname, "../../../../media/sprites/farm");
    const tasks: Promise<void>[] = [];

    for (const entry of fs.readdirSync(spriteDir, {
      withFileTypes: true,
    })) {
      if (entry.isDirectory()) {
        for (const file of fs.readdirSync(path.join(spriteDir, entry.name))) {
          const key = `${entry.name}${file.split(".")[0] ?? ""}`;
          tasks.push(
            sharp(path.join(spriteDir, entry.name, file))
              .resize({
                height: 50,
                width: 50,
              })
              .toBuffer()
              .then((buf) => {
                this.sprites.set(key, buf);
              }),
          );
        }
      } else {
        const key = entry.name.split(".")[0] ?? entry.name;
        tasks.push(
          sharp(path.join(spriteDir, entry.name))
            .resize({
              height: 50,
              width: 50,
            })
            .toBuffer()
            .then((buf) => {
              this.sprites.set(key, buf);
            }),
        );
      }
    }

    this.spritesReady = Promise.all(tasks).then(() => {
      // All farm sprites resized and cached
    });
  }

  async chatInput(
    core: Core,
    interaction: ChatInputCommandInteraction<"cached">,
  ): Promise<InteractionReplyOptions> {
    await this.spritesReady;

    const scripts = scriptsByLocale[interaction.locale] ?? scriptsByLocale["en-US"]!;
    const itemService = core.getService<ItemService>("ItemService");
    const farm = await getUser(interaction.user.id, "farm") ?? [];

    let size = 250;
    if (farm.length > 48) {
      size = 400;
    } else if (farm.length > 24) {
      size = 350;
    }

    const farmland = this.sprites.get("farmland");
    if (farmland === undefined) {
      throw new Error("farmland sprite not found");
    }

    const water = this.sprites.get("water");
    if (water === undefined) {
      throw new Error("water sprite not found");
    }

    const farmGrid = this.farm2d(farm);
    const composite: sharp.OverlayOptions[] = [];

    const pushTile = (land: IGameFarmSlot | 0 | undefined, x: number, y: number): void => {
      if (land === 0) {
        composite.push({
          input: water,
          left: size / 2 - 25 + x * 44,
          top: size / 2 - 25 + y * 11,
        });
        return;
      }

      if (land === undefined) {
        return;
      }

      composite.push({
        input: farmland,
        left: size / 2 - 25 + x * 44,
        top: size / 2 - 25 + y * 11,
      });

      if (land.crop !== "none") {
        const cropInfo = itemService?.get(land.crop)?.farm;
        if (cropInfo === undefined) {
          throw new Error(`${land.crop}: crop info not found`);
        }
        const stage = Math.floor(Math.min((Date.now() - land.plantedAt) / cropInfo.time, 1) / 0.142);
        const sprite = this.sprites.get(`${cropInfo.sprite}${stage}`);
        if (sprite === undefined) {
          throw new Error(`${cropInfo.sprite}${stage}: sprite not found`);
        }
        composite.push({
          input: sprite,
          left: size / 2 - 25 + x * 44,
          top: size / 2 - 25 + y * 11 - 27,
        });
      }
    };

    for (let i = 0; i < farmGrid.length; i++) {
      for (let j = 0; j <= i; j++) {
        const row = i - j;
        const col = j;
        const x = j - i / 2;
        const y = i - farmGrid.length + 1;
        pushTile(farmGrid[row]?.[col], x, y);
      }
    }

    for (let i = farmGrid.length - 1; i > 0; i--) {
      for (let j = 0; j < i; j++) {
        const row = farmGrid.length - 1 - j;
        const col = farmGrid.length - i + j;
        const x = j + 0.5 - i / 2;
        const y = farmGrid.length - i;
        pushTile(farmGrid[row]?.[col], x, y);
      }
    }

    const cropText = formatFarmCrops(farm, itemService, interaction.locale);
    const img = await sharp({
      create: {
        background: {
          alpha: 0,
          b: 0,
          g: 0,
          r: 0,
        },
        channels: 4,
        height: size,
        width: size,
      },
    })
      .composite(composite)
      .png()
      .toBuffer();

    return {
      embeds: [
        {
          color: Colors.accent,
          description: farm.length > 0
            ? cropText
            : `${scripts.noLand}\n${scripts.expandLandWithCommand(mentionCommand(core, "game", "farm", "expand"))}`,
          image: {
            url: "attachment://farm.png",
          },
          title: scripts.userFarm(interaction.user.tag),
        },
      ],
      files: [
        {
          attachment: img,
          name: "farm.png",
        },
      ],
    };
  }

  private farm2d(farm: IGameFarmSlot[]): (IGameFarmSlot | 0 | undefined)[][] {
    const level = Math.ceil(farm.length / 8);
    const size = 1 + level * 2;
    const grid: (IGameFarmSlot | 0 | undefined)[][] = Array.from({
      length: size,
    }, () => {
      return Array.from<IGameFarmSlot | 0 | undefined>({
        length: size,
      }).fill(0);
    });

    let row = Math.floor(size / 2) - 1;
    let col = Math.floor(size / 2) - 1;
    let move = 0;
    let circle = 1;
    let direction = -1;

    for (let i = 0; i < size * size - 1; i++) {
      const targetRow = grid[row];
      if (targetRow !== undefined) {
        targetRow[col] = farm[i];
      }

      if (move++ % (2 * circle) === 0) {
        direction++;
      }

      switch (direction) {
        case 0: {
          col += 1;
          break;
        }
        case 1: {
          row += 1;
          break;
        }
        case 2: {
          col -= 1;
          break;
        }
        case 3: {
          row -= 1;
          if (move === 8 * circle) {
            move = 0;
            circle++;
            direction = -1;
            col -= 1;
            row -= 1;
          }
          break;
        }
        default: {
          break;
        }
      }
    }

    return grid;
  }
}
