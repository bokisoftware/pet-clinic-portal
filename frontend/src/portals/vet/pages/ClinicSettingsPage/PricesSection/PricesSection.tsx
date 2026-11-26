import './PricesSection.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { DEFAULT_CURRENCY } from '../../../../../lib/format.constants';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getPriceListOptions,
  replacePriceListMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Values, Props } from './PricesSection.types';
import { priceField, toPriceListBody, toRows } from './PricesSection.helpers';
import { PRICES_FORM } from './PricesSection.constants';
import { bodyResolver } from '../../../../../lib/bodyResolver';

export function PricesSection({ canEdit }: Props) {
  const list = useQuery(getPriceListOptions());
  const replace = useMutation(replacePriceListMutation());
  const form = useForm<Values>({
    defaultValues: { items: [] },
    ...(list.data ? { values: toRows(list.data) } : {}),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(PRICES_FORM, toPriceListBody, priceField),
  });
  const rows = useFieldArray({ control: form.control, name: 'items' });

  useSaveBarForm('prices', form, async (values) => {
    await replace.mutateAsync({ body: toPriceListBody(values) });
  });

  const currency = list.data?.currency ?? DEFAULT_CURRENCY;

  return (
    <SettingsSection
      id="prices"
      title="Prices"
      actions={
        canEdit && (
          <Button
            startIcon={<AddIcon />}
            onClick={() =>
              rows.append(
                { code: '', name: '', price: '0.00' },
                { focusName: `items.${rows.fields.length}.name` },
              )
            }
            data-testid="add-price-button"
          >
            Add item
          </Button>
        )
      }
    >
      <QueryView query={list} loading="Loading prices" error="Prices could not be loaded.">
        {() => (
          <Stack className="prices-section">
            {rows.fields.length > 0 && (
              <Stack direction="row" className="price-row price-head" aria-hidden="true">
                <Typography variant="caption" className="code">
                  Code
                </Typography>
                <Typography variant="caption" className="item">
                  Item
                </Typography>
                <Typography variant="caption" className="price">
                  Price
                </Typography>
              </Stack>
            )}
            {rows.fields.map((row, index) => (
              <Stack direction="row" key={row.id} className="price-row" data-testid="price-row">
                <Controller
                  name={`items.${index}.code`}
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      hiddenLabel
                      size="small"
                      placeholder="Code"
                      slotProps={{ htmlInput: { 'aria-label': 'Code' } }}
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
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      hiddenLabel
                      size="small"
                      placeholder="Item"
                      slotProps={{ htmlInput: { 'aria-label': 'Item' } }}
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
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      hiddenLabel
                      size="small"
                      placeholder="Price"
                      type="number"
                      className="price"
                      disabled={!canEdit}
                      error={fieldState.invalid}
                      helperText={fieldState.error?.message}
                      slotProps={{
                        htmlInput: { step: '0.01', min: '0', 'aria-label': 'Price' },
                        input: {
                          startAdornment: <InputAdornment position="start">{currency}</InputAdornment>,
                        },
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
            {form.formState.errors.root && (
              <Alert severity="error">{form.formState.errors.root.message}</Alert>
            )}
          </Stack>
        )}
      </QueryView>
    </SettingsSection>
  );
}
