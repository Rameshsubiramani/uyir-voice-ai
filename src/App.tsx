import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './lib/store'
import Layout from './components/Layout'
import { Splash, LanguagePage, LoginPage, ProfilePage } from './pages/Onboarding'
import Dashboard, { MorePage } from './pages/Dashboard'
import TalkPage from './pages/Talk'
import SymptomsPage from './pages/Symptoms'
import PrescriptionPage, { PrescriptionConfirm } from './pages/Prescription'
import RemindersPage from './pages/Reminders'
import ReportsPage from './pages/Reports'
import TimelinePage from './pages/Timeline'
import HospitalsPage from './pages/Hospitals'
import AppointmentPage from './pages/Appointment'
import FamilyPage from './pages/Family'
import PreventivePage from './pages/Preventive'
import WearablesPage from './pages/Wearables'
import PrivacyPage from './pages/Privacy'
import EmergencyPage from './pages/Emergency'
import HistoryPage from './pages/History'
import EducationPage from './pages/Education'
import AbdmPage from './pages/Abdm'
import OfflinePage from './pages/Offline'
import DemoPage from './pages/Demo'

export default function App() {
  const { s } = useStore()
  const loc = useLocation()
  const [splash, setSplash] = useState(() => !sessionStorage.getItem('uyir-splash'))
  useEffect(() => { if (splash) { const t = setTimeout(() => { sessionStorage.setItem('uyir-splash', '1'); setSplash(false) }, 1600); return () => clearTimeout(t) } }, [splash])
  if (splash && loc.pathname !== '/emergency') return <Splash />
  // Emergency screen is always reachable, even before login.
  if (loc.pathname === '/emergency') return s.loggedIn ? <Layout><EmergencyPage /></Layout> : <div className="mx-auto max-w-3xl p-4"><EmergencyPage /></div>
  if (!s.lang) return <LanguagePage first />
  if (!s.loggedIn) return <LoginPage />
  if (!s.profileDone && loc.pathname !== '/language') return <ProfilePage first />
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/more" element={<MorePage />} />
        <Route path="/language" element={<LanguagePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/talk" element={<TalkPage />} />
        <Route path="/symptoms" element={<SymptomsPage />} />
        <Route path="/prescription" element={<PrescriptionPage />} />
        <Route path="/prescription/confirm" element={<PrescriptionConfirm />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/timeline" element={<TimelinePage />} />
        <Route path="/hospitals" element={<HospitalsPage />} />
        <Route path="/appointment" element={<AppointmentPage />} />
        <Route path="/family" element={<FamilyPage />} />
        <Route path="/preventive" element={<PreventivePage />} />
        <Route path="/wearables" element={<WearablesPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/education" element={<EducationPage />} />
        <Route path="/abdm" element={<AbdmPage />} />
        <Route path="/offline" element={<OfflinePage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
