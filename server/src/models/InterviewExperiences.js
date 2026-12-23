import mongoose from 'mongoose';

const interviewExperiencesSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Companies',
      required: [true, 'Company is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title must be at most 200 characters'],
    },
    role: {
      type: String,
      trim: true,
      maxlength: [100, 'Role must be at most 100 characters'],
    },
    experience: {
      type: String,
      required: [true, 'Experience text is required'],
      trim: true,
      maxlength: [20000, 'Experience must be at most 20000 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      required: [true, 'Status is required'],
      default: 'pending',
    },
    moderationNote: {
      type: String,
      trim: true,
      maxlength: [1000, 'Moderation note must be at most 1000 characters'],
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    moderatedAt: {
      type: Date,
    },
    helpfulCount: {
      type: Number,
      default: 0,
      min: [0, 'helpfulCount cannot be negative'],
    },
  },
  { timestamps: true },
);

interviewExperiencesSchema.index({ company: 1, status: 1, createdAt: -1 });
interviewExperiencesSchema.index({ status: 1, createdAt: -1 });

export const InterviewExperiences = mongoose.models.InterviewExperiences || mongoose.model('InterviewExperiences', interviewExperiencesSchema);
export default InterviewExperiences;
