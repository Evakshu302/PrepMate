import mongoose from 'mongoose';

export const ROADMAP_TASK_MODEL_MAP = {
  topic: 'Topics',
  question: 'Questions',
  subject: 'Subjects',
  mcq: 'MCQs',
};

const roadmapTasksSchema = new mongoose.Schema(
  {
    roadmap: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roadmaps',
      required: [true, 'Roadmap is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title must be at most 200 characters'],
    },
    type: {
      type: String,
      enum: Object.keys(ROADMAP_TASK_MODEL_MAP),
      required: [true, 'Type is required'],
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Item ID is required'],
    },
    order: {
      type: Number,
      required: [true, 'Order is required'],
      min: [0, 'Order cannot be negative'],
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

roadmapTasksSchema.virtual('item', {
  ref: (doc) => ROADMAP_TASK_MODEL_MAP[doc.type],
  localField: 'itemId',
  foreignField: '_id',
  justOne: true,
});

roadmapTasksSchema.index({ order: 1 });
roadmapTasksSchema.index({ roadmap: 1, order: 1 }, { unique: true });

export const RoadmapTasks = mongoose.models.RoadmapTasks || mongoose.model('RoadmapTasks', roadmapTasksSchema);
export default RoadmapTasks;
