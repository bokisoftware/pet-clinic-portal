import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildTestApp } from '../helpers/app.js'
import { authHeader } from '../helpers/auth.js'
import { seedAll, seedClinic, seedPet } from '../helpers/seed.js'

// ADR 0011: one photo per pet, stored in Postgres, served with an ETag. Owners manage it under
// /pets, staff read and replace it under /patients; access follows the pet's clinic and owner.

const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]),
  Buffer.alloc(64, 1),
])
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 2),
])

/** A single-part multipart/form-data body, the way a browser sends `<input type="file" name="file">`. */
function multipart(data: Buffer, filename = 'photo.bin', type = 'application/octet-stream') {
  const boundary = `----pp${Date.now()}`
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`,
  )
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`)
  return {
    payload: Buffer.concat([head, data, tail]),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  }
}

describe('pet photos', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    await seedAll(app.deps.db)
  })

  it('seeds Max (AVIF) and Luna (JPEG) with photos and marks them on the pet', async () => {
    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/pets',
      headers: authHeader(app, 'miaWalker'),
    })
    const [max] = list.json() as { id: string; photoUpdatedAt: string | null }[]
    expect(max?.photoUpdatedAt).toEqual(expect.any(String))

    const photo = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${seedPet('max').id}/photo`,
      headers: authHeader(app, 'miaWalker'),
    })
    expect(photo.statusCode).toBe(200)
    expect(photo.headers['content-type']).toBe('image/avif')
    expect(photo.headers.etag).toMatch(/^"[0-9a-f]{64}"$/)
    expect(photo.rawPayload.length).toBeGreaterThan(1000)

    const again = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${seedPet('max').id}/photo`,
      headers: { ...authHeader(app, 'miaWalker'), 'if-none-match': photo.headers.etag as string },
    })
    expect(again.statusCode).toBe(304)
    expect(again.rawPayload.length).toBe(0)

    const rocky = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${seedPet('rocky').id}/photo`,
      headers: authHeader(app, 'noahReed'),
    })
    expect(rocky.statusCode).toBe(404)
  })

  it('owner uploads, replaces and removes a photo; the type comes from the bytes', async () => {
    const url = `/api/v1/pets/${seedPet('rocky').id}/photo`
    const first = multipart(PNG, 'rocky.jpg', 'image/jpeg') // lying filename and type
    const up = await app.inject({
      method: 'PUT',
      url,
      headers: { ...authHeader(app, 'noahReed'), ...first.headers },
      payload: first.payload,
    })
    expect(up.statusCode).toBe(200)
    expect(up.json().photoUpdatedAt).toEqual(expect.any(String))

    const got = await app.inject({ method: 'GET', url, headers: authHeader(app, 'noahReed') })
    expect(got.statusCode).toBe(200)
    expect(got.headers['content-type']).toBe('image/png')
    expect(got.rawPayload.equals(PNG)).toBe(true)

    const second = multipart(JPEG)
    const replaced = await app.inject({
      method: 'PUT',
      url,
      headers: { ...authHeader(app, 'noahReed'), ...second.headers },
      payload: second.payload,
    })
    expect(replaced.statusCode).toBe(200)
    const after = await app.inject({ method: 'GET', url, headers: authHeader(app, 'noahReed') })
    expect(after.headers['content-type']).toBe('image/jpeg')
    expect(after.headers.etag).not.toBe(got.headers.etag)

    const removed = await app.inject({ method: 'DELETE', url, headers: authHeader(app, 'noahReed') })
    expect(removed.statusCode).toBe(200)
    expect(removed.json().photoUpdatedAt).toBeNull()
    const gone = await app.inject({ method: 'GET', url, headers: authHeader(app, 'noahReed') })
    expect(gone.statusCode).toBe(404)
    const removeAgain = await app.inject({ method: 'DELETE', url, headers: authHeader(app, 'noahReed') })
    expect(removeAgain.statusCode).toBe(404)
  })

  it('rejects files that are not JPEG, PNG, WebP or AVIF', async () => {
    const svg = multipart(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      'x.svg',
      'image/svg+xml',
    )
    const res = await app.inject({
      method: 'PUT',
      url: `/api/v1/pets/${seedPet('rocky').id}/photo`,
      headers: { ...authHeader(app, 'noahReed'), ...svg.headers },
      payload: svg.payload,
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error.details).toEqual([{ path: 'file', message: expect.stringContaining('JPEG') }])

    const noPart = await app.inject({
      method: 'PUT',
      url: `/api/v1/pets/${seedPet('rocky').id}/photo`,
      headers: { ...authHeader(app, 'noahReed'), 'content-type': 'application/json' },
      payload: { file: 'nope' },
    })
    expect(noPart.statusCode).toBe(400)
  })

  it('other owners get 403, other clinics 404, and staff read and replace through /patients', async () => {
    const max = seedPet('max').id
    const asSam = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${max}/photo`,
      headers: authHeader(app, 'samRiversNorth'),
    })
    expect(asSam.statusCode).toBe(403)
    const asSouth = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${max}/photo`,
      headers: authHeader(app, 'samRiversSouth'),
    })
    expect(asSouth.statusCode).toBe(404)

    const asAna = await app.inject({
      method: 'GET',
      url: `/api/v1/patients/${max}/photo`,
      headers: authHeader(app, 'anaNovak'),
    })
    expect(asAna.statusCode).toBe(200)
    expect(asAna.headers['content-type']).toBe('image/avif')

    const asWei = await app.inject({
      method: 'GET',
      url: `/api/v1/patients/${max}/photo`,
      headers: authHeader(app, 'weiChen'),
    })
    expect(asWei.statusCode).toBe(404)

    const asAdmin = await app.inject({
      method: 'GET',
      url: `/api/v1/patients/${max}/photo?clinicId=${seedClinic('northPaws').id}`,
      headers: authHeader(app, 'admin'),
    })
    expect(asAdmin.statusCode).toBe(200)

    const upload = multipart(JPEG, 'max.jpg', 'image/jpeg')
    const vetReplaces = await app.inject({
      method: 'PUT',
      url: `/api/v1/patients/${max}/photo`,
      headers: { ...authHeader(app, 'anaNovak'), ...upload.headers },
      payload: upload.payload,
    })
    expect(vetReplaces.statusCode).toBe(200)
    const ownerSees = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${max}/photo`,
      headers: authHeader(app, 'miaWalker'),
    })
    expect(ownerSees.headers['content-type']).toBe('image/jpeg')
  })
})
