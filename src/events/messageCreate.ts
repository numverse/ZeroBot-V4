import {
  Collection,
  Events,
} from "discord.js";

import { defineEvent } from "~/core/helpers/defineEvent";

import {
  addUserWallet,
  existsUser,
} from "~/database/repositories/gameRepo";

const rewardCooldowns = new Collection<string, number>();
const MIN_WAGE = 9860;
const REWARD_COOLDOWN_MS = 300_000;

export const messageCreateEvent = defineEvent({
  name: Events.MessageCreate,

  async execute(_core, message) {
    const exists = await existsUser(message.author.id);
    if (exists) {
      const lastReward = rewardCooldowns.get(message.author.id) ?? 0;
      if (Date.now() - lastReward >= REWARD_COOLDOWN_MS) {
        rewardCooldowns.set(message.author.id, Date.now());
        const reward = Math.round(MIN_WAGE / 12);
        await addUserWallet(message.author.id, reward, true);
      }
    }
  },
});
