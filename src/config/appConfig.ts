/**
 * Centralized Application Configuration
 * EUS Interior Design CRM
 */

export const APP_CONFIG = {
  name: 'EUS Interior',
  tagline: 'Interior Design & Architecture CRM',
  city: 'Pune',
  defaultCurrency: 'INR' as const,
  supportedCurrencies: ['INR', 'USD', 'AED'] as const,

  pagination: {
    defaultPageSize: 20,
    pageSizeOptions: [10, 20, 50, 100],
  },

  storageKeys: {
    auth: 'eus_auth_storage_v4',
    leads: 'eus_lead_storage',
    followups: 'eus_followup_storage',
    quotations: 'eus_quotation_storage',
    projects: 'eus_project_storage',
    notifications: 'eus_notification_storage',
    ui: 'eus_ui_storage_v2',
    webhook: 'eus_google_apps_script_webhook_url',
  },

  googleSheets: {
    defaultSheetId: '1AcxqO7egu1jXvA7wIfafBZenUEbVUdF4KoSXpUm7qJw',
    get editUrl() {
      return `https://docs.google.com/spreadsheets/d/${this.defaultSheetId}/edit?usp=sharing`;
    },
    get exportCsvUrl() {
      return `https://docs.google.com/spreadsheets/d/${this.defaultSheetId}/gviz/tq?tqx=out:csv`;
    },
  },

  company: {
    name: 'EUS Interior',
    founder: 'AP Singh',
    address: 'Office No. 424–427, Vardhaman Moonstone Buzz, Bapu Buwaji Nagar, Tathawade, Pune, Pimpri-Chinchwad, Maharashtra 411033',
    phone: '+91 84211 19083',
    email: 'eusinterior@gmail.com',
    website: 'https://www.eusinterior.in',
    gstin: '27AABCE1234F1Z5',
  },
} as const;

export type AppConfig = typeof APP_CONFIG;

