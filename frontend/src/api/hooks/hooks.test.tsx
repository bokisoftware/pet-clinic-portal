import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../auth/store';
import { clinic, ownerUser, vetUser } from '../../test-utils/fixtures';
import { recordRequests, type RecordedRequest } from '../../test-utils/logic-requests';
import { server } from '../../test-utils/msw';
import { CONVERSATION_ID, conversation, detail } from '../../test-utils/messaging-fixtures';
import { createTestQueryClient, TestProviders } from '../../test-utils/router';
import { useChangePassword, useUpdateProfile } from './useAccount';
import {
  useAdminClinics,
  useCreateClinic,
  useCreateStaff,
  useDeactivateClinic,
  useDeactivateStaff,
  useUpdateClinic,
  useUpdateStaff,
} from './useAdmin';
import { useAdminActiveVetCounts, useAdminClinicTeam } from './useAdminClinicTeam';
import { useAdminDemandForecast, useAdminNoShowStats } from './useAdminInsights';
import { useAdminRevenue } from './useAdminRevenue';
import { useAskAdmin } from './useAnalytics';
import {
  useAppointment,
  useAppointments,
  useAvailability,
  useCancelAppointment,
  useCompleteAppointment,
  useConfirmAppointment,
  useCreateAppointment,
  useNoShowAppointment,
} from './useAppointments';
import {
  toChatMessage,
  useAskAssistant,
  useAssistantConversation,
  useAssistantConversations,
  useDeleteAssistantConversation,
} from './useAssistant';
import { loginRequest, logoutRequest, registerRequest } from './useAuthApi';
import { useAppointmentBrief, useAppointmentSynopsis } from './useBrief';
import { BILLING_PAGE_SIZE, useClinicInvoices, useRevenueSummary } from './useClinicBilling';
import { useClinicTeam } from './useClinicTeam';
import { useClinic, useClinicStaff, useClinicTimeZone } from './useClinics';
import {
  useAddInvoiceLine,
  useInvoice,
  useIssueInvoice,
  usePetInvoices,
  useRemoveInvoiceLine,
  useVoidInvoice,
} from './useInvoices';
import { useOpenConversation } from './useConversations';
import { useCreateArticle, useDraftArticle, useKnowledgeArticles, useUpdateArticle } from './useKnowledge';
import { useNoShowRisk } from './useNoShowRisk';
import { useChangeOwnerPassword, useOwnerProfile, useUpdateOwnerProfile } from './useOwnerAccount';
import { useOwnerPetsRecords } from './useOwnerHome';
import { useOwnerInvoice, useOwnerInvoices, usePayOwnerInvoice } from './useOwnerInvoices';
import { useOwnerWeightTrend } from './useOwnerWeightTrend';
import { usePatient, usePatients, usePatientSynopsis } from './usePatients';
import { usePetPhotoUrl, useRemovePetPhoto, useUploadPetPhoto } from './usePetPhoto';
import { useArchivePet, useCreatePet, usePet, usePets, useUpdatePet } from './usePets';
import { usePriceList, useReplacePriceList } from './usePriceList';
import { useCreateRecord, usePetRecords } from './useRecords';
import { useVetPatientAppointments } from './useVetPatientAppointments';
import { useVetPatientRecordImport } from './useVetPatientRecordImport';
import { useVetPatientWeightTrend } from './useVetPatientWeightTrend';
import { useStructureVisitNotes } from './useVisitNotes';

function hook<T>(use: () => T, route = '/') {
  const queryClient = createTestQueryClient();
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestProviders queryClient={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/portal/:clinicSlug" element={children} />
          <Route path="*" element={children} />
        </Routes>
      </MemoryRouter>
    </TestProviders>
  );
  const rendered = renderHook(use, { wrapper });
  const invalidated = () =>
    invalidate.mock.calls.map((call) => (call[0] as { queryKey: readonly unknown[] }).queryKey);
  return { ...rendered, queryClient, invalidated };
}

async function settle<T extends { isSuccess: boolean; isError: boolean }>(get: () => T) {
  await waitFor(() => expect(get().isSuccess || get().isError).toBe(true));
  return get();
}

function only(requests: RecordedRequest[]) {
  expect(requests).toHaveLength(1);
  return requests[0];
}

describe('API hooks', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });
  afterAll(() => server.close());

  describe('account', () => {
    it('updating the profile refreshes the stored user and keeps the token', async () => {
      setSession('tok', vetUser);
      const requests = recordRequests(() => ({ ...vetUser, displayName: 'Dr Renamed' }));
      const { result } = hook(() => useUpdateProfile());
      await act(() => result.current.mutateAsync({ displayName: 'Dr Renamed' }));
      expect(only(requests)).toMatchObject({
        method: 'PATCH',
        path: '/api/v1/me',
        body: { displayName: 'Dr Renamed' },
      });
      expect(getAuthState()).toMatchObject({ accessToken: 'tok', user: { displayName: 'Dr Renamed' } });
    });

    it('a profile update without a session does not create one', async () => {
      recordRequests(() => vetUser);
      const { result } = hook(() => useUpdateProfile());
      await act(() => result.current.mutateAsync({ displayName: 'X' }));
      expect(getAuthState().status).toBe('anonymous');
    });

    it('changing the password stores the new session and throws the API message otherwise', async () => {
      let status = 200;
      const requests = recordRequests(() =>
        status === 200
          ? { accessToken: 'renewed', user: vetUser }
          : HttpResponse.json(
              { error: { code: 'WRONG_PASSWORD', message: 'Current password is wrong' } },
              { status },
            ),
      );
      const { result } = hook(() => useChangePassword());
      await act(() => result.current.mutateAsync({ currentPassword: 'a', newPassword: 'b' }));
      expect(getAuthState()).toMatchObject({ status: 'authenticated', accessToken: 'renewed' });
      expect(requests[0]).toMatchObject({
        path: '/api/v1/me/password',
        body: { currentPassword: 'a', newPassword: 'b' },
      });
      status = 400;
      await expect(result.current.mutateAsync({ currentPassword: 'x', newPassword: 'b' })).rejects.toThrow(
        'Current password is wrong',
      );
    });

    it('owner profile loads, updates the cache and session, and password errors surface', async () => {
      setSession('tok', ownerUser);
      let fail = false;
      const requests = recordRequests((r) => {
        if (r.path === '/api/v1/me/password')
          return fail
            ? HttpResponse.json({ error: { code: 'WEAK', message: 'Too weak' } }, { status: 400 })
            : { accessToken: 'renewed', user: ownerUser };
        return r.method === 'PATCH' ? { ...ownerUser, phone: '061' } : ownerUser;
      });
      const profile = hook(() => useOwnerProfile());
      expect((await settle(() => profile.result.current)).data).toEqual(ownerUser);
      const update = hook(() => useUpdateOwnerProfile());
      await act(() => update.result.current.mutateAsync({ phone: '061' }));
      expect(update.queryClient.getQueryData(['me'])).toMatchObject({ phone: '061' });
      expect(getAuthState().user?.phone).toBe('061');
      const password = hook(() => useChangeOwnerPassword());
      await act(() => password.result.current.mutateAsync({ currentPassword: 'a', newPassword: 'b' }));
      fail = true;
      await expect(
        password.result.current.mutateAsync({ currentPassword: 'a', newPassword: 'b' }),
      ).rejects.toThrow('Too weak');
      expect(requests.map((r) => r.method)).toEqual(['GET', 'PATCH', 'POST', 'POST']);
    });

    it('owner profile update without a session only updates the cache', async () => {
      recordRequests(() => ownerUser);
      const update = hook(() => useUpdateOwnerProfile());
      await act(() => update.result.current.mutateAsync({ displayName: 'Mia' }));
      expect(update.queryClient.getQueryData(['me'])).toEqual(ownerUser);
      expect(getAuthState().status).toBe('anonymous');
    });
  });

  describe('admin', () => {
    it('lists clinics and every clinic mutation hits its endpoint and refreshes clinic lists', async () => {
      const requests = recordRequests((r) => (r.method === 'GET' ? [clinic] : { id: 'x' }));
      const list = hook(() => useAdminClinics());
      expect((await settle(() => list.result.current)).data).toEqual([clinic]);

      const create = hook(() => useCreateClinic());
      await act(() =>
        create.result.current.mutateAsync({
          name: 'New',
          slug: 'new',
          address: 'A',
          timezone: 'UTC',
          openingHours: clinic.openingHours,
        }),
      );
      expect(create.invalidated()).toEqual([['admin', 'clinics'], ['clinics'], ['patients']]);
      const update = hook(() => useUpdateClinic());
      await act(() => update.result.current.mutateAsync({ id: 'c1', body: { name: 'Renamed' } }));
      const deactivate = hook(() => useDeactivateClinic());
      await act(() => deactivate.result.current.mutateAsync('c1'));
      const createStaff = hook(() => useCreateStaff());
      await act(() =>
        createStaff.result.current.mutateAsync({
          clinicId: 'c1',
          body: {
            email: 'a@b.c',
            password: 'Passw0rd!',
            displayName: 'Dr A',
            specialties: [],
            isManager: false,
          },
        }),
      );
      const updateStaff = hook(() => useUpdateStaff());
      await act(() =>
        updateStaff.result.current.mutateAsync({
          clinicId: 'c1',
          userId: 'u1',
          body: { displayName: 'Dr B' },
        }),
      );
      const deactivateStaff = hook(() => useDeactivateStaff());
      await act(() => deactivateStaff.result.current.mutateAsync({ clinicId: 'c1', userId: 'u1' }));

      expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
        'GET /api/v1/admin/clinics',
        'POST /api/v1/clinics',
        'PATCH /api/v1/clinics/c1',
        'POST /api/v1/clinics/c1/deactivate',
        'POST /api/v1/clinics/c1/staff',
        'PATCH /api/v1/clinics/c1/staff/u1',
        'POST /api/v1/clinics/c1/staff/u1/deactivate',
      ]);
      expect(requests[2]?.body).toEqual({ name: 'Renamed' });
    });

    it('loads a clinic team and counts only active vets per clinic', async () => {
      recordRequests((r) =>
        r.path.includes('/c1/')
          ? [{ isActive: true }, { isActive: false }, { isActive: true }]
          : [{ isActive: true }],
      );
      const team = hook(() => useAdminClinicTeam('c1'));
      expect((await settle(() => team.result.current)).data).toHaveLength(3);
      const idle = hook(() => useAdminClinicTeam(undefined));
      expect(idle.result.current.fetchStatus).toBe('idle');
      const counts = hook(() => useAdminActiveVetCounts(['c1', 'c2']));
      await waitFor(() => expect(counts.result.current.size).toBe(2));
      expect(counts.result.current.get('c1')).toBe(2);
      expect(counts.result.current.get('c2')).toBe(1);
    });

    it('treats an unknown clinic in insights as no data but surfaces other failures', async () => {
      const requests = recordRequests((r) =>
        r.path.endsWith('/forecast')
          ? HttpResponse.json({ detail: 'Unknown clinic' }, { status: 404 })
          : HttpResponse.json({ detail: 'Model offline' }, { status: 503 }),
      );
      const forecast = hook(() => useAdminDemandForecast('c1'));
      const settled = await settle(() => forecast.result.current);
      expect(settled.isSuccess).toBe(true);
      expect(settled.data).toBeNull();
      const stats = hook(() => useAdminNoShowStats('c1'));
      expect((await settle(() => stats.result.current)).error?.message).toBe('Model offline');
      expect(requests.map((r) => r.path)).toEqual([
        '/api/insights/clinics/c1/forecast',
        '/api/insights/clinics/c1/no-show-stats',
      ]);
    });

    it('returns insights when the clinic is known', async () => {
      recordRequests(() => ({ clinicId: 'c1', rate: 0.1 }));
      const stats = hook(() => useAdminNoShowStats('c1'));
      expect((await settle(() => stats.result.current)).data).toEqual({ clinicId: 'c1', rate: 0.1 });
    });

    it('loads revenue per clinic and asks analytics questions with or without a clinic', async () => {
      const requests = recordRequests((r) =>
        r.path.includes('billing') ? { totalCents: 100 } : { answer: 'ok' },
      );
      const revenue = hook(() => useAdminRevenue('c1'));
      await settle(() => revenue.result.current);
      const ask = hook(() => useAskAdmin());
      await act(() => ask.result.current.mutateAsync({ question: 'How many?' }));
      await act(() => ask.result.current.mutateAsync({ question: 'And here?', clinicId: 'c1' }));
      expect(requests[0]).toMatchObject({ path: '/api/billing/summary', query: { clinicId: 'c1' } });
      expect(requests[1]?.body).toEqual({ question: 'How many?' });
      expect(requests[2]?.body).toEqual({ question: 'And here?', clinicId: 'c1' });
    });

    it('manages knowledge articles', async () => {
      const requests = recordRequests((r) => (r.method === 'GET' ? [] : { id: 'k1' }));
      const list = hook(() => useKnowledgeArticles());
      await settle(() => list.result.current);
      const create = hook(() => useCreateArticle());
      await act(() =>
        create.result.current.mutateAsync({ title: 'Ticks', body: 'b', species: ['dog'], tags: [] } as never),
      );
      const update = hook(() => useUpdateArticle());
      await act(() => update.result.current.mutateAsync({ id: 'k1', body: { title: 'Ticks 2' } }));
      const draft = hook(() => useDraftArticle());
      await act(() => draft.result.current.mutateAsync({ title: 'Fleas', species: ['cat'] }));
      expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
        'GET /api/v1/admin/knowledge',
        'POST /api/v1/admin/knowledge',
        'PATCH /api/v1/admin/knowledge/k1',
        'POST /api/v1/admin/knowledge/draft',
      ]);
      expect(update.invalidated()).toEqual([['admin', 'knowledge']]);
    });
  });

  describe('appointments', () => {
    it('queries lists with filters, single appointments and availability', async () => {
      const requests = recordRequests((r) => (r.path.endsWith('availability') ? { slots: [] } : []));
      const list = hook(() => useAppointments({ mine: true, status: 'confirmed' }));
      await settle(() => list.result.current);
      const one = hook(() => useAppointment('a1', 'c1'));
      await settle(() => one.result.current);
      const plain = hook(() => useAppointment('a2'));
      await settle(() => plain.result.current);
      const slots = hook(() => useAvailability('north-paws', 'v1', '2026-11-02', 30));
      await settle(() => slots.result.current);
      const idle = hook(() => useAvailability('north-paws', undefined, '2026-11-02', 30));
      expect(idle.result.current.fetchStatus).toBe('idle');
      expect(requests.map((r) => [r.path, r.query])).toEqual([
        ['/api/v1/appointments', { mine: 'true', status: 'confirmed' }],
        ['/api/v1/appointments/a1', { clinicId: 'c1' }],
        ['/api/v1/appointments/a2', {}],
        [
          '/api/v1/clinics/north-paws/availability',
          { vetUserId: 'v1', date: '2026-11-02', durationMinutes: '30' },
        ],
      ]);
    });

    it('every appointment command posts to its endpoint and refreshes appointments and clinics', async () => {
      const requests = recordRequests(() => ({ id: 'a1' }));
      const create = hook(() => useCreateAppointment());
      await act(() =>
        create.result.current.mutateAsync({
          petId: 'p1',
          vetUserId: 'v1',
          startsAt: '2026-11-02T09:00:00.000Z',
          durationMinutes: 30,
          reason: 'Checkup',
        }),
      );
      expect(create.invalidated()).toEqual([['appointments'], ['clinics']]);
      const cancel = hook(() => useCancelAppointment());
      await act(() => cancel.result.current.mutateAsync({ id: 'a1', reason: 'Sick', clinicId: 'c1' }));
      await act(() => cancel.result.current.mutateAsync({ id: 'a2' }));
      const confirm = hook(() => useConfirmAppointment());
      await act(() => confirm.result.current.mutateAsync({ id: 'a1', clinicId: 'c1' }));
      await act(() => confirm.result.current.mutateAsync({ id: 'a2' }));
      const complete = hook(() => useCompleteAppointment());
      await act(() => complete.result.current.mutateAsync({ id: 'a1' }));
      const noShow = hook(() => useNoShowAppointment());
      await act(() => noShow.result.current.mutateAsync({ id: 'a1', clinicId: 'c1' }));
      await act(() => noShow.result.current.mutateAsync({ id: 'a2' }));
      expect(requests.map((r) => [r.path, r.query, r.body])).toEqual([
        [
          '/api/v1/appointments',
          {},
          {
            petId: 'p1',
            vetUserId: 'v1',
            startsAt: '2026-11-02T09:00:00.000Z',
            durationMinutes: 30,
            reason: 'Checkup',
          },
        ],
        ['/api/v1/appointments/a1/cancel', { clinicId: 'c1' }, { reason: 'Sick' }],
        ['/api/v1/appointments/a2/cancel', {}, {}],
        ['/api/v1/appointments/a1/confirm', { clinicId: 'c1' }, null],
        ['/api/v1/appointments/a2/confirm', {}, null],
        ['/api/v1/appointments/a1/complete', {}, null],
        ['/api/v1/appointments/a1/no-show', { clinicId: 'c1' }, null],
        ['/api/v1/appointments/a2/no-show', {}, null],
      ]);
    });

    it('loads briefs and synopses and sorts a patient history newest first', async () => {
      const requests = recordRequests((r) =>
        r.path === '/api/v1/appointments'
          ? [
              { id: 'old', startsAt: '2026-01-01T09:00:00Z' },
              { id: 'new', startsAt: '2026-05-01T09:00:00Z' },
            ]
          : { summary: 's' },
      );
      const brief = hook(() => useAppointmentBrief('a1'));
      await settle(() => brief.result.current);
      const disabled = hook(() => useAppointmentBrief('a1', false));
      expect(disabled.result.current.fetchStatus).toBe('idle');
      const synopsis = hook(() => useAppointmentSynopsis('a1'));
      await settle(() => synopsis.result.current);
      const history = hook(() => useVetPatientAppointments('p1'));
      const data = (await settle(() => history.result.current)).data;
      expect(data?.map((a) => a.id)).toEqual(['new', 'old']);
      expect(requests.map((r) => r.path)).toEqual([
        '/api/v1/appointments/a1/brief',
        '/api/v1/appointments/a1/synopsis',
        '/api/v1/appointments',
      ]);
    });
  });

  describe('assistant and visit notes', () => {
    it('maps stored messages to chat messages, keeping a suggested visit', () => {
      const at = '2026-06-01T10:00:00.000Z';
      expect(
        toChatMessage({ id: 'q', role: 'user', content: 'Food?', citations: [], createdAt: at }),
      ).toEqual({
        id: 'q',
        role: 'user',
        text: 'Food?',
      });
      expect(
        toChatMessage({
          id: 'a',
          role: 'assistant',
          content: 'Kibble',
          citations: [{ label: 'Diet' }],
          suggestedAppointment: { urgency: 'soon', durationMinutes: 30 },
          createdAt: at,
        }),
      ).toEqual({
        id: 'a',
        role: 'assistant',
        reply: {
          answer: 'Kibble',
          citations: [{ label: 'Diet' }],
          suggestedAppointment: { urgency: 'soon', durationMinutes: 30 },
        },
      });
    });

    it('lists, opens and deletes assistant conversations; asking stores the turn in the thread cache', async () => {
      const thread = {
        conversation: {
          id: 'c1',
          petId: 'p1',
          title: 'Food?',
          messageCount: 0,
          createdAt: '2026-06-01T10:00:00.000Z',
          updatedAt: '2026-06-01T10:00:00.000Z',
        },
        messages: [],
      };
      const requests = recordRequests((r) =>
        r.method === 'DELETE'
          ? new Response(null, { status: 204 })
          : r.path.endsWith('/assistant')
            ? {
                conversationId: 'c1',
                title: 'Food?',
                answer: 'Kibble',
                citations: [],
                suggestedAppointment: { urgency: 'routine', durationMinutes: 30 },
              }
            : r.path.endsWith('/c1')
              ? thread
              : [],
      );
      const list = hook(() => useAssistantConversations('p1'));
      await settle(() => list.result.current);
      const none = hook(() => useAssistantConversations(undefined));
      expect(none.result.current.fetchStatus).toBe('idle');
      const opened = hook(() => useAssistantConversation('c1'));
      await settle(() => opened.result.current);
      const ask = hook(() => useAskAssistant());
      await act(() =>
        ask.result.current.mutateAsync({ petId: 'p1', question: 'Food?', conversationId: 'c1' }),
      );
      const cached = ask.queryClient.getQueryData<{ messages: { role: string; content: string }[] }>([
        'assistant',
        'thread',
        'c1',
      ]);
      expect(cached?.messages.map((m) => [m.role, m.content])).toEqual([
        ['user', 'Food?'],
        ['assistant', 'Kibble'],
      ]);
      expect(ask.invalidated()).toEqual([['assistant', 'list']]);
      const remove = hook(() => useDeleteAssistantConversation());
      await act(() => remove.result.current.mutateAsync('c1'));
      expect(remove.invalidated()).toEqual([['assistant', 'list']]);
      expect(requests.map((r) => [r.method, r.path, r.query, r.body])).toEqual([
        ['GET', '/api/v1/assistant/conversations', { petId: 'p1' }, null],
        ['GET', '/api/v1/assistant/conversations/c1', {}, null],
        ['POST', '/api/v1/pets/p1/assistant', {}, { question: 'Food?', conversationId: 'c1' }],
        ['DELETE', '/api/v1/assistant/conversations/c1', {}, null],
      ]);
    });

    it('a failed delete throws the API message', async () => {
      recordRequests(() =>
        HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Conversation not found' } },
          { status: 404 },
        ),
      );
      const remove = hook(() => useDeleteAssistantConversation());
      await expect(remove.result.current.mutateAsync('c1')).rejects.toThrow('Conversation not found');
    });

    it('posts assistant questions and visit notes for a pet', async () => {
      const requests = recordRequests(() => ({
        conversationId: 'c1',
        title: 'Food?',
        answer: 'Hi',
        citations: [],
      }));
      const ask = hook(() => useAskAssistant());
      await act(() => ask.result.current.mutateAsync({ petId: 'p1', question: 'Food?' }));
      const notes = hook(() => useStructureVisitNotes('p1'));
      await act(() => notes.result.current.mutateAsync('ear infection'));
      expect(requests.map((r) => [r.path, r.body])).toEqual([
        ['/api/v1/pets/p1/assistant', { question: 'Food?' }],
        ['/api/v1/pets/p1/visit-notes/structure', { rawNotes: 'ear infection' }],
      ]);
    });
  });

  describe('conversations', () => {
    it('marks an unread conversation read once it loads and posts replies', async () => {
      setSession('tok', ownerUser);
      const unread = detail(conversation(CONVERSATION_ID, { unread: true }), []);
      const requests = recordRequests((r) => (r.method === 'GET' ? unread : { ok: true }));
      const opened = hook(() => useOpenConversation(CONVERSATION_ID));
      await waitFor(() =>
        expect(requests.map((r) => `${r.method} ${r.path}`)).toContain(
          `POST /api/v1/conversations/${CONVERSATION_ID}/read`,
        ),
      );
      await act(() => opened.result.current.send('Thanks'));
      expect(requests.find((r) => r.path.endsWith('/messages'))).toMatchObject({
        method: 'POST',
        body: { body: 'Thanks' },
      });
    });

    it('leaves a read conversation alone and loads nothing without an id', async () => {
      setSession('tok', ownerUser);
      const read = detail(conversation(CONVERSATION_ID), []);
      const requests = recordRequests(() => read);
      const none = hook(() => useOpenConversation(undefined));
      expect(none.result.current.detail.fetchStatus).toBe('idle');
      const opened = hook(() => useOpenConversation(CONVERSATION_ID));
      await settle(() => opened.result.current.detail);
      expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
        `GET /api/v1/conversations/${CONVERSATION_ID}`,
      ]);
    });
  });

  describe('auth requests', () => {
    it('login and register post credentials and logout posts with no body', async () => {
      const requests = recordRequests(() => ({ accessToken: 't', user: ownerUser }));
      await loginRequest({ email: 'a@b.c', password: 'p', clinicSlug: 'north-paws' });
      await registerRequest({
        clinicSlug: 'north-paws',
        email: 'a@b.c',
        password: 'p',
        displayName: 'A',
        phone: '1',
      });
      await logoutRequest();
      expect(requests.map((r) => r.path)).toEqual([
        '/api/v1/auth/login',
        '/api/v1/auth/register',
        '/api/v1/auth/logout',
      ]);
    });
  });

  describe('billing', () => {
    it('pages clinic invoices by status and loads the revenue summary', async () => {
      const requests = recordRequests(() => ({ items: [], total: 0 }));
      const issued = hook(() => useClinicInvoices('issued', 2));
      await settle(() => issued.result.current);
      const all = hook(() => useClinicInvoices(undefined, 1));
      await settle(() => all.result.current);
      const summary = hook(() => useRevenueSummary('2026-10-01', '2026-10-31'));
      await settle(() => summary.result.current);
      expect(requests.map((r) => r.query)).toEqual([
        { status: 'issued', page: '2', pageSize: String(BILLING_PAGE_SIZE) },
        { page: '1', pageSize: String(BILLING_PAGE_SIZE) },
        { from: '2026-10-01', to: '2026-10-31' },
      ]);
    });

    it('collects every page of a pet invoice list', async () => {
      const requests = recordRequests((r) =>
        r.query['page'] === '1'
          ? { items: [{ id: 'i1' }], total: '2' }
          : { items: [{ id: 'i2' }], total: '2' },
      );
      const invoices = hook(() => usePetInvoices('p1'));
      expect((await settle(() => invoices.result.current)).data?.map((i) => i.id)).toEqual(['i1', 'i2']);
      expect(requests.map((r) => r.query['page'])).toEqual(['1', '2']);
      expect(hook(() => usePetInvoices('')).result.current.fetchStatus).toBe('idle');
    });

    it('stops paging when a page comes back empty', async () => {
      recordRequests(() => ({ items: [], total: 5 }));
      const invoices = hook(() => usePetInvoices('p1'));
      expect((await settle(() => invoices.result.current)).data).toEqual([]);
    });

    it('invoice commands update the cached invoice and refresh the pet list', async () => {
      const invoice = { id: 'i1', petId: 'p1', status: 'issued' };
      const requests = recordRequests(() => invoice);
      const detail = hook(() => useInvoice('i1'));
      await settle(() => detail.result.current);
      const issue = hook(() => useIssueInvoice());
      await act(() => issue.result.current.mutateAsync('i1'));
      expect(issue.queryClient.getQueryData(['billing', 'invoices', 'detail', 'i1'])).toEqual(invoice);
      expect(issue.invalidated()).toEqual([['billing']]);
      const voided = hook(() => useVoidInvoice());
      await act(() => voided.result.current.mutateAsync('i1'));
      const add = hook(() => useAddInvoiceLine());
      await act(() => add.result.current.mutateAsync({ invoiceId: 'i1', code: 'VAX', quantity: 2 }));
      const remove = hook(() => useRemoveInvoiceLine());
      await act(() => remove.result.current.mutateAsync({ invoiceId: 'i1', lineId: 'l1' }));
      expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
        'GET /api/billing/invoices/i1',
        'POST /api/billing/invoices/i1/issue',
        'POST /api/billing/invoices/i1/void',
        'POST /api/billing/invoices/i1/lines',
        'DELETE /api/billing/invoices/i1/lines/l1',
      ]);
      expect(requests[3]?.body).toEqual({
        code: 'VAX',
        quantity: 2,
        description: null,
        unitPriceCents: null,
      });
    });

    it('loads and replaces the price list', async () => {
      const list = { currency: 'EUR', items: [{ code: 'VAX', name: 'Vaccine', unitPriceCents: 3000 }] };
      const requests = recordRequests(() => list);
      const prices = hook(() => usePriceList());
      await settle(() => prices.result.current);
      expect(hook(() => usePriceList(false)).result.current.fetchStatus).toBe('idle');
      const replace = hook(() => useReplacePriceList());
      await act(() => replace.result.current.mutateAsync(list.items as never));
      expect(replace.queryClient.getQueryData(['billing', 'price-list'])).toEqual(list);
      expect(requests[1]).toMatchObject({ method: 'PUT', body: { items: list.items } });
    });

    it('owner invoices list, load and pay, with billing problems turned into readable errors', async () => {
      let failing = false;
      const requests = recordRequests((r) => {
        if (failing) return HttpResponse.json({ title: 'Payment declined' }, { status: 402 });
        return r.path === '/api/billing/invoices' ? { items: [{ id: 'i1' }], total: 1 } : { id: 'i1' };
      });
      const all = hook(() => useOwnerInvoices());
      expect((await settle(() => all.result.current)).data).toEqual([{ id: 'i1' }]);
      const forPet = hook(() => useOwnerInvoices('p1'));
      await settle(() => forPet.result.current);
      const one = hook(() => useOwnerInvoice('i1'));
      await settle(() => one.result.current);
      const pay = hook(() => usePayOwnerInvoice('i1'));
      await act(() => pay.result.current.mutateAsync());
      expect(pay.invalidated()).toEqual([['owner-invoices']]);
      failing = true;
      await expect(pay.result.current.mutateAsync()).rejects.toMatchObject({
        status: 402,
        code: 'BILLING',
        message: 'Payment declined',
      });
      expect(requests.map((r) => [r.method, r.path, r.query, r.body])).toEqual([
        ['GET', '/api/billing/invoices', { pageSize: '100' }, null],
        ['GET', '/api/billing/invoices', { petId: 'p1', pageSize: '100' }, null],
        ['GET', '/api/billing/invoices/i1', {}, null],
        ['POST', '/api/billing/invoices/i1/pay', {}, { method: 'card' }],
        ['POST', '/api/billing/invoices/i1/pay', {}, { method: 'card' }],
      ]);
    });

    it('owner invoice errors fall back to detail or the status', async () => {
      let body: unknown = { detail: 'Not yours' };
      recordRequests(() => HttpResponse.json(body as Record<string, unknown>, { status: 403 }));
      const one = hook(() => useOwnerInvoice('i1'));
      expect((await settle(() => one.result.current)).error?.message).toBe('Not yours');
      body = { other: 1 };
      const two = hook(() => useOwnerInvoice('i2'));
      expect((await settle(() => two.result.current)).error?.message).toBe('Request failed with status 403');
    });
  });

  describe('clinics', () => {
    it('loads a clinic and its staff by slug and reads the time zone from the URL or the user', async () => {
      const requests = recordRequests((r) => (r.path.endsWith('/staff') ? [] : clinic));
      const one = hook(() => useClinic('north-paws'));
      await settle(() => one.result.current);
      const staff = hook(() => useClinicStaff('north-paws'));
      await settle(() => staff.result.current);
      expect(hook(() => useClinic(undefined)).result.current.fetchStatus).toBe('idle');
      const fromUrl = hook(() => useClinicTimeZone(), '/portal/south-tails');
      await waitFor(() => expect(fromUrl.result.current).toBe('Europe/Belgrade'));
      setSession('tok', vetUser);
      const fromUser = hook(() => useClinicTimeZone());
      await waitFor(() => expect(fromUser.result.current).toBe('Europe/Belgrade'));
      expect(requests.map((r) => r.path)).toEqual([
        '/api/v1/clinics/north-paws',
        '/api/v1/clinics/north-paws/staff',
        '/api/v1/clinics/south-tails',
        '/api/v1/clinics/north-paws',
      ]);
    });

    it('loads a clinic team for vets', async () => {
      recordRequests(() => [{ id: 'v1' }]);
      const team = hook(() => useClinicTeam('c1'));
      expect((await settle(() => team.result.current)).data).toEqual([{ id: 'v1' }]);
      expect(hook(() => useClinicTeam(undefined)).result.current.fetchStatus).toBe('idle');
    });
  });

  describe('insights', () => {
    it('asks the risk of each appointment once and indexes them by id', async () => {
      const requests = recordRequests(() => [
        { appointmentId: 'a1', risk: 0.2 },
        { appointmentId: 'a2', risk: 0.7 },
      ]);
      const risks = hook(() => useNoShowRisk(['a2', 'a1', 'a2']));
      const data = (await settle(() => risks.result.current)).data;
      expect(data?.get('a2')).toMatchObject({ risk: 0.7 });
      expect(requests[0]?.query).toEqual({ ids: 'a1,a2' });
      expect(hook(() => useNoShowRisk([])).result.current.fetchStatus).toBe('idle');
    });

    it('owner weight trend is null when the service has nothing', async () => {
      let ok = true;
      recordRequests(() => (ok ? { slope: 0.1 } : HttpResponse.json({ detail: 'none' }, { status: 404 })));
      const trend = hook(() => useOwnerWeightTrend('p1'));
      expect((await settle(() => trend.result.current)).data).toEqual({ slope: 0.1 });
      ok = false;
      const missing = hook(() => useOwnerWeightTrend('p2'));
      expect((await settle(() => missing.result.current)).data).toBeNull();
    });

    it('vet weight trend and record import call the insights service', async () => {
      const requests = recordRequests(() => ({ records: [] }));
      const trend = hook(() => useVetPatientWeightTrend('p1'));
      await settle(() => trend.result.current);
      const extract = hook(() => useVetPatientRecordImport());
      await act(() =>
        extract.result.current.mutateAsync(new File(['pdf'], 'history.pdf', { type: 'application/pdf' })),
      );
      expect(requests.map((r) => [r.method, r.path, r.body])).toEqual([
        ['GET', '/api/insights/pets/p1/weight-trend', null],
        ['POST', '/api/insights/records/extract', expect.anything()],
      ]);
    });
  });

  describe('pets, patients and records', () => {
    it('loads patients with filters, a single patient and its synopsis', async () => {
      const requests = recordRequests(() => []);
      const all = hook(() => usePatients());
      await settle(() => all.result.current);
      const clinicArchived = hook(() => usePatients('c1', true));
      await settle(() => clinicArchived.result.current);
      const one = hook(() => usePatient('p1', 'c1'));
      await settle(() => one.result.current);
      const plain = hook(() => usePatient('p2'));
      await settle(() => plain.result.current);
      const synopsis = hook(() => usePatientSynopsis('p1'));
      await settle(() => synopsis.result.current);
      expect(requests.map((r) => [r.path, r.query])).toEqual([
        ['/api/v1/patients', { includeArchived: 'false' }],
        ['/api/v1/patients', { clinicId: 'c1', includeArchived: 'true' }],
        ['/api/v1/patients/p1', { clinicId: 'c1' }],
        ['/api/v1/patients/p2', {}],
        ['/api/v1/patients/p1/synopsis', {}],
      ]);
    });

    it('pet queries and mutations hit the pet endpoints and refresh the pet list', async () => {
      const requests = recordRequests((r) =>
        r.path === '/api/v1/pets' && r.method === 'GET' ? [] : { id: 'p1' },
      );
      const list = hook(() => usePets());
      await settle(() => list.result.current);
      const one = hook(() => usePet('p1'));
      await settle(() => one.result.current);
      const create = hook(() => useCreatePet());
      await act(() => create.result.current.mutateAsync({ name: 'Max', species: 'dog' } as never));
      const update = hook(() => useUpdatePet('p1'));
      await act(() => update.result.current.mutateAsync({ name: 'Maxi' }));
      const archive = hook(() => useArchivePet());
      await act(() => archive.result.current.mutateAsync('p1'));
      expect(archive.invalidated()).toEqual([['pets']]);
      expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual([
        'GET /api/v1/pets',
        'GET /api/v1/pets/p1',
        'POST /api/v1/pets',
        'PATCH /api/v1/pets/p1',
        'DELETE /api/v1/pets/p1',
      ]);
    });

    it('records load per pet and a new record refreshes the records and the synopsis', async () => {
      const requests = recordRequests((r) => (r.method === 'GET' ? [{ id: `r-${r.path}` }] : { id: 'r1' }));
      const records = hook(() => usePetRecords('p1', 'c1'));
      await settle(() => records.result.current);
      const own = hook(() => usePetRecords('p1'));
      await settle(() => own.result.current);
      const create = hook(() => useCreateRecord('p1'));
      await act(() =>
        create.result.current.mutateAsync({
          kind: 'weight',
          occurredAt: '2026-10-01T10:00:00.000Z',
          data: { kg: 4 },
        }),
      );
      expect(create.invalidated()).toEqual([
        ['pets', 'p1', 'records'],
        ['patients', 'p1', 'synopsis'],
      ]);
      const home = hook(() => useOwnerPetsRecords(['p1', 'p2']));
      await waitFor(() => expect(home.result.current.isPending).toBe(false));
      expect(home.result.current.records).toHaveLength(2);
      expect(home.result.current.isError).toBe(false);
      act(() => home.result.current.refetch());
      expect(requests.slice(0, 3).map((r) => [r.method, r.query])).toEqual([
        ['GET', { clinicId: 'c1' }],
        ['GET', {}],
        ['POST', {}],
      ]);
    });

    it('fetches a pet photo as an object URL only when the pet has one', async () => {
      vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:photo') }));
      const requests = recordRequests(
        () =>
          new HttpResponse(new Blob(['img'], { type: 'image/jpeg' }), {
            headers: { 'content-type': 'image/jpeg' },
          }),
      );
      const owner = hook(() => usePetPhotoUrl('pets', { id: 'p1', photoUpdatedAt: '2026-10-01T00:00:00Z' }));
      expect((await settle(() => owner.result.current)).data).toBe('blob:photo');
      const vet = hook(() =>
        usePetPhotoUrl('patients', { id: 'p1', photoUpdatedAt: '2026-10-01T00:00:00Z' }, 'c1'),
      );
      await settle(() => vet.result.current);
      const vetOwn = hook(() =>
        usePetPhotoUrl('patients', { id: 'p2', photoUpdatedAt: '2026-10-01T00:00:00Z' }),
      );
      await settle(() => vetOwn.result.current);
      const none = hook(() => usePetPhotoUrl('pets', { id: 'p3', photoUpdatedAt: null }));
      expect(none.result.current.fetchStatus).toBe('idle');
      expect(requests.map((r) => [r.path, r.query])).toEqual([
        ['/api/v1/pets/p1/photo', {}],
        ['/api/v1/patients/p1/photo', { clinicId: 'c1' }],
        ['/api/v1/patients/p2/photo', {}],
      ]);
    });

    it('uploads photos with a form body and removes them, refreshing pets and patients', async () => {
      const requests = recordRequests(() => ({ id: 'p1' }));
      const file = new File(['img'], 'max.jpg', { type: 'image/jpeg' });
      const owner = hook(() => useUploadPetPhoto('pets', 'p1'));
      await act(() => owner.result.current.mutateAsync(file));
      expect(owner.invalidated()).toEqual([['pets'], ['patients']]);
      const vet = hook(() => useUploadPetPhoto('patients', 'p1', 'c1'));
      await act(() => vet.result.current.mutateAsync(file));
      const vetOwn = hook(() => useUploadPetPhoto('patients', 'p1'));
      await act(() => vetOwn.result.current.mutateAsync(file));
      const remove = hook(() => useRemovePetPhoto('p1'));
      await act(() => remove.result.current.mutateAsync());
      expect(requests.map((r) => [r.method, r.path, r.query, r.body])).toEqual([
        ['PUT', '/api/v1/pets/p1/photo', {}, expect.anything()],
        ['PUT', '/api/v1/patients/p1/photo', { clinicId: 'c1' }, expect.anything()],
        ['PUT', '/api/v1/patients/p1/photo', {}, expect.anything()],
        ['DELETE', '/api/v1/pets/p1/photo', {}, null],
      ]);
    });
  });
});
