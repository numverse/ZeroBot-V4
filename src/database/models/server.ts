import mongoose, {
  type Document,
  Schema,
} from "mongoose";

const ServerSchema = new Schema(
  {
    _id: {
      type: String,
    },
    language: {
      type: String,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

export interface IServer extends Document<string> {
  language: "en" | "ko";
}

export const ServerModel = mongoose.model<IServer>("Server", ServerSchema);
