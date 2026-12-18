// Keep the same personal-email policy as the unchanged Barometer landing page.
export const PERSONAL_EMAIL_DOMAINS = [
  'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.fr', 'outlook.com', 'outlook.fr',
  'live.com', 'live.fr', 'msn.com', 'yahoo.com', 'yahoo.fr', 'icloud.com', 'me.com', 'mac.com',
  'aol.com', 'proton.me', 'protonmail.com', 'mail.com', 'gmx.com', 'gmx.fr', 'wanadoo.fr',
  'orange.fr', 'laposte.net',
];
export const RAMADAN_CAMPAIGN = 'ramadan_2027_playbook';
export const ROLES = [
  'Directeur Général / CEO', 'Directeur Marketing', 'Directeur Communication',
  'Responsable Marketing', 'Responsable Communication', 'Brand Manager', 'Digital Manager',
  'Chef de produit', 'Responsable Achat Média', 'Autre',
];
export const SECTORS = [
  'FMCG / Produits de grande consommation', 'Grande distribution / Retail', 'Immobilier',
  'Automobile', 'Banque et assurance', 'Télécommunications', 'Éducation',
  'Tourisme et hôtellerie', 'Santé et pharmacie', 'E-commerce', 'Industrie',
  'Agence de communication', 'Autre',
];
export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const text = (value, max = 160) => typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : '';

export function isProfessionalEmail(value) {
  const email = text(value, 254).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    && !PERSONAL_EMAIL_DOMAINS.includes(email.split('@')[1]);
}

export function validateRamadanLead(fields) {
  const lead = {
    fullName: text(fields.fullName),
    email: text(fields.email, 254).toLowerCase(),
    company: text(fields.company),
    role: text(fields.role),
    phone: text(fields.phone, 30),
    sector: text(fields.sector),
    callbackRequested: fields.callbackRequested === 'true' || fields.callbackRequested === true,
  };
  /** @type {Record<string, string>} */
  const errors = {};
  if (lead.fullName.length < 2) errors.fullName = 'Merci de renseigner votre nom et prénom.';
  if (!isProfessionalEmail(lead.email)) errors.email = 'Utilisez votre email professionnel. Les adresses personnelles, dont Gmail, ne sont pas acceptées.';
  if (lead.company.length < 2) errors.company = 'Merci de renseigner votre entreprise.';
  if (!ROLES.includes(lead.role)) errors.role = 'Merci de sélectionner votre fonction.';
  if (!SECTORS.includes(lead.sector)) errors.sector = 'Merci de sélectionner votre secteur d’activité.';
  if (lead.callbackRequested && !lead.phone) errors.phone = 'Votre numéro est nécessaire pour être rappelé par un expert Richmedia.';
  if (lead.phone && (!/^\+?[\d\s().-]+$/.test(lead.phone) || !/^\d{8,15}$/.test(lead.phone.replace(/\D/g, '')))) {
    errors.phone = 'Merci de renseigner un numéro de téléphone valide.';
  }
  return { lead, errors, valid: Object.keys(errors).length === 0 };
}

export function sanitizeAttribution(fields) {
  const utm = Object.fromEntries(UTM_KEYS.map(key => [key, text(fields[key], 160)]));
  let referrerHost = '';
  try { referrerHost = new URL(text(fields.referrer, 500)).hostname; } catch { /* Optional. */ }
  return { utm, referrerHost, acquisitionSource: utm.utm_source || referrerHost || 'direct' };
}
