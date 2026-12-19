import mongoose from 'mongoose';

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
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      required: [true, 'Status is required'],
      default: 'scheduled',
    },
    scheduledAt: {
      type: Date,
    },
    duration: {
      type: Number,
      min: [5, 'Duration must be at least 5 minutes'],
      max: [240, 'Duration must be at most 240 minutes'],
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
