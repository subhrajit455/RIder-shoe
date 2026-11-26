import React, { useState } from 'react';
import { Button, Modal, useToast } from '@younora/shared-ui';
import { productService } from '../../services/product.service';
import { UploadCloud, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';

export function BulkImportModal({ isOpen, onClose, onSuccess }) {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const { addToast } = useToast();

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setImportResult(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setImportResult(null);

    try {
      const res = await productService.bulkImport(file);
      setImportResult(res);
      addToast({
        type: 'success',
        title: 'Bulk Import Completed',
        message: `Successfully processed ${res.data?.createdCount || 0} products`,
      });
      if (onSuccess) onSuccess();
    } catch (err) {
      setImportResult({
        success: false,
        message: err.message || 'Import failed',
        errors: err.errors || [],
      });
      addToast({
        type: 'error',
        title: 'Import Failed',
        message: err.message || 'Could not import spreadsheet',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const blob = await productService.downloadTemplate();
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'younora_product_import_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Download Failed',
        message: err.message || 'Could not download template',
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setFile(null);
        setImportResult(null);
        onClose();
      }}
      title="Bulk Product Import"
      description="Upload an Excel or CSV file to create or update multiple products and variants at once."
      size="lg"
    >
      <div className="space-y-6">
        {/* Template Download Prompt */}
        <div className="flex items-center justify-between p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-[#D4AF37]" />
            <div>
              <p className="text-sm font-medium text-[#0F172A]">Need the spreadsheet structure?</p>
              <p className="text-xs text-[#64748B]">Download our standardized template with sample matrix rows.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
            Download Template
          </Button>
        </div>

        {/* File Dropzone */}
        <div className="border-2 border-dashed border-[#CBD5E1] rounded-xl p-8 text-center hover:border-[#D4AF37] transition-colors">
          <input
            type="file"
            id="bulk-import-file"
            accept=".xlsx, .xls, .csv"
            className="hidden"
            onChange={handleFileChange}
          />
          <label htmlFor="bulk-import-file" className="cursor-pointer flex flex-col items-center">
            <UploadCloud className="w-12 h-12 text-[#94A3B8] mb-3" />
            <p className="text-sm font-medium text-[#0F172A]">
              {file ? file.name : 'Click to select or drag and drop spreadsheet'}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Accepts .xlsx, .xls, or .csv (Max 10MB)</p>
          </label>
        </div>

        {/* Import Results / Error Report */}
        {importResult && (
          <div
            className={`p-4 rounded-lg border ${
              importResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2 mb-2 font-medium">
              {importResult.success ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600" />
              )}
              <span>{importResult.message}</span>
            </div>

            {importResult.errors && importResult.errors.length > 0 && (
              <div className="mt-3 max-h-48 overflow-y-auto text-xs space-y-1 border-t border-rose-200 pt-2">
                <p className="font-semibold text-rose-950">Row Errors ({importResult.errors.length}):</p>
                {importResult.errors.map((err, idx) => (
                  <div key={idx} className="p-1.5 bg-white/60 rounded text-rose-800">
                    <span className="font-medium">Row {err.row || idx + 1}:</span> {err.message || JSON.stringify(err)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
          <Button
            variant="ghost"
            onClick={() => {
              setFile(null);
              setImportResult(null);
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!file || isUploading}
            isLoading={isUploading}
            onClick={handleUpload}
          >
            {isUploading ? 'Importing Products...' : 'Start Import'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

