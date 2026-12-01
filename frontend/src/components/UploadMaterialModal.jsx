import React, { useState } from 'react';
import axios from 'axios';
import api from '../services/api';
import { Upload, X, FileText, Presentation, AlertCircle, Loader2, FileUp } from 'lucide-react';

export default function UploadMaterialModal({ isOpen, onClose, courseId, onMaterialUploaded }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [fileType, setFileType] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      const ext = selected.name.split('.').pop().toLowerCase();
      if (!['pdf', 'ppt', 'pptx'].includes(ext)) {
        setError('Please select a valid PDF (.pdf) or PowerPoint presentation (.ppt, .pptx).');
        return;
      }
      setFile(selected);
      setFileType(ext);
      setError('');
      if (!title) {
        // Prepopulate clean title
        const cleanName = selected.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setTitle(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !title.trim()) {
      setError('Material title and document file are required.');
      return;
    }

    try {
      setUploading(true);
      setError('');
      setProgress(5);
      setStage('Requesting secure upload authorization...');

      // Step 1: Request signed upload params
      const signRes = await api.get('/materials/signed-upload');
      const { timestamp, folder, signature, apiKey, cloudName } = signRes.data.data;

      if (!cloudName || cloudName === 'your_cloud_name') {
        throw new Error('Cloudinary is not configured on the backend.');
      }

      // Step 2: Upload document to Cloudinary
      setStage(`Uploading ${fileType.toUpperCase()} file to Cloudinary...`);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', apiKey);
      formData.append('timestamp', timestamp);
      formData.append('signature', signature);
      formData.append('folder', folder);

      const cloudinaryUploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`;
      const cloudRes = await axios.post(cloudinaryUploadUrl, formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 85) / progressEvent.total);
            setProgress(Math.max(10, pct));
          }
        }
      });

      const { secure_url, public_id } = cloudRes.data;

      // Step 3: Register material metadata in Node backend and trigger AI extraction
      setStage('Extracting document content & indexing vector chunks...');
      setProgress(95);

      await api.post('/materials', {
        courseId,
        title: title.trim(),
        description: description.trim(),
        fileType,
        cloudinaryUrl: secure_url,
        cloudinaryPublicId: public_id,
        fileSize: file.size
      });

      setProgress(100);
      setStage('Upload complete! Ingestion pipeline active.');

      setTimeout(() => {
        setUploading(false);
        onMaterialUploaded();
        onClose();
      }, 700);
    } catch (err) {
      console.error('Material Upload Error:', err);
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        err.message ||
        'Failed to upload course material.';
      setError(msg);
      setUploading(false);
      setProgress(0);
    }
  };

  const isPpt = fileType.includes('ppt');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative text-slate-900">
        <button
          onClick={onClose}
          disabled={uploading}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
            <FileUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Upload Study Material</h2>
            <p className="text-xs text-slate-500">Add course PDFs or PowerPoint presentation decks</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Material Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={uploading}
              placeholder="e.g., Week 3: Dynamic Programming Slides"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all shadow-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              disabled={uploading}
              placeholder="Summary of topics, chapters, or lecture slides covered..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all resize-none shadow-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Document File <span className="text-red-500">*</span>
            </label>
            <div className="border-2 border-dashed border-slate-200 hover:border-emerald-400 rounded-xl p-4 text-center cursor-pointer transition-colors bg-slate-50/50">
              <input
                type="file"
                accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                disabled={uploading}
                onChange={handleFileChange}
                className="hidden"
                id="course-material-input"
              />
              <label htmlFor="course-material-input" className="cursor-pointer block">
                {file ? (
                  isPpt ? (
                    <Presentation className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                  ) : (
                    <FileText className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                  )
                ) : (
                  <FileUp className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                )}

                {file ? (
                  <div className="text-xs">
                    <span className="font-semibold text-slate-800">{file.name}</span>
                    <span className="text-slate-400 block text-[11px] mt-0.5">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB • {fileType.toUpperCase()} Document
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-xs font-medium text-emerald-600 hover:underline">
                      Click to choose PDF or PowerPoint file
                    </span>
                    <span className="block text-[10px] text-slate-400 mt-1">
                      Supports .pdf, .pptx, .ppt
                    </span>
                  </div>
                )}
              </label>
            </div>
          </div>

          {/* Upload Progress Bar */}
          {uploading && (
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  {stage}
                </span>
                <span className="font-bold text-emerald-600">{progress}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file || !title.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-40 disabled:pointer-events-none"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload & Index</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

