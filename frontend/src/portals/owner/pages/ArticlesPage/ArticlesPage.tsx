import './ArticlesPage.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router';
import { listCareArticlesOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';

export function ArticlesPage() {
  const { clinicSlug = '' } = useParams();
  const articles = useQuery(listCareArticlesOptions());
  return (
    <Box component="section" className="articles-page" data-testid="articles-page">
      <PageHeader title="Care articles" />
      <QueryView
        query={articles}
        loading="Loading articles"
        error="Articles could not be loaded."
        isEmpty={(list) => list.length === 0}
        empty={<EmptyState message="No articles yet" />}
      >
        {(list) => (
          <ul className="list">
            {list.map((article) => (
              <li key={article.id} className="item" data-testid="article-item">
                <Link
                  component={RouterLink}
                  to={ownerPath.article(clinicSlug, article.id)}
                  variant="subtitle1"
                  underline="hover"
                >
                  {article.title}
                </Link>
                <Typography variant="body2" className="excerpt">
                  {article.excerpt}
                </Typography>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Box>
  );
}
