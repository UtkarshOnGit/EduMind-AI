import express from 'express';
import {
  getSignedMaterialUploadUrl,
  createMaterial,
  getMaterialsByCourse,
  getMaterialById,
  viewMaterial,
  updateMaterialStatus,
  deleteMaterial
} from '../controllers/materialController.js';
import { protect } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = express.Router();

// Signed upload credentials (Professors only)
router.get('/signed-upload', protect, requireRole('professor'), getSignedMaterialUploadUrl);

// Upload material metadata (Professors only)
router.post('/', protect, requireRole('professor'), createMaterial);

// Get all materials for a course (Students & Professors)
router.get('/course/:courseId', protect, getMaterialsByCourse);

// Get single material
router.get('/:materialId', protect, getMaterialById);

// Direct signed redirect to view/download material (Open in new tab)
router.get('/:materialId/view', viewMaterial);

// Webhook callback from AI Service (Protected / Internal)
router.patch('/:materialId/status', updateMaterialStatus);

// Delete material (Professors only)
router.delete('/:materialId', protect, requireRole('professor'), deleteMaterial);

export default router;
