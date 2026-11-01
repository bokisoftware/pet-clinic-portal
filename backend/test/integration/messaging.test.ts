import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildTestApp } from '../helpers/app.js'
import { authHeader } from '../helpers/auth.js'
import { seedAll, seedOwner, seedPet, seedUser } from '../helpers/seed.js'

type Conversation = {
  id: string
  subject: string
  status: string
  unread: boolean
  lastMessageFromClinic: boolean
}

describe('messaging between owners and their clinic', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    await seedAll(app.deps.db)
    app.activeUsers.clear()
  })

  const get = (user: string, url: string) =>
    app.inject({ method: 'GET', url, headers: authHeader(app, user) })
  const post = (user: string, url: string, payload?: object) =>
    app.inject({ method: 'POST', url, headers: authHeader(app, user), ...(payload ? { payload } : {}) })

  it('shows the seeded threads to the right people with unread state', async () => {
    const ben = await get('benCarter', '/api/v1/conversations')
    const subjects = ben.json<Conversation[]>().map((c) => c.subject)
    expect(subjects).toEqual(["Luna's teeth", 'Max still scratching his ear'].sort().reverse())
    expect(ben.json<Conversation[]>().find((c) => c.subject.startsWith('Max'))?.unread).toBe(true)
    expect((await get('benCarter', '/api/v1/conversations/unread-count')).json()).toEqual({ count: 2 })
    expect(
      (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>().map((c) => c.subject),
    ).toEqual(['Max still scratching his ear'])
    expect((await get('samRiversNorth', '/api/v1/conversations/unread-count')).json()).toEqual({ count: 1 })
    expect((await get('weiChen', '/api/v1/conversations?status=open')).json()).toEqual([])
    expect((await get('benCarter', '/api/v1/conversations?mine=true')).json<Conversation[]>()).toHaveLength(1)
    expect((await get('admin', '/api/v1/conversations')).statusCode).toBe(403)
  })

  it('an owner writes, the clinic replies, the owner is notified, and reading clears the badge', async () => {
    const started = await post('miaWalker', '/api/v1/conversations', {
      subject: 'Max not eating',
      body: 'Max skipped breakfast and dinner.',
      petId: seedPet('max').id,
    })
    expect(started.statusCode).toBe(201)
    const id = started.json<{ conversation: { id: string } }>().conversation.id

    const inbox = await get('anaNovak', '/api/v1/conversations?unread=true')
    expect(inbox.json<Conversation[]>().map((c) => c.id)).toContain(id)
    const thread = await get('anaNovak', `/api/v1/conversations/${id}`)
    expect(thread.json()).toMatchObject({
      conversation: {
        subject: 'Max not eating',
        pet: { name: 'Max' },
        owner: { displayName: 'Mia Walker' },
      },
      messages: [{ body: 'Max skipped breakfast and dinner.', author: { fromClinic: false } }],
    })
    expect((await post('anaNovak', `/api/v1/conversations/${id}/read`)).json<{ count: number }>().count).toBe(
      1,
    )

    const draft = await post('anaNovak', `/api/v1/conversations/${id}/draft-reply`)
    expect(draft.json<{ draft: string }>().draft.length).toBeGreaterThan(0)
    const replied = await post('anaNovak', `/api/v1/conversations/${id}/messages`, {
      body: 'Please bring her in today.',
    })
    expect(replied.json<{ author: { fromClinic: boolean } }[]>().at(-1)?.author.fromClinic).toBe(true)
    const notifications = await get('miaWalker', '/api/v1/notifications')
    expect(
      notifications.json<{ items: { kind: string; data: { conversationId?: string } }[] }>().items[0],
    ).toMatchObject({
      kind: 'message.received',
      data: { conversationId: id },
    })
    const mine = (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>()
    expect(mine.find((c) => c.id === id)).toMatchObject({ unread: true, lastMessageFromClinic: true })
    await post('miaWalker', `/api/v1/conversations/${id}/read`)
    expect(
      (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>().find((c) => c.id === id)
        ?.unread,
    ).toBe(false)
  })

  it('staff close, reopen by reply, assign; outsiders get 404 and bad input 400', async () => {
    const id = '00000000-0000-4000-8000-000900000001'
    const closed = await app.inject({
      method: 'PATCH',
      url: `/api/v1/conversations/${id}`,
      headers: authHeader(app, 'anaNovak'),
      payload: { status: 'closed', assignedVetUserId: seedUser('anaNovak').id },
    })
    expect(closed.json()).toMatchObject({ status: 'closed', assignedVet: { displayName: 'Dr. Ana Novak' } })
    await post('miaWalker', `/api/v1/conversations/${id}/messages`, { body: 'One more question.' })
    expect((await get('anaNovak', `/api/v1/conversations/${id}`)).json()).toMatchObject({
      conversation: { status: 'open' },
    })

    expect((await get('weiChen', `/api/v1/conversations/${id}`)).statusCode).toBe(404)
    expect((await get('samRiversNorth', `/api/v1/conversations/${id}`)).statusCode).toBe(404)
    const ownerPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/conversations/${id}`,
      headers: authHeader(app, 'miaWalker'),
      payload: { status: 'closed' },
    })
    expect(ownerPatch.statusCode).toBe(403)
    const foreignVet = await app.inject({
      method: 'PATCH',
      url: `/api/v1/conversations/${id}`,
      headers: authHeader(app, 'anaNovak'),
      payload: { assignedVetUserId: seedUser('weiChen').id },
    })
    expect(foreignVet.statusCode).toBe(400)
    expect((await post('miaWalker', '/api/v1/conversations', { subject: ' ', body: 'x' })).statusCode).toBe(
      400,
    )
    expect(
      (
        await post('miaWalker', '/api/v1/conversations', {
          subject: 'x',
          body: 'y',
          petId: seedPet('luna').id,
        })
      ).statusCode,
    ).toBe(400)
    expect((await post('anaNovak', '/api/v1/conversations', { subject: 'x', body: 'y' })).statusCode).toBe(
      400,
    )
    const byVet = await post('anaNovak', '/api/v1/conversations', {
      subject: 'Vaccination reminder',
      body: 'Max is due for his booster.',
      ownerId: seedOwner('miaWalker').id,
    })
    expect(byVet.json()).toMatchObject({ conversation: { assignedVet: { displayName: 'Dr. Ana Novak' } } })
  })
})
