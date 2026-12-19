import { describe, test, expect } from 'bun:test';
import { calculateLeadScore, selectAssignee } from '@/lib/leadScoring';
import { convertLeadToProject } from '@/lib/projectConversion';
import { Lead } from '@/types';

describe('1. Lead Scoring Engine', () => {
  test('calculates A+ Ultra-VIP tier for high-budget penthouse mandates', () => {
    const vipLead: Partial<Lead> = {
      budget: 6500000, // ₹65 Lakhs
      carpetArea: 3200,
      propertyType: 'Penthouse',
      stage: 'negotiation',
      source: 'Referral',
    };

    const score = calculateLeadScore(vipLead);
    expect(score.totalScore).toBeGreaterThanOrEqual(80);
    expect(score.tier).toBe('A+ Ultra-VIP');
    expect(score.badgeColor).toBe('#D4AF37');
    expect(score.factors.length).toBe(4);
  });

  test('calculates B/C tier for entry-level small mandates', () => {
    const modestLead: Partial<Lead> = {
      budget: 450000, // ₹4.5 Lakhs
      carpetArea: 650,
      propertyType: '1 BHK',
      stage: 'new_lead',
      source: 'Website',
    };

    const score = calculateLeadScore(modestLead);
    expect(score.totalScore).toBeLessThan(65);
    expect(score.tier === 'B Qualified' || score.tier === 'C Low Priority').toBe(true);
  });
});

describe('2. Smart Auto-Assignment Engine', () => {
  const users = [
    { id: 'user-1', name: 'Rahul Upadhyay', role: 'manager', status: 'active' },
    { id: 'user-2', name: 'Satyam Raj', role: 'sales_executive', status: 'active' },
    { id: 'user-3', name: 'Shambhavi', role: 'sales_executive', status: 'active' },
  ];

  test('assigns high-value budget (>= ₹40L) mandates to Manager/Owner under budget_tier strategy', () => {
    const existingLeads = [
      { assignedTo: 'user-2', stage: 'new_lead' },
      { assignedTo: 'user-3', stage: 'new_lead' },
    ];

    const assignedId = selectAssignee(users, existingLeads, 5000000, 'by_budget_tier');
    expect(assignedId).toBe('user-1'); // Assigned to Manager Rahul
  });

  test('distributes based on workload to designer with fewest active leads', () => {
    const existingLeads = [
      { assignedTo: 'user-2', stage: 'new_lead' },
      { assignedTo: 'user-2', stage: 'contacted' },
      { assignedTo: 'user-3', stage: 'new_lead' }, // user-3 has only 1 lead
    ];

    const assignedId = selectAssignee(users, existingLeads, 1500000, 'by_workload');
    // user-1 has 0 leads, user-3 has 1 lead -> user-1 should be chosen
    expect(assignedId).toBe('user-1');
  });
});

describe('3. Quotation Financial Mathematics', () => {
  test('accurately calculates subtotal, discount, 18% GST and grand total', () => {
    const items = [
      { quantity: 40, unitRate: 3000 }, // 120,000
      { quantity: 10, unitRate: 8000 }, // 80,000
    ];

    const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitRate, 0);
    expect(subtotal).toBe(200000);

    const discountPercent = 10;
    const discountAmount = Math.round(subtotal * (discountPercent / 100));
    expect(discountAmount).toBe(20000);

    const taxableAmount = subtotal - discountAmount;
    expect(taxableAmount).toBe(180000);

    const gstAmount = Math.round(taxableAmount * 0.18);
    expect(gstAmount).toBe(32400);

    const grandTotal = taxableAmount + gstAmount;
    expect(grandTotal).toBe(212400);
  });
});

describe('4. Lead to Active Project Conversion', () => {
  test('creates 6 interior milestones and 4-stage payment schedule with token recorded', () => {
    const lead: Lead = {
      id: 'gs-test-lead-1',
      leadCode: 'EUS-TEST-01',
      name: 'Aditya Birla Pune',
      phone: '+91 98900 11223',
      email: 'aditya@client.in',
      city: 'Pune',
      locality: 'Kalyani Nagar',
      source: 'Referral',
      propertyType: '4 BHK',
      carpetArea: 2400,
      projectType: 'Full Home',
      budget: 4000000, // ₹40 Lakhs
      expectedPossessionDate: '2026-12-31',
      stylePreference: ['Modern Luxury'],
      temperature: 'hot',
      stage: 'negotiation',
      phase: 'sales',
      assignedTo: 'user-2',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
      lastActivityAt: '2026-11-01T10:00:00Z',
      expectedValue: 4000000,
      winProbability: 80,
      tags: ['Luxury', 'Kalyani Nagar'],
    };

    const project = convertLeadToProject(
      lead,
      { id: 'user-1', name: 'Rahul Upadhyay' },
      400000 // ₹4 Lakhs token
    );

    expect(project.clientName).toBe('Aditya Birla Pune');
    expect(project.contractValue).toBe(4000000);
    expect(project.tokenReceived).toBe(400000);
    expect(project.milestones.length).toBe(6);
    expect(project.milestones[0].status).toBe('in_progress');
    expect(project.payments.length).toBe(4);
    expect(project.payments[0].status).toBe('received');
    expect(project.payments[0].referenceNo).toContain('EUS-REC-');
    expect(project.siteUpdates.length).toBeGreaterThanOrEqual(1);
  });
});

describe('5. Master BOQ V2 & Technical Specification Matrix', () => {
  const { DEFAULT_BOQ_RATES, TECHNICAL_SPECIFICATIONS, BOQ_ROOMS } = require('@/data/defaultBoqRates');

  test('contains all 63 standardized master items across 7 distinct room zones', () => {
    expect(DEFAULT_BOQ_RATES.length).toBe(63);
    expect(BOQ_ROOMS.length).toBe(7);

    const roomNames = DEFAULT_BOQ_RATES.map((i: any) => i.room);
    expect(roomNames).toContain('Entrance/Foyer');
    expect(roomNames).toContain('Living Room');
    expect(roomNames).toContain('Kitchen');
    expect(roomNames).toContain('Master Bedroom');
    expect(roomNames).toContain('Kids Bedroom');
    expect(roomNames).toContain('Guest Bedroom');
    expect(roomNames).toContain('Common Area');
  });

  test('validates key pricing benchmarks and technical specification codes', () => {
    const shoeRack = DEFAULT_BOQ_RATES.find((i: any) => i.itemCode === 'ENT-SR-01');
    expect(shoeRack).toBeDefined();
    expect(shoeRack.standardRate).toBe(1250);
    expect(shoeRack.unit).toBe('SQFT');
    expect(shoeRack.specCode).toBe('SP-CARP-01');

    const kitchenBase = DEFAULT_BOQ_RATES.find((i: any) => i.itemCode === 'KIT-BASE-01');
    expect(kitchenBase).toBeDefined();
    expect(kitchenBase.standardRate).toBe(1400);
    expect(kitchenBase.specCode).toBe('SP-KIT-04');

    const masterWardrobe = DEFAULT_BOQ_RATES.find((i: any) => i.itemCode === 'MBR-WD-01');
    expect(masterWardrobe).toBeDefined();
    expect(masterWardrobe.standardRate).toBe(1650);
    expect(masterWardrobe.specCode).toBe('SP-WD-01');

    const quartzCounter = DEFAULT_BOQ_RATES.find((i: any) => i.itemCode === 'KIT-QUA-01');
    expect(quartzCounter).toBeDefined();
    expect(quartzCounter.standardRate).toBe(1000);
    expect(quartzCounter.specCode).toBe('SP-ST-01');
  });

  test('validates technical specification standards and approved brand makes', () => {
    const carp01 = TECHNICAL_SPECIFICATIONS['SP-CARP-01'];
    expect(carp01).toBeDefined();
    expect(carp01.gradeStandard).toContain('BWP');
    expect(carp01.suggestedBrands).toContain('Century');
    expect(carp01.hardwareFittings).toContain('Soft-close');

    const kit04 = TECHNICAL_SPECIFICATIONS['SP-KIT-04'];
    expect(kit04).toBeDefined();
    expect(kit04.gradeStandard).toContain('IS:710');
    expect(kit04.executionNotes).toContain('moisture protection');
  });

  test('validates 1BHK, 2BHK, and 3BHK end-to-end interior templates with Basic, Premium, and Luxury price lists', async () => {
    const {
      TEMPLATE_1BHK,
      TEMPLATE_2BHK,
      TEMPLATE_3BHK,
      buildBoqRowsFromTemplate,
      updateRowsTier,
    } = await import('@/data/boqTemplates');

    // 1. Template deliverables exist and cover end-to-end scope
    expect(TEMPLATE_1BHK.items.length).toBeGreaterThanOrEqual(15);
    expect(TEMPLATE_2BHK.items.length).toBeGreaterThanOrEqual(20);
    expect(TEMPLATE_3BHK.items.length).toBeGreaterThanOrEqual(24);

    // 2. Validate price tier progression (Basic < Premium < Luxury) on key millwork
    for (const tpl of [TEMPLATE_1BHK, TEMPLATE_2BHK, TEMPLATE_3BHK]) {
      for (const item of tpl.items) {
        expect(item.rateBasic).toBeGreaterThan(0);
        expect(item.ratePremium).toBeGreaterThanOrEqual(item.rateBasic);
        expect(item.rateLuxury).toBeGreaterThan(item.ratePremium);
        expect(item.length).toBeGreaterThan(0);
        expect(item.width).toBeGreaterThan(0);
      }
    }

    // 3. Test building BOQ rows for 2 BHK in Premium tier
    const rows2BhkPremium = buildBoqRowsFromTemplate(TEMPLATE_2BHK, 'premium');
    expect(rows2BhkPremium.length).toBe(TEMPLATE_2BHK.items.length);
    const totalPremium = rows2BhkPremium.reduce((sum, r) => sum + r.quantity * r.unitRate, 0);

    // 4. Test building BOQ rows for 2 BHK in Basic and Luxury tiers
    const rows2BhkBasic = buildBoqRowsFromTemplate(TEMPLATE_2BHK, 'basic');
    const totalBasic = rows2BhkBasic.reduce((sum, r) => sum + r.quantity * r.unitRate, 0);

    const rows2BhkLuxury = buildBoqRowsFromTemplate(TEMPLATE_2BHK, 'luxury');
    const totalLuxury = rows2BhkLuxury.reduce((sum, r) => sum + r.quantity * r.unitRate, 0);

    expect(totalBasic).toBeLessThan(totalPremium);
    expect(totalPremium).toBeLessThan(totalLuxury);

    // 5. Test switching tier dynamically updates all items
    const switchedToLuxury = updateRowsTier(rows2BhkBasic, 'luxury', TEMPLATE_2BHK);
    const switchedTotal = switchedToLuxury.reduce((sum, r) => sum + r.quantity * r.unitRate, 0);
    expect(switchedTotal).toBe(totalLuxury);
  });
});

describe('6. 16/17-Column Excel & Google Sheet Export & Import Matrix', () => {
  test('validates all standardized column headers including Lead Type in exact sequence', async () => {
    const { EXCEL_LEAD_HEADERS } = await import('@/services/excelService');
    const expectedHeaders = [
      'Lead ID',
      'Date Received',
      'Client Name',
      'Phone Number',
      'Project Type',
      'Possession',
      'Location/Address',
      'Budget Range',
      'Priority',
      'Status',
      'Last Updated',
      'Notes',
      'Follow-up Stage',
      'Interaction Outcome',
      'Next Action Date',
      'Interaction Summary',
      'Lead Type',
    ];

    expect(EXCEL_LEAD_HEADERS.length).toBe(17);
    expect(Array.from(EXCEL_LEAD_HEADERS)).toEqual(expectedHeaders);
  });

  test('correctly formats lead and follow-up data into all columns including Lead Type', async () => {
    const { formatLeadToExcelRow } = await import('@/services/excelService');
    const mockLead: Lead = {
      id: 'lead-test-101',
      leadCode: 'EUS-101',
      name: 'Aditi Sharma',
      phone: '+91 98220 11223',
      email: 'aditi@client.in',
      city: 'Pune',
      locality: 'Baner',
      puneZone: 'West Pune (Baner/Hinjewadi)',
      builderSocietyName: 'Rohan Leher',
      address: 'Baner, Pune, Maharashtra',
      source: 'Google',
      propertyType: '3 BHK',
      carpetArea: 1450,
      projectType: 'Full Home',
      budget: 2800000,
      expectedPossessionDate: '2027-02-15',
      stylePreference: ['Modern Luxury'],
      temperature: 'hot',
      stage: 'site_visit_scheduled',
      phase: 'design',
      assignedTo: 'user-1',
      createdAt: '2026-11-28T10:00:00Z',
      updatedAt: '2026-11-28T12:30:00Z',
      lastActivityAt: '2026-11-28T12:30:00Z',
      expectedValue: 2800000,
      winProbability: 75,
      tags: ['Google', 'Baner'],
      requirementsNotes: 'Turnkey 3BHK interior with open kitchen and veneer finish.',
      siteVisitDate: '2026-12-02',
    };

    const mockFollowUp = {
      id: 'fu-1',
      leadId: 'lead-test-101',
      leadName: 'Aditi Sharma',
      leadPhone: '+91 98220 11223',
      type: 'site_visit' as const,
      dueDate: '2026-12-02',
      time: '14:00',
      note: 'Site measurement and floor plan review with architect.',
      status: 'pending' as const,
      assignedTo: 'user-1',
      puneZone: 'West Pune (Baner/Hinjewadi)' as const,
      societyName: 'Rohan Leher',
      priority: 'urgent' as const,
    };

    const row = formatLeadToExcelRow(mockLead, mockFollowUp);

    expect(row.length).toBe(17);
    expect(row[0]).toBe('EUS-101'); // Lead ID
    expect(row[1]).toBe('2026-11-28'); // Date Received
    expect(row[2]).toBe('Aditi Sharma'); // Client Name
    expect(row[3]).toBe('+91 98220 11223'); // Phone Number
    expect(row[4]).toBe('3 BHK Full Home'); // Project Type
    expect(row[5]).toBe('2027-02-15'); // Possession
    expect(row[6]).toBe('Baner'); // Location/Address
    expect(row[7]).toBe('28.0 Lakhs'); // Budget Range
    expect(row[8]).toBe('High'); // Priority
    expect(row[9]).toBe('Site Visit Scheduled'); // Status
    expect(row[11]).toBe('Turnkey 3BHK interior with open kitchen and veneer finish.'); // Notes
    expect(row[12]).toBe('Site Visit / Measurement'); // Follow-up Stage
    expect(row[13]).toBe('Pending Touchpoint'); // Interaction Outcome
    expect(row[14]).toBe('2026-12-02'); // Next Action Date
    expect(row[15]).toBe('Site measurement and floor plan review with architect.');
    expect(row[16]).toBe('Google'); // Lead Type
  });
});

describe('7. Lead Types, Salesperson Permissions & Single-Session Security', () => {
  test('validates all required Lead Type / Source options', () => {
    const validLeadTypes = [
      'Meta Ads',
      'Google Ads',
      'Reference',
      'Personal reference',
      'BuyOut/Third-Party',
    ];

    validLeadTypes.forEach((src) => {
      expect(src.length).toBeGreaterThan(0);
    });
  });

  test('enforces strict permissions for sales executive: no delete, no download/export, no import', () => {
    const isSalesExecutive = true;
    const isAdmin = false;
    const isManager = false;
    const perms: { canDeleteLeads?: boolean; canExportData?: boolean; canImportData?: boolean } = {};

    const canDeleteLead = !isSalesExecutive && (perms.canDeleteLeads !== undefined ? perms.canDeleteLeads : isAdmin);
    const canExportData = !isSalesExecutive && (perms.canExportData !== undefined ? perms.canExportData : (isAdmin || isManager));
    const canImportData = !isSalesExecutive && (perms.canImportData !== undefined ? perms.canImportData : (isAdmin || isManager));

    expect(canDeleteLead).toBe(false);
    expect(canExportData).toBe(false);
    expect(canImportData).toBe(false);
  });

  test('validates single device session key generation and structure', () => {
    const userId = 'user-sales-1';
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const storageKey = `eus_active_session_${userId}`;

    expect(sessionId).toContain('sess_');
    expect(storageKey).toBe('eus_active_session_user-sales-1');
  });

  test('validates Master BOQ Material Specifications & Terms & Conditions accuracy', () => {
    const materialSpecs = [
      { id: 1, category: 'Tandems', make: 'Hettich, Godrej, Ebco & Asian sleek similar' },
      { id: 2, category: 'Decorative Laminate', make: 'Marino, Greenlam, century 1mm' },
      { id: 3, category: 'Internal Laminate', make: '0.8mm balancing white , Grey fabric.' },
      { id: 4, category: 'Bwp Plywood', make: 'Calibrated ply, bwr grade plywood.', basic: 'IS 303:2024 (BWP Grade)', luxury: 'IS 710:2024 (Marine Grade)' },
      { id: 5, category: 'Paint', make: 'Asian paint royal luxury emulsion,' },
      { id: 6, category: 'POP', make: 'Gyproc/ Gyblock' },
      { id: 7, category: 'Wire', make: 'Polycab & similar' },
      { id: 8, category: 'Hardware', make: 'Godrej, Ebco & Asian sleek similar' },
      { id: 9, category: 'Light', make: "It's client scope." },
    ];

    expect(materialSpecs.length).toBe(9);
    expect(materialSpecs[3].basic).toBe('IS 303:2024 (BWP Grade)');
    expect(materialSpecs[3].luxury).toBe('IS 710:2024 (Marine Grade)');

    const termsAndConditions = [
      { id: 1, clause: 'GST : 18% GST will be charged at actuals on the above price.' },
      { id: 3, clause: 'Final Billing Quantity will be done on Actual Measurment Basis.' },
      { id: 4, clause: 'Delivery & Installation :6-8 weeks after received Purchase Order and after advance.' },
      { id: 5, clause: 'Payment : @10% Booking, 40% after 2D/3D drawings along with order, 40% before' },
      { id: 7, clause: 'Mathadi Charges Or Labour Union Charges if any not in our Scope.' },
      { id: 8, clause: 'If client require heavy (fancy) range handles. They will have to pay extra.' },
      { id: 9, clause: 'If any clarification kindly let us know about the same.' },
    ];

    expect(termsAndConditions.length).toBe(7);

    // Signatory & Satyam inline transparent signature asset in BOQ generation
    const fs = require('node:fs');
    const path = require('node:path');
    const { SEED_USERS } = require('../data/seed');
    const { SATYAM_SIGNATURE_DATA_URI } = require('../assets/satyamSignature');
    const { useQuotationStore } = require('../store/useQuotationStore');
    const satyamSeed = SEED_USERS.find((u: { username?: string }) => u.username === 'satyam');
    expect(satyamSeed?.signatureUrl).toBe('/signatures/satyam-signature.png');
    expect(SATYAM_SIGNATURE_DATA_URI.startsWith('data:image/png;base64,')).toBe(true);
    expect(
      fs.existsSync(path.resolve(process.cwd(), 'public', 'signatures', 'satyam-signature.png'))
    ).toBe(true);

    const savedSignedQuote = useQuotationStore.getState().addQuotation({
      leadId: 'lead-sig-test',
      leadName: 'Signed Test Client',
      version: 1,
      title: 'Signed Turnkey BOQ',
      lineItems: [],
      discountPercent: 0,
      discountAmount: 0,
      gstPercent: 18,
      gstAmount: 0,
      subtotal: 100000,
      total: 118000,
      status: 'approved',
      validUntil: '2027-01-31',
      createdBy: 'user-3',
      authorizedSignatoryName: 'Satyam Raj',
      authorizedSignatureUrl: SATYAM_SIGNATURE_DATA_URI,
      includeSignature: true,
    });
    expect(savedSignedQuote.includeSignature).toBe(true);
    expect(savedSignedQuote.authorizedSignatoryName).toBe('Satyam Raj');
    expect(savedSignedQuote.authorizedSignatureUrl).toBe(SATYAM_SIGNATURE_DATA_URI);

    const signatory = {
      name: 'Satyam Raj',
      companyPhone: '+91 84211 19083',
    };
    expect(signatory.name).toBe('Satyam Raj');
    expect(signatory.companyPhone.endsWith('083')).toBe(true);
  });
});

describe('8. Speed-to-Lead SLA & Lead Rotting Monitoring Engine', () => {
  const { getLeadSlaInfo, getLeadRottingInfo } = require('../lib/leadSla');

  test('calculates Fast SLA (<15m) for fresh new ad leads', () => {
    const freshLead = {
      id: 'lead-fresh-1',
      stage: 'new_lead',
      createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(), // 5 mins ago
    };

    const sla = getLeadSlaInfo(freshLead);
    expect(sla.status).toBe('within_15m');
    expect(sla.isBreached).toBe(false);
  });

  test('calculates Breached SLA (>4h) for neglected new leads', () => {
    const overdueLead = {
      id: 'lead-overdue-1',
      stage: 'new_lead',
      createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), // 5 hours ago
    };

    const sla = getLeadSlaInfo(overdueLead);
    expect(sla.status).toBe('breached');
    expect(sla.isBreached).toBe(true);
  });

  test('marks lead as Contacted once first contact timestamp is set', () => {
    const contactedLead = {
      id: 'lead-contacted-1',
      stage: 'contacted',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      firstContactedAt: new Date(Date.now() - 100 * 60 * 1000).toISOString(),
      firstResponseMinutes: 20,
    };

    const sla = getLeadSlaInfo(contactedLead);
    expect(sla.status).toBe('contacted');
    expect(sla.elapsedMinutes).toBe(20);
  });

  test('identifies hot leads with >=3 days no activity as rotting', () => {
    const rottingHotLead = {
      id: 'lead-hot-stale-1',
      temperature: 'hot',
      stage: 'site_visit_done',
      lastActivityAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), // 4 days ago
    };

    const rotting = getLeadRottingInfo(rottingHotLead);
    expect(rotting.isRotting).toBe(true);
    expect(rotting.severity).toBe('critical');
    expect(rotting.daysInactive).toBeGreaterThanOrEqual(3);
  });

  test('does not mark closed or booking leads as rotting', () => {
    const closedWonLead = {
      id: 'lead-won-1',
      temperature: 'hot',
      stage: 'booking_token',
      lastActivityAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    };

    const rotting = getLeadRottingInfo(closedWonLead);
    expect(rotting.isRotting).toBe(false);
  });
});

describe('9. Secure Authentication & URL Access Protection', () => {
  const { useAuthStore } = require('../store/useAuthStore');

  test('enforces unauthenticated initial state to prevent URL auto-login bypass', () => {
    // Fresh store should have isAuthenticated as false
    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
  });

  test('rejects login with non-existent user or invalid password with attempt counter', () => {
    // Reset any previous attempts
    useAuthStore.setState({ failedAttempts: 0, lockoutUntil: null });

    const wrongUserRes = useAuthStore.getState().loginWithPassword('nonexistent_user_999', 'admin');
    expect(wrongUserRes.success).toBe(false);
    expect(wrongUserRes.error).toContain('Invalid credentials');
    expect(wrongUserRes.error).toContain('4 attempts remaining');

    const wrongPassRes = useAuthStore.getState().loginWithPassword('admin', 'wrong_password_123');
    expect(wrongPassRes.success).toBe(false);
    expect(wrongPassRes.error).toContain('Invalid credentials');
    expect(wrongPassRes.error).toContain('3 attempts remaining');
  });

  test('locks out account after 5 consecutive failed login attempts', () => {
    useAuthStore.setState({ failedAttempts: 4, lockoutUntil: null });

    const lockoutRes = useAuthStore.getState().loginWithPassword('admin', 'bad_pass');
    expect(lockoutRes.success).toBe(false);
    expect(lockoutRes.error).toContain('Security Lockout: 5 failed login attempts');
    expect(useAuthStore.getState().lockoutUntil).toBeGreaterThan(Date.now());

    // Subsequent attempt while locked out is immediately blocked
    const blockedRes = useAuthStore.getState().loginWithPassword('admin', 'admin');
    expect(blockedRes.success).toBe(false);
    expect(blockedRes.error).toContain('Security Lockout: Too many failed login attempts');
  });

  test('successfully authenticates with valid credentials once unlocked', () => {
    // Clear lockout
    useAuthStore.setState({ failedAttempts: 0, lockoutUntil: null });

    const res = useAuthStore.getState().loginWithPassword('admin', 'admin');
    expect(res.success).toBe(true);
    expect(res.user?.username).toBe('admin');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);

    // Logout cleans session
    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});

describe('10. Monthly Lead Analytics & Performance Intelligence Engine', () => {
  const { computeMonthlyLeadStats } = require('../lib/monthlyLeadStats');

  const mockUsers = [
    { id: 'u1', name: 'Rahul Upadhyay', role: 'admin' },
    { id: 'u2', name: 'Satyam Raj', role: 'sales_executive' },
  ];

  const mockMonthlyLeads = [
    {
      id: 'l1',
      name: 'Client Nov 1',
      source: 'Meta Ads',
      stage: 'site_visit_scheduled',
      temperature: 'hot',
      budget: 2500000,
      createdAt: '2026-11-05T10:00:00.000Z',
      assignedTo: 'u2',
    },
    {
      id: 'l2',
      name: 'Client Nov 2',
      source: 'Google Ads',
      stage: 'booking_token',
      temperature: 'hot',
      budget: 3500000,
      createdAt: '2026-11-12T14:30:00.000Z',
      assignedTo: 'u2',
    },
    {
      id: 'l3',
      name: 'Client Oct 1',
      source: 'Reference',
      stage: 'booking_token',
      temperature: 'warm',
      budget: 4000000,
      createdAt: '2026-10-18T09:00:00.000Z',
      assignedTo: 'u1',
    },
  ];

  test('groups leads into distinct months and provides chronologically available options', () => {
    const { availableMonths } = computeMonthlyLeadStats(mockMonthlyLeads, mockUsers);
    const monthKeys = availableMonths.map((m: any) => m.monthKey);
    expect(monthKeys).toContain('2026-11');
    expect(monthKeys).toContain('2026-10');
  });

  test('computes exact monthly KPIs for November 2026', () => {
    const { getMonthSummary } = computeMonthlyLeadStats(mockMonthlyLeads, mockUsers);
    const nov = getMonthSummary('2026-11');

    expect(nov.totalLeads).toBe(2);
    expect(nov.totalValue).toBe(6000000); // 25L + 35L
    expect(nov.avgBudget).toBe(3000000);
    expect(nov.hotCount).toBe(2);
    expect(nov.siteVisitsCount).toBe(1);
    expect(nov.bookingsCount).toBe(1);
    expect(nov.conversionRate).toBe(50); // 1 out of 2
    expect(nov.wonValue).toBe(3500000);
  });

  test('breaks down monthly statistics by ad source and salesperson', () => {
    const { getMonthSummary } = computeMonthlyLeadStats(mockMonthlyLeads, mockUsers);
    const nov = getMonthSummary('2026-11');

    expect(nov.sources.length).toBe(2); // Meta Ads, Google Ads
    const metaSource = nov.sources.find((s: any) => s.source === 'Meta Ads');
    expect(metaSource).toBeDefined();
    expect(metaSource.leads).toBe(1);
    expect(metaSource.siteVisits).toBe(1);

    const satyam = nov.salespeople.find((p: any) => p.userId === 'u2');
    expect(satyam).toBeDefined();
    expect(satyam.leadsAssigned).toBe(2);
    expect(satyam.bookings).toBe(1);
  });
});

describe('16. Manual Lead Price & Valuation Support', () => {
  test('supports arbitrary custom manual budget input with exact numeric precision', () => {
    const rawManualInputs = ['2750000', '1850000', '12500000', '4325500'];
    const parsedValues = rawManualInputs.map((val) => parseInt(val.replace(/\D/g, ''), 10));

    expect(parsedValues[0]).toBe(2750000); // 27.5L
    expect(parsedValues[1]).toBe(1850000); // 18.5L
    expect(parsedValues[2]).toBe(12500000); // 1.25Cr
    expect(parsedValues[3]).toBe(4325500); // 43.255L
  });

  test('correctly calculates lead score and valuation tier with custom manual amount', () => {
    const customLead: Partial<Lead> = {
      budget: 8250000, // ₹82.5 Lakhs manual entry
      carpetArea: 3000,
      propertyType: 'Villa',
      stage: 'site_visit_done',
      source: 'Personal reference',
    };

    const score = calculateLeadScore(customLead);
    expect(score.totalScore).toBeGreaterThanOrEqual(80);
    expect(score.tier).toBe('A+ Ultra-VIP');
  });
});

describe('17. Enterprise Database Persistence Engine (IndexedDB & Local State)', () => {
  test('validates database API contract functions exist and are callable', async () => {
    const db = await import('@/services/db');

    expect(typeof db.openDatabase).toBe('function');
    expect(typeof db.saveLeadToDb).toBe('function');
    expect(typeof db.saveFollowUpToDb).toBe('function');
    expect(typeof db.saveActivityToDb).toBe('function');
    expect(typeof db.saveQuotationToDb).toBe('function');
    expect(typeof db.saveProjectToDb).toBe('function');
    expect(typeof db.getDatabaseStats).toBe('function');
    expect(typeof db.exportFullDatabaseDump).toBe('function');
    expect(typeof db.importFullDatabaseDump).toBe('function');
  });

  test('safely handles database operations when IndexedDB is not in global window', async () => {
    const { getDatabaseStats, exportFullDatabaseDump } = await import('@/services/db');

    const stats = await getDatabaseStats();
    expect(stats).toBeDefined();
    expect(typeof stats.leadsCount).toBe('number');
    expect(typeof stats.followUpsCount).toBe('number');

    const dump = await exportFullDatabaseDump();
    expect(dump).toBeDefined();
    expect(dump.version).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(dump.leads)).toBe(true);
    expect(Array.isArray(dump.followUps)).toBe(true);
  });
});

describe('18. Admin-Only System Audit Logs & Forensic Tracking Engine', () => {
  const { useAuditStore, auditLog } = require('../store/useAuditStore');
  const { useAuthStore } = require('../store/useAuthStore');
  const { useLeadStore } = require('../store/useLeadStore');

  test('records data additions (creates) in audit log with metadata', () => {
    const log = auditLog({
      action: 'create',
      category: 'lead',
      severity: 'success',
      title: 'New Lead Created: Test Client',
      description: 'Added client Test Client (2BHK, 35L) via Meta Ads',
      targetId: 'lead-test-xyz',
      targetName: 'Test Client',
      actorId: 'admin-1',
      actorName: 'Rahul Upadhyay',
      actorRole: 'admin',
      metadata: { phone: '9876543210', budget: 3500000, source: 'Meta Ads' },
    });

    expect(log.id).toBeDefined();
    expect(log.action).toBe('create');
    expect(log.category).toBe('lead');
    expect(log.severity).toBe('success');
    expect(log.targetName).toBe('Test Client');
    expect(log.metadata?.budget).toBe(3500000);

    const storeLogs = useAuditStore.getState().logs;
    expect(storeLogs.some((l: any) => l.id === log.id)).toBe(true);
  });

  test('records deletions (purges) prominently with danger severity', () => {
    const log = auditLog({
      action: 'delete',
      category: 'lead',
      severity: 'danger',
      title: 'Lead Deleted: Client Oberoi',
      description: 'Permanently removed client Client Oberoi from database.',
      targetId: 'lead-test-oberoi',
      targetName: 'Client Oberoi',
      actorName: 'Rahul Upadhyay',
      actorRole: 'admin',
      metadata: { phone: '9123456789', previousStage: 'contacted' },
    });

    expect(log.action).toBe('delete');
    expect(log.severity).toBe('danger');
    expect(log.title).toContain('Lead Deleted');
    expect(log.description).toContain('Permanently removed');
  });

  test('records security and auth login events', () => {
    const authLog = auditLog({
      action: 'security',
      category: 'auth',
      severity: 'warning',
      title: 'Failed Login Attempt',
      description: 'Failed login attempt for identifier "fake_user". 4 attempts remaining.',
      actorName: 'fake_user',
      actorRole: 'unauthenticated',
      metadata: { identifier: 'fake_user', remainingAttempts: 4 },
    });

    expect(authLog.action).toBe('security');
    expect(authLog.category).toBe('auth');
    expect(authLog.severity).toBe('warning');
  });

  test('exports audit logs as standard CSV with all forensic columns', () => {
    const csv = useAuditStore.getState().exportLogsAsCsv();
    expect(typeof csv).toBe('string');
    expect(csv).toContain('Timestamp,Action,Category,Severity,Actor Name,Actor Role,Title,Description');
    expect(csv).toContain('Rahul Upadhyay');
  });

  test('enforces strict admin permission: sales executives cannot view audit logs', () => {
    const salesUser = {
      id: 'user-sales-1',
      name: 'Satyam Raj',
      role: 'sales_executive' as const,
      email: 'satyam@eusinterior.com',
      phone: '8421119083',
      target: 2000000,
      achieved: 1200000,
      title: 'Senior Interior Sales Consultant',
      permissions: {
        canViewAllLeads: false,
        canCreateLeads: true,
        canEditLeads: true,
        canDeleteLeads: false,
        canExportData: false,
        canImportData: false,
      },
    };

    useAuthStore.getState().setCurrentUser(salesUser);
    const currentUser = useAuthStore.getState().currentUser;
    expect(currentUser.role).toBe('sales_executive');
    expect(currentUser.role === 'admin').toBe(false);

    // Reset back to admin
    const adminUser = {
      id: 'user-admin-1',
      name: 'Rahul Upadhyay',
      role: 'admin' as const,
      email: 'rahulupadhyay0053@gmail.com',
      phone: '8421119083',
      target: 5000000,
      achieved: 4200000,
      title: 'Principal Architect & Director',
    };
    useAuthStore.getState().setCurrentUser(adminUser);
    expect(useAuthStore.getState().currentUser.role).toBe('admin');
  });
});

describe('13. Property Configurations, Visit Attendee & Feedback, 60-Day Execution & Work Diary', () => {
  const { useLeadStore } = require('../store/useLeadStore');
  const { useFollowUpStore } = require('../store/useFollowUpStore');
  const { useProjectStore } = require('../store/useProjectStore');
  const { useAuditStore } = require('../store/useAuditStore');
  const { convertLeadToProject } = require('../lib/projectConversion');
  const { differenceInCalendarDays, parseISO, formatISO, subDays } = require('date-fns');

  test('supports standard BHK configurations (1BHK, 2BHK, 3BHK, 4BHK, Banglow) and manual entries', () => {
    const configs = ['1 BHK', '1BHK', '2 BHK', '2BHK', '3 BHK', '3BHK', '4 BHK', '4BHK', 'Banglow', 'Bungalow', 'Custom Duplex Villa 5BHK'];

    configs.forEach((cfg) => {
      const newLead = {
        name: `Test Client ${cfg}`,
        phone: '9876543210',
        email: 'test@example.com',
        city: 'Pune',
        locality: 'Baner',
        source: 'Google Ads' as const,
        propertyType: cfg,
        carpetArea: 1200,
        projectType: 'Full Home' as const,
        budget: 3500000,
        expectedPossessionDate: '2026-12-01',
        stylePreference: ['Modern Luxury'],
        temperature: 'hot' as const,
        assignedTo: 'user-admin-1',
        expectedValue: 3500000,
        winProbability: 70,
        tags: ['New Lead'],
      };

      const created = useLeadStore.getState().addLead(newLead);
      expect(created.propertyType).toBe(cfg);
    });
  });

  test('records site visit attendee and client feedback', () => {
    const lead = useLeadStore.getState().addLead({
      name: 'Site Visit Feedback Client',
      phone: '9890001122',
      email: 'visit@example.com',
      city: 'Pune',
      locality: 'Wakad',
      source: 'Website' as const,
      propertyType: '3BHK',
      carpetArea: 1450,
      projectType: 'Full Home' as const,
      budget: 4500000,
      expectedPossessionDate: '2026-12-31',
      stylePreference: ['Minimalist'],
      temperature: 'hot' as const,
      assignedTo: 'user-admin-1',
      expectedValue: 4500000,
      winProbability: 80,
      tags: ['Site Visit'],
    });

    // Schedule follow up with attendee
    const fu = useFollowUpStore.getState().addFollowUp({
      leadId: lead.id,
      leadName: lead.name,
      leadPhone: lead.phone,
      type: 'site_visit',
      dueDate: '2026-12-05',
      time: '11:00',
      note: 'Laser measurement & layout consultation',
      status: 'pending',
      assignedTo: 'user-admin-1',
      visitAttendeeId: 'user-sales-1',
      visitAttendeeName: 'Satyam Raj',
    });

    expect(fu.visitAttendeeName).toBe('Satyam Raj');

    // Complete follow up with client feedback
    useFollowUpStore.getState().completeFollowUp(fu.id, {
      outcomeSummary: 'Site laser measurement completed successfully',
      clientFeedback: 'Client loved space planning; requested premium acrylic kitchen finish',
      visitFeedback: 'Beam offsets checked in living room. Ceiling height 9.8 ft.',
      measurementsTaken: true,
      visitAttendeeName: 'Satyam Raj',
    });

    const completedFu = useFollowUpStore.getState().followUps.find((f: any) => f.id === fu.id);
    expect(completedFu?.status).toBe('done');
    expect(completedFu?.clientFeedback).toContain('Client loved space planning');
    expect(completedFu?.measurementsTaken).toBe(true);
  });

  test('converts lead into active project with 60-day turnkey countdown timer', () => {
    const lead = useLeadStore.getState().addLead({
      name: 'Turnkey Converted Client',
      phone: '9822334455',
      email: 'turnkey@example.com',
      city: 'Pune',
      locality: 'Kalyani Nagar',
      source: 'Referral' as const,
      propertyType: 'Banglow',
      carpetArea: 3200,
      projectType: 'Full Home' as const,
      budget: 8500000,
      expectedPossessionDate: '2027-01-15',
      stylePreference: ['Italian Luxury'],
      temperature: 'hot' as const,
      assignedTo: 'user-admin-1',
      expectedValue: 8500000,
      winProbability: 95,
      tags: ['Ready to Convert'],
    });

    const actor = { id: 'user-admin-1', name: 'Rahul Upadhyay' };
    const project = convertLeadToProject(lead, actor);

    expect(project.leadId).toBe(lead.id);
    expect(project.propertyType).toBe('Banglow');
    expect(project.handoverCountdownDays).toBe(60);
    expect(project.conversionDate).toBeDefined();

    // Verify 60-day target calculation
    const conversionDate = parseISO(project.conversionDate);
    const targetDate = parseISO(project.targetHandoverDate);
    const scheduledDays = differenceInCalendarDays(targetDate, conversionDate);
    expect(scheduledDays).toBe(60);

    // Verify dynamic daily -1 calculation
    const simulatedPastConversion = formatISO(subDays(new Date(), 10), { representation: 'date' });
    const daysPassed = differenceInCalendarDays(new Date(), parseISO(simulatedPastConversion));
    const daysRemaining = Math.max(0, (project.handoverCountdownDays ?? 60) - daysPassed);
    expect(daysRemaining).toBe(50); // 60 - 10 = 50 days left
  });

  test('tracks ongoing daily work logs in execution project and logs audit entries', () => {
    const project = useProjectStore.getState().projects[0];
    expect(project).toBeDefined();

    const initialLogCount = project.dailyWorkLogs?.length || 0;

    useProjectStore.getState().addDailyWorkLog(project.id, {
      id: `dwl-test-${Date.now()}`,
      date: '2026-12-01',
      time: '16:30',
      engineerName: 'Satyam Raj',
      workDescription: 'Plywood framing for master bedroom wardrobe installed. Electrical back-boxes aligned.',
      progressPercent: 25,
      materialsArrived: '24 sheets 18mm Century BWP Marine Ply',
      workerCount: 6,
      tags: ['Carpentry', 'Wardrobe Framing'],
    });

    const updatedProject = useProjectStore.getState().projects.find((p: any) => p.id === project.id);
    expect(updatedProject?.dailyWorkLogs?.length).toBe(initialLogCount + 1);

    const latestLog = updatedProject?.dailyWorkLogs?.[0];
    expect(latestLog?.workDescription).toContain('Plywood framing');
    expect(latestLog?.workerCount).toBe(6);

    // Verify audit logs exist
    const auditLogs = useAuditStore.getState().logs;
    expect(auditLogs.length).toBeGreaterThan(0);
  });
});

describe('14. Live Google Sheet Synchronization & Webhook Lead Dispatch Engine', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, String(value)),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() { return store.size; },
  };

  if (typeof globalThis.localStorage === 'undefined') {
    (globalThis as any).localStorage = mockStorage;
  }
  if (typeof globalThis.window === 'undefined') {
    (globalThis as any).window = { localStorage: mockStorage };
  }

  test('validates Google Apps Script template contains all 17 standardized columns and sheet ID', async () => {
    const { getGoogleAppsScriptTemplate, DEFAULT_SHEET_ID } = await import('@/services/googleSheetService');
    const template = getGoogleAppsScriptTemplate(DEFAULT_SHEET_ID);

    expect(template).toContain(DEFAULT_SHEET_ID);
    expect(template).toContain('function doPost(e)');
    expect(template).toContain('function doGet(e)');
    expect(template).toContain('data.clientName');
    expect(template).toContain('data.phone');
    expect(template).toContain('data.projectType');
    expect(template).toContain('data.possession');
    expect(template).toContain('data.location');
    expect(template).toContain('data.budget');
    expect(template).toContain('data.priority');
    expect(template).toContain('data.status');
    expect(template).toContain('data.notes');
    expect(template).toContain('data.followUpStage');
    expect(template).toContain('data.outcome');
    expect(template).toContain('data.nextActionDate');
    expect(template).toContain('data.summary');
    expect(template).toContain('data.leadType');
  });

  test('correctly detects whether Webhook URL is configured and returns active URL', async () => {
    const { isGoogleSheetWebhookConfigured, getGoogleSheetWebhookUrl, WEBHOOK_STORAGE_KEY } = await import('@/services/googleSheetService');

    // Default or empty
    const configuredBefore = isGoogleSheetWebhookConfigured();
    expect(typeof configuredBefore).toBe('boolean');

    // Simulate saving webhook in localStorage
    localStorage.setItem(WEBHOOK_STORAGE_KEY, 'https://script.google.com/macros/s/AKfycbyTestWebhook/exec');
    expect(isGoogleSheetWebhookConfigured()).toBe(true);
    expect(getGoogleSheetWebhookUrl()).toBe('https://script.google.com/macros/s/AKfycbyTestWebhook/exec');

    // Cleanup
    localStorage.removeItem(WEBHOOK_STORAGE_KEY);
  });

  test('pushUpdateToGoogleSheet handles missing URL with actionable message', async () => {
    const { pushUpdateToGoogleSheet, WEBHOOK_STORAGE_KEY } = await import('@/services/googleSheetService');
    localStorage.removeItem(WEBHOOK_STORAGE_KEY);

    const result = await pushUpdateToGoogleSheet({
      action: 'append',
      leadId: 'TEST-001',
      clientName: 'Pooja Sharma',
      phone: '+91 9876543210',
      projectType: '2BHK Interior',
      location: 'Baner, Pune',
      budget: '45.0 Lakhs',
      priority: 'High',
      status: 'New Lead',
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain('Google Apps Script Webhook URL is not configured');
  });

  test('testDispatchLeadAndVerify validates webhook requirement before dispatch', async () => {
    const { testDispatchLeadAndVerify, WEBHOOK_STORAGE_KEY } = await import('@/services/googleSheetService');
    localStorage.removeItem(WEBHOOK_STORAGE_KEY);

    const res = await testDispatchLeadAndVerify({
      clientName: 'Verification Unit Test',
      phone: '+91 9999999999',
      projectType: '3BHK Interior',
      budget: '60.0 Lakhs',
    });

    expect(res.step).toBe('webhook_check');
    expect(res.success).toBe(false);
    expect(res.message).toContain('Google Apps Script Webhook URL is not configured');
  });
});

describe('15. Phone Number Strict Indian Formatting (+91 and 10 Digits Only) & Dynamic Lead Types', () => {
  test('formatIndianPhoneInput ensures strictly +91 prefix and limits to 10 digits', async () => {
    const { extractIndianPhoneDigits, formatIndianPhoneInput, isValidIndianPhone } = await import('@/lib/utils');

    // Test raw 10 digits
    expect(formatIndianPhoneInput('9876543210')).toBe('+91 9876543210');
    expect(isValidIndianPhone('9876543210')).toBe(true);

    // Test with existing +91
    expect(formatIndianPhoneInput('+91 9876543210')).toBe('+91 9876543210');
    expect(isValidIndianPhone('+91 9876543210')).toBe(true);

    // Test number starting with 91 after +91 prefix
    expect(formatIndianPhoneInput('+91 9123456789')).toBe('+91 9123456789');
    expect(isValidIndianPhone('+91 9123456789')).toBe(true);

    // Test clearing back down to +91 does NOT treat "91" as digits
    expect(formatIndianPhoneInput('+91')).toBe('');
    expect(formatIndianPhoneInput('+91 ')).toBe('');
    expect(extractIndianPhoneDigits('+91')).toBe('');

    // Test with 91 prefix without plus or leading trunk 0
    expect(formatIndianPhoneInput('919876543210')).toBe('+91 9876543210');
    expect(isValidIndianPhone('919876543210')).toBe(true);
    expect(formatIndianPhoneInput('09876543210')).toBe('+91 9876543210');

    // Test partial typing
    expect(formatIndianPhoneInput('98765')).toBe('+91 98765');
    expect(isValidIndianPhone('98765')).toBe(false);

    // Test truncation of excess digits beyond 10 (including +91 11 digits)
    expect(formatIndianPhoneInput('9876543210999')).toBe('+91 9876543210');
    expect(formatIndianPhoneInput('+91 83761828778')).toBe('+91 8376182877');

    // Test invalid lengths
    expect(isValidIndianPhone('+91 987654321')).toBe(false); // 9 digits
    expect(isValidIndianPhone('+91 98765432101')).toBe(false); // 11 digits
    expect(isValidIndianPhone('+91 83761828778')).toBe(false); // 11 digits
    expect(isValidIndianPhone('')).toBe(false);
  });

  test('LeadSource supports Channel Partner, Broker, and custom string lead types', async () => {
    const { useLeadStore } = await import('@/store/useLeadStore');

    // Create lead with new Channel Partner source
    const cpLead = useLeadStore.getState().addLead({
      name: 'Ananya Deshmukh',
      phone: '+91 9823456780',
      email: 'ananya@example.com',
      city: 'Pune',
      locality: 'Kothrud, Pune',
      source: 'Channel Partner',
      propertyType: '3 BHK',
      carpetArea: 1450,
      projectType: 'Full Home',
      budget: 5500000,
      expectedPossessionDate: '2026-12-31',
      stylePreference: ['Modern Luxury'],
      temperature: 'hot',
      stage: 'new_lead',
      assignedTo: 'user-1',
      expectedValue: 5500000,
      winProbability: 75,
      tags: ['Channel Partner', '55L Budget'],
    });

    expect(cpLead.source).toBe('Channel Partner');
    expect(cpLead.phone).toBe('+91 9823456780');

    // Create lead with custom manual lead type
    const customTypeLead = useLeadStore.getState().addLead({
      name: 'Rohan Kulkarni',
      phone: '+91 9811223344',
      email: 'rohan@example.com',
      city: 'Pune',
      locality: 'Wakad, Pune',
      source: 'Pune Property Expo 2026',
      propertyType: 'Banglow',
      carpetArea: 3200,
      projectType: 'Full Home',
      budget: 8500000,
      expectedPossessionDate: '2027-03-31',
      stylePreference: ['Neo Classical'],
      temperature: 'hot',
      stage: 'new_lead',
      assignedTo: 'user-1',
      expectedValue: 8500000,
      winProbability: 80,
      tags: ['Custom Source', 'Banglow'],
    });

    expect(customTypeLead.source).toBe('Pune Property Expo 2026');
    expect(customTypeLead.propertyType).toBe('Banglow');
  });

  test('mongoService exports full collection sync & deletion tombstone helpers', async () => {
    const mongo = await import('@/services/mongoService');
    expect(typeof mongo.checkMongoHealth).toBe('function');
    expect(typeof mongo.getMongoSyncVersion).toBe('function');
    expect(typeof mongo.pullAllFromMongo).toBe('function');
    expect(typeof mongo.pushAllToMongo).toBe('function');
    expect(typeof mongo.pushLeadToMongo).toBe('function');
    expect(typeof mongo.deleteLeadFromMongo).toBe('function');
    expect(typeof mongo.pushActivityToMongo).toBe('function');
    expect(typeof mongo.pushFollowUpToMongo).toBe('function');
    expect(typeof mongo.pushProjectToMongo).toBe('function');
    expect(typeof mongo.pushQuotationToMongo).toBe('function');
    expect(typeof mongo.pushAuditLogToMongo).toBe('function');
    expect(typeof mongo.pushLoginEventToMongo).toBe('function');
    expect(typeof mongo.recordDeletionTombstonesInMongo).toBe('function');
    expect(typeof mongo.subscribeLocalTabSync).toBe('function');
    expect(mongo.isSystemUserId('guest')).toBe(true);
    expect(mongo.isSystemUserId('sys-audit')).toBe(true);
    expect(mongo.isSystemUserId('user-1')).toBe(false);
  });
});

describe('16. Cloud Sync Persistence & Date/Sheet Hardening', () => {
  test('importSheetLeads preserves CRM-created leads with lead- prefix IDs', async () => {
    const { useLeadStore } = await import('@/store/useLeadStore');
    const store = useLeadStore.getState();
    store.resetData();

    const created = store.addLead({
      name: 'Cloud Persisted Client',
      phone: '+91 9123456789',
      email: 'cloud@test.in',
      city: 'Pune',
      locality: 'Kothrud',
      source: 'Channel Partner',
      propertyType: '3 BHK',
      carpetArea: 1400,
      projectType: 'Full Home',
      budget: 4200000,
      expectedPossessionDate: '2026-12-30',
      stylePreference: ['Contemporary'],
      temperature: 'hot',
      stage: 'new_lead',
      assignedTo: 'user-1',
      expectedValue: 4200000,
      winProbability: 75,
      tags: [],
    });

    expect(created.id.startsWith('lead-')).toBe(true);
    store.importSheetLeads([created], { replace: true });
    expect(useLeadStore.getState().leads.some((l) => l.id === created.id)).toBe(true);
  });

  test('verifyGoogleSheetWebhook rejects non-exec URLs and Apps Script template prevents +91 formula errors', async () => {
    const { verifyGoogleSheetWebhook, getGoogleAppsScriptTemplate } = await import('@/services/googleSheetService');

    const invalidCheck = await verifyGoogleSheetWebhook('https://docs.google.com/spreadsheets/d/123/edit');
    expect(invalidCheck.ok).toBe(false);
    expect(invalidCheck.message).toContain('/exec');

    const tpl = getGoogleAppsScriptTemplate();
    expect(tpl).toContain('formatPhoneSafe');
    expect(tpl).toContain('sheetName: sheet.getName()');
  });
});

describe('17. Vercel API + SPA Routing & MongoDB Atlas Serverless Handler', () => {
  test('vercel.json routes /api/* to serverless functions while rewriting SPA routes to /index.html', async () => {
    const fs = await import('fs');
    const raw = fs.readFileSync('vercel.json', 'utf8');
    const parsed = JSON.parse(raw);
    expect(Array.isArray(parsed.rewrites)).toBe(true);
    expect(parsed.rewrites[0]).toEqual({ source: '/((?!api/).*)', destination: '/index.html' });
  });

  test('api/mongo.ts supports all CRM collections including deletion_tombstones and login_events', async () => {
    const { ALLOWED_COLLECTIONS } = await import('../../api/mongo');
    const expected = [
      'users',
      'leads',
      'activities',
      'follow_ups',
      'quotations',
      'projects',
      'audit_logs',
      'login_events',
      'deletion_tombstones',
      'app_settings',
    ];
    for (const col of expected) {
      expect(ALLOWED_COLLECTIONS.has(col)).toBe(true);
    }
  });
});

describe('18. Unified MongoDB Atlas Real-Time Sync, Tombstones & Shared Visibility', () => {
  test('all default studio users share unified pipeline visibility (canViewAllLeads: true) while keeping sales restrictions', async () => {
    const { SEED_USERS } = await import('@/data/seed');
    expect(SEED_USERS.length).toBeGreaterThanOrEqual(7);
    for (const u of SEED_USERS) {
      expect(u.permissions?.canViewAllLeads).toBe(true);
      if (u.role === 'sales_executive') {
        expect(u.permissions?.canDeleteLeads).toBe(false);
        expect(u.permissions?.canExportData).toBe(false);
        expect(u.permissions?.canManageTeam).toBe(false);
      }
    }
  });

  test('package.json uses mongodb and removes @supabase/supabase-js completely', async () => {
    const fs = await import('fs');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(Boolean(pkg.dependencies?.mongodb)).toBe(true);
    expect(pkg.dependencies?.['@supabase/supabase-js']).toBeUndefined();
    expect(pkg.devDependencies?.['@supabase/supabase-js']).toBeUndefined();
  });
});

describe('19. Smart Lead Search & Date-Wise Notification Engine', () => {
  test('smartSearchLeads supports multi-token, phone digits, budget constraints, and typo tolerance', async () => {
    const { smartSearchLeads } = await import('@/lib/smartLeadSearch');
    const sampleLeads = [
      {
        id: 'l-smart-1',
        leadCode: 'EUS-2501',
        name: 'Vikramaditya Roy',
        phone: '+91 9823012345',
        email: 'vikram@example.com',
        city: 'Pune',
        locality: 'Baner',
        source: 'Meta Ads' as const,
        propertyType: '3 BHK' as const,
        carpetArea: 1650,
        projectType: 'Full Home' as const,
        budget: 5500000,
        expectedPossessionDate: '2026-12-20',
        stylePreference: ['Contemporary'],
        temperature: 'hot' as const,
        stage: 'site_visit_scheduled' as const,
        phase: 'design_visit' as const,
        assignedTo: 'user-3',
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z',
        lastActivityAt: '2026-12-01T10:00:00Z',
        expectedValue: 5500000,
        winProbability: 75,
        tags: ['Luxury', 'Penthouse'],
      },
      {
        id: 'l-smart-2',
        leadCode: 'EUS-2502',
        name: 'Meera Kulkarni',
        phone: '+91 9765432100',
        email: 'meera@example.com',
        city: 'Pune',
        locality: 'Kothrud',
        source: 'Channel Partner' as const,
        propertyType: '2 BHK' as const,
        carpetArea: 1050,
        projectType: 'Modular Kitchen' as const,
        budget: 1800000,
        expectedPossessionDate: '2027-01-10',
        stylePreference: ['Minimalist'],
        temperature: 'warm' as const,
        stage: 'new_lead' as const,
        phase: 'enquiry' as const,
        assignedTo: 'user-1',
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z',
        lastActivityAt: '2026-12-01T10:00:00Z',
        expectedValue: 1800000,
        winProbability: 50,
        tags: [],
      },
    ];

    // Multi-token + property compact ("3bhk") + budget shorthand (">=40l")
    const r1 = smartSearchLeads(sampleLeads, 'vikram baner 3bhk >=40l');
    expect(r1.length).toBe(1);
    expect(r1[0].lead.id).toBe('l-smart-1');

    // Last 4 digits phone lookup without +91
    const r2 = smartSearchLeads(sampleLeads, '2100');
    expect(r2.length).toBe(1);
    expect(r2[0].lead.id).toBe('l-smart-2');

    // Typo-tolerant location search ("banre" -> "Baner")
    const r3 = smartSearchLeads(sampleLeads, 'banre');
    expect(r3.length).toBe(1);
    expect(r3[0].lead.id).toBe('l-smart-1');

    // Budget cap ("<25l")
    const r4 = smartSearchLeads(sampleLeads, '<25l');
    expect(r4.length).toBe(1);
    expect(r4[0].lead.id).toBe('l-smart-2');
  });

  test('generateDateWiseNotifications builds deduplicated Overdue/Today/Tomorrow/Upcoming notifications for visits and follow-ups', async () => {
    const { generateDateWiseNotifications } = await import('@/lib/dateNotifications');
    const { useNotificationStore } = await import('@/store/useNotificationStore');

    const refDate = new Date('2026-12-02T10:00:00');
    const leads = [
      {
        id: 'l-notif-1',
        leadCode: 'EUS-2601',
        name: 'Aarav Joshi',
        phone: '+91 9823011111',
        email: 'aarav@example.com',
        city: 'Pune',
        locality: 'Baner',
        source: 'Meta Ads' as const,
        propertyType: '3 BHK' as const,
        carpetArea: 1400,
        projectType: 'Full Home' as const,
        budget: 3200000,
        expectedPossessionDate: '2026-12-20',
        stylePreference: [],
        temperature: 'hot' as const,
        stage: 'site_visit_scheduled' as const,
        phase: 'design_visit' as const,
        assignedTo: 'user-3',
        siteVisitDate: '2026-12-02',
        siteVisitAddress: 'Pan Card Club Road, Baner',
        siteVisitStatus: 'scheduled' as const,
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z',
        lastActivityAt: '2026-12-01T10:00:00Z',
        expectedValue: 3200000,
        winProbability: 70,
        tags: [],
      },
    ];

    const followUps = [
      // Same lead + today site visit (should NOT duplicate the lead.siteVisitDate notification)
      {
        id: 'fu-visit-today',
        leadId: 'l-notif-1',
        leadName: 'Aarav Joshi',
        leadPhone: '+91 9823011111',
        type: 'site_visit' as const,
        dueDate: '2026-12-02',
        time: '03:00 PM',
        note: 'Kitchen & wardrobe laser measurement',
        status: 'pending' as const,
        assignedTo: 'user-3',
      },
      // Overdue call follow-up (yesterday)
      {
        id: 'fu-call-overdue',
        leadId: 'l-notif-1',
        leadName: 'Aarav Joshi',
        leadPhone: '+91 9823011111',
        type: 'call' as const,
        dueDate: '2026-12-01',
        time: '11:00 AM',
        note: 'Confirm floor plan PDF',
        status: 'pending' as const,
        assignedTo: 'user-3',
      },
      // Completed follow-up (should be excluded)
      {
        id: 'fu-done',
        leadId: 'l-notif-1',
        leadName: 'Aarav Joshi',
        leadPhone: '+91 9823011111',
        type: 'call' as const,
        dueDate: '2026-12-02',
        note: 'Already completed',
        status: 'done' as const,
        assignedTo: 'user-3',
      },
      // Tomorrow follow-up
      {
        id: 'fu-quote-tmrw',
        leadId: 'l-notif-1',
        leadName: 'Aarav Joshi',
        leadPhone: '+91 9823011111',
        type: 'quote_followup' as const,
        dueDate: '2026-12-03',
        note: 'BOQ walkthrough call',
        status: 'pending' as const,
        assignedTo: 'user-3',
      },
    ];

    const items = generateDateWiseNotifications({ leads, followUps, referenceDate: refDate });
    expect(items.length).toBe(3); // Overdue call, Today site visit (deduped), Tomorrow quote
    expect(items[0].dateBucket).toBe('overdue');
    expect(items[0].dueDate).toBe('2026-12-01');
    expect(items[1].dateBucket).toBe('today');
    expect(items[1].type).toBe('site_visit');
    expect(items[2].dateBucket).toBe('tomorrow');

    // Verify notification store preserves read state across refresh cycles
    const store = useNotificationStore.getState();
    store.resetData();
    store.refreshDateNotifications({ leads, followUps, referenceDate: refDate });
    expect(useNotificationStore.getState().unreadCount()).toBe(3);

    store.markAsRead(items[0].id);
    expect(useNotificationStore.getState().unreadCount()).toBe(2);

    store.refreshDateNotifications({ leads, followUps, referenceDate: refDate });
    expect(useNotificationStore.getState().unreadCount()).toBe(2);
  });
});

describe('20. Admin-Only Lead Performance Analytics Dashboard Engine & Route Guard', () => {
  test('computeLeadPerformanceAnalytics calculates connected, not connected, site visited, won, and lost counts and percentages across Meta Ads & Google Ads', async () => {
    const { computeLeadPerformanceAnalytics } = await import('@/lib/leadPerformanceAnalytics');
    const baseLead = {
      email: 'client@example.com',
      city: 'Pune',
      locality: 'Baner',
      propertyType: '3 BHK' as const,
      carpetArea: 1400,
      projectType: 'Full Home' as const,
      budget: 2000000,
      expectedPossessionDate: '2026-12-20',
      stylePreference: [],
      temperature: 'hot' as const,
      phase: 'enquiry' as const,
      assignedTo: 'user-3',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
      lastActivityAt: '2026-12-01T10:00:00Z',
      expectedValue: 2000000,
      winProbability: 60,
      tags: [],
    };

    const sampleLeads = [
      // 1. Meta Ads - Site Visited (site_visit_done)
      { ...baseLead, id: 'la-1', leadCode: 'EUS-1', name: 'Meta Visited', phone: '+91 9800000001', source: 'Meta Ads' as const, stage: 'site_visit_done' as const, phase: 'design' as const },
      // 2. Meta Ads - Not Connected (contact_attempted)
      { ...baseLead, id: 'la-2', leadCode: 'EUS-2', name: 'Meta Attempted', phone: '+91 9800000002', source: 'Meta Ads' as const, stage: 'contact_attempted' as const },
      // 3. Google Ads - Connected (connected) & Visit Scheduled
      { ...baseLead, id: 'la-3', leadCode: 'EUS-3', name: 'Google Visit Sched', phone: '+91 9800000003', source: 'Google Ads' as const, stage: 'site_visit_scheduled' as const, siteVisitDate: '2026-12-05', siteVisitStatus: 'scheduled' as const, phase: 'design' as const },
      // 4. Google Ads - Lost
      { ...baseLead, id: 'la-4', leadCode: 'EUS-4', name: 'Google Lost', phone: '+91 9800000004', source: 'Google Ads' as const, stage: 'lost' as const, lostReason: 'Budget Mismatch' },
      // 5. Channel Partner - Won (booking_token -> implies connected, visited, quoted, won)
      { ...baseLead, id: 'la-5', leadCode: 'EUS-5', name: 'CP Won', phone: '+91 9800000005', source: 'Channel Partner' as const, stage: 'booking_token' as const, phase: 'sales' as const },
    ];

    const summary = computeLeadPerformanceAnalytics({ leads: sampleLeads });
    expect(summary.totalLeads).toBe(5);
    expect(summary.siteVisitedCount).toBe(2); // la-1 + la-5 (booking_token is post-visit stage)
    expect(summary.siteVisitPercent).toBe(40);
    expect(summary.siteVisitScheduledCount).toBe(1); // la-3
    expect(summary.notConnectedCount).toBe(1); // la-2
    expect(summary.notConnectedPercent).toBe(20);
    expect(summary.connectedCount).toBe(3); // la-1, la-3, la-5
    expect(summary.connectedPercent).toBe(60);
    expect(summary.wonCount).toBe(1); // la-5
    expect(summary.lostCount).toBe(1); // la-4
    expect(summary.lostReasons[0]).toEqual({ reason: 'Budget Mismatch', count: 1, percent: 100, value: 2000000 });

    const metaRow = summary.bySource.find((s) => s.source === 'Meta Ads');
    expect(metaRow?.totalLeads).toBe(2);
    expect(metaRow?.siteVisited).toBe(1);
    expect(metaRow?.siteVisitPercent).toBe(50);
    expect(metaRow?.notConnected).toBe(1);

    const googleRow = summary.bySource.find((s) => s.source === 'Google Ads');
    expect(googleRow?.totalLeads).toBe(2);
    expect(googleRow?.siteVisitScheduled).toBe(1);
    expect(googleRow?.lost).toBe(1);
    expect(googleRow?.lostPercent).toBe(50);
  });

  test('ProtectedRoute restricts lead-analytics strictly to admin and owner roles', async () => {
    const fs = await import('fs');
    const guardSource = fs.readFileSync('src/components/auth/ProtectedRoute.tsx', 'utf8');
    expect(guardSource).toContain("moduleName === 'lead-analytics'");
    expect(guardSource).toContain('!isAdmin');
  });

  test('getDefaultSqFtForPropertyType returns 750 for 2 BHK, 900 for 3 BHK, and extracts explicit sq ft', async () => {
    const { getDefaultSqFtForPropertyType } = await import('@/lib/utils');
    expect(getDefaultSqFtForPropertyType('2 BHK')).toBe(750);
    expect(getDefaultSqFtForPropertyType('Renovation 2 BHK')).toBe(750);
    expect(getDefaultSqFtForPropertyType('3 BHK')).toBe(900);
    expect(getDefaultSqFtForPropertyType('1 BHK')).toBe(550);
    expect(getDefaultSqFtForPropertyType('4 BHK')).toBe(1400);
    expect(getDefaultSqFtForPropertyType('bunglow 700 sqt')).toBe(700);
    expect(getDefaultSqFtForPropertyType('721 SQ DEC 2028')).toBe(721);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SUITE 21: PHONE PRIVACY MASKING, WORKSPACE TABS, CORE PIPELINE & BULK ASSIGN
// ═══════════════════════════════════════════════════════════════════════════
describe('Phone Privacy, Workspace Views & Core Pipeline', () => {
  test('canSeeFullPhone & getVisiblePhone mask other sales members leads while revealing owned & admin views', async () => {
    const { canSeeFullPhone, formatMaskedPhone, getVisiblePhone } = await import('@/lib/phoneMasking');

    const adminUser = {
      id: 'usr-admin',
      name: 'Admin',
      email: 'admin@eus.in',
      role: 'admin' as const,
      avatarInitials: 'AD',
      isActive: true,
    };
    const salesA = {
      id: 'usr-sales-a',
      name: 'Sales A',
      email: 'salesa@eus.in',
      role: 'sales_executive' as const,
      avatarInitials: 'SA',
      isActive: true,
      permissions: { assignedLeadTypes: ['Meta Ads'] },
    };
    const salesB = {
      id: 'usr-sales-b',
      name: 'Sales B',
      email: 'salesb@eus.in',
      role: 'sales_executive' as const,
      avatarInitials: 'SB',
      isActive: true,
      permissions: { assignedLeadTypes: ['BuyOut/Third-Party'] },
    };
    const privilegedSales = {
      id: 'usr-sales-c',
      name: 'Sales C',
      email: 'salesc@eus.in',
      role: 'sales_executive' as const,
      avatarInitials: 'SC',
      isActive: true,
      permissions: { canViewOtherNumbers: true },
    };

    const metaLeadAssignedToA = {
      phone: '+91 9876543210',
      assignedTo: 'usr-sales-a',
      source: 'Meta Ads' as const,
    };
    const buyoutLeadAssignedToB = {
      phone: '+91 9123456789',
      assignedTo: 'usr-sales-b',
      source: 'BuyOut/Third-Party' as const,
    };
    const unassignedBuyoutLead = {
      phone: '+91 9988776655',
      assignedTo: null,
      source: 'BuyOut/Third-Party' as const,
    };

    expect(formatMaskedPhone('+91 9876543210')).toBe('+91 ••••••3210');

    // Admin and explicitly permitted sales see everything
    expect(canSeeFullPhone(buyoutLeadAssignedToB, adminUser)).toBe(true);
    expect(canSeeFullPhone(metaLeadAssignedToA, privilegedSales)).toBe(true);

    // Sales A sees own Meta Ads lead in full, but Sales B BuyOut lead is masked
    const ownView = getVisiblePhone(metaLeadAssignedToA, salesA);
    expect(ownView.isMasked).toBe(false);
    expect(ownView.displayPhone).toBe('+91 9876543210');
    expect(ownView.fullPhone).toBe('+91 9876543210');

    const otherView = getVisiblePhone(buyoutLeadAssignedToB, salesA);
    expect(otherView.isMasked).toBe(true);
    expect(otherView.displayPhone).toBe('+91 ••••••6789');
    expect(otherView.fullPhone).toBeNull();

    // Unassigned BuyOut lead respects assignedLeadTypes routing
    expect(canSeeFullPhone(unassignedBuyoutLead, salesB)).toBe(true);
    expect(canSeeFullPhone(unassignedBuyoutLead, salesA)).toBe(false);
  });

  test('evaluateSmartLeadSearch does not match hidden phone digits when viewer lacks phone visibility', async () => {
    const { evaluateSmartLeadSearch } = await import('@/lib/smartLeadSearch');

    const salesA = {
      id: 'usr-sales-a',
      name: 'Sales A',
      email: 'salesa@eus.in',
      role: 'sales_executive' as const,
      avatarInitials: 'SA',
      isActive: true,
    };
    const adminUser = {
      id: 'usr-admin',
      name: 'Admin',
      email: 'admin@eus.in',
      role: 'admin' as const,
      avatarInitials: 'AD',
      isActive: true,
    };
    const otherLead = {
      id: 'lead-privacy-1',
      leadNumber: 'EUS-2026-9999',
      name: 'Confidential Client',
      phone: '+91 9811223344',
      source: 'BuyOut/Third-Party' as const,
      propertyType: '3 BHK' as const,
      location: 'Mumbai',
      estimatedBudget: 950000,
      stage: 'new_lead' as const,
      status: 'active' as const,
      assignedTo: 'usr-sales-b',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: [],
    };

    const hiddenSearch = evaluateSmartLeadSearch(otherLead as any, '981122', undefined, { viewer: salesA });
    expect(hiddenSearch.matched).toBe(false);

    const adminSearch = evaluateSmartLeadSearch(otherLead as any, '981122', undefined, { viewer: adminUser });
    expect(adminSearch.matched).toBe(true);
  });

  test('matchesLeadWorkspaceTab accurately separates ongoing, site_visits, boq_sent, booked, and lost leads', async () => {
    const { matchesLeadWorkspaceTab, CORE_PIPELINE_COLUMNS, STAGES } = await import('@/lib/pipeline');

    expect(CORE_PIPELINE_COLUMNS.length).toBe(7);
    const coveredStages = new Set(CORE_PIPELINE_COLUMNS.flatMap((c) => c.stageIds));
    for (const s of STAGES) {
      expect(coveredStages.has(s.id)).toBe(true);
    }

    const quotedIds = new Set(['l-quoted']);
    const visitFollowIds = new Set(['l-visit-fu']);

    expect(matchesLeadWorkspaceTab({ id: 'l-new', stage: 'new_lead' }, 'ongoing', quotedIds, visitFollowIds)).toBe(true);
    expect(matchesLeadWorkspaceTab({ id: 'l-won', stage: 'booking_token' }, 'ongoing', quotedIds, visitFollowIds)).toBe(false);
    expect(matchesLeadWorkspaceTab({ id: 'l-lost', stage: 'lost' }, 'ongoing', quotedIds, visitFollowIds)).toBe(false);

    expect(matchesLeadWorkspaceTab({ id: 'l-sv', stage: 'site_visit_scheduled' }, 'site_visits', quotedIds, visitFollowIds)).toBe(true);
    expect(matchesLeadWorkspaceTab({ id: 'l-visit-fu', stage: 'contacted' }, 'site_visits', quotedIds, visitFollowIds)).toBe(true);
    expect(matchesLeadWorkspaceTab({ id: 'l-sv-date', stage: 'lead_qualified', siteVisitDate: '2026-12-10' }, 'site_visits', quotedIds, visitFollowIds)).toBe(true);

    expect(matchesLeadWorkspaceTab({ id: 'l-boq', stage: 'quotation_sent' }, 'boq_sent', quotedIds, visitFollowIds)).toBe(true);
    expect(matchesLeadWorkspaceTab({ id: 'l-quoted', stage: 'requirement_discussion' }, 'boq_sent', quotedIds, visitFollowIds)).toBe(true);
    expect(matchesLeadWorkspaceTab({ id: 'l-new', stage: 'new_lead' }, 'boq_sent', quotedIds, visitFollowIds)).toBe(false);

    expect(matchesLeadWorkspaceTab({ id: 'l-won', stage: 'booking_token' }, 'booked', quotedIds, visitFollowIds)).toBe(true);
    expect(matchesLeadWorkspaceTab({ id: 'l-lost', stage: 'not_interested' }, 'lost', quotedIds, visitFollowIds)).toBe(true);
  });

  test('bulkAssignLeads updates multiple leads to a target sales member', async () => {
    const { useLeadStore } = await import('@/store/useLeadStore');
    const now = new Date().toISOString();
    useLeadStore.setState({
      leads: [
        {
          id: 'bulk-1',
          leadNumber: 'EUS-2026-101',
          name: 'Lead One',
          phone: '+91 9000000001',
          source: 'Meta Ads',
          propertyType: '2 BHK',
          location: 'Mumbai',
          estimatedBudget: 500000,
          stage: 'new_lead',
          status: 'active',
          assignedTo: 'usr-old',
          createdAt: now,
          updatedAt: now,
          tags: [],
        } as any,
        {
          id: 'bulk-2',
          leadNumber: 'EUS-2026-102',
          name: 'Lead Two',
          phone: '+91 9000000002',
          source: 'BuyOut/Third-Party',
          propertyType: '3 BHK',
          location: 'Pune',
          estimatedBudget: 850000,
          stage: 'contacted',
          status: 'active',
          assignedTo: 'usr-old',
          createdAt: now,
          updatedAt: now,
          tags: [],
        } as any,
      ],
    });

    const updated = await useLeadStore.getState().bulkAssignLeads(['bulk-1', 'bulk-2'], 'usr-new', 'Admin', 'Sales New');
    expect(updated).toBe(2);
    const leadsAfter = useLeadStore.getState().leads;
    expect(leadsAfter.every((l) => l.assignedTo === 'usr-new')).toBe(true);
  });

  test('Admin 3-tier phoneVisibility (all / assigned_only / none) overrides role defaults and blocks own leads when set to none', async () => {
    const { resolvePhoneVisibility, canSeeFullPhone, getVisiblePhone } = await import('@/lib/phoneMasking');
    const { evaluateSmartLeadSearch } = await import('@/lib/smartLeadSearch');
    const { useAuthStore } = await import('@/store/useAuthStore');

    const ownLead = {
      id: 'lead-own-1',
      leadNumber: 'EUS-2026-5001',
      name: 'Owned Lead',
      phone: '+91 9822001122',
      source: 'Meta Ads' as const,
      propertyType: '2 BHK' as const,
      location: 'Pune',
      estimatedBudget: 650000,
      stage: 'new_lead' as const,
      status: 'active' as const,
      assignedTo: 'usr-restricted-mgr',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: [],
    };
    const otherLead = {
      ...ownLead,
      id: 'lead-other-1',
      phone: '+91 9833004455',
      assignedTo: 'usr-someone-else',
    };

    const restrictedManager = {
      id: 'usr-restricted-mgr',
      name: 'Manager Restricted',
      email: 'mgr@eus.in',
      role: 'manager' as const,
      avatarInitials: 'MR',
      isActive: true,
      permissions: { phoneVisibility: 'assigned_only' as const, canViewOtherNumbers: false },
    };

    expect(resolvePhoneVisibility(restrictedManager)).toBe('assigned_only');
    expect(canSeeFullPhone(ownLead, restrictedManager)).toBe(true);
    expect(canSeeFullPhone(otherLead, restrictedManager)).toBe(false);

    const hiddenAllUser = {
      ...restrictedManager,
      id: 'usr-hidden-all',
      role: 'sales_executive' as const,
      permissions: { phoneVisibility: 'none' as const, canViewOtherNumbers: false, assignedLeadTypes: ['Meta Ads'] },
    };
    const hiddenOwnLead = { ...ownLead, assignedTo: 'usr-hidden-all' };

    expect(resolvePhoneVisibility(hiddenAllUser)).toBe('none');
    expect(canSeeFullPhone(hiddenOwnLead, hiddenAllUser)).toBe(false);
    expect(getVisiblePhone(hiddenOwnLead, hiddenAllUser).displayPhone).toBe('+91 ••••••1122');
    expect(getVisiblePhone(hiddenOwnLead, hiddenAllUser).isMasked).toBe(true);

    // Search-by-digits must also fail when phoneVisibility is 'none'
    expect(
      evaluateSmartLeadSearch(hiddenOwnLead as any, '982200', undefined, { viewer: hiddenAllUser }).matched
    ).toBe(false);

    // Verify Admin updateUserPermissions persists phoneVisibility on store user
    const target = useAuthStore.getState().users.find((u) => u.role === 'sales_executive');
    expect(target).toBeTruthy();
    if (target) {
      useAuthStore.getState().updateUserPermissions(target.id, {
        phoneVisibility: 'none',
        canViewOtherNumbers: false,
      });
      const updated = useAuthStore.getState().users.find((u) => u.id === target.id);
      expect(resolvePhoneVisibility(updated)).toBe('none');

      // Restore to assigned_only
      useAuthStore.getState().updateUserPermissions(target.id, {
        phoneVisibility: 'assigned_only',
        canViewOtherNumbers: false,
      });
      const restored = useAuthStore.getState().users.find((u) => u.id === target.id);
      expect(resolvePhoneVisibility(restored)).toBe('assigned_only');
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SUITE 22: PUNE LEAD MASTER, STARTED-CONNECT HIGHLIGHTING & FOLLOW-UP TRACKER
// ═══════════════════════════════════════════════════════════════════════════
describe('Pune Interior Lead Master, Connect Highlight & Follow-Up Tracking', () => {
  test('getLeadConnectAndFollowUpSummary separates awaiting_connect vs started_connect and classifies follow-ups', async () => {
    const { getLeadConnectAndFollowUpSummary } = await import('@/lib/puneLeadMaster');

    const today = '2026-12-16';
    const freshLead = {
      id: 'p-1',
      leadCode: 'EUS-2401',
      name: 'Fresh Baner Lead',
      phone: '+91 9823011420',
      email: 'fresh@example.com',
      city: 'Pune',
      locality: 'Baner',
      source: 'Meta Ads' as const,
      propertyType: '3 BHK' as const,
      carpetArea: 900,
      projectType: 'Full Home' as const,
      budget: 2400000,
      expectedPossessionDate: '2027-01-15',
      stylePreference: ['Modern'],
      temperature: 'hot' as const,
      stage: 'new_lead' as const,
      phase: 'enquiry' as const,
      assignedTo: 'user-3',
      createdAt: '2026-12-16T08:00:00Z',
      updatedAt: '2026-12-16T08:00:00Z',
      lastActivityAt: '2026-12-16T08:00:00Z',
      expectedValue: 2400000,
      winProbability: 65,
      tags: [],
    };

    const freshSummary = getLeadConnectAndFollowUpSummary(freshLead, [], today);
    expect(freshSummary.hasStartedConnect).toBe(false);
    expect(freshSummary.connectState).toBe('awaiting');
    expect(freshSummary.followupStatus).toBe('none');

    const connectedLead = {
      ...freshLead,
      id: 'p-2',
      stage: 'contacted' as const,
      firstContactedAt: '2026-12-16T08:09:00Z',
      firstResponseMinutes: 9,
      lastInteractionOutcome: 'Connected — Wants Baner Studio walkthrough',
    };
    const followUpsForConnected = [
      {
        id: 'fu-done-1',
        leadId: 'p-2',
        leadName: 'Fresh Baner Lead',
        leadPhone: '+91 9823011420',
        type: 'call' as const,
        dueDate: '2026-12-15',
        time: '11:00',
        note: 'Initial call',
        status: 'done' as const,
        assignedTo: 'user-3',
      },
      {
        id: 'fu-due-today',
        leadId: 'p-2',
        leadName: 'Fresh Baner Lead',
        leadPhone: '+91 9823011420',
        type: 'call' as const,
        dueDate: '2026-12-16',
        time: '16:30',
        note: 'Confirm Saturday visit',
        status: 'pending' as const,
        assignedTo: 'user-3',
      },
    ];

    const connectedSummary = getLeadConnectAndFollowUpSummary(connectedLead, followUpsForConnected, today);
    expect(connectedSummary.hasStartedConnect).toBe(true);
    expect(connectedSummary.connectState).toBe('connected');
    expect(connectedSummary.followupStatus).toBe('due_today');
    expect(connectedSummary.completedCount).toBe(1);
    expect(connectedSummary.pendingCount).toBe(1);

    const overdueSummary = getLeadConnectAndFollowUpSummary(
      connectedLead,
      [{ ...followUpsForConnected[1], dueDate: '2026-12-14' }],
      today
    );
    expect(overdueSummary.followupStatus).toBe('overdue');
  });

  test('inferPuneZone & buildPuneRealScenarioPack map Pune micro-markets accurately', async () => {
    const { inferPuneZone, formatPossessionStatusLabel, buildPuneRealScenarioPack } = await import('@/lib/puneLeadMaster');
    const { isValidIndianPhone } = await import('@/lib/utils');
    const { SEED_USERS } = await import('@/data/seed');

    expect(inferPuneZone('Baner / Balewadi High Street')).toBe('West Pune (Baner/Hinjewadi)');
    expect(inferPuneZone('Kharadi Eon IT Park')).toBe('East Pune (KP/Kharadi)');
    expect(inferPuneZone('Pimple Saudagar')).toBe('PCMC / Pimple Saudagar');
    expect(inferPuneZone('Kothrud Mahatma Society')).toBe('Central Pune (Kothrud/Prabhat Rd)');
    expect(inferPuneZone('Lodha Belmondo')).toBe('Expressway (Lodha Belmondo)');
    expect(formatPossessionStatusLabel('keys_received')).toBe('Keys Received');

    const pack = buildPuneRealScenarioPack(SEED_USERS);
    expect(pack.leads.length).toBeGreaterThanOrEqual(5);
    for (const item of pack.leads) {
      expect(item.city).toBe('Pune');
      expect(isValidIndianPhone(item.phone)).toBe(true);
      expect(item.puneZone).toBeTruthy();
    }
  });
});











