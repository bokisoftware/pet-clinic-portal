import './ArticlePage.css';
import Box from '@mui/material/Box';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { getCareArticleOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import { ArticleBody } from '../../../../components/ui/ArticleBody';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { toUuid } from '../../../../lib/ids';

export function ArticlePage() {
  const { clinicSlug = '', articleId = '' } = useParams();
  const article = useQuery(getCareArticleOptions({ path: { id: toUuid(articleId) } }));
  const back = { to: ownerPath.articles(clinicSlug), label: 'Care articles', testId: 'back-to-articles' };
  return (
    <Box component="section" className="article-page" data-testid="article-page">
      <QueryView query={article} loading="Loading article" error="This article is no longer available.">
        {(loaded) => (
          <>
            <PageHeader back={back} title={loaded.title} />
            <ArticleBody body={loaded.body} />
          </>
        )}
      </QueryView>
    </Box>
  );
}
