import { model, Schema, type InferSchemaType } from 'mongoose';
import { MEDIA_STATUSES, MEDIA_TYPES } from '@riad/shared';

const variantSchema = new Schema(
  {
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    format: { type: String, enum: ['webp', 'avif', 'jpg'], required: true },
    key: { type: String, required: true },
    bytes: { type: Number, required: true },
  },
  { _id: false },
);

/** A new file waiting to take the place of the current one. The live image stays untouched until it is processed. */
const replacementSchema = new Schema(
  {
    version: { type: Number, required: true },
    originalKey: { type: String, required: true },
    originalName: { type: String, maxlength: 200 },
    mime: { type: String, required: true },
    bytes: { type: Number, required: true },
    width: { type: Number },
    height: { type: Number },
  },
  { _id: false },
);

const mediaSchema = new Schema(
  {
    type: { type: String, enum: MEDIA_TYPES, required: true, index: true },
    status: { type: String, enum: MEDIA_STATUSES, default: 'processing', index: true },
    error: { type: String },

    originalName: { type: String, maxlength: 200 },
    /** True for edited images; the website labels them. */
    isEnhanced: { type: Boolean, default: false },
    /** Detected from the file bytes, never from the extension the client sent. */
    mime: { type: String, required: true },
    bytes: { type: Number, required: true },
    /** Key of the untouched upload in the private bucket. */
    originalKey: { type: String, required: true },

    width: { type: Number },
    height: { type: Number },
    durationSec: { type: Number },

    /** Responsive renditions of an image. */
    variants: { type: [variantSchema], default: [] },
    /** Single public file for video, 3D models and documents. */
    fileKey: { type: String },
    /** Poster frame for video or 3D. */
    posterKey: { type: String },
    blurDataUrl: { type: String },

    /** Bumped every time the file is replaced. Version 0 keeps the original storage keys; later versions use a new key folder so cached copies are never served. */
    version: { type: Number, default: 0 },
    replacement: { type: replacementSchema, default: undefined },

    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

mediaSchema.index({ createdAt: -1 });

export type MediaDoc = InferSchemaType<typeof mediaSchema> & { _id: import('mongoose').Types.ObjectId };
export const Media = model('Media', mediaSchema);
