import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  CONVERSATION_ID,
  chatMessage,
  clinicReply,
  conversation,
  detail,
} from '../../test-utils/messaging-fixtures'
import { server } from '../../test-utils/msw'
import { renderWithProviders } from '../../test-utils/render'
import { ConversationThread } from './ConversationThread'

const ownerMessage = chatMessage('m0000000-0000-4000-8000-000000000003', {
  createdAt: '2026-06-15T11:00:00.000Z',
})
const photoMessage = chatMessage('m0000000-0000-4000-8000-000000000004', {
  body: '',
  createdAt: '2026-06-15T11:05:00.000Z',
  attachment: { id: 'a0000000-0000-4000-8000-000000000001', width: 1600, height: 800 },
})

describe('ConversationThread', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' })
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:photo' }))
  })
  afterAll(() => {
    server.close()
    vi.unstubAllGlobals()
  })
  afterEach(() => {
    cleanup()
    server.resetHandlers()
  })

  const base = conversation(CONVERSATION_ID)

  it('shows Seen under my last message once the other side has read it', () => {
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [clinicReply, ownerMessage], '2026-06-15T11:30:00.000Z')}
        viewerIsClinic={false}
        subtitle="North Paws"
        onSend={async () => undefined}
      />,
    )
    expect(screen.getByTestId('read-receipt')).toHaveTextContent('Seen')
  })

  it('shows no receipt when my last message is newer than their last read', () => {
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [clinicReply, ownerMessage], '2026-06-15T10:30:00.000Z')}
        viewerIsClinic={false}
        subtitle="North Paws"
        onSend={async () => undefined}
      />,
    )
    expect(screen.queryByTestId('read-receipt')).not.toBeInTheDocument()
  })

  it('loads photos with the session and sends a picked photo', async () => {
    server.use(
      http.get('*/api/v1/conversations/:id/attachments/:attachmentId', () =>
        HttpResponse.arrayBuffer(new Uint8Array([1, 2, 3]).buffer, {
          headers: { 'content-type': 'image/webp' },
        }),
      ),
    )
    const onSendPhoto = vi.fn(async () => undefined)
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [photoMessage], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        onSend={async () => undefined}
        onSendPhoto={onSendPhoto}
      />,
    )
    expect(await screen.findByTestId('message-image')).toHaveAttribute('src', 'blob:photo')
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'ear.jpg', { type: 'image/jpeg' })
    await userEvent.upload(screen.getByTestId('photo-input'), file)
    await waitFor(() => expect(onSendPhoto).toHaveBeenCalledWith(file))
  })

  it('refuses photos over 5 MB before sending', async () => {
    const onSendPhoto = vi.fn(async () => undefined)
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [ownerMessage], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        onSend={async () => undefined}
        onSendPhoto={onSendPhoto}
      />,
    )
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' })
    await userEvent.upload(screen.getByTestId('photo-input'), big)
    expect(await screen.findByTestId('composer-error')).toHaveTextContent('larger than 5 MB')
    expect(onSendPhoto).not.toHaveBeenCalled()
  })
})
