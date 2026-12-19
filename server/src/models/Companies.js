import mongoose from 'mongoose';
import validator from 'validator';

function optionalUrl(value) {
  return !value || validator.isURL(value, { require_protocol: true });
}

const companiesSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      unique: true,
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
    logo: {
      type: String,
      trim: true,
      validate: { validator: optionalUrl, message: 'Logo must be a valid URL' },
    },
    website: {
      type: String,
      trim: true,
      validate: { validator: optionalUrl, message: 'Website must be a valid URL' },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

companiesSchema.index({ isActive: 1 });

export const Companies = mongoose.models.Companies || mongoose.model('Companies', companiesSchema);
export default Companies;
