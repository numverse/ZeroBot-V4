import {
  Collection,
  type User,
} from "discord.js";

import { type BotService } from "~/core/types/BotService";

const SNIPE_TTL_MS = 5 * 60 * 60 * 1000;

export interface SnipeMessage {
  author: User;
  channelId: string;
  content: string;
  createdAt: Date;
  editedAt?: Date;
  reference?: string;
}

export interface PopSnipeResult {
  hasAny: boolean;
  message?: SnipeMessage;
}

export class SnipeService implements BotService {
  readonly deleted = new Collection<string, SnipeMessage[]>();
  readonly description = "Stores recently deleted and edited messages for sniping.";
  readonly edited = new Collection<string, SnipeMessage[]>();
  readonly name = "SnipeService";
  readonly version = "1.0.0";

  start(): Promise<void> {
    return Promise.resolve();
  }

  addDeleted(channelId: string, msg: SnipeMessage): void {
    this.appendMessage(this.deleted, channelId, msg);
  }

  addEdited(channelId: string, msg: SnipeMessage): void {
    this.appendMessage(this.edited, channelId, msg);
  }

  popDeleted(channelId: string, userId?: string): PopSnipeResult {
    return this.popMessage(this.deleted, channelId, userId);
  }

  popEdited(channelId: string, userId?: string): PopSnipeResult {
    return this.popMessage(this.edited, channelId, userId);
  }

  private appendMessage(
    store: Collection<string, SnipeMessage[]>,
    channelId: string,
    msg: SnipeMessage,
  ): void {
    const now = Date.now();
    const existing = store.get(channelId) ?? [];
    const fresh = existing.filter(({ createdAt }) => {
      return now - createdAt.getTime() < SNIPE_TTL_MS;
    });
    fresh.push(msg);
    store.set(channelId, fresh);
  }

  private popMessage(
    store: Collection<string, SnipeMessage[]>,
    channelId: string,
    userId?: string,
  ): PopSnipeResult {
    const now = Date.now();
    const freshNewestFirst = (store.get(channelId) ?? [])
      .filter(({ createdAt }) => {
        return now - createdAt.getTime() < SNIPE_TTL_MS;
      })
      .toReversed();

    if (freshNewestFirst.length === 0) {
      store.delete(channelId);
      return {
        hasAny: false,
      };
    }

    let picked: SnipeMessage | undefined;
    if (userId !== undefined) {
      const index = freshNewestFirst.findIndex((entry) => {
        return entry.author.id === userId;
      });
      if (index !== -1) {
        [picked] = freshNewestFirst.splice(index, 1);
      }
    } else {
      picked = freshNewestFirst.shift();
    }

    if (freshNewestFirst.length > 0) {
      store.set(channelId, freshNewestFirst.toReversed());
    } else {
      store.delete(channelId);
    }

    return {
      hasAny: true,
      message: picked,
    };
  }
}
