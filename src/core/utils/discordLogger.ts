import {
  type Client,
  type GuildTextBasedChannel,
  type MessageCreateOptions,
  type MessagePayload,
} from "discord.js";

export const pendingLogs: (MessageCreateOptions | MessagePayload | string)[] = [];

export async function sendLog(
  client: Client,
  content: MessageCreateOptions | MessagePayload | string,
): Promise<unknown> {
  if (process.env["NODE_ENV"] === "development") {
    return undefined;
  }

  if (!client.isReady()) {
    pendingLogs.push(content);
    return undefined;
  }

  const loggingChannelId = process.env["LOGGING_CHANNEL_ID"] ?? "1146865229955874967";
  const local = client.channels.cache.get(loggingChannelId);
  if (local?.isSendable() === true) {
    return local.send(content);
  }

  const shardUtil = client.shard;
  if (!shardUtil || shardUtil.count <= 1) {
    return undefined;
  }

  let targetShard = 0;
  try {
    const supportGuildId = process.env["SUPPORT_GUILD_ID"] ?? "678566031874064394";
    const n = Number((BigInt(supportGuildId) >> 22n) % BigInt(shardUtil.count));
    if (Number.isFinite(n) && n >= 0 && n < shardUtil.count) {
      targetShard = n;
    }
  } catch {
    targetShard = 0;
  }

  try {
    return await shardUtil.broadcastEval(
      async (c: Client, ctx: {
        logChannelId: string;
        payload: MessageCreateOptions | MessagePayload | string;
      }) => {
        const channel = c.channels.cache.get(ctx.logChannelId) as GuildTextBasedChannel | undefined;
        if (channel === undefined) {
          return undefined;
        }
        return channel.send(ctx.payload).catch((error: unknown) => {
          console.log(ctx.payload, error);
          return undefined;
        });
      },
      {
        context: {
          logChannelId: loggingChannelId,
          payload: content,
        },
        shard: targetShard,
      },
    );
  } catch {
    pendingLogs.push(content);
    return undefined;
  }
}

export async function sendPendingLogs(client: Client): Promise<void> {
  if (client.shard) {
    try {
      const results = await client.shard.broadcastEval(async () => {
        const mod = await import("~/core/utils/discordLogger");
        const items = [...mod.pendingLogs];
        mod.pendingLogs.length = 0;
        return items;
      });
      for (const list of results) {
        if (!Array.isArray(list)) {
          continue;
        }
        for (const content of list) {
          await sendLog(client, content);
        }
      }
    } catch {
      // Ignore broadcast errors while flushing pending logs
    }
    return;
  }

  const items = [...pendingLogs];
  pendingLogs.length = 0;
  for (const content of items) {
    await sendLog(client, content);
  }
}
