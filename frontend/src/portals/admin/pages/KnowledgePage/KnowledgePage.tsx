import './KnowledgePage.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { formatDate } from '../../../../lib/format';
import type { KnowledgeArticle } from '../../../../api/generated/portal';
import { DataTable } from '../../../../components/DataTable';
import type { Column } from '../../../../components/DataTable/DataTable.types';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { StatusDot } from '../../../../components/StatusDot';
import { toShortId, toUuid } from '../../../../lib/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { useQuery } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  listKnowledgeArticlesOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import type { ArticleStatusProps } from './KnowledgePage.types';

const STATUS_OPTIONS = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
];

function articleHref(article: KnowledgeArticle): string {
  return `/admin/knowledge/${toShortId(article.id)}`;
}

function speciesText(article: KnowledgeArticle): string {
  return article.species?.length ? article.species.join(', ') : 'All species';
}

function ArticleStatus({ article }: ArticleStatusProps) {
  return (
    <Stack direction="row" className="article-status">
      <StatusDot
        label={article.published ? 'published' : 'draft'}
        tone={article.published ? 'success' : 'neutral'}
        testId="article-status"
      />
      {article.chunkCount === 0 && (
        <StatusDot label="not searchable" tone="warning" testId="article-not-indexed" />
      )}
    </Stack>
  );
}

export function KnowledgePage() {
  const articles = useQuery(listKnowledgeArticlesOptions());
  const clinics = useQuery(listAllClinicsOptions());
  const [params] = useSearchParams();
  const scope = params.get('scope');
  const status = params.get('status');
  const clinicName = (id: string | null) =>
    id === null ? 'Global' : (clinics.data?.find((c) => c.id === id)?.name ?? '…');
  const scopeOptions = [
    { value: 'global', label: 'Global' },
    ...(clinics.data ?? [])
      .filter((clinic) => !clinic.demoSandbox)
      .map((clinic) => ({ value: toShortId(clinic.id), label: clinic.name })),
  ];
  const rows = (articles.data ?? []).filter(
    (article) =>
      (!scope || (scope === 'global' ? article.clinicId === null : article.clinicId === toUuid(scope))) &&
      (!status || (status === 'published') === article.published),
  );

  const columns: Column<KnowledgeArticle>[] = [
    {
      key: 'title',
      header: 'Title',
      sortValue: (article) => article.title,
      render: (article) => (
        <Link
          component={RouterLink}
          to={articleHref(article)}
          className="title-link"
          onClick={(event) => event.stopPropagation()}
          data-testid="article-title"
        >
          {article.title}
        </Link>
      ),
    },
    {
      key: 'scope',
      header: 'Scope',
      sortValue: (article) => (article.clinicId === null ? '' : clinicName(article.clinicId)),
      render: (article) => clinicName(article.clinicId),
    },
    {
      key: 'species',
      header: 'Species',
      hideOnNarrow: true,
      sortValue: speciesText,
      render: (article) => (
        <Typography component="span" variant="body2" className="muted">
          {speciesText(article)}
        </Typography>
      ),
    },
    {
      key: 'updated',
      header: 'Updated',
      hideOnNarrow: true,
      sortValue: (article) => article.updatedAt,
      render: (article) => formatDate(article.updatedAt),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (article) => (article.published ? 0 : 1),
      render: (article) => <ArticleStatus article={article} />,
    },
  ];

  return (
    <section className="knowledge-page" data-testid="knowledge-page">
      <PageHeader
        title="Knowledge"
        actions={
          <Button
            component={RouterLink}
            to="/admin/knowledge/new"
            variant="contained"
            startIcon={<AddIcon />}
            data-testid="create-article-button"
          >
            New article
          </Button>
        }
      />
      {articles.isPending && <LoadingState label="Loading articles" />}
      {articles.isError && (
        <ErrorState message="Articles could not be loaded." onRetry={() => void articles.refetch()} />
      )}
      {articles.isSuccess && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(article) => article.id}
          rowHref={articleHref}
          searchText={(article) => article.title}
          searchPlaceholder="Search titles"
          toolbar={
            <>
              <FilterMenu param="scope" label="Scope" options={scopeOptions} testId="scope-filter" />
              <FilterMenu param="status" label="Status" options={STATUS_OPTIONS} testId="status-filter" />
            </>
          }
          defaultSort={{ key: 'title', direction: 'asc' }}
          emptyMessage={articles.data.length === 0 ? 'No articles yet.' : 'No articles match.'}
          testId="articles-table"
          rowTestId="article-item"
          phoneCard={(article) => (
            <Stack className="article-card">
              <Typography className="card-title" data-testid="article-title">
                {article.title}
              </Typography>
              <Typography variant="body2" className="muted">
                {clinicName(article.clinicId)} · {speciesText(article)}
              </Typography>
              <ArticleStatus article={article} />
            </Stack>
          )}
        />
      )}
    </section>
  );
}
