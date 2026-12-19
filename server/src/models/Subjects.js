import mongoose from 'mongoose';

const subjectsSchema = new mongoose.Schema(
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
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

subjectsSchema.index({ order: 1 });

export const Subjects = mongoose.models.Subjects || mongoose.model('Subjects', subjectsSchema);
export default Subjects;
