import './OwnerPicker.css';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { listClientsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';

export type Props = { clinicId: string; value: string[]; onChange: (ownerUserIds: string[]) => void };

export function OwnerPicker({ clinicId, value, onChange }: Props) {
  const clients = useQuery({
    ...listClientsOptions({ query: clinicId ? { clinicId } : {} }),
    staleTime: 60_000,
  });
  const options = clients.data ?? [];
  const chosen = options.filter((client) => value.includes(client.userId));
  return (
    <Autocomplete
      className="owner-picker"
      multiple
      disableCloseOnSelect
      loading={clients.isPending}
      options={options}
      value={chosen}
      getOptionLabel={(client) => client.displayName}
      isOptionEqualToValue={(option, picked) => option.userId === picked.userId}
      onChange={(_, next) => onChange(next.map((client) => client.userId))}
      renderValue={(picked, getItemProps) =>
        picked.map((client, index) => (
          <Chip {...getItemProps({ index })} key={client.userId} label={client.displayName} size="small" />
        ))
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label="Pet owners"
          placeholder={chosen.length === 0 ? 'Search by name' : ''}
          slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': 'audience-owners-input' } }}
        />
      )}
    />
  );
}
