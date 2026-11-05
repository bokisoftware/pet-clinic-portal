import './PetRecords.css';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import { RecordCategoryView } from '../../../../../components/RecordCategoryView';
import { RecordFormDialog } from '../../../../../components/RecordFormDialog';
import { PetRecordList } from '../../../components/PetRecordList';
import { useMutation, useQuery } from '@tanstack/react-query';
import { createRecordMutation, getMetaOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './PetRecords.types';
import { useSheet } from '../../../../../lib/useSheet';

export function PetRecords({ petId, records }: Props) {
  const adding = useSheet();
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
            onClick={adding.show}
            data-testid="add-record-button"
          >
            Add record
          </Button>
        }
      />
      {meta.data && (
        <RecordFormDialog
          kinds={meta.data.ownerRecordKinds}
          key={adding.key}
          open={adding.open}
          onClose={adding.hide}
          onSubmit={async (body) => {
            await createRecord.mutateAsync({ path: { id: petId }, body });
          }}
        />
      )}
    </>
  );
}
