import React, { useState, useRef } from 'react';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePermission } from '@/hooks/usePermission';
import { Lead, PropertyType, StageId, LeadTemperature } from '@/types';
import { formatCurrency, formatIndianPhoneInput } from '@/lib/utils';
import {
  parseExcelOrCsvFile,
  downloadSampleExcelTemplate,
  downloadSampleCsvTemplate,
  ParsedExcelLeadRow,
  EXCEL_LEAD_HEADERS,
} from '@/services/excelService';
import { mapLocationToPuneZone, mapSheetStatusToStage } from '@/services/googleSheetService';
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
  Calendar,
  Sparkles,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CsvImportModal({ isOpen, onClose }: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { leads, addLead } = useLeadStore();
  const { addFollowUp } = useFollowUpStore();
  const { currentUser } = useAuthStore();
  const { canImportData } = usePermission();

  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedExcelLeadRow[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  if (!isOpen || !canImportData) return null;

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

  const processFile = async (file: File) => {
    setFileName(file.name);
    try {
      const rows = await parseExcelOrCsvFile(file, existingPhones);
      setParsedRows(rows);
      toast.info(`Parsed ${rows.length} rows from "${file.name}". Ready for review.`);
    } catch (err: any) {
      toast.error(`Error processing file: ${err.message}`);
    }
  };

  const handleImportAll = () => {
    setIsProcessing(true);
    let importedLeads = 0;
    let importedFollowUps = 0;
    let skipped = 0;

    parsedRows.forEach((row) => {
      if (row.isDuplicate) {
        skipped++;
        return;
      }

      // Map property type
      let propType: PropertyType = '2 BHK';
      const ptLower = (row.projectType || '').toLowerCase();
      if (ptLower.includes('1bhk') || ptLower.includes('1 bhk')) propType = '1 BHK';
      else if (ptLower.includes('3bhk') || ptLower.includes('3 bhk')) propType = '3 BHK';
      else if (ptLower.includes('4bhk') || ptLower.includes('4 bhk')) propType = '4 BHK';
      else if (ptLower.includes('commercial') || ptLower.includes('office')) propType = 'Office';
      else if (ptLower.includes('villa')) propType = 'Villa';

      const puneZone = mapLocationToPuneZone(row.location);
      const stage: StageId = mapSheetStatusToStage(row.status, row.followUpStage, row.notes, row.interactionOutcome);

      const temp: LeadTemperature = row.priority?.toLowerCase().includes('high')
        ? 'hot'
        : row.priority?.toLowerCase().includes('low')
        ? 'cold'
        : 'warm';

      const email = `${row.clientName.toLowerCase().replace(/[^a-z0-9]/g, '.') || 'client'}@client.in`;

      const newLead = addLead({
        name: row.clientName,
        phone: formatIndianPhoneInput(row.phoneNumber) || row.phoneNumber,
        email,
        city: 'Pune',
        locality: row.location || 'Pune',
        puneZone,
        builderSocietyName: row.location || 'Pune Residence',
        address: `${row.location || 'Pune'}, Maharashtra`,
        source: (row.leadType as any) || 'Meta Ads',
        propertyType: propType,
        carpetArea: propType === '1 BHK' ? 550 : propType === '3 BHK' ? 900 : propType === '4 BHK' ? 1400 : propType === 'Office' ? 1200 : propType === 'Villa' ? 2500 : 750,
        projectType: propType === 'Office' ? 'Commercial / Office' : 'Full Home',
        budget: row.budget,
        expectedPossessionDate: row.possession || '2026-12-15',
        stylePreference: ['Modern', 'Contemporary', 'Minimalist'],
        temperature: temp,
        stage,
        assignedTo: currentUser.id,
        expectedValue: row.budget,
        winProbability: stage === 'site_visit_scheduled' ? 75 : stage === 'lost' ? 0 : 55,
        tags: ['Excel Import', puneZone.split(' ')[0], row.location].filter(Boolean),
        requirementsNotes: row.notes || 'Imported via Excel / CSV batch ingestion.',
      });

      importedLeads++;

      // Create linked follow-up if interaction info exists
      if (row.nextActionDate || row.followUpStage || row.interactionOutcome || row.interactionSummary) {
        const isSiteVisit = (row.followUpStage || '').toLowerCase().includes('site visit') ||
          (row.interactionOutcome || '').toLowerCase().includes('site visit');
        const isQuote = (row.interactionSummary || '').toLowerCase().includes('quote') ||
          (row.interactionSummary || '').toLowerCase().includes('boq');

        addFollowUp({
          leadId: newLead.id,
          leadName: newLead.name,
          leadPhone: newLead.phone,
          type: isSiteVisit ? 'site_visit' : isQuote ? 'quote_followup' : 'call',
          dueDate: row.nextActionDate || row.dateReceived || new Date().toISOString().split('T')[0],
          time: '11:30',
          note: row.interactionSummary || row.notes || `Touchpoint: ${row.followUpStage || 'Follow-up'} - ${row.interactionOutcome || 'Pending'}`,
          status: stage === 'lost' ? 'done' : 'pending',
          assignedTo: currentUser.id,
          puneZone,
          societyName: row.location,
          priority: temp === 'hot' ? 'urgent' : temp === 'warm' ? 'high' : 'normal',
        });

        importedFollowUps++;
      }
    });

    setIsProcessing(false);
    toast.success(`Successfully imported ${importedLeads} leads & ${importedFollowUps} follow-ups! (${skipped} duplicates skipped)`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-surface border border-gold/40 shadow-luxe overflow-hidden text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-surface/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ink border border-gold/40 flex items-center justify-center text-emerald-400 font-serif font-bold text-base shadow-gold-sm">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-gold font-bold">
                16-COLUMN EXCEL & CSV LEAD INGESTION
              </span>
              <h2 className="font-serif font-bold text-lg sm:text-xl text-ink">
                Import Leads from Excel (.xlsx) / CSV
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1.5 rounded-input border border-border/80 hover:bg-surface-subtle text-muted-text hover:text-ink transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Template Download Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-surface-subtle/80 border border-border/80">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold" />
                <h4 className="font-serif font-bold text-xs sm:text-sm text-ink">
                  Standard 16-Column Template
                </h4>
              </div>
              <p className="text-[11px] text-muted-text">
                Includes Lead ID, Possession, Location, Budget, Status, and Next Follow-up Interaction details.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={downloadSampleExcelTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition-all shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={downloadSampleCsvTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-input border border-border hover:border-gold/40 bg-surface text-xs font-medium text-ink transition-all shadow-xs"
              >
                <FileText className="w-3.5 h-3.5 text-gold" />
                <span>Template (.csv)</span>
              </button>
            </div>
          </div>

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
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <div className="w-14 h-14 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center text-gold shadow-gold-sm">
                <Upload className="w-6 h-6 stroke-[2]" />
              </div>
              <h3 className="font-serif font-bold text-sm sm:text-base text-ink">
                Drop your Excel (.xlsx / .xls) or CSV Lead File here, or click to browse
              </h3>
              <p className="text-xs text-muted-text max-w-md">
                Directly imports your spreadsheet with Possession, Location, Budget, Priority, Status, and Next Action Touchpoint.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                {EXCEL_LEAD_HEADERS.slice(0, 8).map((h) => (
                  <span key={h} className="text-[10px] font-mono text-gold px-2 py-0.5 rounded-full bg-surface border border-gold/30">
                    {h}
                  </span>
                ))}
                <span className="text-[10px] font-mono text-muted-text px-2 py-0.5">+8 more columns</span>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Parse Summary Bar */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-subtle border border-border/80">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-4 h-4 text-gold" />
                  <span className="font-mono font-bold text-xs text-ink truncate max-w-xs">
                    {fileName || 'Uploaded File'}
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
                    setFileName('');
                  }}
                  className="text-xs text-muted-text hover:text-ink underline"
                >
                  Upload Different File
                </button>
              </div>

              {/* Parsed Rows Table Preview */}
              <div className="card-luxe overflow-hidden max-h-80 overflow-y-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-border/80 bg-surface-subtle/80 text-[10px] uppercase font-mono tracking-wider text-muted-text">
                      <th className="py-2.5 px-3">Lead ID</th>
                      <th className="py-2.5 px-3">Client Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Project Type</th>
                      <th className="py-2.5 px-3">Possession</th>
                      <th className="py-2.5 px-3">Location</th>
                      <th className="py-2.5 px-3">Budget</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Next Action Date</th>
                      <th className="py-2.5 px-3 text-right">Duplicate?</th>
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
                        <td className="py-2 px-3 font-mono text-gold">{row.leadId || `Row ${idx + 1}`}</td>
                        <td className="py-2 px-3 font-serif font-bold text-ink">{row.clientName}</td>
                        <td className="py-2 px-3 font-mono text-muted-text">{row.phoneNumber}</td>
                        <td className="py-2 px-3 text-muted-text">{row.projectType}</td>
                        <td className="py-2 px-3 font-mono text-muted-text">{row.possession || '—'}</td>
                        <td className="py-2 px-3 text-muted-text">{row.location}</td>
                        <td className="py-2 px-3 font-serif font-bold text-gold tabular-nums">
                          {formatCurrency(row.budget, true)}
                        </td>
                        <td className="py-2 px-3 text-muted-text">{row.status}</td>
                        <td className="py-2 px-3 font-mono text-muted-text">{row.nextActionDate || '—'}</td>
                        <td className="py-2 px-3 text-right">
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
                Import {parsedRows.filter((r) => !r.isDuplicate).length} New Leads & Follow-ups
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
