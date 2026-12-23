import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import validator from 'validator';

const BCRYPT_ROUNDS = 12;

const sessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    previousTokenHash: { type: String },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    lastUsedAt: { type: Date, default: Date.now },
    userAgent: { type: String, maxlength: 256 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => validator.isEmail(value),
        message: 'Please provide a valid email address',
      },
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isEmailVerified: { type: Boolean, default: false },
    avatar: { type: String, trim: true, maxlength: [500, 'Avatar URL must be at most 500 characters'] },
    skills: { type: [String], default: [] },
    targetCompanies: { type: [String], default: [] },
    passwordResetTokenHash: { type: String, index: true, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    sessions: { type: [sessionSchema], select: false, default: [] },
    tokenVersion: { type: Number, default: 0 },
    passwordChangedAt: { type: Date },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.sessions;
        delete ret.__v;
        return ret;
      },
    },
  },
);

userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ 'sessions.tokenHash': 1 });
userSchema.index({ 'sessions.previousTokenHash': 1 });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('passwordHash') || !this.passwordHash) return next();
  // Only hash if not already a bcrypt hash (set via setPassword helper which hashes).
  if (/^\$2[aby]\$/.test(this.passwordHash)) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, BCRYPT_ROUNDS);
  return next();
});

userSchema.methods.setPassword = async function setPassword(plainPassword) {
  this.passwordHash = await bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
};

userSchema.methods.comparePassword = async function comparePassword(candidate) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    isActive: this.isActive !== false,
    isEmailVerified: this.isEmailVerified,
    avatar: this.avatar ?? null,
    skills: this.skills ?? [],
    targetCompanies: this.targetCompanies ?? [],
    lastLoginAt: this.lastLoginAt ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
