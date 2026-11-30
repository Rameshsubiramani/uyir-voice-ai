import type { Lang } from './types'

export const LANGS: { code: Lang; native: string; english: string; bcp: string }[] = [
  { code: 'ta', native: 'தமிழ்', english: 'Tamil', bcp: 'ta-IN' },
  { code: 'en', native: 'English', english: 'English', bcp: 'en-IN' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', bcp: 'hi-IN' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu', bcp: 'te-IN' },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam', bcp: 'ml-IN' },
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada', bcp: 'kn-IN' },
]
export const bcp = (l: string) => LANGS.find((x) => x.code === l)?.bcp || (l === 'tanglish' ? 'en-IN' : 'en-IN')

type Dict = Record<string, string>
const en: Dict = {
  navHome: 'Home', navMeds: 'Medicines', navTalk: 'Talk', navRecords: 'Records', navMore: 'More',
  talk: 'Talk to AI', symptoms: 'Check My Symptoms', scanRx: 'Scan Prescription', reports: 'Explain Medical Reports', reminders: 'Medicine Reminders',
  hospitals: 'Find Nearby Hospitals', appointment: 'Book an Appointment', records: 'My Health Records', family: 'Family Healthcare', preventive: 'Preventive Health',
  wearables: 'Wearable Health Data', education: 'Health Education', emergency: 'Emergency', home: 'Home', more: 'More', history: 'AI Conversation History',
  privacy: 'Privacy & Consent', profile: 'Profile', speakNow: 'Speak Now', stop: 'Stop Recording', ready: 'Ready to listen', listening: 'Listening…',
  processing: 'Processing speech…', understanding: 'Understanding request…', generating: 'Generating response…', speaking: 'Speaking response…',
  rxConfirm: 'Prescription Confirmation', abdm: 'Digital Health Wallet (ABDM-ready)', offline: 'Offline Mode', demo: 'Demo Scenarios',
}
const ta: Dict = {
  navHome: 'முகப்பு', navMeds: 'மருந்து', navTalk: 'பேசு', navRecords: 'பதிவுகள்', navMore: 'மேலும்',
  talk: 'AI-யுடன் பேசுங்கள்', symptoms: 'என் அறிகுறிகளைச் சரிபார்', scanRx: 'மருந்துச்சீட்டை ஸ்கேன் செய்', reports: 'மருத்துவ அறிக்கை விளக்கம்', reminders: 'மருந்து நினைவூட்டல்கள்',
  hospitals: 'அருகிலுள்ள மருத்துவமனைகள்', appointment: 'சந்திப்பு முன்பதிவு', records: 'என் உடல்நலப் பதிவுகள்', family: 'குடும்ப சுகாதாரம்', preventive: 'தடுப்பு சுகாதாரம்',
  wearables: 'அணியும் சாதனத் தரவு', education: 'சுகாதாரக் கல்வி', emergency: 'அவசர உதவி', home: 'முகப்பு', more: 'மேலும்', history: 'உரையாடல் வரலாறு',
  privacy: 'தனியுரிமை & ஒப்புதல்', profile: 'சுயவிவரம்', speakNow: 'இப்போது பேசுங்கள்', stop: 'பதிவை நிறுத்து', ready: 'கேட்கத் தயார்', listening: 'கேட்கிறது…',
  processing: 'பேச்சைச் செயலாக்குகிறது…', understanding: 'கோரிக்கையைப் புரிந்துகொள்கிறது…', generating: 'பதிலை உருவாக்குகிறது…', speaking: 'பதிலைப் பேசுகிறது…',
  rxConfirm: 'மருந்துச்சீட்டு உறுதிப்படுத்தல்', abdm: 'டிஜிட்டல் சுகாதாரப் பணப்பை (ABDM)', offline: 'ஆஃப்லைன் பயன்முறை', demo: 'செயல்விளக்கக் காட்சிகள்',
}
const hi: Dict = {
  navHome: 'होम', navMeds: 'दवाएँ', navTalk: 'बोलें', navRecords: 'रिकॉर्ड', navMore: 'और',
  talk: 'AI से बात करें', symptoms: 'मेरे लक्षण जाँचें', scanRx: 'पर्चा स्कैन करें', reports: 'मेडिकल रिपोर्ट समझें', reminders: 'दवा रिमाइंडर',
  hospitals: 'नज़दीकी अस्पताल', appointment: 'अपॉइंटमेंट बुक करें', records: 'मेरे स्वास्थ्य रिकॉर्ड', family: 'पारिवारिक स्वास्थ्य', preventive: 'निवारक स्वास्थ्य',
  wearables: 'वियरेबल स्वास्थ्य डेटा', education: 'स्वास्थ्य शिक्षा', emergency: 'आपातकाल', home: 'होम', more: 'और', history: 'बातचीत इतिहास', privacy: 'गोपनीयता और सहमति', profile: 'प्रोफ़ाइल',
  speakNow: 'अभी बोलें', stop: 'रिकॉर्डिंग रोकें', ready: 'सुनने के लिए तैयार', listening: 'सुन रहा है…', processing: 'आवाज़ प्रोसेस हो रही है…', understanding: 'अनुरोध समझ रहा है…',
  generating: 'उत्तर तैयार हो रहा है…', speaking: 'उत्तर बोल रहा है…',
}
const te: Dict = {
  navHome: 'హోమ్', navMeds: 'మందులు', navTalk: 'మాట్లాడు', navRecords: 'రికార్డులు', navMore: 'మరిన్ని',
  talk: 'AIతో మాట్లాడండి', symptoms: 'నా లక్షణాలు తనిఖీ', scanRx: 'ప్రిస్క్రిప్షన్ స్కాన్', reports: 'వైద్య నివేదికల వివరణ', reminders: 'మందుల రిమైండర్లు',
  hospitals: 'సమీప ఆసుపత్రులు', appointment: 'అపాయింట్‌మెంట్ బుక్', records: 'నా ఆరోగ్య రికార్డులు', family: 'కుటుంబ ఆరోగ్యం', preventive: 'నివారణ ఆరోగ్యం',
  wearables: 'వేరబుల్ ఆరోగ్య డేటా', education: 'ఆరోగ్య విద్య', emergency: 'అత్యవసరం', home: 'హోమ్', more: 'మరిన్ని', speakNow: 'ఇప్పుడు మాట్లాడండి', stop: 'రికార్డింగ్ ఆపండి',
}
const ml: Dict = {
  navHome: 'ഹോം', navMeds: 'മരുന്ന്', navTalk: 'സംസാരിക്കൂ', navRecords: 'രേഖകൾ', navMore: 'കൂടുതൽ',
  talk: 'AI-യോട് സംസാരിക്കൂ', symptoms: 'എന്റെ ലക്ഷണങ്ങൾ പരിശോധിക്കുക', scanRx: 'കുറിപ്പടി സ്കാൻ ചെയ്യുക', reports: 'മെഡിക്കൽ റിപ്പോർട്ട് വിശദീകരണം', reminders: 'മരുന്ന് ഓർമ്മപ്പെടുത്തൽ',
  hospitals: 'സമീപത്തെ ആശുപത്രികൾ', appointment: 'അപ്പോയിന്റ്മെന്റ് ബുക്ക് ചെയ്യുക', records: 'എന്റെ ആരോഗ്യ രേഖകൾ', family: 'കുടുംബാരോഗ്യം', preventive: 'പ്രതിരോധ ആരോഗ്യം',
  wearables: 'വെയറബിൾ ആരോഗ്യ ഡാറ്റ', education: 'ആരോഗ്യ വിദ്യാഭ്യാസം', emergency: 'അടിയന്തരം', home: 'ഹോം', more: 'കൂടുതൽ', speakNow: 'ഇപ്പോൾ സംസാരിക്കൂ', stop: 'റെക്കോർഡിംഗ് നിർത്തുക',
}
const kn: Dict = {
  navHome: 'ಮುಖಪುಟ', navMeds: 'ಔಷಧಿ', navTalk: 'ಮಾತನಾಡಿ', navRecords: 'ದಾಖಲೆಗಳು', navMore: 'ಇನ್ನಷ್ಟು',
  talk: 'AI ಜೊತೆ ಮಾತನಾಡಿ', symptoms: 'ನನ್ನ ಲಕ್ಷಣಗಳ ಪರಿಶೀಲನೆ', scanRx: 'ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್ ಸ್ಕ್ಯಾನ್', reports: 'ವೈದ್ಯಕೀಯ ವರದಿ ವಿವರಣೆ', reminders: 'ಔಷಧಿ ಜ್ಞಾಪನೆಗಳು',
  hospitals: 'ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಗಳು', appointment: 'ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್', records: 'ನನ್ನ ಆರೋಗ್ಯ ದಾಖಲೆಗಳು', family: 'ಕುಟುಂಬ ಆರೋಗ್ಯ', preventive: 'ತಡೆಗಟ್ಟುವ ಆರೋಗ್ಯ',
  wearables: 'ವೇರಬಲ್ ಆರೋಗ್ಯ ಡೇಟಾ', education: 'ಆರೋಗ್ಯ ಶಿಕ್ಷಣ', emergency: 'ತುರ್ತು', home: 'ಮುಖಪುಟ', more: 'ಇನ್ನಷ್ಟು', speakNow: 'ಈಗ ಮಾತನಾಡಿ', stop: 'ರೆಕಾರ್ಡಿಂಗ್ ನಿಲ್ಲಿಸಿ',
}
const DICTS: Record<Lang, Dict> = { en, ta, hi, te, ml, kn }
export const tr = (lang: Lang | null, key: string) => DICTS[lang || 'en']?.[key] || en[key] || key
export const enOf = (key: string) => en[key] || key

export const TEXT = {
  taglineTa: 'உங்கள் குரலில் ஆரோக்கியம்',
  taglineEn: 'Healthcare at Your Voice',
  welcomeEn: 'Welcome to Uyir Voice AI – Your Healthcare Companion',
  welcomeTa: 'வணக்கம்! உங்கள் உடல்நல உதவியாளர் Uyir Voice AI-க்கு வரவேற்கிறோம்.',
  homeEn: 'Speak in your language. Understand your health. Get the right healthcare support.',
  homeTa: 'உங்கள் மொழியில் பேசுங்கள். உங்கள் ஆரோக்கியத்தைப் புரிந்துகொள்ளுங்கள். சரியான மருத்துவ உதவியைப் பெறுங்கள்.',
  disclaimer: 'Uyir Voice AI provides general health information and assistance. It does not replace a qualified doctor. Please consult a healthcare professional for medical decisions.',
  disclaimerTa: 'Uyir Voice AI பொதுவான உடல்நலத் தகவலும் உதவியும் மட்டுமே வழங்குகிறது. இது தகுதியான மருத்துவருக்கு மாற்று அல்ல. மருத்துவ முடிவுகளுக்கு மருத்துவரை அணுகுங்கள்.',
  unclearTa: 'உங்கள் குரல் தெளிவாகக் கேட்கவில்லை. தயவுசெய்து மீண்டும் பேசுங்கள்.',
  unclearEn: 'Your voice was not heard clearly. Please speak again.',
}
