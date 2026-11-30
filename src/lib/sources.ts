import type { Source } from './types'
// Only real organisation home pages – no invented article citations.
export const SRC: Record<string, Source> = {
  WHO: { name: 'World Health Organization (WHO)', url: 'https://www.who.int/' },
  WHO_FS: { name: 'WHO – Fact sheets', url: 'https://www.who.int/news-room/fact-sheets' },
  MOHFW: { name: 'Ministry of Health and Family Welfare, Govt. of India', url: 'https://mohfw.gov.in/' },
  NHA: { name: 'National Health Authority', url: 'https://nha.gov.in/' },
  ABDM: { name: 'Ayushman Bharat Digital Mission (ABDM)', url: 'https://abdm.gov.in/' },
  PMJAY: { name: 'Ayushman Bharat PM-JAY', url: 'https://pmjay.gov.in/' },
  ICMR: { name: 'Indian Council of Medical Research (ICMR)', url: 'https://www.icmr.gov.in/' },
  NHS: { name: 'NHS (UK) – Health A to Z', url: 'https://www.nhs.uk/conditions/' },
  ERSS: { name: 'Emergency Response Support System – 112 India', url: 'https://112.gov.in/' },
  TELEMANAS: { name: 'Tele-MANAS (MoHFW) – 14416', url: 'https://telemanas.mohfw.gov.in/' },
  ESANJ: { name: 'eSanjeevani – National Telemedicine Service', url: 'https://esanjeevani.mohfw.gov.in/' },
  BHASHINI: { name: 'BHASHINI – National Language Translation Mission', url: 'https://bhashini.gov.in/' },
  TNHEALTH: { name: 'Health & Family Welfare Dept., Govt. of Tamil Nadu', url: 'https://tnhealth.tn.gov.in/' },
  CMCHIS: { name: "Chief Minister's Comprehensive Health Insurance Scheme (TN)", url: 'https://www.cmchistn.com/' },
}
