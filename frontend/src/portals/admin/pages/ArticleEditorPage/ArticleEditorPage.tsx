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
import { ArticleEditor } from './ArticleEditor';
import { articleViewOf } from './ArticleEditorPage.helpers';

export function ArticleEditorPage() {
  const { articleId } = useParams();
  const articles = useQuery(listKnowledgeArticlesOptions());
  const clinics = useQuery(listAllClinicsOptions());
  const view = articleViewOf(articleId, {
    articles: articles.data,
    loaded: articles.isSuccess,
    fetching: articles.isFetching,
    failed: articles.isError,
    clinicsPending: clinics.isPending,
  });

  if (view.state === 'ready')
    return (
      <ArticleEditor key={view.article?.id ?? 'new'} article={view.article} clinics={clinics.data ?? []} />
    );
  return (
    <section className="article-editor-page" data-testid="article-editor-page">
      <PageHeader
        back={{ to: adminPath.knowledge(), label: 'Knowledge', testId: 'back-to-knowledge-link' }}
        title={view.isNew ? 'New article' : 'Article'}
      />
      {view.state === 'failed' && (
        <ErrorState message="The article could not be loaded." onRetry={() => void articles.refetch()} />
      )}
      {view.state === 'missing' && <ErrorState message="No article with this id." />}
      {view.state === 'loading' && <LoadingState label="Loading article" />}
    </section>
  );
}
