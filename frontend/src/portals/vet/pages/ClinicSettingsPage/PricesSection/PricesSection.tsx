import './PricesSection.css';
import { useEffect } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import type { PriceListItemDto, PriceListResponse } from '../../../../../api/generated/billing';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getPriceListOptions,
  replacePriceListMutation,
} from '../../../../../api/generated/billing/@tanstack/react-query.gen';

type Row = { code: string; name: string; price: string };
type Values = { items: Row[] };

export function toRows(list: PriceListResponse): Values {
  return {
    items: list.items.map((item) => ({
      code: item.code,
      name: item.name,
      price: (Number(item.unitPriceCents) / 100).toFixed(2),
    })),
  };
}

export function toItems(values: Values): PriceListItemDto[] {
  return values.items.map((row) => ({
    code: row.code.trim().toUpperCase(),
    name: row.name.trim(),
    unitPriceCents: Math.round(Number(row.price) * 100),
  }));
}

type Props = { canEdit: boolean };

export function PricesSection({ canEdit }: Props) {
  const list = useQuery(getPriceListOptions());
  const replace = useMutation(replacePriceListMutation());
  const form = useForm<Values>({ defaultValues: { items: [] } });
  const rows = useFieldArray({ control: form.control, name: 'items' });

  useEffect(() => {
    if (list.data && !form.formState.isDirty) form.reset(toRows(list.data));
  }, [list.data, form]);

  useSaveBarForm('prices', form, async (values) => {
    await replace.mutateAsync({ body: { items: toItems(values) } });
  });

  const currency = list.data?.currency ?? 'EUR';

  return (
    <SettingsSection
      id="prices"
      title="Prices"
      actions={
        canEdit && (
          <Button
            startIcon={<AddIcon />}
            onClick={() => rows.append({ code: '', name: '', price: '0.00' })}
            data-testid="add-price-button"
          >
            Add item
          </Button>
        )
      }
    >
      {list.isPending && <LoadingState label="Loading prices" />}
      {list.isError && (
        <ErrorState message="Prices could not be loaded." onRetry={() => void list.refetch()} />
      )}
      {list.data && (
        <Stack className="prices-section">
          {rows.fields.map((row, index) => (
            <Stack direction="row" key={row.id} className="price-row" data-testid="price-row">
              <Controller
                name={`items.${index}.code`}
                control={form.control}
                rules={{
                  required: 'Code is required',
                  validate: (code, values) =>
                    values.items.filter(
                      (item) => item.code.trim().toUpperCase() === code.trim().toUpperCase(),
                    ).length === 1 || 'Codes must be unique',
                }}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Code"
                    className="code"
                    disabled={!canEdit}
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                name={`items.${index}.name`}
                control={form.control}
                rules={{ required: 'Name is required' }}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Item"
                    className="item"
                    disabled={!canEdit}
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                name={`items.${index}.price`}
                control={form.control}
                rules={{ validate: (price) => (Number(price) >= 0 && price !== '') || 'Enter a price' }}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Price"
                    type="number"
                    className="price"
                    disabled={!canEdit}
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    slotProps={{
                      htmlInput: { step: '0.01', min: '0' },
                      input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> },
                    }}
                  />
                )}
              />
              {canEdit && (
                <IconButton aria-label="Remove item" onClick={() => rows.remove(index)} className="remove">
                  <DeleteIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          ))}
          {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
        </Stack>
      )}
    </SettingsSection>
  );
}
