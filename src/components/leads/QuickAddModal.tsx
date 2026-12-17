import React, { useState } from 'react';
import { useUiStore } from '@/store/useUiStore';
import { useLeadStore } from '@/store/useLeadStore';
import { useFollowUpStore } from '@/store/useFollowUpStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Lead, LeadSource, PropertyType, ProjectType, LeadTemperature } from '@/types';
import { PUNE_LOCALITY_CHIPS, inferPuneZone } from '@/lib/puneLeadMaster';
import { isGoogleSheetWebhookConfigured } from '@/services/googleSheetService';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { X, Sparkles, AlertCircle, Check, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { cn, extractIndianPhoneDigits, formatIndianPhoneInput, isValidIndianPhone, getDefaultSqFtForPropertyType } from '@/lib/utils';
import { addDays, formatISO } from 'date-fns';

const SOURCES: LeadSource[] = [
  'Meta Ads',
  'Google Ads',
  'Channel Partner',
  'Broker / Consultant',
  'Direct Inbound',
  'Reference',
  'Personal reference',
  'BuyOut/Third-Party',
  'Instagram',
  'Facebook Ads',
  'Google',
  'Referral',
  'Walk-in',
  'Website',
  'Architect Partner',
  '99acres/Housing',
];

const PROPERTY_TYPES: PropertyType[] = [
  '1 BHK',
  '2 BHK',
  '3 BHK',
  '4 BHK',
  'Banglow',
  'Penthouse',
  'Villa',
  'Office',
  'Retail',
];

const PROJECT_TYPES: ProjectType[] = [
  'Full Home',
  'Modular Kitchen',
  'Wardrobes & Storage',
  'Living & Dining',
  'Commercial / Office',
];

const BUDGET_PRESETS = [
  { label: '₹15L', value: 1500000 },
  { label: '₹25L', value: 2500000 },
  { label: '₹50L', value: 5000000 },
  { label: '₹85L', value: 8500000 },
  { label: '₹1.5Cr', value: 15000000 },
];

export function QuickAddModal() {
  const { quickAddModalOpen, setQuickAddModalOpen } = useUiStore();
  const { addLead, checkDuplicatePhone } = useLeadStore();
  const { addFollowUp } = useFollowUpStore();
  const { currentUser, users } = useAuthStore();

  const [mode, setMode] = useState<'quick' | 'full'>('quick');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [locality, setLocality] = useState('');
  const [builderSocietyName, setBuilderSocietyName] = useState('');
  const [possessionStatus, setPossessionStatus] = useState<NonNullable<Lead['possessionStatus']>>('keys_received');
  const [firstFollowUpPreset, setFirstFollowUpPreset] = useState<'none' | 'today_call' | 'tomorrow_call' | 'site_visit'>('today_call');
  const [city, setCity] = useState('Pune');
  const [source, setSource] = useState<LeadSource>('Meta Ads');
  const [isCustomSource, setIsCustomSource] = useState(false);
  const [customSourceInput, setCustomSourceInput] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('2 BHK');
  const [isCustomPropertyType, setIsCustomPropertyType] = useState(false);
  const [customPropertyTypeInput, setCustomPropertyTypeInput] = useState('');
  const [carpetArea, setCarpetArea] = useState('750');
  const [hasManualArea, setHasManualArea] = useState(false);
  const [projectType, setProjectType] = useState<ProjectType>('Full Home');
  const [budget, setBudget] = useState(4500000);
  const [manualBudgetInput, setManualBudgetInput] = useState('4500000');
  const [temperature, setTemperature] = useState<LeadTemperature>('hot');
  const [assignedTo, setAssignedTo] = useState(currentUser.id);
  const [stylePreference, setStylePreference] = useState('Modern Minimalist');
  const [notes, setNotes] = useState('');

  const handlePhoneChange = (valStr: string) => {
    const digits = extractIndianPhoneDigits(valStr);
    setPhone(digits ? `+91 ${digits}` : '');
  };

  const phoneDigitsOnly = extractIndianPhoneDigits(phone);

  const handleManualBudgetChange = (valStr: string) => {
    setManualBudgetInput(valStr);
    const cleaned = valStr.replace(/[^0-9]/g, '');
    const num = parseInt(cleaned, 10);
    if (!isNaN(num) && num >= 0) {
      setBudget(num);
    } else if (cleaned === '') {
      setBudget(0);
    }
  };

  const handlePresetBudget = (val: number) => {
    setBudget(val);
    setManualBudgetInput(val.toString());
  };

  if (!quickAddModalOpen) return null;

  const duplicate = phone.trim() ? checkDuplicatePhone(phone) : undefined;

  const handleSelectPropertyType = (pt: PropertyType) => {
    setIsCustomPropertyType(false);
    setPropertyType(pt);
    if (!hasManualArea) {
      setCarpetArea(String(getDefaultSqFtForPropertyType(pt)));
    }
  };

  const handleCarpetAreaChange = (valStr: string) => {
    const cleaned = valStr.replace(/[^0-9]/g, '');
    setCarpetArea(cleaned);
    setHasManualArea(cleaned.length > 0);
  };

  const handleReset = () => {
    setName('');
    setPhone('');
    setEmail('');
    setLocality('');
    setBuilderSocietyName('');
    setPossessionStatus('keys_received');
    setFirstFollowUpPreset('today_call');
    setIsCustomSource(false);
    setCustomSourceInput('');
    setPropertyType('2 BHK');
    setIsCustomPropertyType(false);
    setCustomPropertyTypeInput('');
    setCarpetArea('750');
    setHasManualArea(false);
    setNotes('');
    setBudget(4500000);
    setManualBudgetInput('4500000');
    setStep(1);
    setMode('quick');
  };

  const handleClose = () => {
    setQuickAddModalOpen(false);
    handleReset();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Client name is required');
      return;
    }
    if (!phone.trim()) {
      toast.error('Phone number is required');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      toast.error('Invalid Phone Number', {
        description: 'Phone number must have +91 and strictly 10 digits only (e.g. +91 9876543210)',
      });
      return;
    }

    const finalSource = isCustomSource && customSourceInput.trim() ? customSourceInput.trim() : source;
    const finalPropType = isCustomPropertyType && customPropertyTypeInput.trim() ? customPropertyTypeInput.trim() : propertyType;

    const resolvedLocality = locality.trim() || 'Baner / Pune';
    const resolvedZone = inferPuneZone(resolvedLocality);
    const todayDate = formatISO(new Date(), { representation: 'date' });
    const tomorrowDate = formatISO(addDays(new Date(), 1), { representation: 'date' });
    const initialFollowUpDate =
      firstFollowUpPreset === 'today_call'
        ? todayDate
        : firstFollowUpPreset === 'tomorrow_call' || firstFollowUpPreset === 'site_visit'
          ? tomorrowDate
          : undefined;

    const newLead = addLead({
      name: name.trim(),
      phone: formatIndianPhoneInput(phone),
      email: email.trim() || `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      city,
      locality: resolvedLocality,
      ...(resolvedZone ? { puneZone: resolvedZone } : {}),
      ...(builderSocietyName.trim() ? { builderSocietyName: builderSocietyName.trim() } : {}),
      possessionStatus,
      ...(initialFollowUpDate ? { nextFollowUpDate: initialFollowUpDate } : {}),
      source: finalSource,
      propertyType: finalPropType,
      carpetArea: Number(carpetArea) || getDefaultSqFtForPropertyType(finalPropType),
      projectType,
      budget,
      expectedPossessionDate: formatISO(addDays(new Date(), 45)),
      stylePreference: [stylePreference],
      temperature,
      stage: 'new_lead',
      assignedTo,
      expectedValue: budget,
      winProbability: temperature === 'hot' ? 75 : temperature === 'warm' ? 50 : 25,
      tags: [projectType, `${(budget / 100000).toFixed(0)}L Budget`],
      requirementsNotes: notes,
    });

    if (initialFollowUpDate) {
      addFollowUp({
        leadId: newLead.id,
        leadName: newLead.name,
        leadPhone: newLead.phone,
        type: firstFollowUpPreset === 'site_visit' ? 'site_visit' : 'call',
        dueDate: initialFollowUpDate,
        time: firstFollowUpPreset === 'today_call' ? '16:30' : '11:30',
        note:
          firstFollowUpPreset === 'site_visit'
            ? `Initial Pune site measurement & layout inspection at ${builderSocietyName.trim() || resolvedLocality}`
            : `First discovery call — qualify floor plan, possession & budget`,
        status: 'pending',
        assignedTo: assignedTo || currentUser.id,
        puneZone: resolvedZone,
        societyName: builderSocietyName.trim() || resolvedLocality,
        stageAtCreation: 'new_lead',
        createdBy: currentUser.id,
        createdByName: currentUser.name,
      });
    }

    const isWebhookActive = isGoogleSheetWebhookConfigured();
    if (isWebhookActive) {
      toast.success(`Lead ${newLead.leadCode} created & syncing to Google Sheet!`, {
        description: `${newLead.name} (${newLead.propertyType}, ₹${(newLead.budget / 100000).toFixed(1)}L) saved to database and sent to live Google Sheet.`,
      });
    } else {
      toast.success(`Lead ${newLead.leadCode} created in CRM database!`, {
        description: 'Google Sheet live sync requires Webhook URL. Click below to connect in 30 seconds.',
        action: {
          label: 'Connect Sheet',
          onClick: () => {
            useUiStore.getState().setGoogleSheetModalOpen(true);
          },
        },
        duration: 9000,
      });
    }

    handleClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-md animate-in fade-in"
        onClick={handleClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col bg-surface border border-gold/40 rounded-2xl shadow-luxe overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="ambient-glow-gold -top-24 -right-12 opacity-30" />
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-border/80 relative z-10 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-gold font-serif text-lg">✦</span>
              <h2 className="font-serif font-bold text-base sm:text-lg text-ink">Register VIP Mandate</h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30 font-mono uppercase font-bold">
                {mode === 'quick' ? 'Fast Intake' : `Step ${step}/4`}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-muted-text mt-0.5">
              Confidential intake for boutique architectural & turnkey execution.
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMode(mode === 'quick' ? 'full' : 'quick')}
              className="text-xs text-bronze hover:underline font-medium px-1.5 sm:px-2 py-1"
            >
              {mode === 'quick' ? 'Full Spec' : 'Quick'}
            </button>
            <button
              onClick={handleClose}
              className="p-1.5 rounded-input text-muted-text hover:text-ink min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Google Sheet Sync Notice if Write Webhook not set */}
        {!isGoogleSheetWebhookConfigured() && (
          <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-input bg-gold/10 border border-gold/30 flex items-center justify-between gap-2 shrink-0">
            <p className="text-[11px] text-muted-text leading-snug">
              <strong className="text-gold">MongoDB Atlas Active:</strong> Saves to MongoDB Atlas in real time. Connect Google Sheet Webhook to auto-append rows to your Sheet.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuickAddModalOpen(false);
                useUiStore.getState().setGoogleSheetModalOpen(true);
              }}
              className="px-2.5 py-1 rounded bg-gold text-ink text-[10px] font-bold shrink-0 whitespace-nowrap"
            >
              Connect Sheet
            </button>
          </div>
        )}

        {/* Duplicate Warning */}
        {duplicate && (
          <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-input bg-status-ochre/15 border border-status-ochre/30 flex items-start gap-2.5 shrink-0">
            <AlertCircle className="w-4 h-4 text-status-ochre shrink-0 mt-0.5" />
            <div className="text-xs text-ink">
              <p className="font-medium">Potential duplicate phone detected!</p>
              <p className="text-muted-text text-[11px] mt-0.5">
                Matches existing lead: <strong>{duplicate.name}</strong> ({duplicate.leadCode} •{' '}
                {duplicate.locality}).
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {mode === 'quick' ? (
              // QUICK MODE: Essential 4 fields
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Client Name *"
                    placeholder="e.g. Vikramaditya Roy"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoFocus
                  />
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                        Phone Number (+91 &amp; 10 digits) *
                      </label>
                      <span
                        className={cn(
                          'text-[10px] font-mono font-bold',
                          phoneDigitsOnly.length === 10
                            ? 'text-emerald-400'
                            : phoneDigitsOnly.length > 0
                              ? 'text-status-ochre'
                              : 'text-muted-text'
                        )}
                      >
                        {phoneDigitsOnly.length}/10 digits
                      </span>
                    </div>
                    <div
                      className={cn(
                        'flex items-center h-10 rounded-input border bg-surface overflow-hidden focus-within:border-bronze',
                        phoneDigitsOnly.length > 0 && !isValidIndianPhone(phone)
                          ? 'border-status-clay'
                          : 'border-border'
                      )}
                    >
                      <span className="px-3 h-full flex items-center bg-surface-subtle border-r border-border text-xs font-mono font-bold text-ink select-none shrink-0">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="9876543210"
                        value={phoneDigitsOnly}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        maxLength={10}
                        required
                        className="flex-1 h-full px-3 bg-transparent text-xs font-mono text-ink placeholder:text-muted-text/60 focus:outline-none"
                      />
                    </div>
                    {phoneDigitsOnly.length > 0 && !isValidIndianPhone(phone) ? (
                      <span className="text-[10px] text-status-clay">Enter exactly 10 digits after +91</span>
                    ) : duplicate ? (
                      <span className="text-[10px] text-status-ochre">Potential duplicate phone number detected</span>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Input
                      label="Pune Locality / Micro-Market"
                      placeholder="e.g. Baner, Wakad, Kharadi..."
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-1">
                      {PUNE_LOCALITY_CHIPS.slice(0, 6).map((chip) => (
                        <button
                          key={chip.locality}
                          type="button"
                          onClick={() => setLocality(chip.locality)}
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] border transition-colors',
                            locality.toLowerCase() === chip.locality.toLowerCase()
                              ? 'bg-gold/15 border-gold text-gold font-semibold'
                              : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                          )}
                        >
                          {chip.locality}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                      Lead Type / Source
                    </label>
                    <select
                      value={isCustomSource ? '__custom__' : source}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomSource(true);
                        } else {
                          const nextSource = e.target.value as LeadSource;
                          setIsCustomSource(false);
                          setSource(nextSource);
                          const routedMember = users.find(
                            (u) =>
                              u.status !== 'inactive' &&
                              u.permissions?.assignedLeadTypes?.some(
                                (t) => t.trim().toLowerCase() === String(nextSource).trim().toLowerCase()
                              )
                          );
                          if (routedMember) {
                            setAssignedTo(routedMember.id);
                          }
                        }
                      }}
                      className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-bronze focus:outline-none"
                    >
                      {SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                      <option value="__custom__">+ Other / Custom Lead Type (Manual)</option>
                    </select>
                    {isCustomSource && (
                      <input
                        type="text"
                        placeholder="Type custom lead type (e.g. Property Expo, WhatsApp)..."
                        value={customSourceInput}
                        onChange={(e) => setCustomSourceInput(e.target.value)}
                        className="h-9 mt-1 rounded-input border border-gold bg-surface px-3 text-xs text-ink font-mono focus:outline-none animate-in fade-in"
                        autoFocus
                      />
                    )}
                  </div>
                </div>

                {/* Pune Society / Project + Possession Status + First Follow-Up */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-surface-subtle/70 border border-border">
                  <Input
                    label="Builder / Society Name (Optional)"
                    placeholder="e.g. Kolte Patil Life Republic, Panchshil..."
                    value={builderSocietyName}
                    onChange={(e) => setBuilderSocietyName(e.target.value)}
                  />
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                      Possession Status
                    </label>
                    <select
                      value={possessionStatus}
                      onChange={(e) =>
                        setPossessionStatus(e.target.value as NonNullable<Lead['possessionStatus']>)
                      }
                      className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-bronze focus:outline-none"
                    >
                      <option value="keys_received">Keys Received (Ready)</option>
                      <option value="pre_possession_laser_allowed">Pre-Possession (Laser Allowed)</option>
                      <option value="delayed_by_builder">Possession Delayed</option>
                      <option value="civil_noc_pending">Civil NOC / Renovation</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <span className="text-[11px] font-medium text-ink">Auto-Schedule 1st Follow-Up:</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'today_call', label: 'Call Today (4:30 PM)' },
                          { id: 'tomorrow_call', label: 'Tomorrow 11:30 AM' },
                          { id: 'site_visit', label: 'Pune Site Visit' },
                          { id: 'none', label: 'None' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFirstFollowUpPreset(opt.id)}
                          className={cn(
                            'px-2.5 py-1 rounded-full text-[10.5px] font-mono border transition-colors',
                            firstFollowUpPreset === opt.id
                              ? 'bg-ink text-gold border-gold font-bold'
                              : 'bg-surface border-border text-muted-text hover:text-ink'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Property Configuration with Manual Input */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                      Property Configuration (1BHK, 2BHK, 3BHK, 4BHK, Banglow...)
                    </label>
                    <span className="text-xs font-mono font-bold text-ink">
                      {propertyType} • {carpetArea || getDefaultSqFtForPropertyType(propertyType)} sq ft
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {PROPERTY_TYPES.map((pt) => (
                      <button
                        type="button"
                        key={pt}
                        onClick={() => handleSelectPropertyType(pt)}
                        className={cn(
                          'px-2.5 py-1 rounded-chip text-xs font-medium border transition-colors',
                          !isCustomPropertyType && propertyType === pt
                            ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                            : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                        )}
                      >
                        {pt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomPropertyType(true);
                        if (customPropertyTypeInput) setPropertyType(customPropertyTypeInput);
                      }}
                      className={cn(
                        'px-2.5 py-1 rounded-chip text-xs font-medium border transition-colors',
                        isCustomPropertyType
                          ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                          : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                      )}
                    >
                      ✏️ Manual Entry
                    </button>
                  </div>

                  {isCustomPropertyType && (
                    <div className="pt-1">
                      <input
                        type="text"
                        placeholder="Type custom configuration (e.g. 5BHK Penthouse, 3.5BHK Row House, Farmhouse)..."
                        value={customPropertyTypeInput}
                        onChange={(e) => {
                          setCustomPropertyTypeInput(e.target.value);
                          setPropertyType(e.target.value || 'Custom');
                        }}
                        className="w-full h-9 px-3 rounded-input border border-gold/50 bg-surface text-xs text-ink placeholder:text-muted-text/60 focus:outline-none focus:ring-1 focus:ring-gold font-mono"
                        autoFocus
                      />
                    </div>
                  )}

                  {/* Carpet Area / Sq Ft Input inside Quick Mode */}
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                        Carpet Area (Sq Ft) *
                      </label>
                      <span className="text-[10px] font-mono text-muted-text">
                        Default: 2BHK = 750 • 3BHK = 900 sq ft
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="relative w-full sm:w-48 shrink-0">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={carpetArea}
                          onChange={(e) => handleCarpetAreaChange(e.target.value)}
                          placeholder="e.g. 750"
                          className="w-full h-9 pl-3 pr-14 rounded-input border border-border bg-surface text-xs font-mono font-bold text-ink focus:border-gold focus:outline-none"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10.5px] font-mono text-muted-text">
                          sq ft
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[550, 750, 900, 1100, 1500, 2200].map((sqft) => (
                          <button
                            key={sqft}
                            type="button"
                            onClick={() => {
                              setCarpetArea(String(sqft));
                              setHasManualArea(true);
                            }}
                            className={cn(
                              'px-2 py-1 rounded-chip text-[11px] font-mono border transition-colors',
                              Number(carpetArea) === sqft
                                ? 'bg-gold/15 border-gold/50 text-gold font-bold'
                                : 'border-border text-muted-text hover:text-ink'
                            )}
                          >
                            {sqft} sq ft
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mandate Price / Budget with Manual Amount Input */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                      Mandate Price / Budget (₹)
                    </label>
                    <span className="text-xs font-mono font-bold text-gold">
                      ₹{(budget / 100000).toFixed(2)} Lakhs
                    </span>
                  </div>

                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gold">₹</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={manualBudgetInput}
                      onChange={(e) => handleManualBudgetChange(e.target.value)}
                      placeholder="Enter manual amount in ₹ (e.g. 2500000)"
                      className="w-full h-10 pl-7 pr-20 rounded-input border border-border bg-surface text-xs font-mono font-bold text-ink focus:border-gold focus:outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10.5px] font-mono text-muted-text">
                      INR (₹)
                    </span>
                  </div>

                  {/* Preset Quick Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-muted-text font-mono mr-1">Presets:</span>
                    {BUDGET_PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p.value}
                        onClick={() => handlePresetBudget(p.value)}
                        className={cn(
                          'px-2.5 py-1 rounded-chip text-xs font-medium border transition-colors',
                          budget === p.value
                            ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                            : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                        )}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                      Assign Designer / Consultant
                    </label>
                    <select
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink focus:border-bronze focus:outline-none"
                    >
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                      Temperature
                    </label>
                    <div className="flex gap-2">
                      {(['hot', 'warm', 'cold'] as LeadTemperature[]).map((t) => (
                        <button
                          type="button"
                          key={t}
                          onClick={() => setTemperature(t)}
                          className={cn(
                            'flex-1 h-10 rounded-input text-xs font-medium uppercase border transition-colors',
                            temperature === t
                              ? t === 'hot'
                                ? 'bg-status-clay/20 text-status-clay border-status-clay font-bold'
                                : t === 'warm'
                                  ? 'bg-status-ochre/20 text-status-ochre border-status-ochre font-bold'
                                  : 'bg-status-slate/20 text-status-slate border-status-slate font-bold'
                              : 'border-border text-muted-text hover:bg-surface-subtle'
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              // FULL MULTI-STEP MODE
              <>
                {step === 1 && (
                  <div className="space-y-4 animate-in fade-in">
                    <p className="text-xs text-muted-text uppercase tracking-wider font-semibold">
                      Step 1: Contact Information
                    </p>
                    <Input
                      label="Client Name *"
                      placeholder="e.g. Vikramaditya Roy"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      autoFocus
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                            Phone (+91 &amp; 10 digits) *
                          </label>
                          <span
                            className={cn(
                              'text-[10px] font-mono font-bold',
                              phoneDigitsOnly.length === 10
                                ? 'text-emerald-400'
                                : phoneDigitsOnly.length > 0
                                  ? 'text-status-ochre'
                                  : 'text-muted-text'
                            )}
                          >
                            {phoneDigitsOnly.length}/10
                          </span>
                        </div>
                        <div
                          className={cn(
                            'flex items-center h-10 rounded-input border bg-surface overflow-hidden focus-within:border-bronze',
                            phoneDigitsOnly.length > 0 && !isValidIndianPhone(phone)
                              ? 'border-status-clay'
                              : 'border-border'
                          )}
                        >
                          <span className="px-2.5 h-full flex items-center bg-surface-subtle border-r border-border text-xs font-mono font-bold text-ink select-none shrink-0">
                            +91
                          </span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            placeholder="9876543210"
                            value={phoneDigitsOnly}
                            onChange={(e) => handlePhoneChange(e.target.value)}
                            maxLength={10}
                            required
                            className="flex-1 h-full px-2.5 bg-transparent text-xs font-mono text-ink placeholder:text-muted-text/60 focus:outline-none min-w-0"
                          />
                        </div>
                        {phoneDigitsOnly.length > 0 && !isValidIndianPhone(phone) ? (
                          <span className="text-[10px] text-status-clay">Enter 10 digits</span>
                        ) : duplicate ? (
                          <span className="text-[10px] text-status-ochre">Duplicate phone detected</span>
                        ) : null}
                      </div>
                      <Input
                        label="Email Address"
                        type="email"
                        placeholder="client@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Locality / Society"
                        placeholder="e.g. Defence Colony"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                      />
                      <Input
                        label="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4 animate-in fade-in">
                    <p className="text-xs text-muted-text uppercase tracking-wider font-semibold">
                      Step 2: Property Specifications
                    </p>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                        Property Configuration
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {PROPERTY_TYPES.map((pt) => (
                          <button
                            type="button"
                            key={pt}
                            onClick={() => handleSelectPropertyType(pt)}
                            className={cn(
                              'px-3 py-1.5 rounded-chip text-xs font-medium border transition-colors',
                              !isCustomPropertyType && propertyType === pt
                                ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                                : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                            )}
                          >
                            {pt}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomPropertyType(true);
                            if (customPropertyTypeInput) setPropertyType(customPropertyTypeInput);
                          }}
                          className={cn(
                            'px-3 py-1.5 rounded-chip text-xs font-medium border transition-colors',
                            isCustomPropertyType
                              ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                              : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                          )}
                        >
                          ✏️ Manual Entry
                        </button>
                      </div>
                      {isCustomPropertyType && (
                        <div className="pt-1">
                          <input
                            type="text"
                            placeholder="Type custom configuration (e.g. 5BHK Penthouse, 3.5BHK Banglow, Farmhouse)..."
                            value={customPropertyTypeInput}
                            onChange={(e) => {
                              setCustomPropertyTypeInput(e.target.value);
                              setPropertyType(e.target.value || 'Custom');
                            }}
                            className="w-full h-9 px-3 rounded-input border border-gold/50 bg-surface text-xs text-ink placeholder:text-muted-text/60 focus:outline-none focus:ring-1 focus:ring-gold font-mono"
                            autoFocus
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Carpet Area (Sq Ft)"
                        type="number"
                        value={carpetArea}
                        onChange={(e) => handleCarpetAreaChange(e.target.value)}
                      />
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                          Project Scope
                        </label>
                        <select
                          value={projectType}
                          onChange={(e) => setProjectType(e.target.value as ProjectType)}
                          className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                        >
                          {PROJECT_TYPES.map((pj) => (
                            <option key={pj} value={pj}>
                              {pj}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4 animate-in fade-in">
                    <p className="text-xs text-muted-text uppercase tracking-wider font-semibold">
                      Step 3: Budget & Aesthetic Preferences
                    </p>
                    <Input
                      label="Style / Design Preference"
                      placeholder="e.g. Japandi Minimal, Fluted Teak & Brass"
                      value={stylePreference}
                      onChange={(e) => setStylePreference(e.target.value)}
                    />
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                          Mandate Budget / Price (₹)
                        </label>
                        <span className="text-xs font-mono font-bold text-gold">
                          ₹{(budget / 100000).toFixed(2)} Lakhs
                        </span>
                      </div>

                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gold">₹</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={manualBudgetInput}
                          onChange={(e) => handleManualBudgetChange(e.target.value)}
                          placeholder="Enter manual amount in ₹ (e.g. 2500000)"
                          className="w-full h-10 pl-7 pr-20 rounded-input border border-border bg-surface text-xs font-mono font-bold text-ink focus:border-gold focus:outline-none"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10.5px] font-mono text-muted-text">
                          INR (₹)
                        </span>
                      </div>

                      <input
                        type="range"
                        min="500000"
                        max="30000000"
                        step="100000"
                        value={budget}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setBudget(val);
                          setManualBudgetInput(val.toString());
                        }}
                        className="w-full accent-gold cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-muted-text font-mono">
                        <span>₹5L</span>
                        <span>₹1Cr</span>
                        <span>₹3Cr+</span>
                      </div>

                      {/* Presets in Step 3 */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] text-muted-text font-mono mr-1">Presets:</span>
                        {BUDGET_PRESETS.map((p) => (
                          <button
                            type="button"
                            key={p.value}
                            onClick={() => handlePresetBudget(p.value)}
                            className={cn(
                              'px-2.5 py-1 rounded-chip text-xs font-medium border transition-colors',
                              budget === p.value
                                ? 'bg-ink text-gold border-gold font-bold shadow-xs'
                                : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                            )}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                        Requirements / Notes
                      </label>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Special client requests (e.g. island kitchen, concealed AC, Italian marble)..."
                        className="rounded-input border border-border bg-surface p-2.5 text-xs text-ink focus:border-bronze focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4 animate-in fade-in">
                    <p className="text-xs text-muted-text uppercase tracking-wider font-semibold">
                      Step 4: Source & Assignment
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                          Lead Type / Source
                        </label>
                        <select
                          value={isCustomSource ? '__custom__' : source}
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setIsCustomSource(true);
                            } else {
                              setIsCustomSource(false);
                              setSource(e.target.value as LeadSource);
                            }
                          }}
                          className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                        >
                          {SOURCES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                          <option value="__custom__">+ Other / Custom Lead Type (Manual)</option>
                        </select>
                        {isCustomSource && (
                          <input
                            type="text"
                            placeholder="Type custom lead type (e.g. Property Expo)..."
                            value={customSourceInput}
                            onChange={(e) => setCustomSourceInput(e.target.value)}
                            className="h-9 mt-1 rounded-input border border-gold bg-surface px-3 text-xs text-ink font-mono focus:outline-none animate-in fade-in"
                            autoFocus
                          />
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                          Assign Consultant
                        </label>
                        <select
                          value={assignedTo}
                          onChange={(e) => setAssignedTo(e.target.value)}
                          className="h-10 rounded-input border border-border bg-surface px-3 text-xs text-ink"
                        >
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.role})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
                        Lead Temperature
                      </label>
                      <div className="flex gap-2">
                        {(['hot', 'warm', 'cold'] as LeadTemperature[]).map((t) => (
                          <button
                            type="button"
                            key={t}
                            onClick={() => setTemperature(t)}
                            className={cn(
                              'flex-1 h-10 rounded-input text-xs font-medium uppercase border transition-colors',
                              temperature === t
                                ? 'bg-ink text-background border-ink'
                                : 'border-border text-muted-text hover:bg-surface-subtle'
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer Controls */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-t border-border/80 bg-surface-subtle/40 shrink-0">
            {mode === 'quick' ? (
              <>
                <Button type="button" variant="outline" size="sm" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Create Lead
                </Button>
              </>
            ) : (
              <>
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setStep((s) => (s - 1) as any)}
                  >
                    Back
                  </Button>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={handleClose}>
                    Cancel
                  </Button>
                )}

                {step < 4 ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (step === 1) {
                        if (!name.trim() || !phone.trim()) {
                          toast.error('Name and Phone are required to proceed');
                          return;
                        }
                        if (!isValidIndianPhone(phone)) {
                          toast.error('Phone number must have +91 and strictly 10 digits only');
                          return;
                        }
                      }
                      setStep((s) => (s + 1) as any);
                    }}
                  >
                    Continue <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" size="sm">
                    Complete & Save
                  </Button>
                )}
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
