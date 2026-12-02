import './AddLineForm.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import AddIcon from '@mui/icons-material/Add';
import { formatCents } from '../../../../../utils/format';
import type { PriceListResponse } from '../../../../../api/generated';
import type { NewLine } from '../InvoiceView';

export type Props = {
  prices: PriceListResponse | undefined;
  currency: string;
  busy: boolean;
  onAdd: (line: NewLine, onAdded: () => void) => void;
};

export function AddLineForm({ prices, currency, busy, onAdd }: Props) {
  const [code, setCode] = useState('');
  const [quantity, setQuantity] = useState('1');
  const validQuantity = Number.isInteger(Number(quantity)) && Number(quantity) >= 1;

  return (
    <Stack
      direction="row"
      component="form"
      className="add-line-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!code || !validQuantity) return;
        onAdd({ code, quantity: Number(quantity) }, () => {
          setCode('');
          setQuantity('1');
        });
      }}
    >
      <TextField
        select
        label="Price list item"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        className="item"
        size="small"
        disabled={!prices}
        slotProps={{ htmlInput: { 'data-testid': 'invoice-line-item-select' } }}
      >
        {(prices?.items ?? []).map((item) => (
          <MenuItem key={item.code} value={item.code}>
            {item.name} · {formatCents(item.unitPriceCents, prices?.currency ?? currency)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Qty"
        type="number"
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        className="quantity"
        size="small"
        error={!validQuantity}
        slotProps={{ htmlInput: { min: 1, step: 1, 'data-testid': 'invoice-line-quantity-input' } }}
      />
      <Button
        type="submit"
        variant="outlined"
        startIcon={<AddIcon />}
        disabled={!code || !validQuantity || busy}
        data-testid="add-invoice-line-button"
      >
        Add line
      </Button>
    </Stack>
  );
}
