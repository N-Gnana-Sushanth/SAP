import React, { useState, useRef } from 'react';
import { Camera, Upload, AlertCircle, Check, Loader2, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiUrl, resolveMediaUrl } from '../../config/api';

export default function AvatarUpload({ currentAvatar, name, size = 'lg', onUploaded }) {
  const { token, refreshUser } = useAuth();
  const fileInputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const sizeClasses = {
    sm: 'w-12 h-12 text-sm',
    md: 'w-16 h-16 text-base',
    lg: 'w-24 h-24 text-2xl',
    xl: 'w-28 h-28 text-3xl'
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setError('');
    setSuccess('');

    // Client-side validation
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setError('Image file size must be less than 3 MB.');
      return;
    }

    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    formData.append('avatar', selectedFile);

    try {
      const res = await fetch(apiUrl('/api/auth/upload-avatar'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload photo.');
      }

      setSuccess('Profile photo updated successfully!');
      setSelectedFile(null);
      if (refreshUser) refreshUser();
      if (onUploaded) onUploaded(data.avatarUrl);
    } catch (err) {
      setError(err.message || 'Upload error');
    } finally {
      setUploading(false);
    }
  };

  const cancelSelection = () => {
    setSelectedFile(null);
    setPreview(null);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const getInitials = (n) => {
    if (!n) return 'U';
    const parts = n.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return n.slice(0, 2).toUpperCase();
  };

  const displayImage = preview || resolveMediaUrl(currentAvatar);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative group">
        <div className={`${sizeClasses[size]} rounded-full overflow-hidden border-2 border-platinum-300 shadow-md bg-mocha-500 text-white flex items-center justify-center font-bold`}>
          {displayImage ? (
            <img
              src={displayImage}
              alt={name || 'Avatar'}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          ) : (
            <span>{getInitials(name)}</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="absolute bottom-0 right-0 p-1.5 bg-mocha-500 text-white rounded-full shadow hover:bg-mocha-600 transition"
          title="Change profile photo"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      <div className="flex-1 text-center sm:text-left space-y-1.5">
        <div className="text-xs text-secondary-grey">
          Allowed formats: JPEG, PNG, or WebP. Maximum file size: 3 MB.
        </div>

        {selectedFile && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading}
              className="px-3 py-1 bg-mocha-500 text-white rounded-lg text-xs font-semibold hover:bg-mocha-600 disabled:opacity-50 flex items-center space-x-1.5 transition"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3 h-3" />
                  <span>Save Photo</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={cancelSelection}
              disabled={uploading}
              className="px-2.5 py-1 text-secondary-grey hover:text-charcoal text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        )}

        {error && (
          <div className="text-red-700 text-xs flex items-center space-x-1 pt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="text-emerald-700 text-xs flex items-center space-x-1 pt-1">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}
      </div>
    </div>
  );
}
