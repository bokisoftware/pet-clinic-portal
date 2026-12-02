import './PetRecords.css';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import { RecordCategoryView } from '../../../../../components/records/RecordCategoryView';
import { RecordFormDialog } from '../../../../../components/records/RecordFormDialog';
import { PetRecordList } from '../../../components/PetRecordList';
import { useQuery } from '@tanstack/react-query';
import { getMetaOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { useSheet } from '../../../../../hooks/useSheet';
import type { PetRecord } from '../../../../../api/generated';

export type Props = { petId: string; records: PetRecord[] };

export function PetRecords({ petId, records }: Props) {
  const adding = useSheet();
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });

  return (
    <>
      <RecordCategoryView
        className="pet-records"
        plain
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
          petId={petId}
          onClose={adding.hide}
        />
      )}
    </>
  );
}
