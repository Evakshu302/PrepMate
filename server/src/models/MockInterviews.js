import mongoose from 'mongoose';

const interviewQuestionSchema = new mongoose.Schema(
  {
    prompt: {
      type: String,
      required: [true, 'Question prompt is required'],
      trim: true,
      maxlength: [2000, 'Prompt must be at most 2000 characters'],
    },
    category: {
      type: String,
      trim: true,
      maxlength: [100, 'Category must be at most 100 characters'],
    },
    referenceType: {
      type: String,
      enum: ['question', 'mcq', 'custom'],
      default: 'custom',
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    referenceSlug: {
      type: String,
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
    },
    userAnswer: {
      type: String,
      trim: true,
      maxlength: [10000, 'Answer must be at most 10000 characters'],
    },
    submittedAt: {
      type: Date,
    },
    selfScore: {
      type: Number,
      min: [1, 'Self score must be between 1 and 5'],
      max: [5, 'Self score must be between 1 and 5'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes must be at most 2000 characters'],
    },
  },
  { _id: true },
);

const mockInterviewsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    interviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    title: {
      type: String,
      trim: true,
      maxlength: [200, 'Title must be at most 200 characters'],
      default: 'Mock Interview Session',
    },
    role: {
      type: String,
      trim: true,
      maxlength: [120, 'Role must be at most 120 characters'],
    },
    interviewType: {
      type: String,
      enum: ['dsa', 'core-cs', 'mixed', 'behavioral'],
      default: 'mixed',
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'mixed'],
      default: 'mixed',
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      required: [true, 'Status is required'],
      default: 'scheduled',
    },
    scheduledAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    duration: {
      type: Number,
      min: [5, 'Duration must be at least 5 minutes'],
      max: [240, 'Duration must be at most 240 minutes'],
    },
    questions: {
      type: [interviewQuestionSchema],
      default: [],
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: [5000, 'Feedback must be at most 5000 characters'],
    },
    rating: {
      type: Number,
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
  },
  { timestamps: true },
);

mockInterviewsSchema.index({ user: 1, scheduledAt: -1 });
mockInterviewsSchema.index({ user: 1, status: 1 });
mockInterviewsSchema.index({ status: 1, scheduledAt: 1 });
mockInterviewsSchema.index({ createdAt: -1 });

export const MockInterviews = mongoose.models.MockInterviews || mongoose.model('MockInterviews', mockInterviewsSchema);
export default MockInterviews;
