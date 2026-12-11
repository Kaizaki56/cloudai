import React, { useState } from 'react';
import {
  FolderOpen,
  LayoutGrid,
  List,
  ArrowUpDown,
  ChevronRight,
  Upload,
  FolderPlus,
  Star,
  Trash2,
  Download,
  X
} from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { useNotifications } from '@/context/NotificationContext';
import { FileCard } from '@/components/files/FileCard';
import { FolderCard } from '@/components/files/FolderCard';
import { ShareModal } from '@/components/modals/ShareModal';
import { MoveFileModal } from '@/components/modals/MoveFileModal';
import { triggerBrowserDownload } from '@/lib/downloadFile';
import { FileItem, FileCategory } from '@cloudmind/shared';

interface FilesPageProps {
  onOpenUpload: () => void;
  onOpenCreateFolder: () => void;
}

export const FilesPage: React.FC<FilesPageProps> = ({ onOpenUpload, onOpenCreateFolder }) => {
  const {
    files,
    folders,
    currentFolderId,
    setCurrentFolderId,
    searchQuery,
    selectedCategory,
    setSelectedCategory,
    trashFile,
    toggleStar,
    getFileDownloadUrl,
    uploadFiles
  } = useFiles();
  const { showSuccess, showError } = useNotifications();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [sharingFile, setSharingFile] = useState<FileItem | null>(null);
  const [movingFile, setMovingFile] = useState<FileItem | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());

  // Active files in current folder
  let displayFiles = files.filter(f => !f.isDeleted && f.folderId === currentFolderId);
  let displayFolders = folders.filter(f => !f.isDeleted && f.parentFolderId === currentFolderId);

  // Apply search query
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    displayFiles = files.filter(f => !f.isDeleted).filter(f =>
      f.name.toLowerCase().includes(q) ||
      (f.aiTags && f.aiTags.some(t => t.toLowerCase().includes(q))) ||
      (f.aiSummary && f.aiSummary.toLowerCase().includes(q))
    );
    displayFolders = folders.filter(folder =>
      !folder.isDeleted && folder.name.toLowerCase().includes(q)
    );
  }

  // Apply category filter
  if (selectedCategory !== 'all') {
    displayFiles = displayFiles.filter(f => f.category === selectedCategory);
  }

  // Apply sorting
  displayFiles.sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
    else if (sortBy === 'date') cmp = a.updatedAt - b.updatedAt;
    else if (sortBy === 'size') cmp = a.size - b.size;
    return sortOrder === 'desc' ? -cmp : cmp;
  });

  const toggleSelectFile = (file: FileItem) => {
    setSelectedFileIds(prev => {
      const next = new Set(prev);
      if (next.has(file.id)) {
        next.delete(file.id);
      } else {
        next.add(file.id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedFileIds.size === displayFiles.length) {
      setSelectedFileIds(new Set());
    } else {
      setSelectedFileIds(new Set(displayFiles.map(f => f.id)));
    }
  };

  const handleBatchTrash = async () => {
    const ids = Array.from(selectedFileIds);
    if (!ids.length) return;
    try {
      for (const id of ids) {
        await trashFile(id);
      }
      showSuccess(`Moved ${ids.length} file${ids.length > 1 ? 's' : ''} to Trash.`);
      setSelectedFileIds(new Set());
    } catch (err: any) {
      showError(`Batch delete error: ${err?.message || err}`);
    }
  };

  const handleBatchStar = async () => {
    const targetFiles = displayFiles.filter(f => selectedFileIds.has(f.id));
    if (!targetFiles.length) return;
    try {
      for (const f of targetFiles) {
        await toggleStar(f.id, f.isStarred);
      }
      showSuccess(`Updated star status for ${targetFiles.length} file${targetFiles.length > 1 ? 's' : ''}.`);
      setSelectedFileIds(new Set());
    } catch (err: any) {
      showError(`Batch star error: ${err?.message || err}`);
    }
  };

  const handleBatchDownload = async () => {
    const targetFiles = displayFiles.filter(f => selectedFileIds.has(f.id));
    if (!targetFiles.length) return;
    let downloaded = 0;
    for (const f of targetFiles) {
      try {
        const url = await getFileDownloadUrl(f, false);
        if (url) {
          await triggerBrowserDownload(url, f.name);
          downloaded += 1;
        }
      } catch (err) {
        console.error('Download error for', f.name, err);
      }
    }
    if (downloaded > 0) {
      showSuccess(`Downloaded ${downloaded} file${downloaded > 1 ? 's' : ''} to your device.`);
    } else {
      showError('Could not download the selected files.');
    }
    setSelectedFileIds(new Set());
  };

  const currentFolder = folders.find(f => f.id === currentFolderId);

  const categories: { id: FileCategory | 'all'; label: string }[] = [
    { id: 'all', label: 'All Files' },
    { id: 'pdf', label: 'PDFs' },
    { id: 'document', label: 'Docs' },
    { id: 'spreadsheet', label: 'Spreadsheets' },
    { id: 'image', label: 'Images' },
    { id: 'video', label: 'Videos' },
    { id: 'audio', label: 'Audio' },
    { id: 'archive', label: 'Archives' },
    { id: 'code', label: 'Code' },
  ];

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes('Files')) setIsDraggingOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (e.currentTarget === e.target) setIsDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void uploadFiles(e.dataTransfer.files, currentFolderId);
        }
      }}
      className={`space-y-6 animate-in fade-in pb-12 relative rounded-3xl transition-all ${
        isDraggingOver ? 'ring-2 ring-blue-500 ring-offset-4 bg-blue-50/30 dark:bg-blue-950/20' : ''
      }`}
    >
      {isDraggingOver && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center bg-blue-600/10 backdrop-blur-[1px]">
          <div className="px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-dashed border-blue-500 shadow-2xl flex items-center gap-3 text-sm font-bold text-blue-600 dark:text-blue-400">
            <Upload className="w-5 h-5" />
            <span>Drop files here to upload to {currentFolder ? `"${currentFolder.name}"` : 'My Files'}</span>
          </div>
        </div>
      )}
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <button
            onClick={() => setCurrentFolderId(null)}
            className="flex items-center gap-1 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            <span>My Files</span>
          </button>
          {currentFolder && (
            <>
              <ChevronRight className="w-4 h-4 text-slate-400" />
              <span className="text-blue-600 dark:text-blue-400">{currentFolder.name}</span>
            </>
          )}
        </div>

        {/* View mode & Sort controls */}
        <div className="flex items-center gap-2">
          {/* Sorting */}
          <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 text-xs">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-slate-700 dark:text-slate-200 focus:outline-hidden font-medium px-2 py-1"
            >
              <option value="date">Date Modified</option>
              <option value="name">File Name</option>
              <option value="size">Size</option>
            </select>
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Grid / List toggle */}
          <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Pills Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl font-medium whitespace-nowrap transition-all ${
                isSelected
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Folders in Current View */}
      {displayFolders.length > 0 && (
        <section>
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Folders ({displayFolders.length})
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {displayFolders.map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                onClick={() => setCurrentFolderId(folder.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Files Section */}
      <section>
        {displayFolders.length > 0 && (
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Files ({displayFiles.length})
          </h4>
        )}

        {displayFiles.length === 0 && displayFolders.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-500 flex items-center justify-center mb-4">
              <FolderOpen className="w-8 h-8" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              No files in this folder
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6">
              Upload documents or create folders to organize your projects and assets.
            </p>
            <div className="flex gap-3">
              <button
                onClick={onOpenUpload}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Files</span>
              </button>
              <button
                onClick={onOpenCreateFolder}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                <FolderPlus className="w-4 h-4" />
                <span>New Folder</span>
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {displayFiles.map((file) => (
              <FileCard
                key={file.id}
                file={file}
                onShare={(f) => setSharingFile(f)}
                onMove={(f) => setMovingFile(f)}
                isSelected={selectedFileIds.has(file.id)}
                onToggleSelect={toggleSelectFile}
                selectionMode={selectedFileIds.size > 0}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {displayFiles.map((file) => (
              <FileCard
                key={file.id}
                file={file}
                onShare={(f) => setSharingFile(f)}
                onMove={(f) => setMovingFile(f)}
                viewMode="list"
                isSelected={selectedFileIds.has(file.id)}
                onToggleSelect={toggleSelectFile}
                selectionMode={selectedFileIds.size > 0}
              />
            ))}
          </div>
        )}
      </section>

      {/* Floating Bulk Actions Bar */}
      {selectedFileIds.size > 0 && (
        <div className="fixed bottom-22 sm:bottom-8 inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-40 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md text-white px-4 sm:px-6 py-3 rounded-2xl sm:rounded-full shadow-2xl border border-slate-700/80 flex items-center justify-between sm:justify-start gap-3 sm:gap-5 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center">
              {selectedFileIds.size}
            </span>
            <span className="text-xs sm:text-sm font-semibold">selected</span>
          </div>

          <div className="h-4 w-px bg-slate-700 hidden sm:block" />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={handleSelectAll}
              className="text-xs font-semibold text-slate-300 hover:text-white px-2 py-1 rounded-lg hover:bg-slate-800 transition-colors"
            >
              {selectedFileIds.size === displayFiles.length ? 'Deselect All' : 'Select All'}
            </button>
            <button
              onClick={() => void handleBatchStar()}
              title="Star Selected"
              className="p-2 rounded-xl hover:bg-slate-800 text-amber-400 transition-colors"
            >
              <Star className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={() => void handleBatchDownload()}
              title="Download Selected"
              className="p-2 rounded-xl hover:bg-slate-800 text-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={() => void handleBatchTrash()}
              title="Delete Selected to Trash"
              className="p-2 rounded-xl hover:bg-rose-950/60 text-rose-400 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSelectedFileIds(new Set())}
              title="Cancel Selection"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Share Modal */}
      <ShareModal
        file={sharingFile}
        isOpen={Boolean(sharingFile)}
        onClose={() => setSharingFile(null)}
      />

      {/* Move File Modal */}
      <MoveFileModal
        file={movingFile}
        isOpen={Boolean(movingFile)}
        onClose={() => setMovingFile(null)}
      />
    </div>
  );
};
