import {
  type ApplicationCommandData,
  Client,
  type ClientEvents,
  type ClientOptions,
  Collection,
} from "discord.js";
import util from "node:util";

import { type BotCommand } from "~/core/types/BotCommand";
import { type BotEvent } from "~/core/types/BotEvent";
import { type BotLogger } from "~/core/types/BotLogger";
import { type BotService } from "~/core/types/BotService";

import { defaultLogger } from "~/core/utils/defaultLogger";
import { sendLog } from "~/core/utils/discordLogger";
import * as math from "~/core/utils/math";
import * as number from "~/core/utils/number";
import * as string from "~/core/utils/string";

import Colors from "~/utils/colors";

type CommandConstructor<T extends BotCommand = BotCommand> = new () => T;
type ServiceConstructor<T extends BotService = BotService> = new () => T;

interface CoreOptions {
  commands?: CommandConstructor[];
  events?: BotEvent[];
  logger?: BotLogger;
  options: ClientOptions;
  services?: ServiceConstructor[];
  token: string;
}

type EventName = keyof ClientEvents;
type EventListener<T extends EventName> = (...args: ClientEvents[T]) => void;

export default class Core {
  readonly client: Client;
  readonly commands: Collection<string, BotCommand> = new Collection();
  readonly events: Collection<EventName, Set<BotEvent>> = new Collection();
  private readonly listenerList: Collection<EventName, (...args: unknown[]) => void> = new Collection();
  readonly logger: BotLogger = defaultLogger;
  readonly services: Collection<string, BotService> = new Collection();
  readonly utils = {
    math,
    number,
    string,
  };

  constructor(coreOptions: CoreOptions) {
    this.client = new Client(coreOptions.options);

    if (coreOptions.logger === undefined) {
      this.logger.info("No logger provided, using default logger.");
    } else {
      this.logger = coreOptions.logger;
    }

    this.initialize(coreOptions).catch((error: unknown) => {
      this.logger.error("Error initializing Core:", error);
    });

    process.on("uncaughtException", (error) => {
      this.logger.error("uncaughtException: ", error.message);
      this.logger.error(error.stack ?? "No stack trace available");
    });

    process.on("unhandledRejection", (reason, promise) => {
      this.logger.error("unhandledRejection: ", reason);
      this.logger.error("Promise: ", promise);
    });
  }

  private async initialize(coreOptions: CoreOptions): Promise<void> {
    const serviceResults = await Promise.allSettled(
      (coreOptions.services ?? []).map(async (Service) => {
        const service = new Service();
        await service.start();
        this.services.set(service.name, service);
      }),
    );

    for (const result of serviceResults) {
      if (result.status === "rejected") {
        this.logger.error("Error starting service:", result.reason);
      }
    }

    for (const botEvent of coreOptions.events ?? []) {
      this.addEvent(botEvent);
    }

    for (const Command of coreOptions.commands ?? []) {
      const command = new Command();
      this.commands.set(command.data.name, command);
    }

    this.logger.info(
      `Loaded ${this.commands.size} commands, ${this.events.size} events, and ${this.services.size} services.`,
    );

    await this.client.login(coreOptions.token);
    this.logger.info("Successfully logged in.");

    try {
      await this.autoUploadCommands();
    } catch (error: unknown) {
      this.logger.error("Failed to auto-upload commands:", error);
    }
  }

  getService<T extends BotService = BotService>(serviceName: string): T | undefined {
    return this.services.get(serviceName) as T | undefined;
  }

  private addEvent<T extends EventName>(botEvent: BotEvent<T>): void {
    const eventsForName = this.events.get(botEvent.name);
    if (eventsForName !== undefined) {
      eventsForName.add(botEvent as BotEvent);
      return;
    }

    this.events.set(botEvent.name, new Set<BotEvent>([botEvent as BotEvent]));

    const listener = this.createListener(botEvent.name);
    this.client.on(botEvent.name, listener);

    this.listenerList.set(botEvent.name, listener as unknown as (...args: unknown[]) => void);
  }

  private createListener<T extends EventName>(eventName: T): EventListener<T> {
    return (...args: ClientEvents[T]) => {
      const eventsForName = this.events.get(eventName) as Set<BotEvent<T>> | undefined;
      if (eventsForName === undefined) {
        return;
      }

      void (async () => {
        for (const botEvent of [...eventsForName]) {
          if (botEvent.once === true) {
            eventsForName.delete(botEvent);
          }
          try {
            await botEvent.execute(this, ...args);
          } catch (error: unknown) {
            this.logger.error(`Error executing event "${eventName}":`, error);
          }
        }
      })();
    };
  }

  private async autoUploadCommands(): Promise<void> {
    const commandData: Record<string, ApplicationCommandData[]> = {
      global: [],
    };

    for (const command of this.commands.values()) {
      const guilds = command.options?.guilds;
      if (guilds !== undefined && guilds.length > 0) {
        for (const guildId of guilds) {
          commandData[guildId] ??= [];
          commandData[guildId].push(command.data);
        }
      } else {
        commandData["global"].push(command.data);
      }
    }

    const existingCommands = await this.client.application?.commands.fetch();
    if (existingCommands === undefined) {
      throw new Error("Failed to fetch existing commands from Discord.");
    }

    for (const [key, value] of Object.entries(commandData)) {
      if (key === "global") {
        try {
          const uploads = await this.client.application?.commands.set(value);
          if (uploads === undefined) {
            continue;
          }
          const changed = [
            ...uploads
              .filter((upload) => {
                return !existingCommands.has(upload.id);
              })
              .map((cmd) => {
                return `+ ${cmd.name}`;
              }),
            ...existingCommands
              .filter((existing) => {
                return !uploads.has(existing.id);
              })
              .map((cmd) => {
                return `- ${cmd.name}`;
              }),
          ];
          if (changed.length > 0) {
            this.logger.info(`Auto-Uploaded global commands: \n${changed.join("\n")}`);
            await sendLog(this.client, {
              embeds: [
                {
                  color: Colors.accent,
                  fields: [
                    {
                      inline: true,
                      name: "Global [Success]",
                      value: `\`\`\`diff\n${changed.join("\n")}\`\`\``,
                    },
                  ],
                  timestamp: new Date().toISOString(),
                  title: "Auto-Uploaded",
                },
              ],
            });
          }
        } catch (error: unknown) {
          this.logger.error("Failed to auto-upload global commands:", error);
          const detail = util.inspect(error, {
            depth: 2,
          });
          await sendLog(this.client, {
            embeds: [
              {
                color: Colors.error,
                fields: [
                  {
                    inline: true,
                    name: "Global [Failed]",
                    value: `\`\`\`fix\n${string.ellipsis(detail, 1000)}\`\`\``,
                  },
                ],
                timestamp: new Date().toISOString(),
                title: "Auto-Uploaded",
              },
            ],
          });
        }
      } else {
        try {
          await this.client.application?.commands.set(value, key);
        } catch (error: unknown) {
          this.logger.error(`Failed to auto-upload commands for guild ${key}:`, error);
        }
      }
    }
  }
}
