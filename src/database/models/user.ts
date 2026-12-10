import mongoose, {
  type Document,
  Schema,
} from "mongoose";

const UserScheduleSchema = new Schema(
  {
    date: {
      required: true,
      type: Schema.Types.Number,
    },
    name: {
      required: false,
      type: Schema.Types.String,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const UserDDaySchema = new Schema(
  {
    schedules: {
      required: true,
      type: [UserScheduleSchema],
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const UserSchoolSchema = new Schema(
  {
    classNum: {
      required: false,
      type: Schema.Types.String,
    },
    code: {
      length: 2,
      required: true,
      type: Schema.Types.Array,
    },
    department: {
      required: false,
      type: Schema.Types.String,
    },
    grade: {
      required: false,
      type: Schema.Types.String,
    },
    kind: {
      required: true,
      type: Schema.Types.String,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const UserSchema = new Schema(
  {
    _id: {
      required: true,
      type: Schema.Types.String,
    },
    d_day: {
      required: false,
      type: UserDDaySchema,
    },
    school: {
      required: false,
      type: UserSchoolSchema,
    },
  },
  {
    _id: false,
    timestamps: true,
  },
);

export interface IUserSchedule {
  date: number;
  name?: string;
}

export interface IUser extends Document<string> {
  d_day?: {
    schedules: IUserSchedule[];
  };
  school?: {
    classNum: number;
    code: [string, string];
    department: string;
    grade: number;
    kind: "elementary" | "high" | "middle";
  };
  username: string;
}

export const UserModel = mongoose.model<IUser>("User", UserSchema);
