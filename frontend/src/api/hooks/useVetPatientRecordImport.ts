import { useMutation } from '@tanstack/react-query';
import { insightsApi, type ExtractedRecords } from '../insights';
import { unwrap } from '../client';

export function useVetPatientRecordImport() {
  return useMutation({
    mutationFn: async (file: File): Promise<ExtractedRecords> =>
      unwrap(
        await insightsApi.POST('/api/insights/records/extract', {
          body: { file: file.name },
          bodySerializer: () => {
            const form = new FormData();
            form.append('file', file, file.name);
            return form;
          },
        }),
      ),
  });
}
