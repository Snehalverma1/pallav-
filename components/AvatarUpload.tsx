
import React, { useRef, useState } from 'react';
import { AvatarData } from '../types';

interface AvatarUploadProps {
  onAvatarSelect: (data: AvatarData) => void;
  selectedAvatar: AvatarData | null;
}

const AvatarUpload: React.FC<AvatarUploadProps> = ({ onAvatarSelect, selectedAvatar }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    processFile(file);
  };

  const processFile = (file: File | undefined) => {
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert("Please upload an image file.");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // Remove data URL prefix to get raw base64
        const base64 = result.split(',')[1];
        onAvatarSelect({
          base64: base64,
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="w-full">
      <label className="block text-sm font-medium text-gray-300 mb-2">
        <i className="fa-solid fa-user-astronaut mr-2"></i>Target Avatar
      </label>
      
      <div 
        className={`relative group cursor-pointer transition-all duration-300 h-64 w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden
          ${dragActive ? 'border-primary-500 bg-primary-500/10' : 'border-gray-700 hover:border-gray-500 bg-gray-900/50'}
        `}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        {selectedAvatar ? (
          <div className="relative w-full h-full">
            <img 
              src={`data:${selectedAvatar.mimeType};base64,${selectedAvatar.base64}`} 
              alt="Avatar Preview" 
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-white font-medium bg-black/50 px-4 py-2 rounded-full backdrop-blur-sm">
                Change Image
              </span>
            </div>
          </div>
        ) : (
          <div className="text-center p-6">
             <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mx-auto mb-4 text-gray-400 group-hover:text-primary-400 group-hover:scale-110 transition-all">
                <i className="fa-solid fa-cloud-arrow-up text-2xl"></i>
             </div>
             <p className="text-gray-300 font-medium">Click to upload or drag & drop</p>
             <p className="text-gray-500 text-sm mt-2">
                <b>Pro Tip for Dubbing:</b> Use a front-facing image looking directly at the camera.
             </p>
          </div>
        )}
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*" 
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
};

export default AvatarUpload;
