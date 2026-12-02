export function validateEmail(v: string): string | null {
  if (v.trim().length < 2) return "Indique su email";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Dirección de email inválida";
  if (/\.{2,}|@.*@/.test(v)) return "Dirección de email inválida";
  const [, domain] = v.split("@");
  if (!domain || !domain.includes(".")) return "Dirección de email inválida";
  const tld = domain.split(".").pop() ?? "";
  if (tld.length < 2) return "Dirección de email inválida";
  return null;
}

export function validatePhone(v: string): string | null {
  if (!v.trim()) return "Indique su número de teléfono";
  const digits = v.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 12) return "Número de teléfono inválido (9-12 dígitos)";
  return null;
}

export function validateSIRET(v: string): string | null {
  if (!v.trim()) return null;
  const clean = v.replace(/\s/g, "");
  if (!/^\d{14}$/.test(clean)) return "El SIRET debe contener exactamente 14 digitos";
  // Luhn algorithm
  let sum = 0;
  for (let i = 0; i < clean.length; i++) {
    let d = Number(clean[i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  if (sum % 10 !== 0) return "SIRET inválido (clave de Luhn incorrecta)";
  return null;
}
