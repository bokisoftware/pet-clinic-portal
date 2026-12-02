import './ArticleDetails.css';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Controller } from 'react-hook-form';
import { formatDate } from '../../../../../utils/format';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { SPECIES } from '../../../../../utils/petForm';
import type { Control } from 'react-hook-form';
import type { Clinic, KnowledgeArticle } from '../../../../../api/generated';
import type { ArticleFormValues } from '../ArticleEditorPage';

export type Props = {
  control: Control<ArticleFormValues>;
  clinics: Clinic[];
  article: KnowledgeArticle | undefined;
};

export function ArticleDetails({ control, clinics, article }: Props) {
  return (
    <Paper variant="outlined" component="aside" className="article-details">
      <Typography variant="h6" component="h2">
        Details
      </Typography>
      <Controller
        name="published"
        control={control}
        render={({ field }) => (
          <FormControlLabel
            className="publish"
            labelPlacement="start"
            label="Published"
            control={
              <Switch
                checked={field.value}
                onChange={(event) => field.onChange(event.target.checked)}
                data-testid="article-published-switch"
              />
            }
          />
        )}
      />
      <Controller
        name="clinicId"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            select
            label="Scope"
            fullWidth
            slotProps={{
              select: { native: true },
              inputLabel: { shrink: true },
              htmlInput: { 'data-testid': 'article-clinic-select' },
            }}
          >
            <option value="">Global</option>
            {clinics.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.name}
              </option>
            ))}
          </TextField>
        )}
      />
      <Controller
        name="species"
        control={control}
        render={({ field }) => (
          <Autocomplete
            multiple
            freeSolo
            options={SPECIES}
            value={field.value}
            onChange={(_, value) => field.onChange(value)}
            onBlur={field.onBlur}
            renderValue={(values, getItemProps) =>
              values.map((value, index) => {
                const { key, ...itemProps } = getItemProps({ index });
                return <Chip key={key} label={value} size="small" variant="outlined" {...itemProps} />;
              })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                inputRef={field.ref}
                label="Species"
                placeholder={field.value.length ? undefined : 'All species'}
                inputProps={{ ...params.inputProps, 'data-testid': 'article-species-input' }}
              />
            )}
          />
        )}
      />
      {article && (
        <Stack className="meta">
          <Stack direction="row" className="meta-row">
            <Typography variant="body2" className="meta-label">
              Search index
            </Typography>
            {article.chunkCount > 0 ? (
              <StatusDot label="searchable" tone="success" testId="article-indexed" />
            ) : (
              <StatusDot label="not searchable" tone="warning" testId="article-not-indexed" />
            )}
          </Stack>
          <Stack direction="row" className="meta-row">
            <Typography variant="body2" className="meta-label">
              Updated
            </Typography>
            <Typography variant="body2">{formatDate(article.updatedAt)}</Typography>
          </Stack>
        </Stack>
      )}
    </Paper>
  );
}
