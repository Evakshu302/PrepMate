import mongoose from 'mongoose';

const submissionsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Questions',
      required: [true, 'Question is required'],
    },
    language: {
      type: String,
      required: [true, 'Language is required'],
      trim: true,
      lowercase: true,
      maxlength: [50, 'Language must be at most 50 characters'],
    },
    code: {
      type: String,
      required: [true, 'Code is required'],
    },
    status: {
      type: String,
      enum: [
        'pending',
        'accepted',
        'wrong-answer',
        'time-limit-exceeded',
        'runtime-error',
        'compile-error',
      ],
      required: [true, 'Status is required'],
      default: 'pending',
    },
    executionTime: {
      type: Number,
      min: [0, 'Execution time cannot be negative'],
    },
    memoryUsed: {
      type: Number,
      min: [0, 'Memory used cannot be negative'],
    },
    judge0Token: {
      type: String,
      trim: true,
    },
    testCasesPassed: {
      type: Number,
      default: 0,
      min: [0, 'testCasesPassed cannot be negative'],
    },
    totalTestCases: {
      type: Number,
      default: 0,
      min: [0, 'totalTestCases cannot be negative'],
    },
    stdout: {
      type: String,
      maxlength: [10000, 'stdout must be at most 10000 characters'],
    },
    stderr: {
      type: String,
      maxlength: [10000, 'stderr must be at most 10000 characters'],
    },
    compileOutput: {
      type: String,
      maxlength: [10000, 'compileOutput must be at most 10000 characters'],
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

submissionsSchema.index({ question: 1 });
submissionsSchema.index({ status: 1 });
submissionsSchema.index({ submittedAt: -1 });
submissionsSchema.index({ user: 1, question: 1 });
submissionsSchema.index({ user: 1, submittedAt: -1 });

export const Submissions = mongoose.models.Submissions || mongoose.model('Submissions', submissionsSchema);
export default Submissions;
