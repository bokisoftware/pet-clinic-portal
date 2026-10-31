import './OwnerShell.css'
import { useParams } from 'react-router'
import { useClinic } from '../../../api/hooks/useClinics'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import EventIcon from '@mui/icons-material/EventOutlined'
import AssistantIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import { AppShell } from '../../../components/AppShell'

export function OwnerShell() {
  const { clinicSlug = '' } = useParams()
  const clinic = useClinic(clinicSlug)
  const base = `/portal/${clinicSlug}`
  return (
    <div className="owner-shell">
      <AppShell
        portal="owner"
        title={clinic.data?.name ?? 'Pet Portal'}
        clinic={clinic.data}
        nav={[
          { to: `${base}/pets`, label: 'Pets', testId: 'nav-pets', icon: <PetsIcon /> },
          {
            to: `${base}/appointments`,
            label: 'Appointments',
            testId: 'nav-appointments',
            icon: <EventIcon />,
          },
          { to: `${base}/assistant`, label: 'Assistant', testId: 'nav-assistant', icon: <AssistantIcon /> },
        ]}
      />
    </div>
  )
}
