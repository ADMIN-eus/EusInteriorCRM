import { z } from 'zod';
import { stageIdEnum } from './leadSchema';

export const followUpTypeEnum = z.enum([
  'call',
  'whatsapp',
  'meeting',
  'site_visit',
  'quote_followup',
]);

export const followUpStatusEnum = z.enum([
  'pending',
  'done',
  'missed',
  'rescheduled',
]);

export const followUpPriorityEnum = z.enum(['urgent', 'high', 'normal']);

export const followUpSchema = z.object({
  leadId: z.string().min(1, 'Lead ID is required'),
  leadName: z.string().min(1, 'Lead name is required'),
  leadPhone: z.string().default(''),
  type: followUpTypeEnum.default('call'),
  dueDate: z.string().min(10, 'Due date is required (YYYY-MM-DD)'),
  time: z.string().default('11:00'),
  note: z.string().min(1, 'Follow-up agenda/note is required'),
  status: followUpStatusEnum.default('pending'),
  assignedTo: z.string().min(1, 'Assignee is required'),
  priority: followUpPriorityEnum.default('normal'),
  stageAtCreation: stageIdEnum.optional(),
  puneZone: z.string().optional(),
  societyName: z.string().optional(),
});

export const completeFollowUpSchema = z.object({
  completedBy: z.string().min(1, 'User ID is required'),
  completedByName: z.string().min(1, 'User name is required'),
  outcomeSummary: z.string().min(1, 'Outcome summary is required'),
  stageAtCompletion: stageIdEnum.optional(),
  sentimentScore: z.enum(['ready_to_close', 'enthusiastic', 'neutral', 'skeptical']).optional(),
});

export type FollowUpInput = z.infer<typeof followUpSchema>;
export type CompleteFollowUpInput = z.infer<typeof completeFollowUpSchema>;

