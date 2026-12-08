import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { JobOpening } from "../models/JobOpening.js";
import { Application } from "../models/Application.js";
import { TimelineEvent } from "../models/TimelineEvent.js";

const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
const daysFromNow = (d) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);

async function seed() {
  await connectDB(process.env.MONGODB_URI);

  await Promise.all([
    TimelineEvent.collection.drop().catch((err) => {
      if (err.codeName !== "NamespaceNotFound") throw err;
    }),
    Application.deleteMany({}),
    JobOpening.deleteMany({}),
    User.deleteMany({}),
  ]);

  const recruiterPass = await bcrypt.hash("Recruiter@123", 10);
  const interviewerPass = await bcrypt.hash("Interviewer@123", 10);

  const [recruiter, interviewer1, interviewer2] = await User.insertMany([
    {
      name: "Meera Nair",
      email: "recruiter@pipeline.io",
      passwordHash: recruiterPass,
      role: "recruiter",
    },
    {
      name: "Rohan Verma",
      email: "rohan.interviewer@pipeline.io",
      passwordHash: interviewerPass,
      role: "interviewer",
    },
    {
      name: "Ananya Rao",
      email: "ananya.interviewer@pipeline.io",
      passwordHash: interviewerPass,
      role: "interviewer",
    },
  ]);

  const [engOpening, salesOpening, supportOpening, archivedOpening] =
    await JobOpening.insertMany([
      {
        title: "Full Stack Engineer (MERN)",
        department: "Engineering",
        description: "Build and scale core product workflows across React, Node.js, and MongoDB.",
        status: "Open",
        isArchived: false,
        createdBy: recruiter._id,
      },
      {
        title: "Account Executive",
        department: "Sales",
        description: "Own mid-market pipeline from discovery through close.",
        status: "Open",
        isArchived: false,
        createdBy: recruiter._id,
      },
      {
        title: "Customer Support Specialist",
        department: "Support",
        description: "Resolve technical and onboarding escalations with clear SLA tracking.",
        status: "Open",
        isArchived: false,
        createdBy: recruiter._id,
      },
      {
        title: "Legacy QA Coordinator",
        department: "Engineering",
        description: "Archived role kept to verify historical applications remain intact.",
        status: "Closed",
        isArchived: true,
        archivedAt: daysAgo(20),
        createdBy: recruiter._id,
      },
    ]);

  const seedApps = [
    {
      openingId: engOpening._id,
      candidateName: "Aarav Sharma",
      email: "aarav.sharma@example.com",
      source: "LinkedIn",
      notes: "Strong Node/React portfolio; 3 yrs experience.",
      stage: "Interview",
      stageEnteredAt: daysAgo(14), // Stalled (>10 days)
      interviewScheduledAt: daysFromNow(2),
      assignedInterviewers: [interviewer1._id, interviewer2._id],
      createdAt: daysAgo(25),
      createdBy: recruiter._id,
    },
    {
      openingId: engOpening._id,
      candidateName: "Priya Kulkarni",
      email: "priya.kulkarni@example.com",
      source: "Referral",
      notes: "Referred by engineering lead.",
      stage: "Screening",
      stageEnteredAt: daysAgo(12), // Stalled (>10 days)
      assignedInterviewers: [interviewer1._id],
      createdAt: daysAgo(18),
      createdBy: recruiter._id,
    },
    {
      openingId: salesOpening._id,
      candidateName: "Kabir Malhotra",
      email: "kabir.malhotra@example.com",
      source: "Job Board",
      notes: "Consistent B2B SaaS quota attainment.",
      stage: "Interview",
      stageEnteredAt: daysAgo(4),
      interviewScheduledAt: daysFromNow(1),
      assignedInterviewers: [interviewer2._id],
      createdAt: daysAgo(14),
      createdBy: recruiter._id,
    },
    {
      openingId: salesOpening._id,
      candidateName: "Neha Gupta",
      email: "neha.gupta@example.com",
      source: "Careers Page",
      notes: "Strong discovery call notes.",
      stage: "Offer",
      stageEnteredAt: daysAgo(3),
      assignedInterviewers: [],
      createdAt: daysAgo(21),
      createdBy: recruiter._id,
    },
    {
      openingId: supportOpening._id,
      candidateName: "Vikramaditya Joshi",
      email: "vikram.joshi@example.com",
      source: "LinkedIn",
      notes: "Great debugging communication.",
      stage: "Hired",
      stageEnteredAt: daysAgo(5),
      hiredAt: daysAgo(5),
      assignedInterviewers: [interviewer1._id],
      createdAt: daysAgo(30),
      createdBy: recruiter._id,
    },
    {
      openingId: engOpening._id,
      candidateName: "Simran Kaur",
      email: "simran.kaur@example.com",
      source: "Job Board",
      notes: "Rejected during technical screen; eligible for reinstatement test.",
      stage: "Rejected",
      rejectedFromStage: "Screening",
      stageEnteredAt: daysAgo(7),
      assignedInterviewers: [interviewer1._id],
      createdAt: daysAgo(16),
      createdBy: recruiter._id,
    },
    {
      openingId: supportOpening._id,
      candidateName: "Devansh Tiwari",
      email: "devansh.tiwari@example.com",
      source: "Careers Page",
      notes: "Applied recently.",
      stage: "Applied",
      stageEnteredAt: daysAgo(2),
      assignedInterviewers: [],
      createdAt: daysAgo(2),
      createdBy: recruiter._id,
    },
    {
      openingId: engOpening._id,
      candidateName: "Rhea Menon",
      email: "rhea.menon@example.com",
      source: "Referral",
      notes: "Solid systems fundamentals.",
      stage: "Screening",
      stageEnteredAt: daysAgo(6),
      assignedInterviewers: [interviewer2._id],
      createdAt: daysAgo(12),
      createdBy: recruiter._id,
    },
    {
      openingId: salesOpening._id,
      candidateName: "Siddharth Pillai",
      email: "siddharth.pillai@example.com",
      source: "Agency",
      notes: "Enterprise outbound background.",
      stage: "Applied",
      stageEnteredAt: daysAgo(11), // Stalled (>10 days)
      assignedInterviewers: [],
      createdAt: daysAgo(11),
      createdBy: recruiter._id,
    },
    {
      openingId: supportOpening._id,
      candidateName: "Anjali Deshmukh",
      email: "anjali.deshmukh@example.com",
      source: "LinkedIn",
      notes: "Joined team earlier this month.",
      stage: "Hired",
      stageEnteredAt: daysAgo(8),
      hiredAt: daysAgo(8),
      assignedInterviewers: [],
      createdAt: daysAgo(35),
      createdBy: recruiter._id,
    },
    // Spread across prior weeks for the last-quarter weekly chart
    {
      openingId: engOpening._id,
      candidateName: "Karan Bedi",
      email: "karan.bedi@example.com",
      source: "Job Board",
      stage: "Hired",
      stageEnteredAt: daysAgo(40),
      hiredAt: daysAgo(40),
      createdAt: daysAgo(62),
      createdBy: recruiter._id,
    },
    {
      openingId: salesOpening._id,
      candidateName: "Pooja Iyer",
      email: "pooja.iyer@example.com",
      source: "Careers Page",
      stage: "Rejected",
      rejectedFromStage: "Interview",
      stageEnteredAt: daysAgo(45),
      createdAt: daysAgo(55),
      createdBy: recruiter._id,
    },
    {
      openingId: supportOpening._id,
      candidateName: "Harshvardhan Roy",
      email: "harsh.roy@example.com",
      source: "LinkedIn",
      stage: "Applied",
      stageEnteredAt: daysAgo(48),
      createdAt: daysAgo(48),
      createdBy: recruiter._id,
    },
    {
      openingId: engOpening._id,
      candidateName: "Nandini Chatterjee",
      email: "nandini.c@example.com",
      source: "Referral",
      stage: "Hired",
      stageEnteredAt: daysAgo(28),
      hiredAt: daysAgo(28),
      createdAt: daysAgo(41),
      createdBy: recruiter._id,
    },
    {
      openingId: salesOpening._id,
      candidateName: "Tarun Saxena",
      email: "tarun.saxena@example.com",
      source: "Job Board",
      stage: "Screening",
      stageEnteredAt: daysAgo(29),
      createdAt: daysAgo(34),
      createdBy: recruiter._id,
    },
    {
      openingId: archivedOpening._id,
      candidateName: "Meenakshi Sen",
      email: "meenakshi.sen@example.com",
      source: "Careers Page",
      stage: "Applied",
      stageEnteredAt: daysAgo(25),
      createdAt: daysAgo(25),
      createdBy: recruiter._id,
    },
  ];

  const createdApps = [];
  for (const item of seedApps) {
    const appDoc = await Application.create(item);
    createdApps.push(appDoc);

    await TimelineEvent.create({
      applicationId: appDoc._id,
      type: "APPLICATION_CREATED",
      fromStage: null,
      toStage: "Applied",
      actorId: recruiter._id,
      comment: `Application created from ${appDoc.source}.`,
      createdAt: appDoc.createdAt,
    });

    if (appDoc.stage !== "Applied") {
      const targetStage =
        appDoc.stage === "Rejected" ? appDoc.rejectedFromStage || "Screening" : appDoc.stage;

      await TimelineEvent.create({
        applicationId: appDoc._id,
        type: "STAGE_CHANGED",
        fromStage: "Applied",
        toStage: targetStage,
        actorId: recruiter._id,
        comment: "Seeded progression.",
        createdAt: appDoc.stageEnteredAt,
      });

      if (appDoc.stage === "Rejected") {
        await TimelineEvent.create({
          applicationId: appDoc._id,
          type: "APPLICATION_REJECTED",
          fromStage: targetStage,
          toStage: "Rejected",
          actorId: recruiter._id,
          comment: "Seeded rejection.",
          createdAt: appDoc.stageEnteredAt,
        });
      }
    }
  }

  // Add sample interviewer feedback on first candidate's timeline
  if (createdApps[0]) {
    await TimelineEvent.create({
      applicationId: createdApps[0]._id,
      type: "INTERVIEWER_FEEDBACK",
      fromStage: null,
      toStage: null,
      actorId: interviewer1._id,
      comment: "Strong problem decomposition and clean API design during system discussion.",
      createdAt: daysAgo(9),
    });
  }

  console.log("Seed completed successfully:");
  console.log("  Recruiter login:   recruiter@pipeline.io / Recruiter@123");
  console.log("  Interviewer login: rohan.interviewer@pipeline.io / Interviewer@123");
  console.log(`  Users: ${3}, Openings: ${4}, Applications: ${createdApps.length}`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});