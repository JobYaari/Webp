import React, { useState, useCallback, useRef } from 'react';
import { 
  Upload, 
  FileImage, 
  Download, 
  X, 
  CheckCircle2, 
  Loader2, 
  FileArchive,
  Trash2,
  Settings2,
  AlertCircle
} from 'lucide-react';
import JSZip from 'jszip';
import { cn } from './lib/utils';

interface FileItem {
  id: string;
  file: File;
  preview: string;
  status: 'pending' | 'converting' | 'completed' | 'error';
  convertedUrl?: string;
  convertedBlob?: Blob;
  error?: string;
}

export default function App() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [quality, setQuality] = useState(0.8);
  const [isConverting, setIsConverting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelection = (selectedFiles: FileList | null) => {
    if (!selectedFiles) return;

    const newFiles: FileItem[] = Array.from(selectedFiles)
      .filter(file => file.type.startsWith('image/'))
      .map(file => ({
        id: Math.random().toString(36).substring(7),
        file,
        preview: URL.createObjectURL(file),
        status: 'pending'
      }));

    setFiles(prev => {
      const combined = [...prev, ...newFiles];
      return combined.slice(0, 500); // Limit to 500
    });
  };

  const removeFile = (id: string) => {
    setFiles(prev => {
      const fileToRemove = prev.find(f => f.id === id);
      if (fileToRemove?.preview) URL.revokeObjectURL(fileToRemove.preview);
      if (fileToRemove?.convertedUrl) URL.revokeObjectURL(fileToRemove.convertedUrl);
      return prev.filter(f => f.id !== id);
    });
  };

  const clearAll = () => {
    files.forEach(f => {
      URL.revokeObjectURL(f.preview);
      if (f.convertedUrl) URL.revokeObjectURL(f.convertedUrl);
    });
    setFiles([]);
  };

  const convertToWebP = async (fileItem: FileItem): Promise<FileItem> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          resolve({ ...fileItem, status: 'error', error: 'Could not get canvas context' });
          return;
        }

        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const url = URL.createObjectURL(blob);
              resolve({
                ...fileItem,
                status: 'completed',
                convertedUrl: url,
                convertedBlob: blob
              });
            } else {
              resolve({ ...fileItem, status: 'error', error: 'Conversion failed' });
            }
          },
          'image/webp',
          quality
        );
      };
      img.onerror = () => {
        resolve({ ...fileItem, status: 'error', error: 'Failed to load image' });
      };
      img.src = fileItem.preview;
    });
  };

  const processAll = async () => {
    setIsConverting(true);
    const updatedFiles = [...files];

    for (let i = 0; i < updatedFiles.length; i++) {
      if (updatedFiles[i].status === 'completed') continue;
      
      setFiles(prev => prev.map((f, idx) => idx === i ? { ...f, status: 'converting' } : f));
      const result = await convertToWebP(updatedFiles[i]);
      setFiles(prev => prev.map((f, idx) => idx === i ? result : f));
    }
    setIsConverting(false);
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    const completedFiles = files.filter(f => f.status === 'completed' && f.convertedBlob);
    
    if (completedFiles.length === 0) return;

    completedFiles.forEach(f => {
      const fileName = f.file.name.replace(/\.[^/.]+$/, "") + ".webp";
      zip.file(fileName, f.convertedBlob!);
    });

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download = `converted_images_${new Date().getTime()}.zip`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadSingle = (fileItem: FileItem) => {
    if (!fileItem.convertedUrl) return;
    const link = document.createElement('a');
    link.href = fileItem.convertedUrl;
    link.download = fileItem.file.name.replace(/\.[^/.]+$/, "") + ".webp";
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827] font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="mb-8 text-center md:text-left flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
              WebP <span className="text-blue-600">Converter</span>
            </h1>
            <p className="mt-2 text-lg text-gray-600">
              Fast, secure, and private batch image conversion.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-gray-500 bg-white px-4 py-2 rounded-full shadow-sm border border-gray-100">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            <span>Client-side only</span>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Upload & Settings */}
          <div className="lg:col-span-1 space-y-6">
            {/* Upload Area */}
            <div 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelection(e.dataTransfer.files);
              }}
              className="group relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed border-gray-300 rounded-2xl bg-white hover:border-blue-500 hover:bg-blue-50/50 transition-all cursor-pointer overflow-hidden shadow-sm"
            >
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <div className="p-4 bg-blue-50 rounded-full group-hover:scale-110 transition-transform">
                  <Upload className="w-8 h-8 text-blue-600" />
                </div>
                <p className="mt-4 text-sm font-semibold text-gray-700">Click or drag images here</p>
                <p className="text-xs text-gray-500 mt-1">JPG, PNG, JPEG (Max 500 files)</p>
              </div>
              <input 
                type="file" 
                multiple 
                accept="image/*" 
                className="hidden" 
                ref={fileInputRef}
                onChange={(e) => handleFileSelection(e.target.files)}
              />
            </div>

            {/* Settings */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <Settings2 className="w-5 h-5 text-gray-400" />
                <h2 className="font-bold text-gray-900">Conversion Settings</h2>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-medium">
                  <label className="text-gray-700">WebP Quality</label>
                  <span className="text-blue-600">{Math.round(quality * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0.1" 
                  max="1" 
                  step="0.05" 
                  value={quality}
                  onChange={(e) => setQuality(parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
                <p className="text-[10px] text-gray-400 italic">Higher quality results in larger file sizes.</p>
              </div>
            </div>

            {/* Batch Actions */}
            {files.length > 0 && (
              <div className="flex flex-col gap-3">
                <button
                  onClick={processAll}
                  disabled={isConverting || files.every(f => f.status === 'completed')}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-3 px-6 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-blue-200"
                >
                  {isConverting ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileImage className="w-5 h-5" />}
                  {isConverting ? 'Converting...' : 'Convert All to WebP'}
                </button>
                
                <button
                  onClick={downloadZip}
                  disabled={!files.some(f => f.status === 'completed')}
                  className="w-full flex items-center justify-center gap-2 bg-white text-gray-900 border border-gray-200 py-3 px-6 rounded-xl font-bold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <FileArchive className="w-5 h-5 text-orange-500" />
                  Download as ZIP
                </button>

                <button
                  onClick={clearAll}
                  className="w-full flex items-center justify-center gap-2 text-red-500 hover:text-red-600 text-sm font-semibold py-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Clear All
                </button>
              </div>
            )}
          </div>

          {/* Right Column: File List */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col h-full min-h-[400px]">
              <div className="p-4 border-bottom border-gray-100 bg-gray-50/50 flex justify-between items-center">
                <h2 className="font-bold text-gray-900 flex items-center gap-2">
                  Queue <span className="bg-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full">{files.length}</span>
                </h2>
                {files.length > 0 && (
                  <span className="text-xs text-gray-500">
                    {files.filter(f => f.status === 'completed').length} of {files.length} converted
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto max-h-[600px] p-4 space-y-3">
                {files.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400 py-20">
                    <FileImage className="w-12 h-12 mb-4 opacity-20" />
                    <p>No images selected</p>
                  </div>
                ) : (
                  files.map((fileItem) => (
                    <div 
                      key={fileItem.id}
                      className={cn(
                        "flex items-center gap-4 p-3 rounded-xl border transition-all",
                        fileItem.status === 'completed' ? "border-green-100 bg-green-50/30" : "border-gray-100 bg-white"
                      )}
                    >
                      <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                        <img src={fileItem.preview} alt="preview" className="w-full h-full object-cover" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{fileItem.file.name}</p>
                        <p className="text-xs text-gray-500">{(fileItem.file.size / 1024).toFixed(1)} KB</p>
                      </div>

                      <div className="flex items-center gap-3">
                        {fileItem.status === 'pending' && <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Pending</span>}
                        {fileItem.status === 'converting' && <Loader2 className="w-4 h-4 animate-spin text-blue-500" />}
                        {fileItem.status === 'completed' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                        {fileItem.status === 'error' && (
                          <div className="group relative">
                            <AlertCircle className="w-5 h-5 text-red-500" />
                            <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block bg-red-900 text-white text-[10px] p-2 rounded whitespace-nowrap z-10">
                              {fileItem.error}
                            </div>
                          </div>
                        )}

                        {fileItem.status === 'completed' && (
                          <button 
                            onClick={() => downloadSingle(fileItem)}
                            className="p-2 hover:bg-green-100 rounded-full text-green-600 transition-colors"
                            title="Download WebP"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}

                        <button 
                          onClick={() => removeFile(fileItem.id)}
                          className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-12 pt-8 border-t border-gray-200 text-center text-sm text-gray-500">
          <p>© {new Date().getFullYear()} WebP Converter Pro. All processing happens in your browser.</p>
          <div className="mt-4 flex justify-center gap-6">
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" /> Secure</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" /> No Server Uploads</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" /> Free Forever</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
