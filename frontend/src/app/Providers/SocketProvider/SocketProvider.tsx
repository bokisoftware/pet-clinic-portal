import './SocketProvider.css'
import { useEffect, type ReactNode } from 'react'
import { useAuth } from '../../../auth/useAuth'
import { connectSocket, disconnectSocket } from '../../../realtime/socket'

type Props = { children: ReactNode }

export function SocketProvider({ children }: Props) {
  const { status } = useAuth()

  useEffect(() => {
    if (status === 'authenticated') connectSocket()
    else if (status === 'anonymous') disconnectSocket()
  }, [status])

  return <div className="socket-provider">{children}</div>
}
