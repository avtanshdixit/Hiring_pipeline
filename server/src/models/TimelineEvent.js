import mongoose from "mongoose";
import { ALL_STAGES } from "../constants/pipeline.js";

export const TIMELINE_EVENT_TYPES = [
  "APPLICATION_CREATED",
  "STAGE_CHANGED",
  "APPLICATION_REJECTED",
  "APPLICATION_REINSTATED",
  "INTERVIEWER_FEEDBACK",
];

const timelineEventSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: TIMELINE_EVENT_TYPES,
      required: true,
    },
    fromStage: {
      type: String,
      enum: [...ALL_STAGES, null],
      default: null,
    },
    toStage: {
      type: String,
      enum: [...ALL_STAGES, null],
      default: null,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    comment: {
      type: String,
      default: "",
      trim: true,
    },
    createdAt: {
      type: Date,
      default: () => new Date(),
      immutable: true,
    },
  },
  { timestamps: false }
);

function blockMutation() {
  throw new Error(
    "Timeline events are immutable and cannot be edited or deleted."
  );
}

timelineEventSchema.pre("updateOne", blockMutation);
timelineEventSchema.pre("updateMany", blockMutation);
timelineEventSchema.pre("findOneAndUpdate", blockMutation);
timelineEventSchema.pre("replaceOne", blockMutation);
timelineEventSchema.pre("deleteOne", blockMutation);
timelineEventSchema.pre("deleteMany", blockMutation);
timelineEventSchema.pre("findOneAndDelete", blockMutation);
timelineEventSchema.pre("findOneAndRemove", blockMutation);

export const TimelineEvent = mongoose.model("TimelineEvent", timelineEventSchema);