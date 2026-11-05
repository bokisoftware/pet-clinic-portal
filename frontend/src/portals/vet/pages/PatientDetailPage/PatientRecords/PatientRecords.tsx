import './PatientRecords.css';
import { RecordCategoryView } from '../../../../../components/records/RecordCategoryView';
import { RecordList } from '../../../components/RecordList';
import type { Props } from './PatientRecords.types';

export function PatientRecords({ records }: Props) {
  return (
    <RecordCategoryView
      className="patient-records"
      records={records}
      renderList={(inCategory) => <RecordList records={inCategory} groupByYear />}
    />
  );
}
