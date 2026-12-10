import type mongoose from "mongoose";

import {
  GameModel,
  type IGame,
} from "~/database/models/game";

export async function getRankedUsersByWallet(
  limit: number,
  skip: number,
): Promise<{
  count: number;
  users: {
    id: string;
    wallet: number;
  }[];
}> {
  const count = await GameModel.countDocuments({});
  const users = await GameModel.aggregate<{
    id: string;
    wallet: number;
  }>([
    {
      $sort: {
        wallet: -1,
      },
    },
    {
      $limit: limit,
    },
    {
      $skip: skip,
    },
    {
      $project: {
        _id: 0,
        id: "$_id",
        wallet: 1,
      },
    },
  ]);

  return {
    count,
    users,
  };
}

export async function addUserInventory(
  userId: string,
  item: string,
  amount: number,
  upsert = false,
): Promise<IGame | null> {
  const updated = await GameModel.findOneAndUpdate(
    {
      "_id": userId,
      "inventory.id": item,
    },
    {
      $inc: {
        "inventory.$.count": amount,
      },
    },
  );

  if (updated !== null) {
    return updated;
  }

  return GameModel.findOneAndUpdate(
    {
      _id: userId,
    },
    {
      $push: {
        inventory: {
          count: amount,
          id: item,
        },
      },
    },
    {
      upsert,
    },
  );
}

export async function subtractUserInventory(
  userId: string,
  item: string,
  count: number,
): Promise<number> {
  const [res] = await GameModel.aggregate<{ count?: number }>([
    {
      $match: {
        _id: userId,
      },
    },
    {
      $unwind: "$inventory",
    },
    {
      $match: {
        "inventory.id": item,
      },
    },
    {
      $project: {
        _id: 0,
        count: "$inventory.count",
      },
    },
  ]);

  if (res?.count === undefined || res.count === 0) {
    return 0;
  }

  const resultCount = Math.max(res.count - count, 0);

  if (resultCount === 0) {
    await GameModel.findOneAndUpdate(
      {
        _id: userId,
      },
      {
        $pull: {
          inventory: {
            id: item,
          },
        },
      },
    );
    return res.count;
  }

  await GameModel.findOneAndUpdate(
    {
      "_id": userId,
      "inventory.id": item,
    },
    {
      $set: {
        "inventory.$.count": resultCount,
      },
    },
  );
  return count;
}

export async function hasUserInventory(userId: string, item: string): Promise<number> {
  const [res] = await GameModel.aggregate<{ count?: number }>([
    {
      $match: {
        _id: userId,
      },
    },
    {
      $unwind: "$inventory",
    },
    {
      $match: {
        "inventory.id": item,
      },
    },
    {
      $project: {
        _id: 0,
        count: "$inventory.count",
      },
    },
  ]);

  return res?.count ?? 0;
}

export async function addUserWallet(
  userId: string,
  amount: number,
  upsert = false,
): Promise<number> {
  const user = await GameModel.findOneAndUpdate(
    {
      _id: userId,
    },
    {
      $inc: {
        wallet: amount,
      },
    },
    {
      new: true,
      upsert,
    },
  ).lean<IGame>();

  if (user === null) {
    throw new Error("User not found or update failed");
  }

  return user.wallet;
}

export async function subtractUserWallet(
  userId: string,
  amount: number,
  upsert = false,
): Promise<mongoose.UpdateWriteOpResult> {
  return GameModel.updateOne(
    {
      _id: userId,
    },
    {
      $inc: {
        wallet: -amount,
      },
    },
    {
      upsert,
    },
  );
}

export async function getUser(userId: string): Promise<IGame | null>;
export async function getUser<K extends keyof IGame>(
  userId: string,
  data: K[],
): Promise<Pick<IGame, K> | undefined>;
export async function getUser(userId: string, data: "wallet"): Promise<IGame["wallet"] | undefined>;
export async function getUser(userId: string, data: "inventory"): Promise<IGame["inventory"] | undefined>;
export async function getUser(userId: string, data: "farm"): Promise<IGame["farm"] | undefined>;
export async function getUser(userId: string, data: "lastVote"): Promise<IGame["lastVote"] | undefined>;
export async function getUser(
  userId: string,
  data?: (keyof IGame)[] | keyof IGame,
): Promise<unknown> {
  if (data === undefined) {
    return GameModel.findById(userId);
  }

  const project: mongoose.PipelineStage.Project["$project"] = {
    _id: 0,
  };

  if (Array.isArray(data)) {
    for (const key of data) {
      project[key] = `$${String(key)}`;
    }
  } else {
    project[data] = `$${String(data)}`;
  }

  const results = await GameModel.aggregate<Record<string, unknown>>([
    {
      $match: {
        _id: userId,
      },
    },
    {
      $project: project,
    },
  ]);

  const first = results[0];
  if (first === undefined) {
    return undefined;
  }

  if (Array.isArray(data)) {
    return first;
  }
  return first[data as string];
}

export async function setUser(
  filter: Record<string, unknown> | string,
  data: Record<string, unknown>,
  upsert = false,
): Promise<mongoose.UpdateWriteOpResult> {
  const queryFilter = typeof filter === "string"
    ? {
        _id: filter,
      }
    : filter;
  return GameModel.updateOne(queryFilter, data, {
    upsert,
  });
}

export async function existsUser(userId: string): Promise<boolean> {
  const result = await GameModel.exists({
    _id: userId,
  });
  return result !== null;
}
