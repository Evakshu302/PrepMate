import mongoose from 'mongoose';

const topicsSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name must be at most 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [100, 'Slug must be at most 100 characters'],
      match: [/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
    },
    parentTopic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topics',
      default: null,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

topicsSchema.index({ parentTopic: 1, order: 1 });

export const Topics = mongoose.models.Topics || mongoose.model('Topics', topicsSchema);
export default Topics;
