import { Events } from "discord.js";

import { defineEvent } from "~/core/helpers/defineEvent";

import { type SnipeService } from "~/services/snipeService";

export const messageDeleteEvent = defineEvent({
  name: Events.MessageDelete,

  execute(core, message) {
    if (
      !message.inGuild()
      || message.partial
      || message.channel.isDMBased()
      || message.channel.isVoiceBased()
      || message.author.bot
    ) {
      return;
    }

    const topicChannel = message.channel.isThread() ? message.channel.parent : message.channel;
    if (topicChannel === null || !("topic" in topicChannel) || topicChannel.topic?.includes("#snipe") !== true) {
      return;
    }

    const snipeService = core.getService<SnipeService>("SnipeService");
    if (snipeService === undefined) {
      return;
    }

    snipeService.addDeleted(message.channelId, {
      author: message.author,
      channelId: message.channelId,
      content: message.content,
      createdAt: message.createdAt,
      reference: message.reference !== null
        ? `https://discord.com/channels/${message.reference.guildId}/${message.reference.channelId}/${message.reference.messageId}`
        : undefined,
    });
  },
});
