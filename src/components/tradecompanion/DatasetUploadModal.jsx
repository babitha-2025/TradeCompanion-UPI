import React, { useState } from 'react';
import { Upload, FileSpreadsheet, X, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function DatasetUploadModal({ isOpen, onClose }) {
  const { state, uploadDatasetFile, clearDataset, reloadDefaultDataset } = useApp();
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleUpload = async () => {
    if (!selectedFile) return;
    setError('');
    setLoading(true);
    try {
      await uploadDatasetFile(selectedFile);
      setSelectedFile(null);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Python backend could not ingest this dataset.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    setLoading(true);
    setError('');
    try {
      await clearDataset();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReload = async () => {
    setLoading(true);
    setError('');
    try {
      await reloadDefaultDataset();
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[540px] bg-[#16171A] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-[#1E1E1E] border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#8AB4F8]" />
            <div>
              <h3 className="text-base font-semibold text-white">Python Dataset Manager</h3>
              <p className="text-[11px] text-[#9AA0A6]">
                Ingests .ZIP, .CSV, or .JSON directly into Python SQLite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {state.datasetMeta && (
            <div className="rounded-2xl border p-3.5 flex items-center justify-between gap-3 bg-emerald-500/10 border-emerald-500/25">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    Active SQLite Dataset: {state.datasetMeta.fileName}
                  </p>
                  <p className="text-[11px] text-white/75">
                    {(state.datasetMeta.totalRowsInCsv || state.datasetMeta.rowCount || 0).toLocaleString('en-IN')}{' '}
                    rows indexed · {state.datasetMeta.merchantCount} merchants
                    {state.datasetMeta.fullDateRange ? ` · ${state.datasetMeta.fullDateRange}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleClear}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-medium shrink-0 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          )}

          {!state.datasetMeta && (
            <div className="flex items-center justify-between rounded-2xl bg-[#1E1E1E] border border-white/10 px-4 py-3 text-xs">
              <span className="text-[#9AA0A6]">No dataset loaded in SQLite.</span>
              <button
                type="button"
                disabled={loading}
                onClick={handleReload}
                className="text-[#8AB4F8] hover:text-white font-semibold transition"
              >
                Reload upi_transactions_2024.csv
              </button>
            </div>
          )}

          <label className="block cursor-pointer rounded-3xl border-2 border-dashed border-white/15 hover:border-[#1A73E8] bg-[#1E1E1E]/60 p-6 text-center transition">
            <input
              type="file"
              accept=".zip,.csv,.json"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null);
                setError('');
              }}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-[#1A73E8]/15 flex items-center justify-center mx-auto mb-3">
              <Upload className="w-6 h-6 text-[#8AB4F8]" />
            </div>
            <p className="text-sm font-semibold text-white">
              {selectedFile
                ? `Selected: ${selectedFile.name}`
                : 'Click to upload your .ZIP, .CSV, or .JSON dataset'}
            </p>
            <p className="text-xs text-[#9AA0A6] mt-1">
              Python automatically unpacks .zip archives, maps columns, and indexes all rows in SQLite
            </p>
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#1E1E1E] border-t border-white/10 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#121212] border border-white/10 text-xs font-medium text-[#E8EAED] hover:bg-white/5 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedFile || loading}
            onClick={handleUpload}
            className="px-5 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] disabled:opacity-40 text-white text-xs font-semibold transition"
          >
            {loading ? 'Indexing in Python...' : 'Upload & Index'}
          </button>
        </div>
      </div>
    </div>
  );
}
