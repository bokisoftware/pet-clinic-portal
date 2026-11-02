import './PetRecords.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import { useCreateRecord } from '../../../../../api/hooks/useRecords';
import type { RecordItem } from '../../../../../api/types';
import { RecordCategoryView } from '../../../../../components/RecordCategoryView';
import { RecordFormDialog } from '../../../../../components/RecordFormDialog';
import { PetRecordList } from '../../../components/PetRecordList';
import { OWNER_RECORD_KINDS } from '../../../lib/records';

type Props = { petId: string; records: RecordItem[] };

export function PetRecords({ petId, records }: Props) {
  const [adding, setAdding] = useState(false);
  const createRecord = useCreateRecord(petId);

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
      <RecordFormDialog
        kinds={OWNER_RECORD_KINDS}
        open={adding}
        onClose={() => setAdding(false)}
        onSubmit={async (body) => {
          await createRecord.mutateAsync(body);
        }}
      />
    </>
  );
}
