import type mongoose from "mongoose";

import {
  type IUser,
  type IUserSchedule,
  UserModel,
} from "~/database/models/user";

export async function existsUser(userId: string): Promise<boolean> {
  const result = await UserModel.exists({
    _id: userId,
  });
  return result !== null;
}

export async function setUserSchedule(
  userId: string,
  schedules: IUserSchedule[],
): Promise<IUser | null> {
  return UserModel.findOneAndUpdate(
    {
      _id: userId,
    },
    {
      d_day: {
        schedules,
      },
    },
    {
      new: true,
    },
  );
}

export async function getUser(userId: string): Promise<IUser | null>;
export async function getUser<K extends keyof IUser>(
  userId: string,
  data: K[],
): Promise<Pick<IUser, K> | undefined>;
export async function getUser(userId: string, data: "d_day"): Promise<IUser["d_day"] | undefined>;
export async function getUser(userId: string, data: "school"): Promise<IUser["school"] | undefined>;
export async function getUser<K extends keyof IUser>(userId: string, data: K): Promise<IUser[K] | undefined>;
export async function getUser(
  userId: string,
  data?: (keyof IUser)[] | keyof IUser,
): Promise<unknown> {
  if (data === undefined) {
    return UserModel.findById(userId);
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

  const results = await UserModel.aggregate<Record<string, unknown>>([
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
