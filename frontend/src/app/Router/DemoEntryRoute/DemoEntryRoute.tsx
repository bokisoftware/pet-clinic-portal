import './DemoEntryRoute.css'
import type { ComponentType } from 'react'
import { useDemoConfig } from '../../../api/hooks/useDemo'
import { LoadingState } from '../../../components/LoadingState'
import { DemoStartPage } from '../../../pages/DemoStartPage'

type Props = { page: ComponentType; reason?: string }

export function DemoEntryRoute({ page: Page, reason }: Props) {
  const config = useDemoConfig()
  if (config.isPending)
    return (
      <div className="demo-entry-route">
        <LoadingState label="Loading" />
      </div>
    )
  if (config.data?.enabled) return <DemoStartPage reason={reason} />
  return <Page />
}
