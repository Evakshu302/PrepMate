import mongoose from 'mongoose';

const roadmapsSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title must be at most 200 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [200, 'Slug must be at most 200 characters'],
      match: [/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description must be at most 2000 characters'],
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

roadmapsSchema.index({ isPublic: 1, order: 1 });

export const Roadmaps = mongoose.models.Roadmaps || mongoose.model('Roadmaps', roadmapsSchema);
export default Roadmaps;
