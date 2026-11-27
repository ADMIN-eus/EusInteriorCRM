import { Lead, Project, ProjectMilestone, PaymentScheduleItem, SiteUpdate } from '@/types';
import { useProjectStore } from '@/store/useProjectStore';
import { useLeadStore } from '@/store/useLeadStore';
import { formatISO, addDays } from 'date-fns';
import { toast } from 'sonner';

/**
 * Converts a qualified interior design lead into an active execution project
 * upon booking confirmation / token payment.
 */
export function convertLeadToProject(
  lead: Lead,
  actor: { id: string; name: string },
  customTokenAmount?: number
): Project {
  const now = new Date();
  const nowIso = formatISO(now);

  const budget = lead.budget || 2000000;
  const tokenAmt = customTokenAmount || Math.round(budget * 0.05); // 5% confirmation token

  // 1. Generate 6 Standard Interior Milestones
  const milestones: ProjectMilestone[] = [
    {
      id: `m-${Date.now()}-1`,
      title: 'Architectural Concept & 3D Render Sign-Off',
      phase: 'Design',
      targetDate: formatISO(addDays(now, 14), { representation: 'date' }),
      status: 'in_progress',
      deliverables: ['Moodboards', 'Floor Layouts', '3D Walkthrough Renders', 'Hardware Specifications'],
    },
    {
      id: `m-${Date.now()}-2`,
      title: 'GFC Working Drawings & Material Sample Approvals',
      phase: 'Design',
      targetDate: formatISO(addDays(now, 28), { representation: 'date' }),
      status: 'pending',
      deliverables: ['Good-for-Construction CAD Drawings', 'Laminate / Veneer / PU swatches', 'Electrical layout'],
    },
    {
      id: `m-${Date.now()}-3`,
      title: 'Chakan MIDC Factory Modular Carcass & Shutter Production',
      phase: 'Factory Production',
      targetDate: formatISO(addDays(now, 55), { representation: 'date' }),
      status: 'pending',
      deliverables: ['CNC Cutting & Edge-banding', 'Acrylic / PU finish curing', 'Factory quality control check'],
    },
    {
      id: `m-${Date.now()}-4`,
      title: 'On-Site Civil, False Ceiling & Electrical Fit-Out',
      phase: 'Site Execution',
      targetDate: formatISO(addDays(now, 60), { representation: 'date' }),
      status: 'pending',
      deliverables: ['Gyproc POP false ceiling', 'Wiring & conduit prep', 'Bathroom plumbing & tile cutting'],
    },
    {
      id: `m-${Date.now()}-5`,
      title: 'Modular Assembly, Countertop & Royale Paint Finishing',
      phase: 'Finishing',
      targetDate: formatISO(addDays(now, 80), { representation: 'date' }),
      status: 'pending',
      deliverables: ['Kitchen & wardrobe carcass installation', 'Quartz countertop fitment', 'Asian Paints Royale emulsion'],
    },
    {
      id: `m-${Date.now()}-6`,
      title: 'Snag-List Closure, Deep Clean & Griha Pravesh Handover',
      phase: 'Handover',
      targetDate: formatISO(addDays(now, 90), { representation: 'date' }),
      status: 'pending',
      deliverables: ['Zero-snag sign-off sheet', '5-year structural warranty certificate', 'Studio gift hamper & keys'],
    },
  ];

  // 2. Generate Payment Milestones (5% - 50% - 40% - 5%)
  const payments: PaymentScheduleItem[] = [
    {
      id: `pay-${Date.now()}-1`,
      stageName: '1. Confirmation & Project Execution (5%)',
      amount: tokenAmt,
      percent: 5,
      dueDate: formatISO(now, { representation: 'date' }),
      status: 'received',
      paidDate: nowIso,
      referenceNo: `EUS-REC-${Math.floor(1000 + Math.random() * 9000)}`,
      paymentMode: 'NEFT / RTGS',
    },
    {
      id: `pay-${Date.now()}-2`,
      stageName: '2. Factory Modular Production & Procurement (50%)',
      amount: Math.round(budget * 0.5),
      percent: 50,
      dueDate: formatISO(addDays(now, 28), { representation: 'date' }),
      status: 'pending',
    },
    {
      id: `pay-${Date.now()}-3`,
      stageName: '3. Site Delivery & Fit-Out Installation (40%)',
      amount: Math.round(budget * 0.4),
      percent: 40,
      dueDate: formatISO(addDays(now, 55), { representation: 'date' }),
      status: 'pending',
    },
    {
      id: `pay-${Date.now()}-4`,
      stageName: '4. Final Handover & Keys (5%)',
      amount: Math.round(budget * 0.05),
      percent: 5,
      dueDate: formatISO(addDays(now, 90), { representation: 'date' }),
      status: 'pending',
    },
  ];

  // 3. Assemble New Project Record
  const newProject: Project = {
    id: `proj-${Date.now()}`,
    leadId: lead.id,
    leadCode: lead.leadCode,
    clientName: lead.name,
    clientPhone: lead.phone,
    location: `${lead.locality}, Pune`,
    propertyType: lead.propertyType,
    carpetArea: lead.carpetArea || 1000,
    contractValue: budget,
    tokenReceived: tokenAmt,
    totalPaid: tokenAmt,
    status: 'planning',
    progressPercent: 10,
    leadDesigner: lead.assignedDesignerId || lead.assignedTo,
    siteEngineer: 'user-2',
    startDate: formatISO(now, { representation: 'date' }),
    targetHandoverDate: formatISO(addDays(now, 90), { representation: 'date' }),
    milestones,
    payments,
    checklist: [
      { id: 'chk-1', item: 'Society permission letter & civil deposit submitted', checked: true, category: 'Permits' },
      { id: 'chk-2', item: 'Floor protection sheets laid across flat', checked: false, category: 'Site Prep' },
      { id: 'chk-3', item: 'Laser dimension audit confirmed by factory manager', checked: false, category: 'Measurement' },
      { id: 'chk-4', item: 'Material delivery inspection on site', checked: false, category: 'Procurement' },
      { id: 'chk-5', item: 'Snagging audit by QC Engineer', checked: false, category: 'Quality Control' },
    ],
    siteUpdates: [
      {
        id: `su-${Date.now()}`,
        date: nowIso,
        title: 'Project Commissioned',
        author: actor.name,
        stage: 'Planning',
        tags: ['Token Received', 'Site Prep'],
        note: `Project officially initiated with ₹${(tokenAmt / 100000).toFixed(1)}L booking token. Concept phase underway.`,
      },
    ],
  };

  // 4. Save to Project Store & Update Lead Store
  useProjectStore.getState().addProject(newProject);

  useLeadStore.getState().changeLeadStage(lead.id, 'booking_token', actor, {
    tokenAmount: tokenAmt,
    tokenPaymentMode: 'NEFT / RTGS',
    expectedStartDate: newProject.startDate,
  });

  useLeadStore.getState().addActivity(lead.id, {
    type: 'payment',
    userId: actor.id,
    userName: actor.name,
    outcome: 'Booking Token Received & Project Commissioned',
    remark: `Transferred to active execution project ${newProject.id}. ₹${(tokenAmt / 100000).toFixed(1)}L token verified.`,
  });

  toast.success(`🎉 Converted ${lead.name} to Active Execution Project!`);
  return newProject;
}
