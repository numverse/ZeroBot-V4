import {
  type IPresence,
  PresenceModel,
} from "~/database/models/presence";

export interface PresenceRangeResult {
  firstItem: IPresence[];
  items: IPresence[];
  lastItem: IPresence[];
}

export async function getPresenceByDate(
  userId: string,
  startTime: Date,
  endTime: Date,
): Promise<PresenceRangeResult> {
  const [res] = await PresenceModel.aggregate<PresenceRangeResult>([
    {
      $match: {
        userId,
      },
    },
    {
      $facet: {
        firstItem: [
          {
            $match: {
              timestamp: {
                $lt: startTime,
              },
            },
          },
          {
            $sort: {
              timestamp: -1,
            },
          },
          {
            $limit: 1,
          },
        ],
        items: [
          {
            $match: {
              timestamp: {
                $gte: startTime,
                $lte: endTime,
              },
            },
          },
          {
            $sort: {
              timestamp: 1,
            },
          },
        ],
        lastItem: [
          {
            $sort: {
              timestamp: -1,
            },
          },
          {
            $limit: 1,
          },
        ],
      },
    },
  ]);

  return res ?? {
    firstItem: [],
    items: [],
    lastItem: [],
  };
}

export async function getPresenceLatestDate(userId: string): Promise<Date | undefined> {
  const res = await PresenceModel.findOne({
    userId,
  }).sort({
    timestamp: 1,
  });

  if (res === null) {
    return undefined;
  }
  return new Date(res.timestamp);
}
