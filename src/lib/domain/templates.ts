export interface TemplateVariables {
  company?: string;
  contact_name?: string;
  event_name?: string;
  package?: string;
  amount?: string;
  event_date?: string;
}

export function interpolateTemplate(template: string, vars: TemplateVariables): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: keyof TemplateVariables) => {
    const value = vars[key];
    return value !== undefined && value !== "" ? value : match;
  });
}

export function buildMailtoUrl(to: string | null | undefined, subject: string, body: string): string {
  const recipient = encodeURIComponent(to || "");
  const params = new URLSearchParams({ subject, body });
  return `mailto:${recipient}?${params.toString().replace(/\+/g, "%20")}`;
}

export function buildWhatsAppUrl(phone: string | null | undefined, text: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
