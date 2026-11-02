import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap } from '../client';
import {
  documentsApi,
  type DocumentTemplateInput,
  type DocumentTemplatePatch,
  type LetterheadInput,
} from '../documents';

export const DOCUMENTS_KEY = ['documents'] as const;

export type FileScope = { petId: string; appointmentId?: string | undefined };

export function useFiles(scope: FileScope) {
  return useQuery({
    queryKey: [...DOCUMENTS_KEY, 'files', scope.petId, scope.appointmentId ?? null],
    queryFn: async () =>
      scope.appointmentId
        ? unwrap(
            await documentsApi.GET('/api/documents/appointments/{appointment_id}/files', {
              params: { path: { appointment_id: scope.appointmentId } },
            }),
          )
        : unwrap(
            await documentsApi.GET('/api/documents/pets/{pet_id}/files', {
              params: { path: { pet_id: scope.petId } },
            }),
          ),
  });
}

export function useFileImage(fileId: string, variant: 'thumbnail' | 'preview', enabled = true) {
  return useQuery({
    queryKey: [...DOCUMENTS_KEY, 'image', fileId, variant],
    enabled,
    staleTime: Infinity,
    queryFn: async () => {
      const blob =
        variant === 'thumbnail'
          ? unwrap(
              await documentsApi.GET('/api/documents/files/{file_id}/thumbnail', {
                params: { path: { file_id: fileId } },
                parseAs: 'blob',
              }),
            )
          : unwrap(
              await documentsApi.GET('/api/documents/files/{file_id}/preview', {
                params: { path: { file_id: fileId } },
                parseAs: 'blob',
              }),
            );
      return URL.createObjectURL(blob);
    },
  });
}

export async function fileContentUrl(fileId: string): Promise<string> {
  const blob = unwrap(
    await documentsApi.GET('/api/documents/files/{file_id}/content', {
      params: { path: { file_id: fileId } },
      parseAs: 'blob',
    }),
  );
  return URL.createObjectURL(blob);
}

export function useUploadFile(scope: FileScope) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, title }: { file: File; title?: string }) =>
      unwrap(
        await documentsApi.POST('/api/documents/pets/{pet_id}/files', {
          params: { path: { pet_id: scope.petId } },
          body: { file: file.name },
          bodySerializer: () => {
            const form = new FormData();
            form.append('file', file, file.name);
            if (scope.appointmentId) form.append('appointmentId', scope.appointmentId);
            if (title) form.append('title', title);
            return form;
          },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...DOCUMENTS_KEY, 'files'] }),
  });
}

export function useDeleteFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (fileId: string) => {
      const result = await documentsApi.DELETE('/api/documents/files/{file_id}', {
        params: { path: { file_id: fileId } },
      });
      if (!result.response.ok) unwrap(result);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...DOCUMENTS_KEY, 'files'] }),
  });
}

export async function invoicePdf(invoiceId: string): Promise<Blob> {
  return unwrap(
    await documentsApi.GET('/api/documents/invoices/{invoice_id}.pdf', {
      params: { path: { invoice_id: invoiceId } },
      parseAs: 'blob',
    }),
  );
}

export async function visitReportPdf(appointmentId: string): Promise<Blob> {
  return unwrap(
    await documentsApi.GET('/api/documents/appointments/{appointment_id}/report.pdf', {
      params: { path: { appointment_id: appointmentId } },
      parseAs: 'blob',
    }),
  );
}

export async function templatePreviewPdf(templateId: string): Promise<Blob> {
  return unwrap(
    await documentsApi.GET('/api/documents/templates/{template_id}/preview.pdf', {
      params: { path: { template_id: templateId } },
      parseAs: 'blob',
    }),
  );
}

export function useLetterhead(clinicId: string | undefined) {
  return useQuery({
    queryKey: [...DOCUMENTS_KEY, 'letterhead', clinicId],
    enabled: clinicId !== undefined,
    queryFn: async () =>
      unwrap(
        await documentsApi.GET('/api/documents/clinics/{clinic_id}/letterhead', {
          params: { path: { clinic_id: clinicId ?? '' } },
        }),
      ),
  });
}

export function useLetterheadLogo(clinicId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...DOCUMENTS_KEY, 'logo', clinicId],
    enabled,
    queryFn: async () =>
      URL.createObjectURL(
        unwrap(
          await documentsApi.GET('/api/documents/clinics/{clinic_id}/letterhead/logo', {
            params: { path: { clinic_id: clinicId } },
            parseAs: 'blob',
          }),
        ),
      ),
  });
}

function useDocumentsMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY }),
  });
}

export function useSaveLetterhead(clinicId: string) {
  return useDocumentsMutation(async (body: LetterheadInput) =>
    unwrap(
      await documentsApi.PUT('/api/documents/clinics/{clinic_id}/letterhead', {
        params: { path: { clinic_id: clinicId } },
        body,
      }),
    ),
  );
}

export function useUploadLogo(clinicId: string) {
  return useDocumentsMutation(async (file: File) =>
    unwrap(
      await documentsApi.PUT('/api/documents/clinics/{clinic_id}/letterhead/logo', {
        params: { path: { clinic_id: clinicId } },
        body: { file: file.name },
        bodySerializer: () => {
          const form = new FormData();
          form.append('file', file, file.name);
          return form;
        },
      }),
    ),
  );
}

export function useTemplates(clinicId: string) {
  return useQuery({
    queryKey: [...DOCUMENTS_KEY, 'templates', clinicId],
    queryFn: async () =>
      unwrap(
        await documentsApi.GET('/api/documents/clinics/{clinic_id}/templates', {
          params: { path: { clinic_id: clinicId } },
        }),
      ),
  });
}

export function useCreateTemplate(clinicId: string) {
  return useDocumentsMutation(async (body: DocumentTemplateInput) =>
    unwrap(
      await documentsApi.POST('/api/documents/clinics/{clinic_id}/templates', {
        params: { path: { clinic_id: clinicId } },
        body,
      }),
    ),
  );
}

export function useUpdateTemplate() {
  return useDocumentsMutation(async ({ id, body }: { id: string; body: DocumentTemplatePatch }) =>
    unwrap(
      await documentsApi.PATCH('/api/documents/templates/{template_id}', {
        params: { path: { template_id: id } },
        body,
      }),
    ),
  );
}

export function useDeleteTemplate() {
  return useDocumentsMutation(async (id: string) => {
    const result = await documentsApi.DELETE('/api/documents/templates/{template_id}', {
      params: { path: { template_id: id } },
    });
    if (!result.response.ok) unwrap(result);
  });
}
