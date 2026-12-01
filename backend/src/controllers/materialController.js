import axios from 'axios';
import Material from '../models/Material.js';
import Course from '../models/Course.js';
import cloudinary, { generateSignedUploadParams } from '../config/cloudinary.js';

/**
 * @desc    Generate Cloudinary signed upload credentials for documents (PDF/PPT)
 * @route   GET /api/v1/materials/signed-upload
 * @access  Private (Professor only)
 */
export const getSignedMaterialUploadUrl = async (req, res) => {
  try {
    const signedParams = generateSignedUploadParams('edumind/materials');
    res.json({
      success: true,
      data: signedParams
    });
  } catch (error) {
    console.error('[Signed Material Upload Error]:', error);
    res.status(500).json({ success: false, message: 'Failed to generate upload signature' });
  }
};

/**
 * @desc    Save uploaded material metadata & trigger FastAPI document ingestion
 * @route   POST /api/v1/materials
 * @access  Private (Professor only)
 */
export const createMaterial = async (req, res) => {
  try {
    const { courseId, title, description, fileType, cloudinaryUrl, cloudinaryPublicId, fileSize } = req.body;

    if (!courseId || !title || !fileType || !cloudinaryUrl || !cloudinaryPublicId) {
      return res.status(400).json({
        success: false,
        message: 'courseId, title, fileType, cloudinaryUrl, and cloudinaryPublicId are required'
      });
    }

    // Verify course exists
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    // Normalize fileType
    const normalizedFileType = fileType.toLowerCase().replace('.', '');
    if (!['pdf', 'ppt', 'pptx'].includes(normalizedFileType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file type. Only PDF and PPT/PPTX files are supported.'
      });
    }

    // Generate signed download URL for private/restricted PDF & raw file delivery
    let downloadUrl = cloudinaryUrl;
    try {
      downloadUrl = cloudinary.utils.private_download_url(
        cloudinaryPublicId,
        normalizedFileType,
        {
          resource_type: 'raw',
          type: 'upload'
        }
      );
    } catch (cErr) {
      console.warn('[Cloudinary signed download url warning]:', cErr.message || cErr);
    }

    // Create Material record in MongoDB
    const material = await Material.create({
      courseId,
      title: title.trim(),
      description: description || '',
      fileType: normalizedFileType,
      cloudinaryUrl: downloadUrl || cloudinaryUrl,
      cloudinaryPublicId,
      fileSize: fileSize || 0,
      status: 'uploaded'
    });

    // Notify FastAPI AI Service in background
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    axios
      .post(`${aiServiceUrl}/api/v1/ingest/material`, {
        material_id: material._id.toString(),
        course_id: courseId.toString(),
        title: material.title,
        cloudinary_url: downloadUrl || cloudinaryUrl,
        file_type: normalizedFileType
      })
      .catch((err) => {
        console.warn(
          `[AI Service Material Trigger Warning]: Unable to contact AI service at ${aiServiceUrl} - ${err.message}`
        );
      });

    res.status(201).json({
      success: true,
      message: 'Course material uploaded and queued for processing',
      data: material
    });
  } catch (error) {
    console.error('[Create Material Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get all materials for a course
 * @route   GET /api/v1/materials/course/:courseId
 * @access  Private (Course Access: Professor or enrolled student)
 */
export const getMaterialsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const materials = await Material.find({ courseId }).sort({ createdAt: -1 });

    const enriched = materials.map((m) => {
      const doc = m.toObject();
      try {
        doc.downloadUrl = cloudinary.utils.private_download_url(
          m.cloudinaryPublicId,
          m.fileType,
          { resource_type: 'raw', type: 'upload' }
        );
      } catch (e) {
        doc.downloadUrl = m.cloudinaryUrl;
      }
      return doc;
    });

    res.json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (error) {
    console.error('[Get Materials Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get single material by ID
 * @route   GET /api/v1/materials/:materialId
 * @access  Private
 */
export const getMaterialById = async (req, res) => {
  try {
    const material = await Material.findById(req.params.materialId);
    if (!material) {
      return res.status(404).json({ success: false, message: 'Course material not found' });
    }

    const doc = material.toObject();
    try {
      doc.downloadUrl = cloudinary.utils.private_download_url(
        material.cloudinaryPublicId,
        material.fileType,
        { resource_type: 'raw', type: 'upload' }
      );
    } catch (e) {
      doc.downloadUrl = material.cloudinaryUrl;
    }

    res.json({
      success: true,
      data: doc
    });
  } catch (error) {
    console.error('[Get Material By ID Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Generate a fresh signed URL and redirect to view/download material
 * @route   GET /api/v1/materials/:materialId/view
 * @access  Public / Protected
 */
export const viewMaterial = async (req, res) => {
  try {
    const material = await Material.findById(req.params.materialId);
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }

    let downloadUrl = material.cloudinaryUrl;
    try {
      downloadUrl = cloudinary.utils.private_download_url(
        material.cloudinaryPublicId,
        material.fileType,
        { resource_type: 'raw', type: 'upload' }
      );
    } catch (e) {
      console.warn('[View Material Signed URL Error]:', e.message);
    }

    return res.redirect(downloadUrl);
  } catch (error) {
    console.error('[View Material Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Webhook/Callback endpoint for FastAPI AI Service to report material status
 * @route   PATCH /api/v1/materials/:materialId/status
 * @access  Internal
 */
export const updateMaterialStatus = async (req, res) => {
  try {
    const { materialId } = req.params;
    const { status, processingError, pageCount } = req.body;

    const isValidId = /^[0-9a-fA-F]{24}$/.test(materialId);
    if (!isValidId) {
      return res.status(400).json({ success: false, message: 'Invalid material ID format' });
    }

    const material = await Material.findById(materialId);
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }

    if (status) material.status = status;
    if (processingError !== undefined) material.processingError = processingError;
    if (pageCount !== undefined && pageCount > 0) material.pageCount = pageCount;
    await material.save();

    res.json({
      success: true,
      message: 'Material status updated successfully',
      data: material
    });
  } catch (error) {
    console.error('[Update Material Status Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete a material (Professor only)
 * @route   DELETE /api/v1/materials/:materialId
 * @access  Private (Professor only)
 */
export const deleteMaterial = async (req, res) => {
  try {
    const material = await Material.findById(req.params.materialId);
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }

    // Try deleting from Cloudinary
    try {
      if (material.cloudinaryPublicId) {
        await cloudinary.uploader.destroy(material.cloudinaryPublicId, { resource_type: 'raw' });
      }
    } catch (cErr) {
      console.warn('[Cloudinary Delete Warning]:', cErr.message);
    }

    await Material.findByIdAndDelete(req.params.materialId);

    res.json({
      success: true,
      message: 'Material deleted successfully'
    });
  } catch (error) {
    console.error('[Delete Material Error]:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
