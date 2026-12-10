import mongoose, {
  type Document,
  Schema,
} from "mongoose";

const FarmSlotSchema = new Schema(
  {
    crop: {
      required: false,
      type: Schema.Types.String,
    },
    plantedAt: {
      required: true,
      type: Schema.Types.Number,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const InventorySlotSchema = new Schema(
  {
    count: {
      required: true,
      type: Schema.Types.Number,
    },
    id: {
      required: false,
      type: Schema.Types.String,
    },
  },
  {
    _id: false,
    timestamps: false,
  },
);

const GameSchema = new Schema(
  {
    _id: {
      required: true,
      type: Schema.Types.String,
    },
    farm: {
      default: [],
      required: true,
      type: [FarmSlotSchema],
    },
    inventory: {
      default: [],
      required: true,
      type: [InventorySlotSchema],
    },
    lastVote: {
      required: false,
      type: Schema.Types.Number,
    },
    stock: {
      default: [],
      required: true,
      type: [InventorySlotSchema],
    },
    wallet: {
      default: 0,
      required: true,
      type: Schema.Types.Number,
    },
  },
  {
    _id: false,
    timestamps: true,
  },
);

export interface IGameFarmSlot {
  crop: string;
  plantedAt: number;
}

export interface IGameInventorySlot {
  count: number;
  id: string;
}

export interface IGame extends Document<string> {
  farm: IGameFarmSlot[];
  inventory: IGameInventorySlot[];
  lastVote?: number;
  stock: IGameInventorySlot[];
  wallet: number;
}

export const GameModel = mongoose.model<IGame>("Game", GameSchema);
