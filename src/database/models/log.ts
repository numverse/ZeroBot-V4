import mongoose, {
  type Document,
  Schema,
} from "mongoose";

const LogSchema = new Schema(
  {
    createdAt: {
      default: Date.now,
      type: Date,
    },
    data: {
      type: String,
    },
    uid: {
      type: String,
    },
  },
  {
    timestamps: false,
  },
);

export interface ILog extends Document {
  createdAt: Date;
  data: string;
  uid?: string;
}

export const LogModel = mongoose.model<ILog>("Log", LogSchema);
