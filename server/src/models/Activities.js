import mongoose from 'mongoose';

const activitiesSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    type: {
      type: String,
      enum: ['solved', 'bookmarked', 'roadmap-completed', 'mock-completed', 'badge-earned'],
      required: [true, 'Activity type is required'],
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true },
);

activitiesSchema.index({ user: 1, createdAt: -1 });
activitiesSchema.index({ type: 1 });

export const Activities = mongoose.models.Activities || mongoose.model('Activities', activitiesSchema);
export default Activities;
