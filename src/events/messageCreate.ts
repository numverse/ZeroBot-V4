import {
  Collection,
  Events,
  type Message,
  type Webhook,
} from "discord.js";

import { defineEvent } from "~/core/helpers/defineEvent";

import {
  addUserWallet,
  existsUser,
} from "~/database/repositories/gameRepo";

import Colors from "~/utils/colors";
import { mentionCommand } from "~/utils/discord";

const DEPRECATED_COMMANDS: [string, string[]][] = [
  ["eval", []],
  ["restart", ["재시작"]],
  ["test", ["테스트"]],
  ["valorantshop", ["valoshop"]],
  ["magicconch", ["magicconchshell", "mcs", "magicconch", "ホラガイ", "ホラ", "魔法のホラ", "마법의소라고둥", "소라고동", "소라고둥", "마법의소라고동"]],
  ["petthe", ["petthe", "なでる", "쓰다듬기"]],
  ["pirateroulette", ["PirateRoulette", "丸ごとおじさん", "海賊ルーレット", "통아저씨", "해적룰렛"]],
  ["ship", ["ship", "相性", "궁합"]],
  ["tictactoe", ["tictactoe", "ティックタクト", "틱택토"]],
  ["comp", ["comp", "ㅊㅊ", "출첵", "출석"]],
  ["gamble", ["gamble", "도박"]],
  ["rank", ["ranking", "rank", "랭킹", "랭크"]],
  ["wallet", ["wallet", "지갑"]],
  ["osu", ["osu", "ロース", "오스"]],
  ["avatar", ["avatar", "av", "avatar", "アバター", "トップ画", "아바타", "프사"]],
  ["banner", ["banner", "バナー", "배너"]],
  ["botinfo", ["bot", "info", "botinfo", "ボット", "情報", "ボット情報", "봇", "정보", "봇정보"]],
  ["config", ["setting", "config", "設定", "설정"]],
  ["help", ["help", "command", "help", "ヘルプ", "コマンド", "命令語", "도움", "도움말", "명령어"]],
  ["profile", ["whois", "profile", "プロフィール", "프로필"]],
  ["register", ["register", "加入", "가입"]],
  ["serverinfo", ["server", "serverinfo", "サーバ", "サーバ情報", "서버", "서버정보"]],
  ["snipe", ["snipe", "スナイプ", "スナイピング", "스나이프", "스나이핑"]],
  ["timeline", ["tl", "timeline", "プレイタム", "プレイタイム", "탐라", "타임라인"]],
  ["purge", ["purge", "消しゴ", "지우개"]],
  ["filter", ["filter", "フィルター", "필터"]],
  ["leave", ["disconnect", "dis", "queue", "途切れる", "出る", "끊기", "나가"]],
  ["nowplay", ["np", "nowplay", "再生中", "재생중"]],
  ["pause", ["pause", "일시정지"]],
  ["play", ["play", "リプレー", "再生", "재생"]],
  ["resume", ["resume", "재개", "다시재생"]],
  ["seek", ["seek", "移動", "이동"]],
  ["skip", ["skip", "스킵", "건너뛰기"]],
  ["volume", ["volume", "サウンド", "ボリューム", "음량", "볼륨"]],
  ["color", ["color", "色相", "色", "カラー", "색상", "색깔", "컬러", "색"]],
  ["d-day", ["dday", "d_day", "d-day", "ディーデー", "디데이"]],
  ["en2ko", ["e2k", "ko2en", "k2e", "en2ko", "英韓", "한영", "영한"]],
  ["google", ["search", "google", "グーグル", "검색", "구글"]],
  ["meal", ["meal", "給食", "급식"]],
  ["pick", ["pick", "選択", "選ぶ", "ピック", "선택"]],
  ["timetable", ["timetable", "時間割", "시간표"]],
  ["translate", ["tr", "translate", "翻訳", "번역"]],
];

const REF_CMD: Record<string, string[]> = {
  "botinfo": ["botinfo"],
  "color": ["utility", "color-picker"],
  "comp": ["game", "comp"],
  "config": ["account", "settings"],
  "d-day": ["d-day", "list"],
  "gamble": ["game", "gamble", "evenodd"],
  "google": ["utility", "search", "google"],
  "leave": ["music", "leave"],
  "magicconch": ["meme", "magic-conch"],
  "meal": ["utility", "school", "meal"],
  "pause": ["music", "pause"],
  "petthe": ["meme", "petpet"],
  "pirateroulette": ["minigame", "pirate-roulette"],
  "play": ["music", "play"],
  "rank": ["game", "rankings"],
  "register": ["account", "create"],
  "resume": ["music", "resume"],
  "seek": ["music", "seek"],
  "ship": ["meme", "ship"],
  "skip": ["music", "skip"],
  "snipe": ["snipe", "delete"],
  "tictactoe": ["minigame", "tictactoe"],
  "timeline": ["timeline"],
  "timetable": ["utility", "school", "timetable"],
  "translate": ["utility", "translate"],
  "volume": ["music", "volume"],
  "wallet": ["game", "wallet"],
};

const deprecatedAliasMap = new Collection<string, string>();
for (const [commandName, aliases] of DEPRECATED_COMMANDS) {
  deprecatedAliasMap.set(commandName, commandName);
  for (const alias of aliases) {
    deprecatedAliasMap.set(alias, commandName);
  }
}

const rewardCooldowns = new Collection<string, number>();
const webhookCache = new Map<string, Webhook>();
const MIN_WAGE = 9860;
const REWARD_COOLDOWN_MS = 300_000;

async function sendBigEmoji(msg: Message<true>): Promise<void> {
  const emojiMatches = msg.content.match(/\d+/g);
  const emojiId = emojiMatches?.at(-1);
  if (emojiId === undefined) {
    return;
  }

  const isAnimated = msg.content.startsWith("!<a");
  const fileExt = isAnimated ? "gif" : "png";
  const emojiUrl = `https://cdn.discordapp.com/emojis/${emojiId}.${fileExt}?size=512&quality=lossless`;

  try {
    let webhook = webhookCache.get(msg.channel.id);
    if (webhook === undefined && !msg.channel.isDMBased() && !msg.channel.isThread()) {
      const hooks = await msg.channel.fetchWebhooks();
      webhook = hooks.find((h) => {
        return h.name === "forward bot";
      });
      if (webhook === undefined) {
        webhook = await msg.channel.createWebhook({
          avatar: msg.client.user.displayAvatarURL(),
          name: "forward bot",
        });
      }
      webhookCache.set(msg.channel.id, webhook);
    }

    if (webhook === undefined) {
      return;
    }

    const member = msg.member;
    const displayName = member?.nickname ?? member?.user.globalName ?? msg.author.username;
    const avatar = member?.avatar !== null && member?.avatar !== undefined
      ? `https://cdn.discordapp.com/guilds/${msg.guild.id}/users/${msg.author.id}/avatars/${member.avatar}.png`
      : msg.author.displayAvatarURL();

    let replyText = "";
    if (msg.reference?.messageId !== undefined) {
      try {
        const refMsg = await Promise.race([
          msg.channel.messages.fetch(msg.reference.messageId),
          new Promise<never>((_resolve, reject) => {
            setTimeout(() => {
              reject(new Error("timeout"));
            }, 1000);
          }),
        ]);

        const refAuthor = refMsg.author;
        const refContent = refMsg.content.length > 60
          ? `${refMsg.content.slice(0, 57)}...`
          : refMsg.content;

        const msgLink = `<https://discord.com/channels/${msg.guildId}/${msg.channelId}/${refMsg.id}>`;
        const mention = msg.mentions.repliedUser
          ? `${"||​||".repeat(200)} <@${refAuthor.id}>\n`
          : "";
        replyText = `-# **[${refAuthor.username}](${msgLink})** - ${refContent}  ${mention}`;
      } catch (error: unknown) {
        if (!(error instanceof Error && error.message === "timeout")) {
          console.warn("Failed to fetch referenced message:", error);
        }
      }
    }

    await webhook.send({
      avatarURL: avatar,
      content: `${replyText === "" ? "" : `${replyText}\n`}${emojiUrl}`,
      username: displayName,
    });

    await msg.delete().catch(() => {
      // Ignore missing permission to delete original message
    });
  } catch (error: unknown) {
    console.error("Failed to send big emoji webhook:", error);
  }
}

export const messageCreateEvent = defineEvent({
  name: Events.MessageCreate,

  async execute(core, message) {
    switch (message.content) {
      case "🚪": {
        await message.react("🗝️").catch(() => {
          // Ignore reaction errors
        });
        break;
      }
      case "🪙": {
        await message.react("⚡").catch(() => {
          // Ignore reaction errors
        });
        break;
      }
      default: {
        break;
      }
    }

    if (/^!<a?:\w+:\d+>$/.test(message.content) && message.inGuild() && message.channel.isSendable()) {
      await sendBigEmoji(message);
    }

    const exists = await existsUser(message.author.id);
    if (exists) {
      const lastReward = rewardCooldowns.get(message.author.id) ?? 0;
      if (Date.now() - lastReward >= REWARD_COOLDOWN_MS) {
        rewardCooldowns.set(message.author.id, Date.now());
        const reward = Math.round(MIN_WAGE / 12);
        await addUserWallet(message.author.id, reward, true);
      }
    }

    if (message.content.startsWith("0") && message.channel.isSendable()) {
      const firstToken = message.content.slice(1).trim().split(/ +/)[0] ?? "";
      const commandName = deprecatedAliasMap.get(firstToken);
      if (commandName !== undefined) {
        const ref = REF_CMD[commandName];
        if (ref !== undefined) {
          const inviteUrl = "https://discord.com/api/oauth2/authorize?client_id=606821254170804256&permissions=8&scope=applications.commands%20bot";
          const [cmd, subGroupOrCmd, subCmd] = ref;
          await message.channel.send({
            embeds: [
              {
                color: Colors.error,
                description: `${mentionCommand(core, cmd ?? "", subGroupOrCmd, subCmd)}를 사용해주세요.\n명령어를 사용할 수 없다면 [링크](${inviteUrl})를 클릭하여 봇을 다시 초대해주세요.`,
                title: "해당 명령어는 슬래시커맨드로 이전됐어요.",
              },
            ],
          });
        } else {
          await message.channel.send({
            embeds: [
              {
                color: Colors.error,
                title: "해당 명령어는 이제 사용할 수 없습니다.",
              },
            ],
          });
        }
      }
    }
  },
});
