import mongoose from 'mongoose';

const materialSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Material title is required'],
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    fileType: {
      type: String,
      enum: ['pdf', 'ppt', 'pptx'],
      required: true
    },
    cloudinaryUrl: {
      type: String,
      required: true
    },
    cloudinaryPublicId: {
      type: String,
      required: true
    },
    fileSize: {
      type: Number,
      default: 0
    },
    pageCount: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['uploaded', 'processing', 'processed', 'failed'],
      default: 'uploaded',
      index: true
    },
    processingError: {
      type: String,
      default: null
    }
  },
  { timestamps: true }
);

const Material = mongoose.model('Material', materialSchema);
export default Material;

