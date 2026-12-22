import mongoose from 'mongoose';

const roadmapProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    roadmap: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roadmaps',
      required: [true, 'Roadmap is required'],
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoadmapTasks',
      required: [true, 'Task is required'],
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

roadmapProgressSchema.index({ user: 1, task: 1 }, { unique: true });
roadmapProgressSchema.index({ user: 1, roadmap: 1 });
roadmapProgressSchema.index({ roadmap: 1, task: 1 });

export const RoadmapProgress =
  mongoose.models.RoadmapProgress || mongoose.model('RoadmapProgress', roadmapProgressSchema);
export default RoadmapProgress;
