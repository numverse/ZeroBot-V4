import "dotenv/config";
import {
  ActivityType,
  GatewayIntentBits,
  Options,
} from "discord.js";

import { DISCORD_TOKEN } from "~/config";
import Core from "~/core/Core";

import { AccountCommand } from "~/commands/account";
import { AvatarCommand } from "~/commands/avatar";
import { BannerCommand } from "~/commands/banner";
import { BotInfoCommand } from "~/commands/botinfo";
import { DDayCommand } from "~/commands/dDay";
import { EvalCommand } from "~/commands/eval";
import { GameCommand } from "~/commands/game";
import { KeyboardCommand } from "~/commands/keyboard";
import { MemeCommand } from "~/commands/meme";
import { MinigameCommand } from "~/commands/minigame";
import { ModerationCommand } from "~/commands/moderation";
import { RestartCommand } from "~/commands/restart";
import { SnipeCommand } from "~/commands/snipe";
import { TestCommand } from "~/commands/test";
import { TimelineCommand } from "~/commands/timeline";
import { UtilityCommand } from "~/commands/utility";

import { clientReadyEvent } from "~/events/clientReady";
import { errorEvent } from "~/events/error";
import { interactionCreateEvent } from "~/events/interactionCreate";
import { messageCreateEvent } from "~/events/messageCreate";
import { messageDeleteEvent } from "~/events/messageDelete";
import { messageUpdateEvent } from "~/events/messageUpdate";

import { DatabaseService } from "~/services/databaseService";
import { ItemService } from "~/services/itemService";
import { SnipeService } from "~/services/snipeService";

new Core({
  commands: [
    AccountCommand,
    AvatarCommand,
    BannerCommand,
    BotInfoCommand,
    DDayCommand,
    EvalCommand,
    GameCommand,
    KeyboardCommand,
    MemeCommand,
    MinigameCommand,
    ModerationCommand,
    RestartCommand,
    SnipeCommand,
    TestCommand,
    TimelineCommand,
    UtilityCommand,
  ],
  events: [
    clientReadyEvent,
    errorEvent,
    interactionCreateEvent,
    messageCreateEvent,
    messageDeleteEvent,
    messageUpdateEvent,
  ],
  options: {
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
    presence: {
      activities: [
        {
          name: "Loading...",
          type: ActivityType.Playing,
          url: "https://discord.gg/3w4aKhpUVy",
        },
      ],
      afk: true,
      status: "idle",
    },
    sweepers: {
      ...Options.DefaultSweeperSettings,
      messages: {
        interval: 3600,
        lifetime: 1800,
      },
    },
  },
  services: [
    DatabaseService,
    ItemService,
    SnipeService,
  ],
  token: DISCORD_TOKEN,
});
