import mongoose from 'mongoose';

const userProgressSchema = new mongoose.Schema(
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
    status: {
      type: String,
      enum: ['not-started', 'attempted', 'solved', 'bookmarked'],
      required: [true, 'Status is required'],
      default: 'not-started',
    },
    solvedAt: {
      type: Date,
    },
    attempts: {
      type: Number,
      default: 0,
      min: [0, 'Attempts cannot be negative'],
    },
    bestSubmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submissions',
    },
  },
  { timestamps: true },
);

userProgressSchema.index({ question: 1 });
userProgressSchema.index({ user: 1, status: 1 });
userProgressSchema.index({ user: 1, question: 1 }, { unique: true });

export const UserProgress = mongoose.models.UserProgress || mongoose.model('UserProgress', userProgressSchema);
export default UserProgress;
