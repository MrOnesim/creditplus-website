/** Contact unique — WhatsApp / téléphone affiché partout sur le site. */
export const PHONE_E164 = "+50372898830";
export const PHONE_DIGITS = "50372898830";
export const PHONE_DISPLAY = "+503 7289 8830";
export const EMAIL = "carranzacreditoplus@gmail.com";
export const DPO_EMAIL = "carranzacreditoplus@gmail.com";
export const CLAIMS_EMAIL = "carranzacreditoplus@gmail.com";
export const ADDRESS = "El Salvador";
export const SITE_HOST = "creditplus.es";
export const HOURS_ES = "Lun–sáb, 9:00–19:00";
export const HOURS_FR = "Lun–sam, 9h–19h";

export function whatsappUrl(text?: string) {
  const base = `https://wa.me/${PHONE_DIGITS}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export const WHATSAPP_GREETING =
  "Hola, me gustaría información sobre un préstamo CreditoPlus. No enviaré documentos de identidad por este chat.";

export const telHref = `tel:${PHONE_E164}`;
