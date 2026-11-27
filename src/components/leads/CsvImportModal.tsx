import React, { useState, useRef } from 'react';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Lead } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { parseCSV } from '@/services/googleSheetService';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Download,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ParsedLeadRow {
  name: string;
  phone: string;
  email: string;
  propertyType: string;
  budget: number;
  locality: string;
  source: string;
  notes: string;
  isDuplicate: boolean;
}

export function CsvImportModal({ isOpen, onClose }: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { leads, addLead } = useLeadStore();
  const { currentUser } = useAuthStore();

  const [csvRawText, setCsvRawText] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedLeadRow[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  if (!isOpen) return null;

  // Existing phone number lookup for instant duplicate matching
  const existingPhones = new Set(
    leads.map((l) => l.phone.replace(/[^0-9]/g, '').slice(-10)).filter(Boolean)
  );

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const processFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvRawText(text);
      parseAndMapRows(text);
    };
    reader.readAsText(file);
  };

  const parseAndMapRows = (text: string) => {
    try {
      const lines = parseCSV(text);
      if (lines.length < 2) {
        toast.error('CSV file has no rows to import.');
        return;
      }

      const headers = lines[0].map((h) => h.toLowerCase().trim());

      // Smart column matching
      const nameIdx = headers.findIndex((h) => h.includes('name') || h.includes('client'));
      const phoneIdx = headers.findIndex((h) => h.includes('phone') || h.includes('mobile') || h.includes('contact'));
      const emailIdx = headers.findIndex((h) => h.includes('email') || h.includes('mail'));
      const budgetIdx = headers.findIndex((h) => h.includes('budget') || h.includes('value') || h.includes('cost'));
      const propertyIdx = headers.findIndex((h) => h.includes('property') || h.includes('bhk') || h.includes('type'));
      const localityIdx = headers.findIndex((h) => h.includes('locat') || h.includes('area') || h.includes('address') || h.includes('city'));
      const sourceIdx = headers.findIndex((h) => h.includes('source') || h.includes('channel'));
      const notesIdx = headers.findIndex((h) => h.includes('note') || h.includes('remark') || h.includes('summary'));

      const results: ParsedLeadRow[] = [];

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i];
        if (!row || row.length < 2) continue;

        const name = (nameIdx >= 0 ? row[nameIdx] : row[0])?.trim() || 'Untitled Client';
        const phone = (phoneIdx >= 0 ? row[phoneIdx] : row[1])?.trim() || '';
        const email = (emailIdx >= 0 ? row[emailIdx] : '')?.trim() || '';
        const rawBudget = (budgetIdx >= 0 ? row[budgetIdx] : '')?.trim() || '';
        const propertyType = (propertyIdx >= 0 ? row[propertyIdx] : '2 BHK')?.trim() || '2 BHK';
        const locality = (localityIdx >= 0 ? row[localityIdx] : 'Pune')?.trim() || 'Pune';
        const source = (sourceIdx >= 0 ? row[sourceIdx] : 'CSV Import')?.trim() || 'CSV Import';
        const notes = (notesIdx >= 0 ? row[notesIdx] : '')?.trim() || '';

        // Clean budget string (e.g., "15L", "25 Lakhs", "1500000")
        let budget = 1500000; // default 15L
        const numClean = rawBudget.replace(/[^0-9.]/g, '');
        if (numClean) {
          const val = parseFloat(numClean);
          if (rawBudget.toLowerCase().includes('cr') || rawBudget.toLowerCase().includes('crore')) {
            budget = val * 10000000;
          } else if (rawBudget.toLowerCase().includes('l') || rawBudget.toLowerCase().includes('lac') || val < 1000) {
            budget = val * 100000;
          } else {
            budget = val;
          }
        }

        const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);
        const isDuplicate = Boolean(cleanedPhone && existingPhones.has(cleanedPhone));

        results.push({
          name,
          phone: phone.startsWith('+91') ? phone : `+91 ${phone}`,
          email,
          propertyType,
          budget,
          locality,
          source,
          notes,
          isDuplicate,
        });
      }

      setParsedRows(results);
      toast.info(`Parsed ${results.length} leads. Ready for review.`);
    } catch (e: any) {
      toast.error(`CSV Parsing error: ${e.message}`);
    }
  };

  const handleImportAll = () => {
    setIsProcessing(true);
    let imported = 0;
    let skipped = 0;

    parsedRows.forEach((row) => {
      if (row.isDuplicate) {
        skipped++;
        return;
      }

      addLead({
        name: row.name,
        phone: row.phone,
        email: row.email || `${row.name.toLowerCase().replace(/\s+/g, '.')}@client.in`,
        city: 'Pune',
        locality: row.locality,
        propertyType: (row.propertyType as any) || '2 BHK',
        carpetArea: 1000,
        projectType: 'Full Home',
        budget: row.budget,
        expectedPossessionDate: new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
        stylePreference: ['Modern Luxury', 'Minimalist'],
        temperature: 'warm',
        stage: 'new_lead',
        source: (row.source as any) || 'CSV Import',
        assignedTo: currentUser.id,
        expectedValue: row.budget,
        winProbability: 40,
        tags: ['CSV Bulk Ingest', 'Pune'],
        requirementsNotes: row.notes || 'Imported via CSV dossier batch upload.',
      });
      imported++;
    });

    setIsProcessing(false);
    toast.success(`Successfully imported ${imported} new leads! (${skipped} duplicates skipped)`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-surface border border-gold/40 shadow-luxe overflow-hidden text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-surface/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ink border border-gold/40 flex items-center justify-center text-gold font-serif font-bold text-base shadow-gold-sm">
              <FileSpreadsheet className="w-5 h-5 text-gold" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-gold font-bold">
                BATCH LEAD INGESTION
              </span>
              <h2 className="font-serif font-bold text-lg sm:text-xl text-ink">
                Import Leads from CSV / Excel Export
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Drag & Drop Zone */}
          {parsedRows.length === 0 ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3',
                dragOver
                  ? 'border-gold bg-gold/10'
                  : 'border-border/80 hover:border-gold/50 bg-surface-subtle/40 hover:bg-surface-subtle'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <div className="w-14 h-14 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center text-gold shadow-gold-sm">
                <Upload className="w-6 h-6 stroke-[2]" />
              </div>
              <h3 className="font-serif font-bold text-sm sm:text-base text-ink">
                Drop your CSV Lead Export here, or click to browse
              </h3>
              <p className="text-xs text-muted-text max-w-md">
                Supports exports from Meta Ads, Housing.com, 99acres, Magicbricks, Google Forms, or custom Excel sheets.
              </p>
              <span className="text-[10px] font-mono text-gold px-3 py-1 rounded-full bg-surface border border-gold/30">
                Auto-matches: Name, Phone, Email, Budget, BHK, Locality, Notes
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Parse Summary Bar */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-subtle border border-border/80">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-4 h-4 text-gold" />
                  <span className="font-mono font-bold text-xs text-ink truncate max-w-xs">
                    {fileName || 'Uploaded CSV'}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/10 text-gold font-bold">
                    {parsedRows.length} Rows Found
                  </span>
                  {parsedRows.some((r) => r.isDuplicate) && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-status-clay/15 text-status-clay border border-status-clay/30 font-bold">
                      {parsedRows.filter((r) => r.isDuplicate).length} Duplicates Detected
                    </span>
                  )}
                </div>

                <button
                  onClick={() => {
                    setParsedRows([]);
                    setCsvRawText('');
                  }}
                  className="text-xs text-muted-text hover:text-ink underline"
                >
                  Upload Different File
                </button>
              </div>

              {/* Parsed Rows Table */}
              <div className="card-luxe overflow-hidden max-h-72 overflow-y-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-border/80 bg-surface-subtle/80 text-[10px] uppercase font-mono tracking-wider text-muted-text">
                      <th className="py-2.5 px-3">Client Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Locality</th>
                      <th className="py-2.5 px-3">Property</th>
                      <th className="py-2.5 px-3">Budget</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {parsedRows.map((row, idx) => (
                      <tr
                        key={idx}
                        className={cn(
                          'hover:bg-surface-subtle/50 transition-colors',
                          row.isDuplicate && 'bg-status-clay/5'
                        )}
                      >
                        <td className="py-2 px-3 font-serif font-bold text-ink">{row.name}</td>
                        <td className="py-2 px-3 font-mono text-muted-text">{row.phone}</td>
                        <td className="py-2 px-3 text-muted-text">{row.locality}</td>
                        <td className="py-2 px-3 font-mono text-muted-text">{row.propertyType}</td>
                        <td className="py-2 px-3 font-serif font-bold text-gold tabular-nums">
                          {formatCurrency(row.budget, true)}
                        </td>
                        <td className="py-2 px-3">
                          {row.isDuplicate ? (
                            <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-status-clay/20 text-status-clay border border-status-clay/40 font-bold">
                              Duplicate (Skip)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-status-sage/20 text-status-sage border border-status-sage/40 font-bold">
                              Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border/80 bg-surface/90">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-input border border-border hover:bg-surface-subtle text-muted-text hover:text-ink text-xs font-medium transition-colors"
          >
            Cancel
          </button>

          {parsedRows.length > 0 && (
            <button
              onClick={handleImportAll}
              disabled={isProcessing}
              className="btn-gold-luxe px-5 py-2.5 rounded-input text-xs font-bold shadow-gold-sm flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Import {parsedRows.filter((r) => !r.isDuplicate).length} New Leads
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

