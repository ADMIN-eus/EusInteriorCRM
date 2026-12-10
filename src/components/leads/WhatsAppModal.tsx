import React, { useState } from 'react';
import { Lead } from '@/types';
import { Button } from '../ui/button';
import { X, Send, MessageSquare, ExternalLink } from 'lucide-react';
import { useLeadStore } from '@/store/useLeadStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePermission } from '@/hooks/usePermission';
import { getVisiblePhone } from '@/lib/phoneMasking';
import { toast } from 'sonner';

interface WhatsAppModalProps {
  lead: Lead | null;
  isOpen: boolean;
  onClose: () => void;
}

export function WhatsAppModal({ lead, isOpen, onClose }: WhatsAppModalProps) {
  const { currentUser } = useAuthStore();
  const { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers } = usePermission();
  const { addActivity, updateLead } = useLeadStore();

  const [customMessage, setCustomMessage] = useState('');
  const [selectedTemplateIndex, setSelectedTemplateIndex] = useState(0);

  if (!isOpen || !lead) return null;

  const { isMasked } = getVisiblePhone(lead, currentUser, { isAdmin, isOwner, phoneVisibility, canViewOtherNumbers });

  const templates = [
    {
      title: '⚡ Instant Welcome & Portfolio (Meta/Google Ads)',
      text: `Hello ${lead.name}, thank you for inquiring with EUS Interior Studio for your ${lead.propertyType} in ${lead.locality || 'Pune'}! I am ${currentUser.name}, your dedicated interior design consultant. We specialize in bespoke turnkey homes, factory precision modular joinery, and transparent BOQ pricing. Are you available for a quick 5-minute call today to discuss your floor plan and timeline? — EUS Interior Studio (www.eusinterior.in)`,
    },
    {
      title: 'Baner Studio & VR Walkthrough',
      text: `Hello ${lead.name}, greetings from EUS Interior Pune! We have prepared your bespoke 3D layout & moodboard for your ${lead.propertyType} in ${lead.locality}. We would be delighted to host you for a material presentation & design walkthrough at our Baner Studio. Would this Thursday or Saturday afternoon suit your schedule? — ${currentUser.name}, EUS Interior Pune`,
    },
    {
      title: 'Pune Site Laser Scan Confirmation',
      text: `Dear ${lead.name}, confirming our site measurement visit with our senior design team for your ${lead.propertyType} in ${lead.locality}. Our site survey team will arrive on time with all required equipment. Looking forward to meeting you! — ${currentUser.name}, EUS Interior Pune`,
    },
    {
      title: 'Diwali Griha Pravesh Timeline',
      text: `Dear ${lead.name}, tracking your festive Griha Pravesh target: our modular precision line and on-site team have aligned all milestones to ensure handover with complete peace of mind. Sharing our website: https://www.eusinterior.in — ${currentUser.name}`,
    },
    {
      title: 'BOQ & Material Selection Review',
      text: `Dear ${lead.name}, hope you had a chance to review the room-wise BOQ proposal sent for your ${lead.propertyType} in ${lead.locality}. We have specified genuine premium joinery with IS 303 (BWP) / IS 710 (Marine) grade plywood and selected architectural finishes. Let us know when we can walk you through the details. Warm regards, ${currentUser.name}, EUS Interior Pune`,
    },
    {
      title: 'Gentle Follow-Up & Check-In',
      text: `Hi ${lead.name}, hope you are doing well! Following up on our recent conversation regarding the interior execution for your ${lead.propertyType} at ${lead.locality}. Have you had a chance to review our design proposal? Please let me know if you would like any customizations or floor plan modifications. — ${currentUser.name}, EUS Interior Studio`,
    },
    {
      title: 'सस्नेह नमस्कार (Marathi / English)',
      text: `सस्नेह नमस्कार ${lead.name}! EUS Interior Pune कडून आपले मनःपूर्वक स्वागत. आपल्या ${lead.locality} येथील ${lead.propertyType} घराच्या इंटेरियर डिझाईनसाठी आम्ही खास 3D संकल्पना तयार केली आहे. सविस्तर चर्चेसाठी आपल्या सोयीनुसार कधी संपर्क करावा? — ${currentUser.name}, EUS Interior Pune`,
    },
  ];

  const activeMessage = customMessage || templates[selectedTemplateIndex]?.text || '';

  const handleSendWhatsApp = () => {
    if (isMasked) {
      toast.error('Contact Locked', {
        description: 'This lead is assigned to another sales member, so the full phone number cannot be accessed.',
      });
      return;
    }
    // Format phone to international digits without spaces/plus for wa.me
    const cleanPhone = (lead.whatsappNumber || lead.phone).replace(/[^0-9]/g, '');
    const finalPhone = cleanPhone.startsWith('91') && cleanPhone.length > 10 ? cleanPhone : `91${cleanPhone.slice(-10)}`;
    const encodedText = encodeURIComponent(activeMessage);
    const waUrl = `https://wa.me/${finalPhone}?text=${encodedText}`;

    // Open WhatsApp in new tab
    window.open(waUrl, '_blank');

    // Update SLA first touch timestamp if not set
    const now = new Date();
    const createdTime = new Date(lead.createdAt || Date.now()).getTime();
    const elapsedMins = Math.max(1, Math.floor((now.getTime() - createdTime) / (1000 * 60)));

    if (!lead.firstContactedAt) {
      updateLead(lead.id, {
        firstContactedAt: now.toISOString(),
        firstResponseMinutes: elapsedMins,
        latestRemarkSummary: `WhatsApp: ${templates[selectedTemplateIndex]?.title || 'Custom Message'}`,
        lastInteractionOutcome: 'WhatsApp Outreach Initiated',
      });
    } else {
      updateLead(lead.id, {
        latestRemarkSummary: `WhatsApp: ${templates[selectedTemplateIndex]?.title || 'Custom Message'}`,
        lastInteractionOutcome: 'WhatsApp Outreach Initiated',
      });
    }

    // Log in activity timeline
    addActivity(lead.id, {
      type: 'whatsapp',
      userId: currentUser.id,
      userName: currentUser.name,
      outcome: `WhatsApp sent: "${templates[selectedTemplateIndex]?.title || 'Custom Message'}"`,
      remark: activeMessage,
    });

    toast.success('WhatsApp conversation initiated and logged.');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-lg bg-surface border border-border rounded-card shadow-elevated overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#25D366]/10 text-[#25D366] flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-semibold text-base text-ink">
                WhatsApp Dispatch: {lead.name}
              </h3>
              <p className="text-[11px] text-muted-text">{lead.phone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded text-muted-text hover:text-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
          {/* Templates list */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-semibold tracking-wider text-muted-text block">
              Curated Studio Message Templates
            </label>
            <div className="grid grid-cols-2 gap-2">
              {templates.map((tpl, i) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => {
                    setSelectedTemplateIndex(i);
                    setCustomMessage('');
                  }}
                  className={`p-2.5 rounded-input border text-left transition-colors ${
                    selectedTemplateIndex === i && !customMessage
                      ? 'bg-bronze/10 border-bronze font-medium text-ink'
                      : 'border-border bg-surface hover:bg-surface-subtle text-muted-text'
                  }`}
                >
                  <p className="font-semibold text-ink truncate">{tpl.title}</p>
                  <p className="text-[10px] text-muted-text line-clamp-1 mt-0.5">{tpl.text}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Message Preview & Edit */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase font-semibold tracking-wider text-muted-text">
                Message Preview (Editable)
              </label>
              <span className="text-[10px] text-muted-text font-mono">
                {activeMessage.length} characters
              </span>
            </div>
            <textarea
              rows={5}
              value={activeMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full rounded-input border border-border bg-surface p-3 text-xs text-ink leading-relaxed focus:outline-none focus:border-bronze"
            />
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-border/80 bg-surface-subtle/40">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleSendWhatsApp}
            disabled={isMasked}
            className="bg-[#25D366] hover:bg-[#20ba59] text-white disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5 mr-1.5" />
            {isMasked ? 'Number Masked (Other Member Lead)' : 'Send via WhatsApp Web / App'}
          </Button>
        </div>
      </div>
    </div>
  );
}
