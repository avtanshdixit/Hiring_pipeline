import mongoose from "mongoose";
import { ALL_STAGES, APPLICATION_SOURCES, PIPELINE_STAGES } from "../constants/pipeline.js";

const applicationSchema = new mongoose.Schema(
  {
    openingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobOpening",
      required: [true, "Job opening is required"],
      index: true,
    },
    candidateName: {
      type: String,
      required: [true, "Candidate name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Candidate email is required"],
      lowercase: true,
      trim: true,
    },
    source: {
      type: String,
      enum: APPLICATION_SOURCES,
      default: "Job Board",
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    stage: {
      type: String,
      enum: ALL_STAGES,
      default: "Applied",
      index: true,
    },
    rejectedFromStage: {
      type: String,
      enum: [...PIPELINE_STAGES, null],
      default: null,
    },
    assignedInterviewers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    stageEnteredAt: {
      type: Date,
      default: () => new Date(),
      index: true,
    },
    dismissedForStageEnteredAt: {
      type: Date,
      default: null,
    },
    interviewScheduledAt: {
      type: Date,
      default: null,
    },
    hiredAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

applicationSchema.index({ candidateName: "text", email: "text" });

export const Application = mongoose.model("Application", applicationSchema);