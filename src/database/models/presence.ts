import mongoose, {
  type Document,
  Schema,
} from "mongoose";

const ActivityTimestampsSchema = new Schema(
  {
    end: {
      required: false,
      type: Date,
    },
    start: {
      required: false,
      type: Date,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const ActivityEmojiSchema = new Schema(
  {
    animated: {
      required: false,
      type: Boolean,
    },
    id: {
      required: false,
      type: String,
    },
    name: {
      required: true,
      type: String,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const ActivitySchema = new Schema(
  {
    applicationId: {
      required: false,
      type: String,
    },
    createdTimestamp: {
      required: false,
      type: Date,
    },
    details: {
      required: false,
      type: String,
    },
    emoji: {
      required: false,
      type: ActivityEmojiSchema,
    },
    name: {
      required: true,
      type: String,
    },
    state: {
      required: false,
      type: String,
    },
    timestamps: {
      required: false,
      type: ActivityTimestampsSchema,
    },
    type: {
      max: 5,
      min: 0,
      required: true,
      type: Number,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const PresenceSchema = new Schema(
  {
    activities: {
      required: false,
      type: [ActivitySchema],
    },
    // web desktop mobile 00 00 00 (00: offline, 01: idle, 10: online, 11: dnd)
    status: {
      default: 0,
      max: 63,
      min: 0,
      required: true,
      type: Number,
    },
    timestamp: {
      index: true,
      required: true,
      type: Date,
    },
    userId: {
      required: true,
      type: String,
    },
  },
  {
    timestamps: false,
  },
);

export interface IPresenceActivity {
  applicationId?: string;
  createdTimestamp?: Date;
  details?: string;
  emoji?: {
    animated?: boolean;
    id?: string;
    name: string;
  };
  name: string;
  state?: string;
  timestamps?: {
    end?: Date;
    start?: Date;
  };
  type?: number;
}

export interface IPresence extends Document {
  activities?: IPresenceActivity[];
  status: number;
  timestamp: Date;
  userId: string;
}

export const PresenceModel = mongoose.model<IPresence>("Presence", PresenceSchema);
