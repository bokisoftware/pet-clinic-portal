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
import type { KnowledgeArticle } from '../../../../api/generated';
import type { CreateKnowledgeArticleBody } from '../../../../api/generated';
import { toUuid } from '../../../../utils/ids';

export function articleValuesOf(article: KnowledgeArticle | undefined): ArticleFormValues {
  return {
    clinicId: article?.clinicId ?? '',
    title: article?.title ?? '',
    body: article?.body ?? '',
    species: article?.species ?? [],
    published: article?.published ?? true,
  };
}

export function toArticleInput(values: ArticleFormValues): CreateKnowledgeArticleBody {
  const species = [...new Set(values.species.map((name) => name.trim().toLowerCase()).filter(Boolean))];
  return {
    clinicId: values.clinicId || null,
    title: values.title.trim(),
    body: values.body.trim(),
    species: species.length ? species : null,
    published: values.published,
  };
}

export function articleViewOf(param: string | undefined, load: ArticlesLoad): ArticleView {
  const isNew = param === undefined || param === 'new';
  const articleId = isNew ? undefined : toUuid(param);
  const article = load.articles?.find((candidate) => candidate.id === articleId);
  if (load.loaded && !load.clinicsPending && (isNew || article)) return { state: 'ready', article };
  if (load.failed) return { state: 'failed', isNew };
  if (!isNew && !article && load.loaded && !load.fetching) return { state: 'missing', isNew };
  return { state: 'loading', isNew };
}

export type ArticleFormValues = {
  clinicId: string;
  title: string;
  body: string;
  species: string[];
  published: boolean;
};

export type ArticlesLoad = {
  articles: KnowledgeArticle[] | undefined;
  loaded: boolean;
  fetching: boolean;
  failed: boolean;
  clinicsPending: boolean;
};

export type ArticleView =
  | { state: 'ready'; article: KnowledgeArticle | undefined }
  | { state: 'failed' | 'missing' | 'loading'; isNew: boolean };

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
