import './PetRecords.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import type { PetRecord } from '../../../../../api/generated/portal';
import { RecordCategoryView } from '../../../../../components/RecordCategoryView';
import { RecordFormDialog } from '../../../../../components/RecordFormDialog';
import { PetRecordList } from '../../../components/PetRecordList';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createRecordMutation,
  getMetaOptions,
} from '../../../../../api/generated/portal/@tanstack/react-query.gen';

type Props = { petId: string; records: PetRecord[] };

export function PetRecords({ petId, records }: Props) {
  const [adding, setAdding] = useState(false);
  const createRecord = useMutation(createRecordMutation());
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });

  return (
    <>
      <RecordCategoryView
        className="pet-records"
        records={records}
        renderList={(inCategory) => <PetRecordList records={inCategory} emptyMessage="No records" />}
        actions={
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => setAdding(true)}
            data-testid="add-record-button"
          >
            Add record
          </Button>
        }
      />
      {meta.data && (
        <RecordFormDialog
          kinds={meta.data.ownerRecordKinds}
          open={adding}
          onClose={() => setAdding(false)}
          onSubmit={async (body) => {
            await createRecord.mutateAsync({ path: { id: petId }, body });
          }}
        />
      )}
    </>
  );
}
