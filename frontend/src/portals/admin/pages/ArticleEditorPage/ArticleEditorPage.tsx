import './ArticleEditorPage.css';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import {
  listAllClinicsOptions,
  listKnowledgeArticlesOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { adminPath } from '../../../../app/paths';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { toUuid } from '../../../../lib/ids';
import { ArticleEditor } from './ArticleEditor';

export function ArticleEditorPage() {
  const { articleId: param } = useParams();
  const isNew = param === undefined || param === 'new';
  const articleId = isNew ? undefined : toUuid(param);
  const articles = useQuery(listKnowledgeArticlesOptions());
  const clinics = useQuery(listAllClinicsOptions());
  const article = articles.data?.find((candidate) => candidate.id === articleId);
  const missing = !isNew && !article && articles.isSuccess && !articles.isFetching;

  if (articles.isSuccess && !clinics.isPending && (isNew || article))
    return <ArticleEditor key={article?.id ?? 'new'} article={article} clinics={clinics.data ?? []} />;
  return (
    <section className="article-editor-page" data-testid="article-editor-page">
      <PageHeader
        back={{ to: adminPath.knowledge(), label: 'Knowledge', testId: 'back-to-knowledge-link' }}
        title={isNew ? 'New article' : 'Article'}
      />
      {articles.isError && (
        <ErrorState message="The article could not be loaded." onRetry={() => void articles.refetch()} />
      )}
      {missing && <ErrorState message="No article with this id." />}
      {!articles.isError && !missing && <LoadingState label="Loading article" />}
    </section>
  );
}
