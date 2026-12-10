import { Events } from "discord.js";

import { defineEvent } from "~/core/helpers/defineEvent";

import { type SnipeService } from "~/services/snipeService";

export const messageUpdateEvent = defineEvent({
  name: Events.MessageUpdate,

  execute(core, oldMessage, newMessage) {
    if (
      !oldMessage.inGuild()
      || oldMessage.partial
      || oldMessage.channel.isDMBased()
      || oldMessage.channel.isVoiceBased()
      || oldMessage.author.bot
    ) {
      return;
    }

    const topicChannel = oldMessage.channel.isThread() ? oldMessage.channel.parent : oldMessage.channel;
    if (topicChannel === null || !("topic" in topicChannel) || topicChannel.topic?.includes("#snipe") !== true) {
      return;
    }

    const snipeService = core.getService<SnipeService>("SnipeService");
    if (snipeService === undefined) {
      return;
    }

    snipeService.addEdited(oldMessage.channelId, {
      author: oldMessage.author,
      channelId: oldMessage.channelId,
      content: oldMessage.content,
      createdAt: oldMessage.createdAt,
      editedAt: newMessage.editedAt ?? oldMessage.editedAt ?? new Date(),
      reference: oldMessage.reference !== null
        ? `https://discord.com/channels/${oldMessage.reference.guildId}/${oldMessage.reference.channelId}/${oldMessage.reference.messageId}`
        : undefined,
    });
  },
});
